import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Toast from './components/Toast.jsx';
import HomePage from './pages/HomePage.jsx';
import EndpointsPage from './pages/EndpointsPage.jsx';

function parseLocation() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const rawCat = params.has('cat') ? (params.get('cat') || 'Tools') : 'Tools';
  const isLegacyAnime = rawCat.toLowerCase() === 'anime';
  const rawSource = (params.get('source') || '').toLowerCase();

  return {
    route: pathname === '/endpoints' ? '/endpoints' : '/',
    cat: isLegacyAnime ? 'Stream' : rawCat,
    source: isLegacyAnime
      ? 'anime'
      : ['all', 'anime', 'donghua'].includes(rawSource)
        ? rawSource
        : 'all'
  };
}

export default function App() {
  const [loc, setLoc] = useState(parseLocation);
  const [toast, setToast] = useState({ message: '', visible: false });
  const [liveStatus, setLiveStatus] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [navNonce, setNavNonce] = useState(0);
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast({ message, visible: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2400);
  }, []);

  const navigate = useCallback((to) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setLoc(parseLocation());
    // Lets the Endpoints page re-sync even when the route/category string is unchanged.
    setNavNonce((n) => n + 1);
    if (!url.hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setLoc(parseLocation());
      setNavNonce((n) => n + 1);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep route transitions and browser back/forward from restoring a mid-page scroll position.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [loc.route, loc.cat]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const pingLive = useCallback(async () => {
    if (checkingStatus) return;

    const start = performance.now();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    setCheckingStatus(true);
    try {
      const statusUrl = import.meta.env.DEV
        ? '/api/status'
        : ((window.location.hostname === 'localhost' || window.location.hostname.startsWith('127.'))
          ? 'https://api.adamsnyder.my.id/api/status'
          : '/api/status');
      const res = await fetch(statusUrl, {
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      const rawText = await res.text();
      const ms = Math.round(performance.now() - start);
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Response bukan JSON (HTTP ${res.status})`);
      }

      const ok = res.ok && data?.status !== false && data?.operational !== false;
      setLiveStatus({ ok, data, ms, httpStatus: res.status });
      showToast(
        ok
          ? `API aktif · HTTP ${res.status} · ${ms}ms`
          : `API merespons error · HTTP ${res.status} · ${ms}ms`
      );
    } catch (e) {
      const ms = Math.round(performance.now() - start);
      const message = e.name === 'AbortError' ? 'Request timeout setelah 10 detik' : e.message;
      setLiveStatus({ ok: false, data: null, ms, httpStatus: null, error: message });
      showToast('API tidak dapat dijangkau: ' + message);
    } finally {
      window.clearTimeout(timeout);
      setCheckingStatus(false);
    }
  }, [checkingStatus, showToast]);

  const isEndpoints = loc.route === '/endpoints';

  return (
    <>
      <Navbar
        route={loc.route}
        navigate={navigate}
        onPingLive={pingLive}
        liveStatus={liveStatus}
        checkingStatus={checkingStatus}
      />

      {isEndpoints ? (
        <EndpointsPage
          initialCat={loc.cat}
          initialSource={loc.source}
          navNonce={navNonce}
          onToast={showToast}
        />
      ) : (
        <HomePage
          navigate={navigate}
          onToast={showToast}
          liveStatus={liveStatus}
          onPingLive={pingLive}
          checkingStatus={checkingStatus}
        />
      )}

      <Footer navigate={navigate} compact={isEndpoints} liveStatus={liveStatus} />
      <Toast message={toast.message} visible={toast.visible} />
    </>
  );
}
