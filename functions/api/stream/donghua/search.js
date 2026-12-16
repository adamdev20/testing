import {
  createDonghuaHandlers,
  donghiveParser,
  donghiveScraper,
  parsePageParam
} from './_donghive.js';

export const { onRequestGet, onRequestOptions } = createDonghuaHandlers(async (params) => {
  const query = String(params.q || params.query || params.s || '').trim();
  if (!query) {
    const err = new Error('Parameter query "q" wajib diisi');
    err.status = 400;
    throw err;
  }

  const page = parsePageParam(params.page);
  const path =
    page > 1
      ? `/page/${page}/?s=${encodeURIComponent(query)}`
      : `/?s=${encodeURIComponent(query)}`;
  const doc = await donghiveScraper.scrapeDOM(path, null, true);

  return {
    query,
    data: { animeList: donghiveParser.parseSearchedDonghuas(doc) },
    pagination: donghiveParser.parsePagination(doc, page)
  };
});
