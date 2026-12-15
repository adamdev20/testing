import test from 'node:test';
import assert from 'node:assert/strict';
import { resetBreakers } from '../functions/api/downloader/_engine.js';
import * as tiktok from '../functions/api/downloader/tiktok.js';
import * as instagram from '../functions/api/downloader/instagram.js';

const realFetch = globalThis.fetch;
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function call(mod, url, env = {}, type = 'auto') {
  const req = new Request(`https://x.test/api/downloader/y?url=${encodeURIComponent(url)}&type=${type}`);
  return mod.onRequestGet({ request: req, env, waitUntil() {} });
}

test.beforeEach(() => resetBreakers());
test.after(() => { globalThis.fetch = realFetch; });

const TT = 'https://www.tiktok.com/@u/video/7123456789012345678';
const IG = 'https://www.instagram.com/reel/ABC123xyz/';

test('tiktok: TikWM rate limit -> retry -> success', async () => {
  let n = 0;
  globalThis.fetch = async () =>
    ++n === 1
      ? json({ code: -1, msg: 'Free Api Limit: 1 request/second.' })
      : json({ code: 0, data: { play: 'https://v16.tiktokcdn.com/a.mp4', title: 't', author: { unique_id: 'u' } } });
  const res = await call(tiktok, TT);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.provider, 'tikwm');
  assert.equal(n, 2);
});

test('tiktok: TikWM down -> falls back to cobalt', async () => {
  globalThis.fetch = async (url) => {
    if (String(url).includes('tikwm')) return json({ code: -1, msg: 'boom' }, 500);
    return json({ status: 'tunnel', url: 'https://cobalt.me/tunnel?id=1', filename: 'tiktok_x.mp4' });
  };
  const res = await call(tiktok, TT, { COBALT_API_URL: 'https://cobalt.me' });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.provider, 'cobalt');
  assert.equal(body.downloads[0].type, 'video');
});

test('tiktok: cobalt picker slideshow + audio', async () => {
  globalThis.fetch = async (url) =>
    String(url).includes('tikwm')
      ? json({ code: -1, msg: 'Url parsing is failed! Please check url.' })
      : json({ status: 'picker', picker: [{ type: 'photo', url: 'https://c.me/1.jpg' }], audio: 'https://c.me/a.mp3' });
  const body = await (await call(tiktok, TT, { COBALT_API_URL: 'https://c.me/' })).json();
  assert.deepEqual(body.downloads.map((d) => d.type).sort(), ['audio', 'image']);
});

test('tiktok: all providers fail -> 502 with attempts trace', async () => {
  globalThis.fetch = async () => json({ code: -1, msg: 'boom' }, 500);
  const res = await call(tiktok, TT);
  assert.equal(res.status, 502);
  assert.ok((await res.json()).attempts.length >= 1);
});

test('instagram: no token, no cobalt -> embed fallback works', async () => {
  const html = '<div class="UsernameText">someone</div>..."video_url\\":\\"https:\\/\\/scontent.cdninstagram.com\\/v\\/a.mp4?x=1\\\\u0026y=2\\"...';
  globalThis.fetch = async () => new Response(html, { status: 200 });
  const res = await call(instagram, IG);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.provider, 'instagram-embed');
  assert.match(body.downloads[0].provider_url, /scontent\.cdninstagram\.com\/v\/a\.mp4\?x=1&y=2/);
});

test('instagram: easydown 401 -> skips fast to next provider', async () => {
  let easyCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes('easydown')) { easyCalls++; return json({ message: 'bad token' }, 401); }
    return json({ status: 'redirect', url: 'https://scontent.cdninstagram.com/v.mp4', filename: 'ig.mp4' });
  };
  const res = await call(instagram, IG, { EASYDOWN_API_TOKEN: 'x', COBALT_API_URL: 'https://c.me' });
  assert.equal((await res.json()).provider, 'cobalt');
  assert.equal(easyCalls, 0); // cobalt dulu → sukses sebelum easydown disentuh
});

test('wrong platform rejected', async () => {
  const res = await call(instagram, TT);
  assert.equal(res.status, 400);
});
