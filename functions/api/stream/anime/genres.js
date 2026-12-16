import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async () => {
  const document = await otakudesuScraper.scrapeDOM('/genre-list/', OTAKUDESU_CONFIG.baseUrl);
  const genreList = otakudesuParser.parseAllGenres(document);
  return { data: { genreList } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
