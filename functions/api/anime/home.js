import { createAnimeHandlers, otakudesuParser, otakudesuScraper } from './_otakudesu.js';

const handlers = createAnimeHandlers(async () => {
  const document = await otakudesuScraper.scrapeDOM('/', 'https://google.com/');
  const data = otakudesuParser.parseHome(document);
  return { data };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
