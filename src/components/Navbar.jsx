import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  TerminalIcon,
  HomeIcon,
  LayersIcon
} from './Icons.jsx';

export default function Navbar({ route, navigate, onPingLive, liveStatus, checkingStatus = false }) {
  const isEndpoints = route === '/endpoints';
  const pillRef = useRef(null);
  const [indicator, setIndicator] = useState(null);

  // Slide a highlight behind the active tab (measured, so it works on desktop + mobile layouts).
  useLayoutEffect(() => {
    const measure = () => {
      const pill = pillRef.current;
      const active = pill?.querySelector('a.active');
      if (!pill || !active) return;
      setIndicator({ x: active.offsetLeft, w: active.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    if (document.fonts?.ready) document.fonts.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [route]);

  const handleLink = (e, to) => {
    e.preventDefault();
    navigate(to);
  };

  return (
    <header className="navbar">
      <div className="nav-inner">
        <div className="nav-top-row">
          <a href="/" className="brand" onClick={(e) => handleLink(e, '/')}>
            <span className="brand-icon">
              <TerminalIcon size={17} />
            </span>
            <span className="brand-text">
              <strong>SnyderAPI</strong>
              <small>api.adamsnyder.my.id</small>
            </span>
            <span className="badge-ver">v2.0</span>
          </a>

          <div className="nav-actions">
            <button
              type="button"
              className="btn-status-pill"
              onClick={onPingLive}
              disabled={checkingStatus}
              title="Cek status live /api/status"
              aria-label="Periksa status API"
            >
              <span className={`dot ${liveStatus ? (liveStatus.ok ? 'dot-ok' : 'dot-error') : 'dot-idle'} ${checkingStatus ? 'dot-checking' : ''}`}></span>
              <span className="status-label" aria-live="polite">
                {checkingStatus ? 'Checking…' : liveStatus ? (liveStatus.ok ? `${liveStatus.ms}ms` : 'API Offline') : 'Ping API'}
              </span>
            </button>
          </div>
        </div>

        <nav
          ref={pillRef}
          className={`nav-pill ${indicator ? 'has-indicator' : ''}`}
          aria-label="Main navigation"
        >
          {indicator && (
            <span
              className="nav-indicator"
              aria-hidden="true"
              style={{ '--x': `${indicator.x}px`, '--w': `${indicator.w}px` }}
            />
          )}
          <a
            href="/"
            className={!isEndpoints ? 'active' : ''}
            aria-current={!isEndpoints ? 'page' : undefined}
            onClick={(e) => handleLink(e, '/')}
          >
            <HomeIcon size={14} />
            <span>Home</span>
          </a>
          <a
            href="/endpoints"
            className={isEndpoints ? 'active' : ''}
            aria-current={isEndpoints ? 'page' : undefined}
            onClick={(e) => handleLink(e, '/endpoints')}
          >
            <LayersIcon size={14} />
            <span>Endpoints</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
