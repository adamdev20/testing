import { createDonghuaHandlers, donghiveParser, donghiveScraper } from './_donghive.js';

export const { onRequestGet, onRequestOptions } = createDonghuaHandlers(async () => {
  const doc = await donghiveScraper.scrapeDOM('/schedule/', null, true);
  return { data: { scheduleList: donghiveParser.parseSchedules(doc) } };
});
