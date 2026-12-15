import { jsonResponse, optionsResponse } from '../_utils.js';

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = ({ request }) => {
  const url = new URL(request.url);
  let len = parseInt(url.searchParams.get('length') || '24', 10);
  if (Number.isNaN(len) || len < 4) len = 4;
  if (len > 128) len = 128;

  const bytes = new Uint8Array(Math.ceil(len / 2));
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, len);

  return jsonResponse({
    status: true,
    length: len,
    result: hex
  });
};
