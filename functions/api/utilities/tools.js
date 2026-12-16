import { jsonResponse, optionsResponse, sha256Hex, md5Hex, utf8ToBase64 } from '../_utils.js';

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = async ({ request }) => {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'uuid';
  const text = url.searchParams.get('text') || 'SnyderAPI';

  let result = {};
  if (action === 'sha256') {
    result = { algorithm: 'SHA-256', input: text, hash: await sha256Hex(text) };
  } else if (action === 'md5') {
    result = { algorithm: 'MD5', input: text, hash: md5Hex(text) };
  } else if (action === 'base64') {
    result = { action: 'base64', input: text, output: utf8ToBase64(text) };
  } else if (action === 'ip') {
    const ip =
      request.headers.get('cf-connecting-ip') ||
      (request.headers.get('x-forwarded-for') || '127.0.0.1').split(',')[0].trim();
    const region = request.headers.get('cf-ipcountry') || 'ID';
    result = { ip, region };
  } else {
    result = { uuid: crypto.randomUUID(), version: 4 };
  }

  return jsonResponse({ status: true, tool: action, result });
};
