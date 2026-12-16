import { createDonghuaHandlers, donghiveParser } from './_donghive.js';

export const { onRequestGet, onRequestPost, onRequestOptions } = createDonghuaHandlers(
  async (params) => {
    const serverId = String(params.id || params.serverId || '').trim();
    if (!serverId) {
      const err = new Error('Parameter id wajib diisi');
      err.status = 400;
      throw err;
    }
    const data = donghiveParser.parseServerDetails(serverId);
    return { data };
  },
  { allowPost: true }
);
