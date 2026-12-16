import { CORS_HEADERS, errorResponse, jsonResponse } from '../_utils.js';

export const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const MEDIA_CDN_DOMAINS = [
  // TikTok / TikWM delivery hosts
  'tiktok.com',
  'tiktokcdn.com',
  'tiktokv.com',
  'byteoversea.com',
  'ibytedtos.com',
  'muscdn.com',
  'tikcdn.io',
  'ssscdn.io',
  // Instagram / EasyDown returned Instagram CDN hosts
  'instagram.com',
  'cdninstagram.com',
  'fbcdn.net',
  'fbsbx.com'
];

export function parseHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (!url.hostname || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function isValidHttpUrl(value) {
  return Boolean(parseHttpUrl(value));
}

export function hostIs(hostname, domain) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return host === domain || host.endsWith(`.${domain}`);
}

export function isTikTokUrl(value) {
  const url = parseHttpUrl(value);
  return Boolean(url && hostIs(url.hostname, 'tiktok.com'));
}

export function isInstagramUrl(value) {
  const url = parseHttpUrl(value);
  return Boolean(
    url &&
      (hostIs(url.hostname, 'instagram.com') || hostIs(url.hostname, 'instagr.am'))
  );
}

export function isAllowedMediaHost(hostname) {
  return MEDIA_CDN_DOMAINS.some((domain) => hostIs(hostname, domain));
}

export function isAllowedMediaUrl(value) {
  const url = parseHttpUrl(value);
  if (!url || url.protocol !== 'https:') return false;
  if (isAllowedMediaHost(url.hostname)) return true;
  return hostIs(url.hostname, 'ssstik.io') && /\/(?:dl|download|file)(?:\/|$)/i.test(url.pathname);
}

export async function fetchText(targetUrl, options = {}, timeoutMs = 10000) {
  const response = await fetch(targetUrl, {
    redirect: 'follow',
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': CHROME_UA,
      'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
      ...(options.headers || {})
    }
  });

  return {
    response,
    text: await response.text()
  };
}

export function decodeHtml(value) {
  return String(value || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x2F;/gi, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003d/gi, '=')
    .replace(/\\u002f/gi, '/')
    .replace(/\\\//g, '/')
    .replace(/\\\\/g, '\\');
}

export function cleanCanonicalUrl(rawUrl) {
  const url = parseHttpUrl(rawUrl);
  if (!url) return rawUrl;

  if (
    (hostIs(url.hostname, 'tiktok.com') && /\/(video|photo)\//i.test(url.pathname)) ||
    (hostIs(url.hostname, 'instagram.com') && /\/(reel|reels|p|tv|share)\//i.test(url.pathname))
  ) {
    url.search = '';
    url.hash = '';
  }

  return url.toString();
}

export async function resolveShortUrl(rawUrl) {
  const parsed = parseHttpUrl(rawUrl);
  if (!parsed) return rawUrl;

  const host = parsed.hostname.toLowerCase();
  const shortHosts = [
    'vt.tiktok.com',
    'vm.tiktok.com',
    'instagr.am',
    'tiktok.com',
    'instagram.com'
  ];
  const shouldResolve =
    shortHosts.some((domain) => hostIs(host, domain)) &&
    (hostIs(host, 'instagr.am') ||
      parsed.pathname.startsWith('/t/') ||
      parsed.pathname.startsWith('/share/') ||
      host === 'vt.tiktok.com' ||
      host === 'vm.tiktok.com');

  if (!shouldResolve) return cleanCanonicalUrl(rawUrl);

  try {
    const { response, text } = await fetchText(
      rawUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        }
      },
      6500
    );

    if (response.url && response.url !== rawUrl && isValidHttpUrl(response.url)) {
      return cleanCanonicalUrl(response.url);
    }

    const canonicalMatch =
      text.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
      text.match(/<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i);

    if (canonicalMatch?.[1] && isValidHttpUrl(decodeHtml(canonicalMatch[1]))) {
      return cleanCanonicalUrl(decodeHtml(canonicalMatch[1]));
    }
  } catch {
    // Keep the supplied public share URL; the platform page may still accept it.
  }

  return cleanCanonicalUrl(rawUrl);
}

export function inferDownloadType(item = {}) {
  const declared = String(item.type || item.media_type || item.kind || '').toLowerCase();
  if (['image', 'photo', 'picture', 'gif'].includes(declared)) return 'image';
  if (['audio', 'music', 'sound'].includes(declared)) return 'audio';
  if (['video', 'movie'].includes(declared)) return 'video';

  const format = String(item.format || item.mime_type || item.mimeType || '').toLowerCase();
  const url = String(item.url || item.download_url || item.downloadUrl || '');
  if (format.includes('image') || /\.(jpe?g|png|webp|gif)(?:[?#]|$)/i.test(url)) return 'image';
  if (format.includes('audio') || /\.(mp3|m4a|aac|ogg|wav|flac)(?:[?#]|$)/i.test(url)) return 'audio';
  return 'video';
}

export function normalizeDownloads(result, requestedType = 'auto') {
  if (!result || !Array.isArray(result.downloads)) return null;

  const unique = new Map();
  for (const item of result.downloads) {
    const url = typeof item?.url === 'string' ? item.url.trim() : '';
    if (!isValidHttpUrl(url)) continue;

    const type = inferDownloadType(item);
    if (requestedType !== 'auto' && type !== requestedType) continue;

    const key = `${type}:${url}`;
    if (unique.has(key)) continue;

    const defaultFormat = type === 'image' ? 'jpg' : type === 'audio' ? 'mp3' : 'mp4';
    unique.set(key, {
      quality: String(item.quality || item.resolution || (type === 'audio' ? 'Audio' : type === 'image' ? 'Image' : 'Video')),
      format: String(item.format || defaultFormat).replace(/^\./, '').toLowerCase(),
      type,
      url,
      ...(isValidHttpUrl(item.thumbnail) ? { thumbnail: item.thumbnail } : {})
    });
  }

  const downloads = [...unique.values()];
  if (!downloads.length) return null;

  const types = new Set(downloads.map((item) => item.type));
  const mediaType = types.size > 1
    ? 'mixed'
    : types.has('image')
      ? (downloads.length > 1 ? 'carousel' : 'image')
      : [...types][0];

  return { ...result, media_type: result.media_type || mediaType, downloads };
}

function getMediaReferer(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (
    ['tiktok.com', 'tiktokcdn.com', 'tiktokv.com', 'byteoversea.com', 'ibytedtos.com', 'muscdn.com', 'tikcdn.io', 'ssscdn.io']
      .some((domain) => hostIs(host, domain))
  ) {
    return 'https://www.tiktok.com/';
  }
  if (hostIs(host, 'ssstik.io')) return 'https://ssstik.io/id';
  return 'https://www.instagram.com/';
}

export function makeDeliveryUrl(request, item, platform) {
  const mediaUrl = parseHttpUrl(item?.url);
  if (!mediaUrl || !isAllowedMediaUrl(mediaUrl.toString())) {
    return item;
  }

  const deliveryUrl = new URL(request.url);
  deliveryUrl.search = '';
  deliveryUrl.searchParams.set('mode', 'stream');
  deliveryUrl.searchParams.set('url', mediaUrl.toString());
  deliveryUrl.searchParams.set('type', item.type || 'video');
  deliveryUrl.searchParams.set('format', item.format || 'mp4');
  deliveryUrl.searchParams.set('platform', platform || 'media');

  return {
    ...item,
    provider_url: mediaUrl.toString(),
    url: deliveryUrl.toString(),
    delivery: 'snyderapi-relay'
  };
}

async function fetchMediaWithSafeRedirects(initialUrl, request) {
  const range = request.headers.get('range');
  const ifRange = request.headers.get('if-range');
  let currentUrl = initialUrl;

  try {
    for (let hop = 0; hop <= 3; hop += 1) {
      const parsed = parseHttpUrl(currentUrl);
      if (!parsed || !isAllowedMediaUrl(parsed.toString())) {
        return { error: 'redirect_host_blocked' };
      }

      const referer = getMediaReferer(parsed.hostname);
      const headers = {
        'User-Agent': CHROME_UA,
        Accept: '*/*',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
        Referer: referer,
        Origin: new URL(referer).origin
      };
      if (range) headers.Range = range;
      if (ifRange) headers['If-Range'] = ifRange;

      const upstream = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers,
        signal: AbortSignal.timeout(12000)
      });

      if ([301, 302, 303, 307, 308].includes(upstream.status)) {
        const location = upstream.headers.get('location');
        await upstream.body?.cancel();
        if (!location || hop === 3) return { error: 'redirect_limit' };

        let nextUrl;
        try {
          nextUrl = new URL(location, currentUrl);
        } catch {
          return { error: 'invalid_redirect' };
        }

        if (!isAllowedMediaUrl(nextUrl.toString())) {
          return { error: 'redirect_host_blocked' };
        }

        currentUrl = nextUrl.toString();
        continue;
      }

      return { response: upstream };
    }

    return { error: 'redirect_limit' };
  } catch (error) {
    return {
      error: error?.name === 'AbortError' || error?.name === 'TimeoutError'
        ? 'upstream_timeout'
        : 'upstream_network'
    };
  }
}

export async function streamMedia(request, params) {
  const target = parseHttpUrl(String(params.url || '').trim());
  if (!target || !isAllowedMediaUrl(target.toString())) {
    return errorResponse('URL media tidak diizinkan. Relay hanya menerima HTTPS dari CDN TikTok, SSSTik, dan Instagram yang didukung.', 400);
  }

  const fetched = await fetchMediaWithSafeRedirects(target.toString(), request);
  if (!fetched.response) {
    const message = fetched.error === 'redirect_host_blocked'
      ? 'CDN mengarahkan media ke host yang tidak diizinkan.'
      : fetched.error === 'upstream_timeout'
        ? 'CDN terlalu lama merespons. Coba ulangi downloader untuk mendapatkan URL baru.'
        : 'Tidak dapat menghubungi CDN media. Coba ulangi downloader.';
    return errorResponse(message, 502, { delivery: 'snyderapi-relay', reason: fetched.error });
  }

  const upstream = fetched.response;
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return errorResponse(
      upstream.status === 403 || upstream.status === 401
        ? 'CDN menolak akses ke file media. Link mungkin kedaluwarsa atau akses dibatasi oleh platform; jalankan downloader lagi.'
        : 'CDN gagal mengirim file media.',
      502,
      { delivery: 'snyderapi-relay', upstream_status: upstream.status }
    );
  }

  const contentType = upstream.headers.get('content-type') || '';
  if (/text\/html|text\/plain|application\/json/i.test(contentType)) {
    await upstream.body?.cancel();
    return errorResponse('CDN mengembalikan halaman error, bukan file media. Coba ambil link baru.', 502, {
      delivery: 'snyderapi-relay',
      upstream_status: upstream.status
    });
  }

  const declaredLength = Number(upstream.headers.get('content-length') || 0);
  const maxBytes = 250 * 1024 * 1024;
  if (declaredLength > maxBytes) {
    await upstream.body?.cancel();
    return errorResponse('Ukuran media melebihi batas relay 250 MB.', 413, { delivery: 'snyderapi-relay' });
  }

  const format = String(params.format || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  const fallbackType = params.type === 'audio'
    ? 'audio/mpeg'
    : params.type === 'image'
      ? 'image/jpeg'
      : 'video/mp4';
  const headers = new Headers({
    ...CORS_HEADERS,
    'Content-Type': contentType && !/text\/html|text\/plain|application\/json/i.test(contentType) ? contentType : fallbackType,
    'Content-Disposition': `attachment; filename="snyder-media.${format || 'mp4'}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes'
  });

  for (const name of ['content-length', 'content-range', 'etag', 'last-modified']) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  return new Response(upstream.body, { status: upstream.status, headers });
}

export function createDownloadResponse(request, result, platform, sourceUrl, resolvedUrl, serviceName) {
  const deliveredResult = {
    ...result,
    downloads: result.downloads.map((item) => makeDeliveryUrl(request, item, platform))
  };

  return jsonResponse({
    status: true,
    service: serviceName,
    source_url: sourceUrl,
    resolved_url: resolvedUrl,
    ...deliveredResult
  });
}

export function validateDownloaderParams(params, allowedTypes) {
  const rawUrl = String(params.url || '').trim();
  const requestedType = String(params.type || 'auto').trim().toLowerCase();

  if (!rawUrl) {
    return { error: errorResponse('Parameter "url" wajib diisi dengan tautan media publik yang valid.', 400) };
  }
  if (rawUrl.length > 2048) {
    return { error: errorResponse('URL terlalu panjang. Maksimal 2048 karakter.', 400) };
  }
  if (!isValidHttpUrl(rawUrl)) {
    return { error: errorResponse('Format URL tidak valid. Gunakan URL http:// atau https:// tanpa userinfo.', 400) };
  }
  if (!allowedTypes.includes(requestedType)) {
    return { error: errorResponse(`Parameter "type" harus salah satu dari: ${allowedTypes.join(', ')}.`, 400) };
  }

  return { rawUrl, requestedType };
}
