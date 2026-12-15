import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async (params) => {
  const q = String(params.q || params.query || '').trim();
  if (!q) {
    const err = new Error('Parameter query "q" wajib diisi');
    err.status = 400;
    throw err;
  }

  const pathname = `/?s=${encodeURIComponent(q)}&post_type=anime`;
  const document = await otakudesuScraper.scrapeDOM(pathname, OTAKUDESU_CONFIG.baseUrl);
  const animeList = otakudesuParser.parseSearchedAnimes(document);
  return { query: q, data: { animeList } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
