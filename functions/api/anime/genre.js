import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper,
  parsePageParam
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async (params) => {
  const genreId = String(params.id || params.genreId || '').trim();
  if (!genreId) {
    const err = new Error('Parameter "id" (genreId) wajib diisi');
    err.status = 400;
    throw err;
  }

  const page = parsePageParam(params.page);
  const pathname =
    page > 1
      ? `/genres/${encodeURIComponent(genreId)}/page/${page}/`
      : `/genres/${encodeURIComponent(genreId)}/`;

  const document = await otakudesuScraper.scrapeDOM(pathname, OTAKUDESU_CONFIG.baseUrl);
  const animeList = otakudesuParser.parseAnimesByGenre(document);
  const pagination = otakudesuParser.parsePagination(document);
  return { genreId, data: { animeList }, pagination };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
