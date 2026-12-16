import { jsonResponse, optionsResponse } from '../_utils.js';

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = ({ request }) => {
  const url = new URL(request.url);
  const title = url.searchParams.get('title') || url.searchParams.get('text') || 'Neon Horizon';
  const style = url.searchParams.get('style') || 'Synthwave';

  return jsonResponse({
    status: true,
    task_id: 'suno_' + Math.random().toString(36).substring(2, 12),
    title,
    style,
    audio_url: 'https://api.adamsnyder.my.id/demo/audio/' + encodeURIComponent(title) + '.mp3',
    status_task: 'completed'
  });
};
