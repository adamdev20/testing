import { createDonghuaHandlers, donghiveParser, donghiveScraper } from './_donghive.js';

export const { onRequestGet, onRequestOptions } = createDonghuaHandlers(async (params) => {
  const slug = String(params.id || params.animeId || params.slug || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  if (!slug) {
    const err = new Error('Parameter "id" (animeId/slug) wajib diisi');
    err.status = 400;
    throw err;
  }

  let doc;
  try {
    doc = await donghiveScraper.scrapeDOM(`/${slug}/`, null, true);
  } catch (error) {
    if (error?.status === 404) {
      doc = await donghiveScraper.scrapeDOM(`/anime/${slug}/`, null, true);
    } else {
      throw error;
    }
  }

  const details = donghiveParser.parseDonghuaDetails(doc);
  return { data: { details } };
});
