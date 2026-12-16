import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async () => {
  const document = await otakudesuScraper.scrapeDOM(
    '/anime-list/',
    OTAKUDESU_CONFIG.baseUrl,
    true
  );
  const list = otakudesuParser.parseAllAnimes(document);
  return { data: { list } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
