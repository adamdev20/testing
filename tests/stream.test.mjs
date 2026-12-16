import test from 'node:test';
import assert from 'node:assert/strict';
import { API_ROUTE_PATHS } from '../functions/api/index.js';
import * as streamAnimeHome from '../functions/api/stream/anime/home.js';
import * as donghuaHome from '../functions/api/stream/donghua/home.js';
import * as donghuaOngoing from '../functions/api/stream/donghua/ongoing.js';
import * as donghuaCompleted from '../functions/api/stream/donghua/completed.js';
import * as donghuaSchedule from '../functions/api/stream/donghua/schedule.js';
import * as donghuaSearch from '../functions/api/stream/donghua/search.js';
import * as donghuaDetail from '../functions/api/stream/donghua/detail.js';
import * as donghuaEpisode from '../functions/api/stream/donghua/episode.js';
import * as donghuaServer from '../functions/api/stream/donghua/server.js';

const realFetch = globalThis.fetch;

test.after(() => {
  globalThis.fetch = realFetch;
});

test('stream/anime and stream/donghua routes are registered alongside legacy anime alias', () => {
  const expectedRoutes = [
    'stream/anime/home',
    'stream/anime/ongoing',
    'stream/anime/completed',
    'stream/anime/schedule',
    'stream/anime/search',
    'stream/anime/detail',
    'stream/anime/episode',
    'stream/anime/server',
    'stream/anime/list',
    'stream/anime/genres',
    'stream/anime/genre',
    'stream/anime/batch',
    'stream/donghua/home',
    'stream/donghua/ongoing',
    'stream/donghua/completed',
    'stream/donghua/schedule',
    'stream/donghua/search',
    'stream/donghua/detail',
    'stream/donghua/episode',
    'stream/donghua/server',
    'anime/home'
  ];

  for (const route of expectedRoutes) {
    assert.ok(API_ROUTE_PATHS.includes(route), `Missing route: ${route}`);
  }
});

test('stream/anime/home delegates cleanly to Otakudesu handler', async () => {
  const sampleHtml = `
    <a href="https://otakudesu.blog/ongoing-anime/">Ongoing</a>
    <div class="venz">
      <ul>
        <li>
          <div class="thumb"><a href="https://otakudesu.blog/anime/test-anime-sub-indo/"><div class="thumbz"><img src="https://img.test/a.jpg" /></div></a></div>
          <h2 class="jdlflm">Test Anime</h2>
          <div class="epz">Episode 5</div>
          <div class="epztipe">Rabu</div>
          <div class="newnime">16 Des</div>
        </li>
      </ul>
    </div>
  `;

  globalThis.fetch = async () => new Response(sampleHtml, { status: 200 });
  const res = await streamAnimeHome.onRequestGet({
    request: new Request('https://x.test/api/stream/anime/home')
  });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.status, true);
  assert.equal(body.source, 'otakudesu');
  assert.equal(body.data.ongoing.animeList[0].animeId, 'test-anime-sub-indo');
});

test('stream/donghua/home parses ongoing and completed donghua lists', async () => {
  const sampleDonghiveHome = `
    <div class="bixbox">
      <div class="listupd">
        <div class="bs">
          <div class="bsx">
            <a href="https://donghive.vip/renegade-immortal/" title="Renegade Immortal">
              <div class="limit">
                <div class="status">Ongoing</div>
                <div class="typez">Donghua</div>
                <img src="https://donghive.vip/wp-content/uploads/ri.jpg" />
                <div class="bt"><span class="epx">Ep 171</span></div>
              </div>
              <div class="tt">Renegade Immortal</div>
            </a>
          </div>
        </div>
      </div>
    </div>
    <div class="bixbox">
      <div class="listupd">
        <div class="bs">
          <div class="bsx">
            <a href="https://donghive.vip/soul-land/" title="Soul Land">
              <div class="limit">
                <div class="status">Completed</div>
                <div class="typez">Donghua</div>
                <img src="https://donghive.vip/wp-content/uploads/sl.jpg" />
                <div class="bt"><span class="epx">Ep 263</span></div>
              </div>
              <div class="tt">Soul Land</div>
            </a>
          </div>
        </div>
      </div>
    </div>
  `;

  globalThis.fetch = async () => new Response(sampleDonghiveHome, { status: 200 });
  const res = await donghuaHome.onRequestGet({
    request: new Request('https://x.test/api/stream/donghua/home')
  });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.status, true);
  assert.equal(body.source, 'donghive');
  assert.equal(body.data.ongoing.animeList[0].animeId, 'renegade-immortal');
  assert.equal(body.data.ongoing.animeList[0].episodes, '171');
  assert.equal(body.data.completed.animeList[0].animeId, 'soul-land');
  assert.equal(body.data.completed.animeList[0].episodes, '263');
});

test('stream/donghua/ongoing, completed, schedule, and search parse correctly', async () => {
  const listHtml = `
    <div class="listupd">
      <div class="bs">
        <div class="bsx">
          <a href="https://donghive.vip/battle-through-the-heavens-season-5/">
            <div class="numscore">9.1</div>
            <img data-lazy-src="https://donghive.vip/btth.jpg" />
            <span class="epx">Ep 120</span>
            <div class="tt">Battle Through The Heavens Season 5</div>
          </a>
        </div>
      </div>
    </div>
    <div class="pagination">
      <span class="page-numbers current">1</span>
      <a class="page-numbers" href="/page/2/">2</a>
      <a class="next page-numbers" href="/page/2/">Next</a>
    </div>
  `;

  globalThis.fetch = async () => new Response(listHtml, { status: 200 });

  const resOngoing = await donghuaOngoing.onRequestGet({
    request: new Request('https://x.test/api/stream/donghua/ongoing?page=1')
  });
  const bodyOngoing = await resOngoing.json();
  assert.equal(resOngoing.status, 200);
  assert.equal(bodyOngoing.data.animeList[0].animeId, 'battle-through-the-heavens-season-5');
  assert.equal(bodyOngoing.pagination.hasNextPage, true);

  const resCompleted = await donghuaCompleted.onRequestGet({
    request: new Request('https://x.test/api/stream/donghua/completed?page=1')
  });
  const bodyCompleted = await resCompleted.json();
  assert.equal(bodyCompleted.data.animeList[0].score, '9.1');

  const resSearch = await donghuaSearch.onRequestGet({
    request: new Request('https://x.test/api/stream/donghua/search?q=battle')
  });
  const bodySearch = await resSearch.json();
  assert.equal(bodySearch.query, 'battle');
  assert.equal(bodySearch.data.animeList[0].animeId, 'battle-through-the-heavens-season-5');

  const scheduleHtml = `
    <div class="bixbox schedulepage">
      <div class="releases"><h3>Senin</h3></div>
      <div class="listupd">
        <div class="bs">
          <div class="bsx">
            <a href="https://donghive.vip/renegade-immortal/">
              <img src="https://donghive.vip/ri.jpg" />
              <div class="tt">Renegade Immortal</div>
              <div class="sb">Ep 172</div>
              <div class="epx">10:00</div>
            </a>
          </div>
        </div>
      </div>
    </div>
  `;
  globalThis.fetch = async () => new Response(scheduleHtml, { status: 200 });
  const resSchedule = await donghuaSchedule.onRequestGet({
    request: new Request('https://x.test/api/stream/donghua/schedule')
  });
  const bodySchedule = await resSchedule.json();
  assert.equal(bodySchedule.data.scheduleList[0].title, 'Senin');
  assert.equal(bodySchedule.data.scheduleList[0].animeList[0].animeId, 'renegade-immortal');
});

test('stream/donghua/detail, episode, and server follow exact schema parity', async () => {
  const detailHtml = `
    <h1 class="entry-title">Renegade Immortal</h1>
    <div class="thumb"><img src="https://donghive.vip/ri.jpg" /></div>
    <div class="rating"><strong>Rating 9.2</strong></div>
    <div class="spe">
      <span><b>Status:</b> Ongoing</span>
      <span><b>Studio:</b> Build Dream</span>
      <span><b>Network:</b> Tencent Penguin Pictures</span>
      <span><b>Type:</b> Donghua</span>
      <span><b>Duration:</b> 20 min</span>
      <span><b>Released:</b> 2023</span>
    </div>
    <div class="genxed">
      <a href="https://donghive.vip/genres/action/">Action</a>
      <a href="https://donghive.vip/genres/cultivation/">Cultivation</a>
    </div>
    <div class="entry-content" itemprop="description">
      <p>Kisah kultivasi Wang Lin menentang takdir langit.</p>
    </div>
    <div class="eplister">
      <ul>
        <li>
          <a href="https://donghive.vip/renegade-immortal-episode-171-subtitle-indonesia/">
            <div class="epl-num">171</div>
            <div class="epl-title">Episode 171</div>
            <div class="epl-date">December 11, 2026</div>
          </a>
        </li>
      </ul>
    </div>
  `;

  globalThis.fetch = async () => new Response(detailHtml, { status: 200 });
  const resDetail = await donghuaDetail.onRequestGet({
    request: new Request('https://x.test/api/stream/donghua/detail?id=renegade-immortal')
  });
  const bodyDetail = await resDetail.json();

  assert.equal(resDetail.status, 200);
  assert.equal(bodyDetail.data.details.title, 'Renegade Immortal');
  assert.equal(bodyDetail.data.details.studios, 'Build Dream');
  assert.equal(bodyDetail.data.details.producers, 'Tencent Penguin Pictures');
  assert.equal(bodyDetail.data.details.genreList[0].genreId, 'action');
  assert.equal(
    bodyDetail.data.details.episodeList[0].episodeId,
    'renegade-immortal-episode-171-subtitle-indonesia'
  );

  const iframeHtml = Buffer.from(
    '<iframe src="https://geo.dailymotion.com/player.html?video=x9abcde" allowfullscreen></iframe>'
  ).toString('base64');

  const episodeHtml = `
    <h1 class="entry-title">Renegade Immortal Episode 171 Subtitle Indonesia</h1>
    <div id="pembed"><iframe src="https://geo.dailymotion.com/player.html?video=x9abcde"></iframe></div>
    <select class="mirror">
      <option value="">Select Video Server</option>
      <option value="${iframeHtml}">Dailymotion</option>
    </select>
    <div class="naveps">
      <div class="nvs"><a href="https://donghive.vip/renegade-immortal-episode-170-subtitle-indonesia/" rel="prev">Prev</a></div>
      <div class="nvsc"><a href="https://donghive.vip/renegade-immortal/">All Episodes</a></div>
    </div>
    <div class="soraddlx">
      <div class="soraurlx">
        <strong>1080p</strong>
        <a href="https://dl.test/1080p">Terabox</a>
      </div>
    </div>
  `;

  globalThis.fetch = async () => new Response(episodeHtml, { status: 200 });
  const resEp = await donghuaEpisode.onRequestGet({
    request: new Request(
      'https://x.test/api/stream/donghua/episode?id=renegade-immortal-episode-171-subtitle-indonesia'
    )
  });
  const bodyEp = await resEp.json();

  assert.equal(resEp.status, 200);
  assert.equal(
    bodyEp.data.details.defaultStreamingUrl,
    'https://geo.dailymotion.com/player.html?video=x9abcde'
  );
  assert.equal(bodyEp.data.details.animeId, 'renegade-immortal');
  assert.equal(bodyEp.data.details.hasPrevEpisode, true);
  assert.equal(bodyEp.data.details.hasNextEpisode, false);

  const serverId = bodyEp.data.details.server.qualityList[0].serverList[0].serverId;
  const resSrv = await donghuaServer.onRequestGet({
    request: new Request(`https://x.test/api/stream/donghua/server?id=${encodeURIComponent(serverId)}`)
  });
  const bodySrv = await resSrv.json();

  assert.equal(resSrv.status, 200);
  assert.equal(bodySrv.data.url, 'https://geo.dailymotion.com/player.html?video=x9abcde');
});

test('stream/donghua required params validation returns 400', async () => {
  for (const [mod, url] of [
    [donghuaSearch, 'https://x.test/api/stream/donghua/search'],
    [donghuaDetail, 'https://x.test/api/stream/donghua/detail'],
    [donghuaEpisode, 'https://x.test/api/stream/donghua/episode'],
    [donghuaServer, 'https://x.test/api/stream/donghua/server']
  ]) {
    const res = await mod.onRequestGet({ request: new Request(url) });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.status, false);
  }
});
