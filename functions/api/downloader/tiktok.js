import { CHROME_UA, isTikTokUrl } from './_shared.js';
import { cobaltProvider, createDownloaderHandlers, requestJson, validMediaUrl } from './_engine.js';

const TIKWM_API = 'https://www.tikwm.com/api/';
const TIKWM_PERMANENT = /(parsing is failed|private|removed|deleted|not exist|unavailable)/i;

export function normalizeTikWM(data, requestedType) {
  if (!data || typeof data !== 'object') return null;
  const downloads = [];
  const add = (value, quality, type, format) => {
    const url = validMediaUrl(value);
    if (!url || (requestedType !== 'auto' && requestedType !== type)) return;
    if (downloads.some((item) => item.url === url)) return;
    downloads.push({ quality, type, format, url });
  };

  // TikWM bisa mengembalikan slideshow, video biasa, dan audio asli.
  if (Array.isArray(data.images)) {
    data.images.forEach((image, index) => {
      const url = typeof image === 'string' ? image : image?.url || image?.src;
      add(url, `Image ${index + 1}`, 'image', 'jpg');
    });
  }

  add(data.hdplay, 'HD Video', 'video', 'mp4');
  add(data.play, 'Video', 'video', 'mp4');
  add(data.wmplay, 'Watermarked Video', 'video', 'mp4');
  add(data.music || data.music_info?.play, 'Original Audio', 'audio', 'mp3');

  if (!downloads.length) return null;
  const author = data.author || {};
  return {
    platform: 'tiktok',
    media_type: downloads.some((item) => item.type === 'image')
      ? 'slideshow'
      : requestedType === 'audio' ? 'audio' : 'video',
    title: data.title || 'TikTok Media',
    author: {
      name: author.nickname || 'Unknown',
      username: author.unique_id ? `@${author.unique_id}` : null,
      avatar: validMediaUrl(author.avatar)
    },
    thumbnail: validMediaUrl(data.cover || data.origin_cover),
    duration: Number.isFinite(Number(data.duration)) ? Number(data.duration) : null,
    stats: {
      plays: data.play_count ?? null,
      likes: data.digg_count ?? null,
      comments: data.comment_count ?? null,
      shares: data.share_count ?? null
    },
    downloads
  };
}

const tikwmProvider = {
  name: 'tikwm',
  maxAttempts: 3, // akses gratis TikWM dibatasi 1 req/detik → retry setelah jeda
  enabled: () => true,
  async run({ url, rawUrl, requestedType }) {
    let last = { result: null, reason: 'tikwm_no_media' };

    for (const target of new Set([url, rawUrl])) {
      const { response, payload, reason } = await requestJson(
        TIKWM_API,
        {
          method: 'POST',
          headers: {
            'User-Agent': CHROME_UA,
            Accept: 'application/json, text/plain, */*',
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            Referer: 'https://www.tikwm.com/',
            Origin: 'https://www.tikwm.com'
          },
          body: new URLSearchParams({ url: target, count: '12', cursor: '0', web: '1', hd: '1' }).toString()
        },
        12000
      );

      if (reason) {
        last = { result: null, reason: `tikwm_${reason}`, retryable: true };
        continue;
      }

      const msg = String(payload?.msg || '');
      if (/limit/i.test(msg)) {
        return { result: null, reason: 'tikwm_rate_limited', retryable: true, retryAfterMs: 1200 };
      }

      if (response.ok && payload?.code === 0 && payload?.data) {
        const result = normalizeTikWM(payload.data, requestedType);
        if (result) return { result };
        return { result: null, reason: 'requested_type_not_available', permanent: true };
      }

      last = {
        result: null,
        reason: msg || `tikwm_http_${response.status}`,
        permanent: TIKWM_PERMANENT.test(msg),
        retryable: response.status >= 500 || response.status === 429
      };
    }

    return last;
  }
};

const handlers = createDownloaderHandlers({
  platform: 'tiktok',
  serviceLabel: 'TikTok Downloader (multi-provider)',
  allowedTypes: ['auto', 'video', 'audio'],
  isPlatformUrl: isTikTokUrl,
  wrongPlatformMessage: 'Endpoint ini khusus URL TikTok. Gunakan /api/downloader/instagram untuk Instagram.',
  // Urutan = prioritas. Cobalt (self-hosted) hanya aktif jika COBALT_API_URL diisi.
  providers: [tikwmProvider, cobaltProvider('tiktok')]
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
export const onRequestPost = handlers.onRequestPost;
