import { errorResponse, getParams, optionsResponse } from '../_utils.js';
import {
  CHROME_UA,
  createDownloadResponse,
  normalizeDownloads,
  resolveShortUrl,
  streamMedia,
  validateDownloaderParams
} from './_shared.js';

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function validMediaUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * fetch + parse JSON tanpa pernah melempar error.
 * Mengembalikan { response, payload, reason } — reason terisi jika gagal.
 */
export async function requestJson(url, options = {}, timeoutMs = 12000) {
  let response;
  try {
    response = await fetch(url, {
      redirect: 'follow',
      ...options,
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return { response: null, payload: null, reason: timedOut ? 'timeout' : 'unreachable' };
  }

  try {
    return { response, payload: await response.json(), reason: null };
  } catch {
    return { response, payload: null, reason: `invalid_json_http_${response.status}` };
  }
}

/* -------------------------------------------------------------------------- */
/*  Circuit breaker (per isolate)                                             */
/*  Provider yang gagal 3x beruntun di-skip 45 detik supaya request           */
/*  berikutnya tidak buang waktu menunggu provider yang sedang down.          */
/* -------------------------------------------------------------------------- */

const FAIL_THRESHOLD = 3;
const COOLDOWN_MS = 45_000;
const breaker = new Map();

function isOpen(name) {
  const state = breaker.get(name);
  return Boolean(state && state.until > Date.now());
}

function recordFailure(name) {
  const state = breaker.get(name) || { fails: 0, until: 0 };
  state.fails += 1;
  if (state.fails >= FAIL_THRESHOLD) {
    state.until = Date.now() + COOLDOWN_MS;
    state.fails = 0;
  }
  breaker.set(name, state);
}

export function resetBreakers() {
  breaker.clear();
}

/* -------------------------------------------------------------------------- */
/*  Provider chain                                                            */
/*                                                                            */
/*  Provider = {                                                              */
/*    name, maxAttempts?, enabled(env), run(input) -> {                       */
/*      result?, reason?, retryable?, permanent?, retryAfterMs? }             */
/*  }                                                                         */
/* -------------------------------------------------------------------------- */

export async function runProviders(providers, input, { deadlineMs = 24_000 } = {}) {
  const deadline = Date.now() + deadlineMs;
  const trace = [];

  const usable = providers.filter((provider) => provider.enabled(input.env));
  const healthy = usable.filter((provider) => !isOpen(provider.name));
  // Jika semua sedang "open", tetap coba semuanya daripada langsung gagal.
  const queue = healthy.length ? healthy : usable;

  for (const provider of queue) {
    const maxAttempts = provider.maxAttempts || 2;
    let transientFailure = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (Date.now() >= deadline) {
        trace.push({ provider: provider.name, reason: 'deadline_exceeded' });
        return { result: null, trace, enabledCount: usable.length };
      }

      let out;
      try {
        out = await provider.run(input);
      } catch (error) {
        out = { result: null, reason: `exception_${error?.name || 'error'}`, retryable: true };
      }

      const normalized = out?.result ? normalizeDownloads(out.result, input.requestedType) : null;
      if (normalized) {
        breaker.delete(provider.name);
        trace.push({ provider: provider.name, attempt, ok: true });
        return { result: normalized, provider: provider.name, trace, enabledCount: usable.length };
      }

      const reason = out?.result ? 'requested_type_not_available' : out?.reason || 'no_media';
      trace.push({ provider: provider.name, attempt, reason });

      // Konten private / dihapus / tipe tidak tersedia: retry tidak ada gunanya
      // dan bukan kesalahan provider, jadi tidak dihitung ke circuit breaker.
      if (out?.permanent || out?.result) {
        transientFailure = false;
        break;
      }

      transientFailure = true;
      if (out?.retryable === false || attempt === maxAttempts) break;

      const wait = Math.min(out?.retryAfterMs ?? 400 * attempt, Math.max(0, deadline - Date.now()));
      if (wait > 0) await sleep(wait);
    }

    if (transientFailure) recordFailure(provider.name);
  }

  return { result: null, trace, enabledCount: usable.length };
}

/* -------------------------------------------------------------------------- */
/*  Cache (Cloudflare Cache API). Link CDN cepat kedaluwarsa → TTL singkat.   */
/*  Di workers.dev / lokal cache API tidak aktif; semua dibungkus try/catch.  */
/* -------------------------------------------------------------------------- */

const CACHE_TTL_SECONDS = 300;

function cacheKeyFor(platform, type, url) {
  return new Request(
    `https://cache.snyderapi.internal/downloader/${platform}/${type}?u=${encodeURIComponent(url)}`
  );
}

async function readCache(key) {
  try {
    const hit = await caches.default.match(key);
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

function writeCache(key, data, waitUntil) {
  try {
    const put = caches.default.put(
      key,
      new Response(JSON.stringify(data), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`
        }
      })
    );
    if (typeof waitUntil === 'function') waitUntil(put);
  } catch {
    // cache tidak tersedia — abaikan
  }
}

/* -------------------------------------------------------------------------- */
/*  Cobalt provider (self-hosted → tidak ada rate limit pihak ketiga)         */
/*  Env: COBALT_API_URL (wajib), COBALT_API_KEY (opsional)                    */
/* -------------------------------------------------------------------------- */

const AUDIO_EXT = new Set(['mp3', 'm4a', 'aac', 'ogg', 'opus', 'wav', 'flac']);
const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
const PERMANENT_COBALT = /(private|unavailable|not_found|login|age|unsupported|invalid|empty|no_matching)/i;

function extOf(name, fallback) {
  const match = String(name || '').match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i);
  return match ? match[1].toLowerCase() : fallback;
}

function typeOfExt(ext, fallback = 'video') {
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (IMAGE_EXT.has(ext)) return 'image';
  return fallback;
}

export function normalizeCobalt(payload, platform, requestedType) {
  if (!payload || typeof payload !== 'object') return null;
  const downloads = [];

  if (payload.status === 'tunnel' || payload.status === 'redirect') {
    const url = validMediaUrl(payload.url);
    if (!url) return null;
    const ext = extOf(payload.filename, requestedType === 'audio' ? 'mp3' : 'mp4');
    const type = requestedType === 'audio' ? 'audio' : typeOfExt(ext);
    downloads.push({
      quality: type === 'audio' ? 'Audio' : type === 'image' ? 'Image' : 'Video',
      type,
      format: ext,
      url
    });
  } else if (payload.status === 'picker' && Array.isArray(payload.picker)) {
    payload.picker.forEach((item, index) => {
      const url = validMediaUrl(item?.url);
      if (!url) return;
      const isPhoto = item.type === 'photo' || item.type === 'gif';
      const ext = extOf(item.url, isPhoto ? 'jpg' : 'mp4');
      const type = isPhoto ? 'image' : 'video';
      downloads.push({
        quality: `${isPhoto ? 'Image' : 'Video'} ${index + 1}`,
        type,
        format: ext.length > 4 ? (isPhoto ? 'jpg' : 'mp4') : ext,
        url,
        ...(validMediaUrl(item.thumb) ? { thumbnail: validMediaUrl(item.thumb) } : {})
      });
    });
    const audioUrl = validMediaUrl(payload.audio);
    if (audioUrl) {
      downloads.push({ quality: 'Original Audio', type: 'audio', format: 'mp3', url: audioUrl });
    }
  } else {
    return null;
  }

  if (!downloads.length) return null;
  return {
    platform,
    title: String(payload.filename || '').replace(/\.[a-z0-9]{2,5}$/i, '') || `${platform} media`,
    downloads
  };
}

export function cobaltProvider(platform) {
  return {
    name: 'cobalt',
    maxAttempts: 2,
    enabled: (env) => Boolean(String(env?.COBALT_API_URL || '').trim()),
    async run({ url, requestedType, env }) {
      const base = String(env.COBALT_API_URL).trim().replace(/\/+$/, '');
      const headers = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': CHROME_UA
      };
      const apiKey = String(env.COBALT_API_KEY || '').trim();
      if (apiKey) headers.Authorization = `Api-Key ${apiKey}`;

      const { response, payload, reason } = await requestJson(
        `${base}/`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            url,
            videoQuality: '1080',
            downloadMode: requestedType === 'audio' ? 'audio' : 'auto',
            filenameStyle: 'basic',
            allowH265: false,
            tiktokFullAudio: true
          })
        },
        20000
      );

      if (reason) return { result: null, reason: `cobalt_${reason}`, retryable: true };

      if (payload?.status === 'error') {
        const code = String(payload?.error?.code || 'unknown');
        if (/rate/i.test(code)) {
          return { result: null, reason: `cobalt_${code}`, retryable: true, retryAfterMs: 2000 };
        }
        return { result: null, reason: `cobalt_${code}`, permanent: PERMANENT_COBALT.test(code) };
      }

      const result = normalizeCobalt(payload, platform, requestedType);
      if (!result) {
        return {
          result: null,
          reason: `cobalt_http_${response?.status}_${payload?.status || 'no_media'}`,
          retryable: (response?.status || 500) >= 500
        };
      }
      return { result };
    }
  };
}

/* -------------------------------------------------------------------------- */
/*  Handler factory (dipakai tiktok.js dan instagram.js)                      */
/* -------------------------------------------------------------------------- */

export function createDownloaderHandlers({
  platform,
  serviceLabel,
  allowedTypes,
  isPlatformUrl,
  wrongPlatformMessage,
  providers
}) {
  const onRequestGet = async ({ request, env, waitUntil }) => {
    const params = await getParams(request);
    if (String(params.mode || '').toLowerCase() === 'stream') {
      return streamMedia(request, params);
    }

    const validated = validateDownloaderParams(params, allowedTypes);
    if (validated.error) return validated.error;

    const { rawUrl, requestedType } = validated;
    const resolvedUrl = await resolveShortUrl(rawUrl);
    if (!isPlatformUrl(resolvedUrl)) {
      return errorResponse(wrongPlatformMessage, 400, { expected_platform: platform });
    }

    const key = cacheKeyFor(platform, requestedType, resolvedUrl);
    const cached = await readCache(key);
    if (cached?.downloads?.length) {
      return createDownloadResponse(
        request,
        { ...cached, cached: true },
        platform,
        rawUrl,
        resolvedUrl,
        serviceLabel
      );
    }

    const outcome = await runProviders(providers, {
      url: resolvedUrl,
      rawUrl,
      requestedType,
      env: env || {}
    });

    if (!outcome.result) {
      if (!outcome.enabledCount) {
        return errorResponse('Tidak ada provider downloader yang aktif untuk platform ini.', 503, {
          platform,
          reason: 'no_provider_enabled'
        });
      }
      return errorResponse(
        'Semua provider gagal mengambil media. Pastikan konten publik, lalu coba lagi beberapa detik lagi.',
        502,
        {
          platform,
          requested_type: requestedType,
          source_url: rawUrl,
          resolved_url: resolvedUrl,
          attempts: outcome.trace
        }
      );
    }

    writeCache(key, { ...outcome.result, provider: outcome.provider }, waitUntil);

    return createDownloadResponse(
      request,
      { ...outcome.result, provider: outcome.provider, attempts: outcome.trace },
      platform,
      rawUrl,
      resolvedUrl,
      serviceLabel
    );
  };

  return {
    onRequestGet,
    onRequestPost: onRequestGet,
    onRequestOptions: () => optionsResponse()
  };
}
