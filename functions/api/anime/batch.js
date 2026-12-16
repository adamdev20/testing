import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async (params) => {
  const batchId = String(params.id || params.batchId || '').trim();
  if (!batchId) {
    const err = new Error('Parameter "id" (batchId) wajib diisi');
    err.status = 400;
    throw err;
  }

  const pathname = `/batch/${encodeURIComponent(batchId)}/`;
  const document = await otakudesuScraper.scrapeDOM(pathname, OTAKUDESU_CONFIG.baseUrl);
  const details = otakudesuParser.parseBatchDetails(document);
  return { data: { details } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
