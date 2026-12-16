import { parse } from 'node-html-parser';
import { errorResponse, getParams, jsonResponse, optionsResponse } from '../../_utils.js';

export const OTAKUDESU_CONFIG = {
  baseUrl: 'https://otakudesu.show',
  includeSourceUrl: true,
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36 Edg/136.0.0.0'
};

const DEFAULT_VIDEO_ACTION = '2a3505c93b0035d3f455df82bf976b84';
const DEFAULT_NONCE_ACTION = 'aa1208d27f29ca340c92c66d1926f13f';

function createHttpError(status = 500, message = 'Terjadi kesalahan saat mengambil data Otakudesu') {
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

function generateSrcFromIframeTag(html = '') {
  const iframeMatch = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return iframeMatch?.[1] || 'No iframe found';
}

function extractAjaxActions(document) {
  const scriptSource = document
    .querySelectorAll('script')
    .map((el) => el.rawText || el.text || '')
    .join('\n');

  const hexMatches = [
    ...new Set([...scriptSource.matchAll(/["']([a-f0-9]{32})["']/gi)].map((m) => m[1]))
  ];

  return {
    videoAction: hexMatches[0] || DEFAULT_VIDEO_ACTION,
    nonceAction: hexMatches[1] || DEFAULT_NONCE_ACTION
  };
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
    'User-Agent': OTAKUDESU_CONFIG.userAgent,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
  };

  if (ref) {
    headers.Referer = ref.startsWith('http') ? ref : new URL(ref, baseUrl).toString();
  }

  const response = await fetchWithTimeout(url.toString(), { headers, redirect: 'follow' });

  if (!response.ok) {
    throw createHttpError(
      response.status > 399 ? response.status : 404,
      `Gagal mengambil halaman Otakudesu (HTTP ${response.status})`
    );
  }

  let html = await response.text();
  if (!html.trim()) {
    throw createHttpError(404, 'Konten halaman Otakudesu kosong');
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
      const arr = url.split('/').filter(Boolean);
      return arr[arr.length - 1] || '';
    }
    return '';
  },

  Src(el) {
    return el?.getAttribute('data-src') || el?.getAttribute('src') || '';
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

  AnimeSrc(el, baseUrl) {
    if (!OTAKUDESU_CONFIG.includeSourceUrl) return undefined;
    const text = el?.getAttribute('href');
    if (!text) return '';
    try {
      return baseUrl ? new URL(text, baseUrl).toString() : text;
    } catch {
      return text;
    }
  }
};

const { Text, Attr, Id, Num, Src, AnimeSrc } = mainParser;
const { baseUrl } = OTAKUDESU_CONFIG;

function getActiveOrigin(referer) {
  try {
    if (referer && referer.startsWith('http')) {
      return new URL(referer).origin;
    }
  } catch {}
  return baseUrl;
}

const extraParser = {
  parseOngoingCard(el) {
    return {
      title: Text(el.querySelector('h2.jdlflm')),
      poster: Src(el.querySelector('.thumbz img')),
      episodes: Text(el.querySelector('.epz'), /Episode (\S+)/),
      animeId: Id(el.querySelector('.thumb a')),
      latestReleaseDate: Text(el.querySelector('.newnime')),
      releaseDay: Text(el.querySelector('.epztipe')),
      otakudesuUrl: AnimeSrc(el.querySelector('.thumb a'))
    };
  },

  parseCompletedCard(el) {
    return {
      title: Text(el.querySelector('h2.jdlflm')),
      poster: Src(el.querySelector('.thumbz img')),
      episodes: Text(el.querySelector('.epz'), /(\S+) Episode/),
      animeId: Id(el.querySelector('.thumb a')),
      score: Text(el.querySelector('.epztipe')),
      lastReleaseDate: Text(el.querySelector('.newnime')),
      otakudesuUrl: AnimeSrc(el.querySelector('.thumb a'))
    };
  },

  parseTextCard(el) {
    return {
      title: Text(el),
      id: Id(el),
      otakudesuUrl: AnimeSrc(el, baseUrl)
    };
  },

  parseInfo(elems) {
    return (index) => Text(elems[index]?.nextSibling, /:\s*(.+)/);
  },

  parseTextGenreList(elems = []) {
    return elems.map((el) => {
      const { id, title, otakudesuUrl } = extraParser.parseTextCard(el);
      return {
        title,
        genreId: id,
        otakudesuUrl
      };
    });
  },

  parseTextEpisodeList(elems = []) {
    return elems.map((el) => {
      const { id, title, otakudesuUrl } = extraParser.parseTextCard(el);
      const match = title.match(/Episode\s+(\d+)/i);
      return {
        title: match ? match[1] || '0' : title,
        episodeId: id,
        otakudesuUrl
      };
    });
  },

  parseSynopsis(elems = []) {
    return {
      paragraphList: elems.map((el) => el.text.trim()).filter(Boolean)
    };
  }
};

export const otakudesuScraper = {
  async scrapeDOM(pathname, ref, stripHeavyTags = false) {
    const { html, finalUrl } = await getHTML(baseUrl, pathname, ref, stripHeavyTags);
    if (pathname.includes('anime-list')) {
      return { _rawHtml: html, _finalUrl: finalUrl };
    }
    const doc = parse(html, { parseNoneClosedTags: true });
    doc._finalUrl = finalUrl;
    return doc;
  },

  async scrapeNonce(body, referer) {
    const activeOrigin = getActiveOrigin(referer);
    const fullReferer = referer?.startsWith('http')
      ? referer
      : new URL(referer || '/', activeOrigin).toString();
    const ajaxUrl = new URL('/wp-admin/admin-ajax.php', activeOrigin).toString();

    const res = await fetchWithTimeout(ajaxUrl, {
      method: 'POST',
      body,
      headers: {
        'User-Agent': OTAKUDESU_CONFIG.userAgent,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Referer: fullReferer,
        Origin: activeOrigin
      }
    });
    const text = await res.text();
    if (!res.ok) {
      throw createHttpError(
        res.status,
        `Gagal mengambil nonce player (HTTP ${res.status}) | url: ${res.url} | body: ${text.slice(0, 120)}`
      );
    }
    try {
      return JSON.parse(text);
    } catch {
      throw createHttpError(502, `Respons nonce tidak valid: ${text.slice(0, 120)}`);
    }
  },

  async scrapeServer(body, referer) {
    const activeOrigin = getActiveOrigin(referer);
    const fullReferer = referer?.startsWith('http')
      ? referer
      : new URL(referer || '/', activeOrigin).toString();
    const ajaxUrl = new URL('/wp-admin/admin-ajax.php', activeOrigin).toString();

    const res = await fetchWithTimeout(ajaxUrl, {
      method: 'POST',
      body,
      headers: {
        'User-Agent': OTAKUDESU_CONFIG.userAgent,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Origin: activeOrigin,
        Referer: fullReferer
      }
    });
    const text = await res.text();
    if (!res.ok) {
      throw createHttpError(
        res.status,
        `Gagal mengambil URL server video (HTTP ${res.status}) | url: ${res.url} | body: ${text.slice(0, 120)}`
      );
    }
    try {
      return JSON.parse(text);
    } catch {
      throw createHttpError(502, `Respons server video tidak valid: ${text.slice(0, 120)}`);
    }
  }
};

export const otakudesuParser = {
  parseHome(document) {
    const parentElems = document.querySelectorAll('.venz');
    const ongoingAnimeElems = parentElems[0]?.querySelectorAll('ul li') || [];
    const completedAnimeElems = parentElems[1]?.querySelectorAll('ul li') || [];

    return {
      ongoing: {
        otakudesuUrl: AnimeSrc(parentElems[0]?.previousElementSibling || null),
        animeList: ongoingAnimeElems.map((el) => extraParser.parseOngoingCard(el))
      },
      completed: {
        otakudesuUrl: AnimeSrc(parentElems[1]?.previousElementSibling || null),
        animeList: completedAnimeElems.map((el) => extraParser.parseCompletedCard(el))
      }
    };
  },

  parseSchedules(document) {
    const scheduleElems = document.querySelectorAll('.kglist321');
    const scheduleList = scheduleElems.map((scheduleEl) => {
      const title = Text(scheduleEl.querySelector('h2'));
      const animeElems = scheduleEl.querySelectorAll('ul li a');
      const animeList = animeElems.map((animeEl) => {
        const { id, title: animeTitle, otakudesuUrl } = extraParser.parseTextCard(animeEl);
        return {
          title: animeTitle,
          animeId: id,
          otakudesuUrl
        };
      });

      return { title, animeList };
    });

    if (scheduleList.length === 0) {
      throw createHttpError(404, 'Jadwal rilis tidak ditemukan');
    }

    return scheduleList;
  },

  parseAllAnimes(document) {
    if (document?._rawHtml) {
      const decodeEntities = (str = '') =>
        str
          .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#039;|&apos;/g, "'")
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>');

      const chunks = document._rawHtml.split(/<div[^>]*class=["'][^"']*bariskelom[^"']*["'][^>]*>/i).slice(1);
      const list = chunks
        .map((chunk) => {
          const sidebarIdx = chunk.search(/id=["']sidebar["']|class=["']sidebar["']/i);
          const cleanChunk = sidebarIdx !== -1 ? chunk.slice(0, sidebarIdx) : chunk;

          const headerMatch = cleanChunk.match(/<div[^>]*class=["'][^"']*barispenz[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
          const startWith = headerMatch
            ? decodeEntities(headerMatch[1].replace(/<[^>]+>/g, '').trim())
            : '';

          const itemBlocks = [...cleanChunk.matchAll(/<div[^>]*class=["'][^"']*jdlbar[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi)];
          const animeList = itemBlocks
            .map((block) => {
              const anchorMatch = block[1].match(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
              if (!anchorMatch) return null;

              const href = anchorMatch[1].trim();
              const title = decodeEntities(anchorMatch[2].replace(/<[^>]+>/g, '').trim());
              const parts = href.split('/').filter(Boolean);
              const animeId = parts[parts.length - 1] || '';

              let otakudesuUrl;
              if (OTAKUDESU_CONFIG.includeSourceUrl) {
                try {
                  otakudesuUrl = new URL(href, baseUrl).toString();
                } catch {
                  otakudesuUrl = href;
                }
              }

              return { title, animeId, otakudesuUrl };
            })
            .filter(Boolean);

          return { startWith, animeList };
        })
        .filter((group) => group.startWith || group.animeList.length > 0);

      if (list.length === 0) {
        throw createHttpError(404, 'Daftar anime tidak ditemukan');
      }

      return list;
    }

    const parentElems = document.querySelectorAll('.bariskelom');
    const list = parentElems.map((letterEl) => {
      const startWith = Text(letterEl.querySelector('.barispenz'));
      const animeElems = letterEl.querySelectorAll('.jdlbar');
      const animeList = animeElems
        .map((animeEl) => {
          const anchor = animeEl.querySelector('a');
          if (!anchor) return null;
          const { id, title, otakudesuUrl } = extraParser.parseTextCard(anchor);
          return {
            title,
            animeId: id,
            otakudesuUrl
          };
        })
        .filter(Boolean);

      return { startWith, animeList };
    });

    if (list.length === 0) {
      throw createHttpError(404, 'Daftar anime tidak ditemukan');
    }

    return list;
  },

  parseAllGenres(document) {
    const genreElems = document.querySelectorAll('ul.genres li a');
    const genreList = extraParser.parseTextGenreList(genreElems);

    if (genreList.length === 0) {
      throw createHttpError(404, 'Daftar genre tidak ditemukan');
    }

    return genreList;
  },

  parseOngoingAnimes(document) {
    const animeElems = document.querySelectorAll('.venz ul li');
    const animeList = animeElems.map((el) => extraParser.parseOngoingCard(el));

    if (animeList.length === 0) {
      throw createHttpError(404, 'Daftar anime ongoing tidak ditemukan');
    }

    return animeList;
  },

  parseCompletedAnimes(document) {
    const animeElems = document.querySelectorAll('.venz ul li');
    const animeList = animeElems.map((el) => extraParser.parseCompletedCard(el));

    if (animeList.length === 0) {
      throw createHttpError(404, 'Daftar anime completed tidak ditemukan');
    }

    return animeList;
  },

  parseSearchedAnimes(document) {
    const animeElems = document.querySelectorAll('ul.chivsrc li');
    const animeList = animeElems.map((animeEl) => {
      const genreElems =
        animeEl.lastElementChild?.previousElementSibling?.previousElementSibling?.querySelectorAll('a') || [];
      const genreList = extraParser.parseTextGenreList(genreElems);

      return {
        title: Text(animeEl.querySelector('h2')),
        animeId: Id(animeEl.querySelector('a')),
        poster: Src(animeEl.querySelector('img')),
        score: Text(animeEl.lastElementChild),
        status: Text(animeEl.lastElementChild?.previousElementSibling),
        otakudesuUrl: AnimeSrc(animeEl.querySelector('a')),
        genreList
      };
    });

    if (animeList.length === 0) {
      throw createHttpError(404, 'Anime yang dicari tidak ditemukan');
    }

    return animeList;
  },

  parseAnimesByGenre(document) {
    const animeElems = document.querySelectorAll('.page .col-anime');
    const animeList = animeElems.map((animeEl) => {
      const paragraphElems = animeEl.querySelectorAll('.col-synopsis p');
      const synopsis = {
        paragraphList: paragraphElems.map((p) => p.text.trim()).filter(Boolean)
      };

      const genreElems = animeEl.querySelectorAll('.col-anime-genre a');
      const genreList = extraParser.parseTextGenreList(genreElems);

      return {
        title: Text(animeEl.querySelector('.col-anime-title')),
        animeId: Id(animeEl.querySelector('.col-anime-title a')),
        poster: Src(animeEl.querySelector('.col-anime-cover img')),
        score: Text(animeEl.querySelector('.col-anime-rating')),
        episodes: Text(animeEl.querySelector('.col-anime-eps'), /(\S+) Eps/),
        season: Text(animeEl.querySelector('.col-anime-date')),
        studios: Text(animeEl.querySelector('.col-anime-studio')),
        otakudesuUrl: AnimeSrc(animeEl.querySelector('.col-anime-title a')),
        synopsis,
        genreList
      };
    });

    if (animeList.length === 0) {
      throw createHttpError(404, 'Anime untuk genre tersebut tidak ditemukan');
    }

    return animeList;
  },

  parseBatchDetails(document) {
    const downloadElems = document.querySelectorAll('.batchlink ul');
    const formatList = downloadElems.map((downloadEl) => {
      const qualityElems = downloadEl.querySelectorAll('li');
      const qualityList = qualityElems.map((qualityEl) => {
        const urlElems = qualityEl.querySelectorAll('a');
        const urlList = urlElems.map((urlEl) => ({
          title: Text(urlEl),
          url: Attr(urlEl, 'href')
        }));

        return {
          title: Text(qualityEl.querySelector('strong')),
          size: Text(qualityEl.querySelector('i')),
          urlList
        };
      });

      return {
        title: Text(downloadEl.previousElementSibling),
        qualityList
      };
    });

    const genreElems = document.querySelectorAll('.infos a');
    const genreList = extraParser.parseTextGenreList(genreElems);
    const getInfo = extraParser.parseInfo(document.querySelectorAll('.infos b'));

    const title = getInfo(0);
    if (!title && formatList.length === 0) {
      throw createHttpError(404, 'Detail batch tidak ditemukan');
    }

    return {
      title,
      animeId: Id(document.querySelector('.totalepisode a')),
      poster: Src(document.querySelector('.imganime img')),
      japanese: getInfo(1),
      type: getInfo(2),
      episodes: getInfo(3),
      score: getInfo(4),
      duration: getInfo(6),
      studios: getInfo(7),
      producers: getInfo(8),
      aired: getInfo(9),
      credit: getInfo(10),
      download: { formatList },
      genreList
    };
  },

  parseAnimeDetails(document) {
    const paragraphElems = document.querySelectorAll('.sinopc p');
    const synopsis = extraParser.parseSynopsis(paragraphElems);
    const headerTitleElems = document.querySelectorAll('.smokelister');

    let batch = null;
    let episodeList = [];

    for (let i = 0; i < headerTitleElems.length; i++) {
      const headerTitleEl = headerTitleElems[i];
      if (headerTitleEl?.text.toLowerCase().includes('batch')) {
        const batchEl = headerTitleEl.nextElementSibling?.querySelector('a');
        if (batchEl) {
          batch = {
            title: Text(batchEl),
            batchId: Id(batchEl),
            otakudesuUrl: AnimeSrc(batchEl)
          };
          break;
        }
      }
    }

    for (let i = 0; i < headerTitleElems.length; i++) {
      const headerTitleEl = headerTitleElems[i];
      if (
        !headerTitleEl?.text.toLowerCase().includes('batch') &&
        headerTitleEl?.text.toLowerCase().includes('episode')
      ) {
        const episodeElems = headerTitleEl.nextElementSibling?.querySelectorAll('li a');
        if (episodeElems) {
          episodeList = extraParser.parseTextEpisodeList(episodeElems);
          break;
        }
      }
    }

    const genreParEl = document.querySelector('.infozingle')?.lastElementChild;
    const genreElems = genreParEl?.querySelectorAll('a') || [];
    const genreList = extraParser.parseTextGenreList(genreElems);

    const animeElems = document.querySelectorAll('.isi-recommend-anime-series .isi-konten');
    const recommendedAnimeList = animeElems.map((animeEl) => ({
      title: Text(animeEl.querySelector('.judul-anime')),
      animeId: Id(animeEl.querySelector('.isi-anime a')),
      poster: Src(animeEl.querySelector('img')),
      otakudesuUrl: AnimeSrc(animeEl.querySelector('.isi-anime a'))
    }));

    const getInfo = extraParser.parseInfo(document.querySelectorAll('.infozingle b'));
    const title = getInfo(0);

    if (!title) {
      throw createHttpError(404, 'Detail anime tidak ditemukan');
    }

    return {
      title,
      japanese: getInfo(1),
      score: getInfo(2),
      producers: getInfo(3),
      type: getInfo(4),
      status: getInfo(5),
      episodes: getInfo(6),
      duration: getInfo(7),
      aired: getInfo(8),
      studios: getInfo(9),
      poster: Src(document.querySelector('.fotoanime img')),
      synopsis,
      batch,
      genreList,
      episodeList,
      recommendedAnimeList
    };
  },

  async parseEpisodeDetails(document, url) {
    const navigationElems = document.querySelectorAll('.flir a');
    let prevEpisode = null;
    let nextEpisode = null;

    navigationElems.forEach((navigationEl) => {
      const navigationTitle = navigationEl.text;
      const navigationObj = {
        title: navigationTitle,
        episodeId: Id(navigationEl),
        otakudesuUrl: AnimeSrc(navigationEl)
      };

      if (navigationTitle.toLowerCase().includes('prev')) {
        prevEpisode = { ...navigationObj, title: 'Prev' };
      } else if (navigationTitle.toLowerCase().includes('next')) {
        nextEpisode = { ...navigationObj, title: 'Next' };
      }
    });

    const downloadElems = document.querySelectorAll('.download ul li');
    const download = {
      title: 'Download',
      qualityList: downloadElems.map((downloadEl) => {
        const title = Text(downloadEl.querySelector('strong'));
        const size = Text(downloadEl.querySelector('i'));
        const urlElems = downloadEl.querySelectorAll('a');
        const urlList = urlElems.map((urlEl) => ({
          title: Text(urlEl),
          url: Attr(urlEl, 'href')
        }));

        return { title, size, urlList };
      })
    };

    const rawUrl = document._finalUrl || url || '/';
    const activeReferer = rawUrl.startsWith('http') ? rawUrl : new URL(rawUrl, baseUrl).toString();
    const { videoAction, nonceAction } = extractAjaxActions(document);

    let nonceData = '';
    try {
      const nonceBody = new URLSearchParams({ action: nonceAction });
      const nonce = await otakudesuScraper.scrapeNonce(nonceBody.toString(), activeReferer);
      nonceData = nonce?.data || '';
    } catch {
      nonceData = '';
    }

    const serverElems = document.querySelectorAll('.mirrorstream > ul');
    const server = {
      title: 'Server',
      qualityList: serverElems.map((serverEl) => {
        const title = serverEl.querySelector('li')?.previousSibling?.text?.trim() || '';
        const itemElems = serverEl.querySelectorAll('li a[data-content]');
        const serverList = itemElems
          .map((itemEl) => {
            const itemTitle = Text(itemEl);
            const rawServerId = Attr(itemEl, 'data-content');
            try {
              const decodedServerId = {
                ...JSON.parse(base64ToUtf8(rawServerId)),
                nonce: nonceData,
                action: videoAction,
                nonceAction,
                referer: activeReferer
              };
              const encodedServerId = utf8ToBase64Url(JSON.stringify(decodedServerId));
              return {
                title: itemTitle,
                serverId: encodedServerId
              };
            } catch {
              return null;
            }
          })
          .filter(Boolean);

        return { title, serverList };
      })
    };

    const title = Text(document.querySelector('.venutama h1.posttl'));
    if (!title) {
      throw createHttpError(404, 'Detail episode tidak ditemukan');
    }

    const animeId = Id(document.querySelector('.alert-info')?.lastElementChild?.querySelector('a'));
    const releaseTime = Text(document.querySelector('.kategoz .fa-clock-o')?.nextElementSibling)
      .replace(/Release on /gi, '')
      .toUpperCase();
    const defaultStreamingUrl = Src(document.querySelector('.player-embed iframe'));

    const genreElems = document.querySelectorAll('.infozingle p')[2]?.querySelectorAll('a') || [];
    const genreList = extraParser.parseTextGenreList(genreElems);

    const episodeElems = document.querySelectorAll('.keyingpost li a');
    const episodeList = extraParser.parseTextEpisodeList(episodeElems);

    const infoElems = document.querySelectorAll('.infozingle b');
    const getInfo = extraParser.parseInfo(infoElems);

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
        credit: getInfo(0),
        encoder: getInfo(1),
        duration: getInfo(3),
        type: getInfo(4),
        genreList,
        episodeList
      }
    };
  },

  async parseServerDetails(serverId) {
    let serverIdObj;
    try {
      serverIdObj = JSON.parse(base64ToUtf8(serverId));
    } catch {
      throw createHttpError(400, 'Parameter id/serverId tidak valid');
    }

    if (!serverIdObj || typeof serverIdObj !== 'object') {
      throw createHttpError(400, 'Payload serverId tidak valid');
    }

    let referer = serverIdObj.referer || baseUrl;
    let nonceAction = serverIdObj.nonceAction || DEFAULT_NONCE_ACTION;
    delete serverIdObj.referer;
    delete serverIdObj.nonceAction;

    if (!serverIdObj.nonce || !serverIdObj.action) {
      try {
        const epDoc = await otakudesuScraper.scrapeDOM(referer, baseUrl, false);
        if (epDoc._finalUrl) referer = epDoc._finalUrl;
        const extracted = extractAjaxActions(epDoc);
        serverIdObj.action = serverIdObj.action || extracted.videoAction;
        nonceAction = extracted.nonceAction;
      } catch {
        serverIdObj.action = serverIdObj.action || DEFAULT_VIDEO_ACTION;
      }

      const nonce = await otakudesuScraper.scrapeNonce(
        new URLSearchParams({ action: nonceAction }).toString(),
        referer
      );
      serverIdObj.nonce = nonce?.data || '';
    }

    const serverBody = new URLSearchParams(serverIdObj);
    const server = await otakudesuScraper.scrapeServer(serverBody.toString(), referer);
    const decodedIframe = server?.data ? base64ToUtf8(server.data) : '';
    const url = generateSrcFromIframeTag(decodedIframe);

    return { url };
  },

  parsePagination(document) {
    function generatePage(el) {
      const url = el?.getAttribute('href');
      const match = url?.match(/page\/(\d+)\//);
      if (match) return Number(match[1]) || null;
      return Number(el?.text) || null;
    }

    const paginationEl = document.querySelector('.pagination .pagenavix');
    if (!paginationEl) return null;

    const currentPageEl = paginationEl.querySelector('.page-numbers.current');
    const prevPageEl = paginationEl.querySelector('.page-numbers.prev');
    const nextPageEl = paginationEl.querySelector('.page-numbers.next');
    const lastPageEl = paginationEl.lastElementChild;

    const currentPage = Num(currentPageEl);
    const prevPage = currentPage === 2 ? 1 : generatePage(prevPageEl);
    const nextPage = generatePage(nextPageEl);

    let totalPages = null;
    if (lastPageEl) {
      totalPages =
        lastPageEl === nextPageEl
          ? generatePage(lastPageEl.previousElementSibling)
          : Num(lastPageEl);
    }

    return {
      currentPage,
      prevPage,
      hasPrevPage: Boolean(prevPage),
      nextPage,
      hasNextPage: Boolean(nextPage),
      totalPages
    };
  }
};

export function parsePageParam(rawPage) {
  if (rawPage === undefined || rawPage === null || rawPage === '') return 1;
  const page = Number.parseInt(String(rawPage), 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function createAnimeHandlers(executor, { allowPost = false } = {}) {
  const handle = async ({ request }) => {
    try {
      const params = await getParams(request);
      const result = await executor(params);
      return jsonResponse({
        status: true,
        source: 'otakudesu',
        ...result
      });
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      return errorResponse(error?.message || 'Gagal memproses permintaan anime', status);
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
