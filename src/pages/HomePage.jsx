import React, { useState, useEffect, useRef } from 'react';
import { ENDPOINTS } from '../data/endpoints.js';
import {
  ArrowRightIcon,
  ActivityIcon,
  BoltIcon,
  CopyIcon,
  CheckIcon,
  CategoryIcon
} from '../components/Icons.jsx';
import { copyText } from '../utils/clipboard.js';

const CODE_TABS = [
  { id: 'js', label: 'fetch.js' },
  { id: 'curl', label: 'cURL' },
  { id: 'py', label: 'python' },
  { id: 'php', label: 'php' }
];

const HERO_SNIPPETS = {
  js: {
    plain: `// JavaScript · Fetch API\nconst res = await fetch("https://api.adamsnyder.my.id/api/chat?text=Halo");\nconst data = await res.json();\nconsole.log(data.result);`,
    render: () => (
      <>
        <span className="ln">1</span> <span className="cm">// JavaScript · Fetch API</span>
        {'\n'}
        <span className="ln">2</span> <span className="kw">const</span> res = <span className="kw">await</span>{' '}
        <span className="fn">fetch</span>(
        <span className="str">"https://api.adamsnyder.my.id/api/chat?text=Halo"</span>);
        {'\n'}
        <span className="ln">3</span> <span className="kw">const</span> data = <span className="kw">await</span> res.
        <span className="fn">json</span>();
        {'\n'}
        <span className="ln">4</span> console.<span className="fn">log</span>(data.result);
      </>
    )
  },
  curl: {
    plain: `# cURL · Terminal\ncurl -s "https://api.adamsnyder.my.id/api/chat?text=Halo" \\\n  -H "Accept: application/json"`,
    render: () => (
      <>
        <span className="ln">1</span> <span className="cm"># cURL · Terminal</span>
        {'\n'}
        <span className="ln">2</span> curl -s{' '}
        <span className="str">"https://api.adamsnyder.my.id/api/chat?text=Halo"</span> \{'\n'}
        <span className="ln">3</span>   -H <span className="str">"Accept: application/json"</span>
      </>
    )
  },
  py: {
    plain: `# Python · requests\nimport requests\nres = requests.get("https://api.adamsnyder.my.id/api/chat", params={"text": "Halo"})\nprint(res.json()["result"])`,
    render: () => (
      <>
        <span className="ln">1</span> <span className="cm"># Python · requests</span>
        {'\n'}
        <span className="ln">2</span> <span className="kw">import</span> requests
        {'\n'}
        <span className="ln">3</span> res = requests.<span className="fn">get</span>(
        <span className="str">"https://api.adamsnyder.my.id/api/chat"</span>, params={'{'}
        <span className="str">"text"</span>: <span className="str">"Halo"</span>
        {'}'})
        {'\n'}
        <span className="ln">4</span> <span className="fn">print</span>(res.<span className="fn">json</span>()[
        <span className="str">"result"</span>])
      </>
    )
  },
  php: {
    plain: `// PHP · file_get_contents\n$json = file_get_contents("https://api.adamsnyder.my.id/api/status");\n$data = json_decode($json, true);\necho $data['service'];`,
    render: () => (
      <>
        <span className="ln">1</span> <span className="cm">// PHP · file_get_contents</span>
        {'\n'}
        <span className="ln">2</span> $json = <span className="fn">file_get_contents</span>(
        <span className="str">"https://api.adamsnyder.my.id/api/status"</span>);
        {'\n'}
        <span className="ln">3</span> $data = <span className="fn">json_decode</span>($json,{' '}
        <span className="kw">true</span>);
        {'\n'}
        <span className="ln">4</span> <span className="kw">echo</span> $data[
        <span className="str">'service'</span>];
      </>
    )
  }
};

const QUICKSTART_STEPS = [
  {
    step: 'STEP 01',
    title: 'Tanpa Autentikasi',
    description: 'Panggil langsung URL endpoint dengan parameter query standar tanpa perlu daftar akun atau API key.',
    color: '#ef4444',
    soft: 'rgba(239,68,68,0.15)',
    icon: 'grid'
  },
  {
    step: 'STEP 02',
    title: 'Cloudflare Edge Runtime',
    description: 'Berjalan di infrastruktur edge global dengan HTTPS dan header CORS aktif untuk web maupun bot.',
    color: '#f97316',
    soft: 'rgba(249,115,22,0.15)',
    icon: 'sparkles'
  },
  {
    step: 'STEP 03',
    title: 'Respons JSON Standar',
    description: 'Setiap request mengembalikan payload JSON terstruktur dengan indikator status dan pesan error yang jelas.',
    color: '#10b981',
    soft: 'rgba(16,185,129,0.15)',
    icon: 'wrench'
  }
];

const RESPONSE_EXAMPLES = [
  {
    ok: true,
    code: '200 OK',
    url: '/api/dev/color?color=EF4444',
    body: {
      status: true,
      result: {
        hex: '#EF4444',
        rgb: { r: 239, g: 68, b: 68, css: 'rgb(239, 68, 68)' },
        hsl: { h: 0, s: 84, l: 60, css: 'hsl(0, 84%, 60%)' }
      }
    }
  },
  {
    ok: false,
    code: '400 Bad Request',
    url: '/api/dev/color?color=xyz',
    body: { status: false, error: 'Parameter color harus berupa HEX 3 atau 6 digit' }
  }
];

export default function HomePage({ navigate, onToast, liveStatus, onPingLive, checkingStatus = false }) {
  const [codeLang, setCodeLang] = useState('js');
  const [copied, setCopied] = useState(false);
  const mainRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;
    const elements = root.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('in'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  const handleCopyHero = async () => {
    const current = HERO_SNIPPETS[codeLang] || HERO_SNIPPETS.js;
    try {
      await copyText(current.plain);
      setCopied(true);
      onToast('Snippet berhasil disalin');
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      onToast(error.message || 'Gagal menyalin snippet');
    }
  };

  const handleTabKeys = (event) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const index = CODE_TABS.findIndex((tab) => tab.id === codeLang);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % CODE_TABS.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + CODE_TABS.length) % CODE_TABS.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = CODE_TABS.length - 1;
    setCodeLang(CODE_TABS[next].id);
    event.currentTarget.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  const handleGoTo = (event, path) => {
    event.preventDefault();
    navigate(path);
  };

  return (
    <main ref={mainRef}>
      <section className="hero-wrap">
        <div className="container hero">
          <div className="hero-left">
            <div className="status-pill" aria-live="polite">
              <span className={`dot ${liveStatus ? (liveStatus.ok ? 'dot-ok' : 'dot-error') : 'dot-idle'} ${checkingStatus ? 'dot-checking' : ''}`}></span>
              <span>
                {checkingStatus
                  ? 'Checking API status…'
                  : liveStatus
                    ? (liveStatus.ok ? 'API Operational' : 'API Unavailable')
                    : 'API status not checked'}
              </span>
              <span className="pill-free">FREE</span>
            </div>

            <h1>
              The API portal
              <br />
              built for <span className="accent">builders.</span>
            </h1>
            <p className="hero-desc">
              Respons JSON, tanpa API key. Jelajahi endpoint, lihat contoh kode, lalu uji langsung dari browser.
            </p>

            <div className="hero-cta">
              <a
                href="/endpoints"
                className="btn-primary btn-lg"
                onClick={(event) => handleGoTo(event, '/endpoints')}
              >
                Lihat {ENDPOINTS.length} endpoint
                <ArrowRightIcon size={15} />
              </a>
              <button
                type="button"
                className="btn-secondary btn-lg"
                onClick={onPingLive}
                disabled={checkingStatus}
              >
                <ActivityIcon size={15} />
                {checkingStatus ? 'Mengecek…' : 'Cek status API'}
              </button>
            </div>

            <div className="trust-row">
              <span><i className="check">✓</i> Tanpa API key</span>
              <span><i className="check">✓</i> JSON response</span>
              <span><i className="check">✓</i> HTTPS</span>
            </div>
          </div>

          <div className="hero-right">
            <div className="code-card">
              <div className="terminal-topbar">
                <div className="win-dots" aria-hidden="true">
                  <span className="wd red"></span>
                  <span className="wd yellow"></span>
                  <span className="wd green"></span>
                </div>
                <span className="win-title">api.adamsnyder.my.id</span>
                <span className={`win-latency ${liveStatus ? (liveStatus.ok ? '' : 'win-latency-error') : 'win-latency-idle'}`}>
                  <BoltIcon size={12} />
                  {checkingStatus ? 'Checking…' : liveStatus ? (liveStatus.ok ? `${liveStatus.ms}ms` : 'Offline') : 'Not checked'}
                </span>
              </div>

              <div className="code-tabs">
                <div className="tabs-left" role="tablist" aria-label="Bahasa contoh kode" onKeyDown={handleTabKeys}>
                  {CODE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={codeLang === tab.id}
                      tabIndex={codeLang === tab.id ? 0 : -1}
                      className={`code-tab ${codeLang === tab.id ? 'active' : ''}`}
                      onClick={() => setCodeLang(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={`copy-btn ${copied ? 'copied' : ''}`}
                  onClick={handleCopyHero}
                  aria-label="Salin contoh kode"
                >
                  {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <pre className="code-body" role="tabpanel">{(HERO_SNIPPETS[codeLang] || HERO_SNIPPETS.js).render()}</pre>

              <div className="code-response">
                <div className="resp-head">
                  <span>{liveStatus ? 'LIVE /api/status RESPONSE' : 'EXAMPLE RESPONSE'}</span>
                  {liveStatus && (
                    <span className={`status-200 ${liveStatus.ok ? '' : 'status-error'}`}>
                      {liveStatus.httpStatus ? `HTTP ${liveStatus.httpStatus}` : 'OFFLINE'}
                    </span>
                  )}
                </div>
                {liveStatus ? (
                  <pre>{JSON.stringify(liveStatus.data ?? { status: false, error: liveStatus.error || 'API tidak dapat dijangkau' }, null, 2)}</pre>
                ) : (
                  <pre>
                    {'{\n  '}
                    <span className="str-key">"status"</span>: <span className="bool">true</span>,
                    {'\n  '}
                    <span className="str-key">"service"</span>:{' '}
                    <span className="str">"SnyderAPI"</span>,
                    {'\n  '}
                    <span className="str-key">"format"</span>:{' '}
                    <span className="str">"application/json"</span>
                    {'\n}'}
                  </pre>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container categories-showcase" id="quickstart">
        <div className="section-head-row">
          <div>
                        <h2>Mulai dalam hitungan detik</h2>
            <p className="catalog-sub">
              Arsitektur ringan berbasis REST &amp; JSON, siap langsung dihubungkan ke project kamu.
            </p>
          </div>
          <a
            href="/endpoints"
            className="btn-secondary"
            onClick={(event) => handleGoTo(event, '/endpoints')}
          >
            Buka playground <ArrowRightIcon size={14} />
          </a>
        </div>

        <div className="cat-cards-grid">
          {QUICKSTART_STEPS.map((item) => (
            <div
              key={item.title}
              className="card cat-showcase-card reveal"
              style={{ '--cat-color': item.color, '--cat-soft': item.soft }}
            >
              <div className="cat-sc-top">
                <span className="cat-sc-icon">
                  <CategoryIcon name={item.icon} size={18} />
                </span>
                              </div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container ref">
        <h2>Format respons</h2>
        <p className="catalog-sub">Cek field <code>status</code> untuk tahu request berhasil atau gagal.</p>
        <div className="resp-grid">
          {RESPONSE_EXAMPLES.map((item) => (
            <figure key={item.code}>
              <figcaption><b className={item.ok ? 'is-ok' : 'is-error'}>{item.code}</b><code>{item.url}</code></figcaption>
              <pre>{JSON.stringify(item.body, null, 2)}</pre>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
