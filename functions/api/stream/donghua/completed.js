import {
  createDonghuaHandlers,
  donghiveParser,
  donghiveScraper,
  parsePageParam
} from './_donghive.js';

export const { onRequestGet, onRequestOptions } = createDonghuaHandlers(async (params) => {
  const page = parsePageParam(params.page);
  const doc = await donghiveScraper.scrapeDOM(
    `/anime/?status=completed&order=update&page=${page}`,
    null,
    true
  );
  return {
    data: { animeList: donghiveParser.parseCompletedDonghuas(doc) },
    pagination: donghiveParser.parsePagination(doc, page)
  };
});
