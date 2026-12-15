import { createAnimeHandlers, otakudesuParser } from './_otakudesu.js';

const handlers = createAnimeHandlers(
  async (params) => {
    const serverId = String(params.id || params.serverId || '').trim();
    if (!serverId) {
      const err = new Error('Parameter "id" (serverId) wajib diisi');
      err.status = 400;
      throw err;
    }

    const details = await otakudesuParser.parseServerDetails(serverId);
    return { data: { details } };
  },
  { allowPost: true }
);

export const onRequestOptions = handlers.onRequestOptions;
export const onRequestGet = handlers.onRequestGet;
export const onRequestPost = handlers.onRequestPost;
