import React, { useEffect, useState } from 'react';
import { TerminalIcon, WhatsAppIcon } from './Icons.jsx';
import { SITE_CONFIG } from '../config/site.js';

export default function Footer({ navigate, compact = false, liveStatus = null }) {
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setShowScrollTop(window.scrollY > 360);
    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateVisibility);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const statusText = !liveStatus
    ? 'Belum dicek'
    : liveStatus.ok
      ? `Operational · ${liveStatus.ms}ms`
      : 'Tidak terjangkau';
  const handleNav = (e, to) => {
    e.preventDefault();
    navigate(to);
  };

  return (
    <>
      {compact ? (
        <footer className="footer footer-compact">
          <div className="container footer-compact-inner">
            <span className="footer-compact-copy">
              © 2026 SnyderAPI · api.adamsnyder.my.id
            </span>
            <nav className="footer-compact-links" aria-label="Navigasi footer">
              <a
                className="footer-compact-link footer-compact-wa"
                href={SITE_CONFIG.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={14} />
                <span>{SITE_CONFIG.whatsappChannelLabel}</span>
              </a>
              <a
                className="footer-compact-link footer-compact-home"
                href="/"
                onClick={(e) => handleNav(e, '/')}
              >
                Kembali ke Home
              </a>
            </nav>
          </div>
        </footer>
      ) : (
        <footer className="footer">
          <div className="container footer-grid">
            <div>
              <div className="brand">
                <span className="brand-icon">
                  <TerminalIcon size={18} />
                </span>
                <strong>SnyderAPI</strong>
              </div>
              <p className="footer-desc">
                Free REST API layer for AI chat, media downloads, converters,
                and widgets — all reachable with a simple HTTP request. No API keys.
              </p>
            </div>
            <div>
              <h4>NAVIGASI</h4>
              <ul>
                <li>
                  <a href="/" onClick={(e) => handleNav(e, '/')}>
                    Home
                  </a>
                </li>
                <li>
                  <a href="/endpoints" onClick={(e) => handleNav(e, '/endpoints')}>
                    Endpoints
                  </a>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.whatsappChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-wa-link"
                  >
                    <WhatsAppIcon size={14} />
                    <span>{SITE_CONFIG.whatsappChannelLabel}</span>
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4>STATUS</h4>
              <div className="status-line" aria-live="polite">
                <span className={`dot ${liveStatus ? (liveStatus.ok ? 'dot-ok' : 'dot-error') : 'dot-idle'}`}></span>
                {statusText}
              </div>
              <small className="copy">© 2026 SnyderAPI · api.adamsnyder.my.id</small>
            </div>
          </div>
        </footer>
      )}

      <button
        type="button"
        className={`scroll-top ${showScrollTop ? 'visible' : ''}`}
        aria-label="Kembali ke atas"
        onClick={scrollToTop}
        tabIndex={showScrollTop ? 0 : -1}
        aria-hidden={!showScrollTop}
      >
        ↑
      </button>
    </>
  );
}
