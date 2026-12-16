import { createDonghuaHandlers, donghiveParser, donghiveScraper } from './_donghive.js';

export const { onRequestGet, onRequestOptions } = createDonghuaHandlers(async (params) => {
  const slug = String(params.id || params.episodeId || params.slug || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  if (!slug) {
    const err = new Error('Parameter "id" (episodeId/slug) wajib diisi');
    err.status = 400;
    throw err;
  }

  const doc = await donghiveScraper.scrapeDOM(`/${slug}/`, null, true);
  const details = donghiveParser.parseEpisodeDetails(doc);
  return { data: { details } };
});
