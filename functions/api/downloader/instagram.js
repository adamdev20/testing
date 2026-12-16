import { CHROME_UA, decodeHtml, isInstagramUrl } from './_shared.js';
import { cobaltProvider, createDownloaderHandlers, requestJson, validMediaUrl } from './_engine.js';

const EASYDOWN_ENDPOINT = 'https://api.easydown.org/api/v1/platforms/instagram/parse';

function mediaItem(item, type, index) {
  const url = validMediaUrl(item?.url || item?.downloadUrl || item?.src);
  if (!url) return null;
  const mime = String(item?.mimeType || item?.mime_type || '').toLowerCase();
  const format = mime.includes('/')
    ? mime.split('/')[1].split(';')[0]
    : type === 'image' ? 'jpg' : type === 'audio' ? 'mp3' : 'mp4';
  return {
    quality: item?.quality || `${type === 'image' ? 'Photo' : type === 'audio' ? 'Audio' : 'Video'} ${index + 1}`,
    type,
    format: format === 'jpeg' ? 'jpg' : format,
    url
  };
}

export function normalizeEasyDown(payload) {
  const data = payload?.data;
  const media = data?.media || data;
  if (!media || typeof media !== 'object') return null;

  const downloads = [];
  for (const [key, type] of [['videos', 'video'], ['images', 'image'], ['audios', 'audio']]) {
    const items = Array.isArray(media[key]) ? media[key] : [];
    items.forEach((item, index) => {
      const normalized = mediaItem(item, type, index);
      if (normalized && !downloads.some((entry) => entry.url === normalized.url)) downloads.push(normalized);
    });
  }

  if (!downloads.length) return null;
  const user = data?.platformData?.user || {};
  const username = user.username || user.user_name || user.full_name || null;

  return {
    platform: 'instagram',
    title: media.title || data?.platformData?.caption?.text || 'Instagram Media',
    author: username ? { name: user.full_name || username, username: `@${username.replace(/^@/, '')}` } : null,
    thumbnail: validMediaUrl(media.thumbnail || media.cover),
    duration: Number.isFinite(Number(media.duration)) ? Number(media.duration) : null,
    downloads,
    ...(data?.platformData?.code ? { shortcode: data.platformData.code } : {})
  };
}

const easydownProvider = {
  name: 'easydown',
  maxAttempts: 2,
  enabled: (env) => Boolean(String(env?.EASYDOWN_API_TOKEN || '').trim()),
  async run({ url, env }) {
    const { response, payload, reason } = await requestJson(
      EASYDOWN_ENDPOINT,
      {
        method: 'POST',
        headers: {
          'User-Agent': CHROME_UA,
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${String(env.EASYDOWN_API_TOKEN).trim()}`
        },
        body: JSON.stringify({ url })
      },
      18000
    );

    if (reason) return { result: null, reason: `easydown_${reason}`, retryable: true };

    if (!response.ok) {
      const msg = payload?.message || payload?.msg || payload?.error || `easydown_http_${response.status}`;
      if (response.status === 429) return { result: null, reason: 'easydown_rate_limited', retryable: true, retryAfterMs: 1500 };
      // 401/403 = token salah/habis kuota: jangan di-retry, langsung ke provider berikutnya.
      const permanent = [400, 401, 403, 404, 422].includes(response.status);
      return { result: null, reason: String(msg), permanent, retryable: !permanent };
    }

    const result = normalizeEasyDown(payload);
    return result ? { result } : { result: null, reason: payload?.msg || 'easydown_no_downloadable_media', retryable: false };
  }
};

/* Fallback tanpa API key: halaman embed publik Instagram (best-effort).
 * Hanya untuk post/reel publik; bisa berubah sewaktu-waktu oleh Instagram. */
function unescapeUrl(value) {
  return value
    .replace(/\\+u0026/gi, '&')
    .replace(/\\+\//g, '/')
    .replace(/\\+/g, '');
}

export function parseEmbedHtml(html) {
  const downloads = [];
  const imageMatch = html.match(/class="EmbeddedMediaImage"[^>]*\ssrc="([^"]+)"/i);
  const image = imageMatch ? validMediaUrl(decodeHtml(imageMatch[1])) : null;

  const idx = html.indexOf('video_url');
  if (idx !== -1) {
    const chunk = html.slice(idx, idx + 4000);
    const match = chunk.match(/https:[^"]*?(?=\\*")/);
    const videoUrl = match ? validMediaUrl(unescapeUrl(match[0])) : null;
    if (videoUrl) downloads.push({ quality: 'Video', type: 'video', format: 'mp4', url: videoUrl });
  }

  if (!downloads.length && image) {
    downloads.push({ quality: 'Image', type: 'image', format: 'jpg', url: image });
  }
  if (!downloads.length) return null;

  const user = html.match(/class="UsernameText"[^>]*>([^<]+)</i);
  const username = user ? decodeHtml(user[1]).trim() : null;
  return {
    platform: 'instagram',
    title: 'Instagram Media',
    author: username ? { name: username, username: `@${username}` } : null,
    thumbnail: image,
    downloads
  };
}

const embedProvider = {
  name: 'instagram-embed',
  maxAttempts: 1,
  enabled: () => true,
  async run({ url }) {
    const code = String(url).match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/)?.[1];
    if (!code) return { result: null, reason: 'embed_no_shortcode', permanent: true };

    let response;
    try {
      response = await fetch(`https://www.instagram.com/p/${code}/embed/captioned/`, {
        headers: { 'User-Agent': CHROME_UA, 'Accept-Language': 'en-US,en;q=0.9' },
        signal: AbortSignal.timeout(10000)
      });
    } catch {
      return { result: null, reason: 'embed_unreachable', retryable: false };
    }
    if (!response.ok) return { result: null, reason: `embed_http_${response.status}`, retryable: false };

    const result = parseEmbedHtml(await response.text());
    return result ? { result: { ...result, shortcode: code } } : { result: null, reason: 'embed_no_media', retryable: false };
  }
};

const handlers = createDownloaderHandlers({
  platform: 'instagram',
  serviceLabel: 'Instagram Downloader (multi-provider)',
  allowedTypes: ['auto', 'video', 'image'],
  isPlatformUrl: isInstagramUrl,
  wrongPlatformMessage: 'Endpoint ini khusus URL Instagram. Gunakan /api/downloader/tiktok untuk TikTok.',
  // Urutan = prioritas: Cobalt self-hosted → EasyDown (token) → embed publik.
  providers: [cobaltProvider('instagram'), easydownProvider, embedProvider]
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
export const onRequestPost = handlers.onRequestPost;
