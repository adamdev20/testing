import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper,
  parsePageParam
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async (params) => {
  const page = parsePageParam(params.page);
  const pathname = page > 1 ? `/complete-anime/page/${page}/` : '/complete-anime/';
  const document = await otakudesuScraper.scrapeDOM(pathname, OTAKUDESU_CONFIG.baseUrl);
  const animeList = otakudesuParser.parseCompletedAnimes(document);
  const pagination = otakudesuParser.parsePagination(document);
  return { data: { animeList }, pagination };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
