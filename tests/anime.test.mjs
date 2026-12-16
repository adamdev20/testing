import test from 'node:test';
import assert from 'node:assert/strict';
import { API_ROUTE_PATHS } from '../functions/api/index.js';
import * as home from '../functions/api/stream/anime/home.js';
import * as search from '../functions/api/stream/anime/search.js';
import * as detail from '../functions/api/stream/anime/detail.js';
import * as episode from '../functions/api/stream/anime/episode.js';
import * as server from '../functions/api/stream/anime/server.js';
import * as batch from '../functions/api/stream/anime/batch.js';
import * as genre from '../functions/api/stream/anime/genre.js';

const realFetch = globalThis.fetch;

test.after(() => {
  globalThis.fetch = realFetch;
});

test('anime routes registered and old /api/anime quote removed', () => {
  assert.ok(!API_ROUTE_PATHS.includes('anime'));
  for (const route of [
    'anime/home',
    'anime/schedule',
    'anime/list',
    'anime/genres',
    'anime/ongoing',
    'anime/completed',
    'anime/search',
    'anime/genre',
    'anime/batch',
    'anime/detail',
    'anime/episode',
    'anime/server'
  ]) {
    assert.ok(API_ROUTE_PATHS.includes(route), `Missing route: ${route}`);
  }
});

test('anime/home parses ongoing and completed cards', async () => {
  const sampleHomeHtml = `
    <a href="https://otakudesu.blog/ongoing-anime/">Ongoing</a>
    <div class="venz">
      <ul>
        <li>
          <div class="thumb"><a href="https://otakudesu.blog/anime/test-ongoing-sub-indo/"><div class="thumbz"><img src="https://img.test/1.jpg" /></div></a></div>
          <h2 class="jdlflm">Test Ongoing</h2>
          <div class="epz">Episode 12</div>
          <div class="epztipe">Senin</div>
          <div class="newnime">15 Des</div>
        </li>
      </ul>
    </div>
    <a href="https://otakudesu.blog/complete-anime/">Completed</a>
    <div class="venz">
      <ul>
        <li>
          <div class="thumb"><a href="https://otakudesu.blog/anime/test-complete-sub-indo/"><div class="thumbz"><img src="https://img.test/2.jpg" /></div></a></div>
          <h2 class="jdlflm">Test Complete</h2>
          <div class="epz">24 Episode</div>
          <div class="epztipe">8.75</div>
          <div class="newnime">10 Des</div>
        </li>
      </ul>
    </div>
  `;

  globalThis.fetch = async () => new Response(sampleHomeHtml, { status: 200 });
  const req = new Request('https://x.test/api/anime/home');
  const res = await home.onRequestGet({ request: req });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.status, true);
  assert.equal(body.source, 'otakudesu');
  assert.equal(body.data.ongoing.animeList[0].animeId, 'test-ongoing-sub-indo');
  assert.equal(body.data.ongoing.animeList[0].episodes, '12');
  assert.equal(body.data.completed.animeList[0].animeId, 'test-complete-sub-indo');
  assert.equal(body.data.completed.animeList[0].score, '8.75');
});

test('anime required params validation returns 400', async () => {
  for (const [mod, url] of [
    [search, 'https://x.test/api/anime/search'],
    [detail, 'https://x.test/api/anime/detail'],
    [episode, 'https://x.test/api/anime/episode'],
    [server, 'https://x.test/api/anime/server'],
    [batch, 'https://x.test/api/anime/batch'],
    [genre, 'https://x.test/api/anime/genre']
  ]) {
    const res = await mod.onRequestGet({ request: new Request(url) });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.status, false);
  }
});
