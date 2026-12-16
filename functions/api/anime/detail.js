import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async (params) => {
  const animeId = String(params.id || params.animeId || '').trim();
  if (!animeId) {
    const err = new Error('Parameter "id" (animeId) wajib diisi');
    err.status = 400;
    throw err;
  }

  const pathname = `/anime/${encodeURIComponent(animeId)}/`;
  const document = await otakudesuScraper.scrapeDOM(pathname, OTAKUDESU_CONFIG.baseUrl);
  const details = otakudesuParser.parseAnimeDetails(document);
  return { data: { details } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
