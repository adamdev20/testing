import { jsonResponse, optionsResponse } from '../_utils.js';

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = ({ request }) => {
  const url = new URL(request.url);
  const text = url.searchParams.get('text') || 'SnyderAPI';
  const theme = url.searchParams.get('theme') || 'crimson';

  return jsonResponse({
    status: true,
    text,
    theme,
    width: 1200,
    height: 630
  });
};
