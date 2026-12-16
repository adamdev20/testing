import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async () => {
  const document = await otakudesuScraper.scrapeDOM('/jadwal-rilis/', OTAKUDESU_CONFIG.baseUrl);
  const scheduleList = otakudesuParser.parseSchedules(document);
  return { data: { scheduleList } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
