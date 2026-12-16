import { createDonghuaHandlers, donghiveParser, donghiveScraper } from './_donghive.js';

export const { onRequestGet, onRequestOptions } = createDonghuaHandlers(async () => {
  const doc = await donghiveScraper.scrapeDOM('/', null, true);
  return { data: donghiveParser.parseHome(doc) };
});
