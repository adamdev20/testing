import { parse } from 'node-html-parser';
import { errorResponse, getParams, jsonResponse, optionsResponse } from '../../_utils.js';

export const DONGHIVE_CONFIG = {
  baseUrl: 'https://donghive.vip',
  includeSourceUrl: true,
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36 Edg/136.0.0.0'
};

function createHttpError(status = 500, message = 'Terjadi kesalahan saat mengambil data Donghive') {
  const err = new Error(message);
  err.status = status;
  return err;
}

function base64ToUtf8(b64) {
  const normalized = String(b64 || '')
    .trim()
    .replace(/ /g, '+')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function utf8ToBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function normalizeStreamUrl(rawUrl = '') {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned || cleaned === 'about:blank') return '';
  if (cleaned.startsWith('//')) return `https:${cleaned}`;
  return cleaned;
}

function generateSrcFromIframeTag(html = '') {
  const iframeMatch = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return normalizeStreamUrl(iframeMatch?.[1] || '');
}

function decodeMirrorOption(rawValue = '') {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('//')) {
    return normalizeStreamUrl(trimmed);
  }

  try {
    const decoded = base64ToUtf8(trimmed).trim();
    if (decoded.includes('<iframe')) {
      return generateSrcFromIframeTag(decoded);
    }
    if (decoded.startsWith('http://') || decoded.startsWith('https://') || decoded.startsWith('//')) {
      return normalizeStreamUrl(decoded);
    }
  } catch {
    return '';
  }

  return '';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getHTML(baseUrl, pathname, ref, stripHeavyTags = false) {
  const url = pathname.startsWith('http') ? new URL(pathname) : new URL(pathname, baseUrl);
  const headers = {
    'User-Agent': DONGHIVE_CONFIG.userAgent,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
  };

  if (ref) {
    headers.Referer = ref.startsWith('http') ? ref : new URL(ref, baseUrl).toString();
  }

  const response = await fetchWithTimeout(url.toString(), { headers, redirect: 'follow' });

  if (!response.ok) {
    throw createHttpError(
      response.status > 399 ? response.status : 404,
      `Gagal mengambil halaman Donghive (HTTP ${response.status})`
    );
  }

  let html = await response.text();
  if (!html.trim()) {
    throw createHttpError(404, 'Konten halaman Donghive kosong');
  }

  if (stripHeavyTags) {
    html = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '');
  }

  return {
    html,
    finalUrl: response.url || url.toString()
  };
}

const mainParser = {
  Text(el, regexp) {
    const text = el?.text;
    if (regexp && text) {
      const match = text.match(regexp);
      if (match) return match[1]?.trim() || '';
    }
    return text?.trim() || '';
  },

  Id(el) {
    const url = el?.getAttribute('href');
    if (url) {
      const cleanUrl = url.split('?')[0].split('#')[0];
      const arr = cleanUrl.split('/').filter(Boolean);
      return arr[arr.length - 1] || '';
    }
    return '';
  },

Src(el) {
  const raw = ['data-lazy-src', 'data-src', 'data-original', 'src']
    .map((a) => el?.getAttribute(a))
    .find((v) => v && !v.startsWith('data:'))
    || el?.getAttribute('srcset')?.trim().split(/\s+/)[0]
    || '';
  const url = normalizeStreamUrl(raw);
  return url.startsWith('/') ? new URL(url, DONGHIVE_CONFIG.baseUrl).toString() : url;
},

  Num(el, regexp) {
    const text = el?.text;
    if (regexp && text) {
      const match = text.match(regexp);
      if (match) return Number(match[1]?.trim()) || null;
    }
    return Number(text?.replace(/,/g, '').trim()) || null;
  },

  Attr(el, attribute) {
    return el?.getAttribute(attribute) || '';
  },

  DonghiveSrc(el, targetBaseUrl) {
    if (!DONGHIVE_CONFIG.includeSourceUrl) return undefined;
    const text = el?.getAttribute('href');
    if (!text) return '';
    try {
      const origin = targetBaseUrl || DONGHIVE_CONFIG.baseUrl;
      return origin ? new URL(text, origin).toString() : text;
    } catch {
      return text;
    }
  }
};

const { Text, Attr, Id, Num, Src, DonghiveSrc } = mainParser;
const { baseUrl } = DONGHIVE_CONFIG;

const extraParser = {
  parseDonghuaCard(el) {
    const anchor = el.querySelector('.bsx a') || el.querySelector('a');
    const title =
      Text(el.querySelector('.tt')) ||
      Attr(anchor, 'title') ||
      Text(el.querySelector('h2'));
    const rawEp = Text(el.querySelector('.epx'));
    const epMatch = rawEp.match(/(\d+(?:\.\d+)?)/);
    const sourceUrl = DonghiveSrc(anchor, baseUrl);

    return {
      title: title.replace(/\s+Episode\s+\d+.*$/i, '').trim(),
      poster: Src(el.querySelector('img')),
      episodes: epMatch ? epMatch[1] : rawEp,
      animeId: Id(anchor),
      status: Text(el.querySelector('.status')),
      type: Text(el.querySelector('.typez')),
      donghiveUrl: sourceUrl,
      sourceUrl
    };
  },

  parseTextCard(el) {
    const sourceUrl = DonghiveSrc(el, baseUrl);
    return {
      title: Text(el),
      id: Id(el),
      donghiveUrl: sourceUrl,
      sourceUrl
    };
  },

  parseTextGenreList(elems = []) {
    return elems.map((el) => {
      const { id, title, donghiveUrl, sourceUrl } = extraParser.parseTextCard(el);
      return {
        title,
        genreId: id,
        donghiveUrl,
        sourceUrl
      };
    });
  },

  parseSpeMap(document) {
    const map = {};
    const spans = document.querySelectorAll('.spe span');
    spans.forEach((span) => {
      const labelEl = span.querySelector('b');
      if (!labelEl) return;
      const key = Text(labelEl).replace(/:/g, '').trim().toLowerCase();
      const fullText = Text(span);
      const val = fullText.replace(Text(labelEl), '').replace(/^:\s*/, '').trim();
      if (key) map[key] = val;
    });
    return map;
  }
};

export const donghiveScraper = {
  async scrapeDOM(pathname, ref, stripHeavyTags = false) {
    const { html, finalUrl } = await getHTML(baseUrl, pathname, ref, stripHeavyTags);
    const doc = parse(html, { parseNoneClosedTags: true });
    doc._finalUrl = finalUrl;
    return doc;
  }
};

export const donghiveParser = {
  parseHome(document) {
    const sections = document.querySelectorAll('.bixbox');
    const cardGroups = sections
      .map((sec) => sec.querySelectorAll('.listupd .bs'))
      .filter((items) => items.length > 0);

    const ongoingElems = cardGroups[0] || [];
    const completedElems = cardGroups[1] || [];

    return {
      ongoing: {
        donghiveUrl: `${baseUrl}/anime/?status=ongoing&order=update`,
        sourceUrl: `${baseUrl}/anime/?status=ongoing&order=update`,
        animeList: ongoingElems.map((el) => extraParser.parseDonghuaCard(el))
      },
      completed: {
        donghiveUrl: `${baseUrl}/anime/?status=completed&order=update`,
        sourceUrl: `${baseUrl}/anime/?status=completed&order=update`,
        animeList: completedElems.map((el) => extraParser.parseDonghuaCard(el))
      }
    };
  },

  parseSchedules(document) {
    const dayBoxes = document.querySelectorAll('.bixbox.schedulepage, .sch_list');
    const scheduleList = dayBoxes
      .map((box) => {
        const title =
          Text(box.querySelector('.releases h3')) ||
          Text(box.querySelector('.releases h2')) ||
          Text(box.querySelector('h3')) ||
          Text(box.querySelector('h2'));
        const itemElems = box.querySelectorAll('.listupd .bs');
        const animeList = itemElems.map((el) => {
          const anchor = el.querySelector('.bsx a') || el.querySelector('a');
          const sourceUrl = DonghiveSrc(anchor, baseUrl);
          return {
            title: Text(el.querySelector('.tt')) || Attr(anchor, 'title'),
            animeId: Id(anchor),
            poster: Src(el.querySelector('img')),
            episodes: Text(el.querySelector('.sb')) || Text(el.querySelector('.epx')),
            releaseTime: Text(el.querySelector('.epx')),
            donghiveUrl: sourceUrl,
            sourceUrl
          };
        });

        return { title, animeList };
      })
      .filter((day) => day.title && day.animeList.length > 0);

    if (scheduleList.length === 0) {
      throw createHttpError(404, 'Jadwal rilis donghua tidak ditemukan');
    }

    return scheduleList;
  },

  parseOngoingDonghuas(document) {
    const items = document.querySelectorAll('.listupd .bs');
    const animeList = items.map((el) => extraParser.parseDonghuaCard(el));

    if (animeList.length === 0) {
      throw createHttpError(404, 'Daftar donghua ongoing tidak ditemukan');
    }

    return animeList;
  },

  parseCompletedDonghuas(document) {
    const items = document.querySelectorAll('.listupd .bs');
    const animeList = items.map((el) => ({
      ...extraParser.parseDonghuaCard(el),
      score: Text(el.querySelector('.numscore'))
    }));

    if (animeList.length === 0) {
      throw createHttpError(404, 'Daftar donghua completed tidak ditemukan');
    }

    return animeList;
  },

  parseSearchedDonghuas(document) {
    const items = document.querySelectorAll('.listupd .bs');
    const animeList = items.map((el) => ({
      ...extraParser.parseDonghuaCard(el),
      score: Text(el.querySelector('.numscore')),
      genreList: []
    }));

    if (animeList.length === 0) {
      throw createHttpError(404, 'Donghua yang dicari tidak ditemukan');
    }

    return animeList;
  },

  parseDonghuaDetails(document) {
    const title = Text(document.querySelector('h1.entry-title'));
    if (!title) {
      throw createHttpError(404, 'Detail donghua tidak ditemukan');
    }

    const spe = extraParser.parseSpeMap(document);
    const paragraphElems = document.querySelectorAll(
      '.entry-content[itemprop="description"] p, .synp .entry-content p'
    );
    const synopsis = {
      paragraphList: paragraphElems.map((el) => el.text.trim()).filter(Boolean)
    };

    const genreElems = document.querySelectorAll('.genxed a');
    const genreList = extraParser.parseTextGenreList(genreElems);

    const epElems = document.querySelectorAll('.eplister ul li');
    const episodeList = epElems
      .map((li) => {
        const anchor = li.querySelector('a');
        if (!anchor) return null;
        const epNum = Text(li.querySelector('.epl-num'));
        const epSubTitle = Text(li.querySelector('.epl-title'));
        const releaseDate = Text(li.querySelector('.epl-date'));
        const sourceUrl = DonghiveSrc(anchor, baseUrl);

        return {
          title: epNum || epSubTitle || '0',
          episodeTitle: epSubTitle,
          releaseDate,
          episodeId: Id(anchor),
          donghiveUrl: sourceUrl,
          sourceUrl
        };
      })
      .filter(Boolean);

    const recElems = document.querySelectorAll('.bixbox .listupd .bs');
    const recommendedAnimeList = recElems.map((el) => {
      const anchor = el.querySelector('.bsx a') || el.querySelector('a');
      const sourceUrl = DonghiveSrc(anchor, baseUrl);
      return {
        title: Text(el.querySelector('.tt')) || Attr(anchor, 'title'),
        animeId: Id(anchor),
        poster: Src(el.querySelector('img')),
        donghiveUrl: sourceUrl,
        sourceUrl
      };
    });

    const rawRating = Text(document.querySelector('.rating strong'), /Rating\s*([\d.]+)/i);

    return {
      title,
      japanese: Text(document.querySelector('.alter')),
      score: rawRating || Text(document.querySelector('.numscore')),
      producers: spe.network || '',
      type: spe.type || 'Donghua',
      status: spe.status || '',
      episodes: spe.episodes || String(episodeList.length || ''),
      duration: spe.duration || '',
      aired: spe.released || '',
      studios: spe.studio || '',
      poster: Src(document.querySelector('.thumb img')),
      synopsis,
      batch: null,
      genreList,
      episodeList,
      recommendedAnimeList
    };
  },

  parseEpisodeDetails(document) {
    const title = Text(document.querySelector('h1.entry-title'));
    if (!title) {
      throw createHttpError(404, 'Detail episode donghua tidak ditemukan');
    }

    const navAnchors = document.querySelectorAll('.naveps .nvs a');
    let prevEpisode = null;
    let nextEpisode = null;

    navAnchors.forEach((a) => {
      const rel = Attr(a, 'rel').toLowerCase();
      const label = Text(a).toLowerCase();
      const sourceUrl = DonghiveSrc(a, baseUrl);
      const obj = {
        episodeId: Id(a),
        donghiveUrl: sourceUrl,
        sourceUrl
      };

      if (rel === 'prev' || label.includes('prev')) {
        prevEpisode = { ...obj, title: 'Prev' };
      } else if (rel === 'next' || label.includes('next')) {
        nextEpisode = { ...obj, title: 'Next' };
      }
    });

    const seriesAnchor =
      document.querySelector('.naveps .nvsc a') ||
      document.querySelector('.single-info .infox h2 a');
    const animeId = Id(seriesAnchor);

    const mirrorOptions = document.querySelectorAll('select.mirror option');
    const serverList = mirrorOptions
      .map((opt) => {
        const rawVal = Attr(opt, 'value');
        const label = Text(opt);
        if (!rawVal || !label) return null;

        const embedUrl = decodeMirrorOption(rawVal);
        if (!embedUrl) return null;

        const serverId = utf8ToBase64Url(
          JSON.stringify({
            url: embedUrl,
            title: label
          })
        );

        return {
          title: label,
          serverId
        };
      })
      .filter(Boolean);

    const server = {
      title: 'Server',
      qualityList:
        serverList.length > 0
          ? [
              {
                title: 'Default',
                serverList
              }
            ]
          : []
    };

    const iframeSrc = Src(document.querySelector('#pembed iframe, .player-embed iframe'));
    const firstMirrorUrl = serverList[0]
      ? JSON.parse(base64ToUtf8(serverList[0].serverId)).url
      : '';
    const defaultStreamingUrl = iframeSrc || firstMirrorUrl || '';

    const downloadBlocks = document.querySelectorAll('.soraddlx .soraurlx');
    const download = {
      title: 'Download',
      qualityList: downloadBlocks.map((block) => ({
        title: Text(block.querySelector('strong')),
        size: '',
        urlList: block.querySelectorAll('a').map((a) => ({
          title: Text(a),
          url: Attr(a, 'href')
        }))
      }))
    };

    const spe = extraParser.parseSpeMap(document);
    const genreList = extraParser.parseTextGenreList(
      document.querySelectorAll('.single-info .genxed a')
    );

    const sideEpAnchors = document.querySelectorAll('#singlepisode .episodelist ul li a');
    const episodeList = sideEpAnchors.map((a) => {
      const epText = Text(a.querySelector('.playinfo h4')) || Text(a);
      const match = epText.match(/Episode\s+(\d+(?:\.\d+)?)/i);
      const sourceUrl = DonghiveSrc(a, baseUrl);
      return {
        title: match ? match[1] : epText,
        episodeId: Id(a),
        donghiveUrl: sourceUrl,
        sourceUrl
      };
    });

    const releaseTime = (
      Text(document.querySelector('.updated')) ||
      Text(document.querySelector('.year'))
    ).toUpperCase();

    return {
      title,
      animeId,
      releaseTime,
      defaultStreamingUrl,
      hasPrevEpisode: Boolean(prevEpisode),
      prevEpisode,
      hasNextEpisode: Boolean(nextEpisode),
      nextEpisode,
      server,
      download,
      info: {
        credit: spe.fansub || spe.posted || '',
        encoder: spe.studio || '',
        duration: spe.duration || '',
        type: spe.type || 'Donghua',
        genreList,
        episodeList
      }
    };
  },

  parseServerDetails(serverId) {
    let payload;
    try {
      payload = JSON.parse(base64ToUtf8(serverId));
    } catch {
      throw createHttpError(400, 'Parameter id/serverId tidak valid');
    }

    const url = normalizeStreamUrl(payload?.url || '');
    if (!url) {
      throw createHttpError(404, 'URL server video tidak ditemukan');
    }

    return { url };
  },

  parsePagination(document, currentPage = 1) {
    const paginationEl = document.querySelector('.pagination');
    if (paginationEl) {
      const cur = Num(paginationEl.querySelector('.page-numbers.current')) || currentPage;
      const prevEl = paginationEl.querySelector('.page-numbers.prev');
      const nextEl = paginationEl.querySelector('.page-numbers.next');
      const nums = paginationEl
        .querySelectorAll('.page-numbers')
        .map((el) => Num(el))
        .filter(Boolean);
      const totalPages = nums.length > 0 ? Math.max(...nums) : cur;

      return {
        currentPage: cur,
        prevPage: prevEl ? Math.max(1, cur - 1) : null,
        hasPrevPage: Boolean(prevEl),
        nextPage: nextEl ? cur + 1 : null,
        hasNextPage: Boolean(nextEl),
        totalPages
      };
    }

    const hpageEl = document.querySelector('.hpage');
    if (hpageEl) {
      const prevBtn = hpageEl.querySelector('a.l');
      const nextBtn = hpageEl.querySelector('a.r');
      return {
        currentPage,
        prevPage: prevBtn ? Math.max(1, currentPage - 1) : null,
        hasPrevPage: Boolean(prevBtn),
        nextPage: nextBtn ? currentPage + 1 : null,
        hasNextPage: Boolean(nextBtn),
        totalPages: null
      };
    }

    return null;
  }
};

export function parsePageParam(rawPage) {
  if (rawPage === undefined || rawPage === null || rawPage === '') return 1;
  const page = Number.parseInt(String(rawPage), 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function createDonghuaHandlers(executor, { allowPost = false } = {}) {
  const handle = async ({ request }) => {
    try {
      const params = await getParams(request);
      const result = await executor(params);
      return jsonResponse({
        status: true,
        source: 'donghive',
        ...result
      });
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      return errorResponse(error?.message || 'Gagal memproses permintaan donghua', status);
    }
  };

  const handlers = {
    onRequestOptions: () => optionsResponse(),
    onRequestGet: handle
  };

  if (allowPost) {
    handlers.onRequestPost = handle;
  }

  return handlers;
}
