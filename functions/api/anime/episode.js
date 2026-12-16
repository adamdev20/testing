import {
  OTAKUDESU_CONFIG,
  createAnimeHandlers,
  otakudesuParser,
  otakudesuScraper
} from './_otakudesu.js';

const handlers = createAnimeHandlers(async (params) => {
  const episodeId = String(params.id || params.episodeId || '').trim();
  if (!episodeId) {
    const err = new Error('Parameter "id" (episodeId) wajib diisi');
    err.status = 400;
    throw err;
  }

  const pathname = `/episode/${encodeURIComponent(episodeId)}/`;
  const fullUrl = new URL(pathname, OTAKUDESU_CONFIG.baseUrl).toString();
  const document = await otakudesuScraper.scrapeDOM(pathname, OTAKUDESU_CONFIG.baseUrl);
  const details = await otakudesuParser.parseEpisodeDetails(document, fullUrl);
  return { data: { details } };
});

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
