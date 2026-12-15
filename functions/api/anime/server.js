import { createAnimeHandlers, otakudesuParser } from './_otakudesu.js';

const { onRequestOptions, onRequestGet } = createAnimeHandlers(async (params) => {
  const serverId = params.id || params.serverId;
  if (!serverId) {
    const err = new Error('Parameter id wajib diisi');
    err.status = 400;
    throw err;
  }

  const data = await otakudesuParser.parseServerDetails(serverId);
  return { data };
});

export { onRequestOptions, onRequestGet };
