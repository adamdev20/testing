import { jsonResponse, errorResponse, optionsResponse, getParams, fetchJson } from './_utils.js';

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = async ({ request, env }) => {
  const { query } = await getParams(request);

  if (!query) {
    return errorResponse('Parameter "query" wajib diisi', 400);
  }

  // Contoh panggil API eksternal:
  // const res = await fetchJson(`https://api.example.com/search?q=${encodeURIComponent(query)}`);

  return jsonResponse({
    status: true,
    query,
    result: `Hasil contoh untuk: ${query}`
  });
};
