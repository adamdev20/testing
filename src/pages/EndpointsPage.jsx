import React, { useState, useEffect, useRef, useMemo } from 'react';
import { CATEGORIES, ENDPOINTS, STREAM_SUBSOURCES } from '../data/endpoints.js';
import EndpointCard from '../components/EndpointCard.jsx';
import { SITE_CONFIG } from '../config/site.js';
import { copyText } from '../utils/clipboard.js';
import {
  SearchIcon,
  CloseIcon,
  ChevronDownIcon,
  CategoryIcon,
  CopyIcon,
  CheckIcon
} from '../components/Icons.jsx';

export default function EndpointsPage({
  initialCat = 'Tools',
  initialSource = 'all',
  navNonce = 0,
  onToast
}) {
  const [activeCat, setActiveCat] = useState(() =>
    CATEGORIES.some((c) => c.id === initialCat) ? initialCat : 'Tools'
  );
  const [streamSource, setStreamSource] = useState(() =>
    STREAM_SUBSOURCES.some((s) => s.id === initialSource) ? initialSource : 'all'
  );
  const [query, setQuery] = useState('');
  const [openCats, setOpenCats] = useState(() => (
    initialCat === 'All' ? new Set() : new Set(['Tools'])
  ));
  // Category selection is the default; endpoint playgrounds stay collapsed until requested.
  const [openEps, setOpenEps] = useState(() => new Set());
  // While searching, groups are forced open; this lets the user still collapse one.
  const [searchClosed, setSearchClosed] = useState(() => new Set());
  const [copiedBase, setCopiedBase] = useState(false);
  const searchRef = useRef(null);
  const baseUrl = `https://${SITE_CONFIG.domain}`;

  const handleCopyBaseUrl = async () => {
    try {
      await copyText(baseUrl);
      setCopiedBase(true);
      window.setTimeout(() => setCopiedBase(false), 1500);
      onToast?.('Base URL berhasil disalin');
    } catch (error) {
      onToast?.(error.message || 'Gagal menyalin Base URL');
    }
  };

  useEffect(() => {
    if (initialCat && CATEGORIES.some((c) => c.id === initialCat)) {
      setActiveCat(initialCat);
      setOpenEps(new Set());
      if (initialCat === 'All') setOpenCats(new Set());
    }
    if (initialSource && STREAM_SUBSOURCES.some((s) => s.id === initialSource)) {
      setStreamSource(initialSource);
    }
  }, [initialCat, initialSource, navNonce]);

  // New search term -> reset any per-search collapsed groups.
  useEffect(() => {
    setSearchClosed(new Set());
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const isTyping = target instanceof HTMLElement && (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      );
      const commandSearch = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      const slashSearch = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping;

      if ((commandSearch || slashSearch) && target !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape' && target === searchRef.current) {
        if (query) setQuery('');
        else searchRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [query]);

  const totalCategories = useMemo(
    () => CATEGORIES.filter((c) => c.id !== 'All').length,
    []
  );

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return ENDPOINTS.filter((ep) => {
      const matchCat = activeCat === 'All' || ep.category === activeCat;
      const matchSubSource =
        ep.category !== 'Stream' ||
        streamSource === 'all' ||
        ep.subSource === streamSource;
      const matchQ =
        !q ||
        ep.name.toLowerCase().includes(q) ||
        ep.path.toLowerCase().includes(q) ||
        ep.description.toLowerCase().includes(q) ||
        ep.category.toLowerCase().includes(q) ||
        (ep.subSource && ep.subSource.toLowerCase().includes(q));
      return matchCat && matchSubSource && matchQ;
    });
  }, [activeCat, streamSource, q]);

  const selectCategory = (catId) => {
    setActiveCat(catId);
    // Switching category should never unexpectedly expand a playground.
    setOpenEps(new Set());
    if (catId === 'All') setOpenCats(new Set());
    const url = new URL(window.location.href);
    url.searchParams.set('cat', catId);
    if (catId === 'Stream' && streamSource !== 'all') {
      url.searchParams.set('source', streamSource);
    } else {
      url.searchParams.delete('source');
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  };

  const selectStreamSource = (sourceId) => {
    setStreamSource(sourceId);
    setOpenEps(new Set());
    const url = new URL(window.location.href);
    if (activeCat === 'Stream') {
      if (sourceId === 'all') url.searchParams.delete('source');
      else url.searchParams.set('source', sourceId);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  };

  const toggleCat = (catId) => {
    if (q) {
      setSearchClosed((prev) => {
        const next = new Set(prev);
        if (next.has(catId)) next.delete(catId);
        else next.add(catId);
        return next;
      });
      return;
    }
    setOpenCats((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const toggleEp = (epId) => {
    setOpenEps((prev) => {
      const next = new Set(prev);
      if (next.has(epId)) next.delete(epId);
      else next.add(epId);
      return next;
    });
  };

  const expandAllCats = () => {
    const allIds = CATEGORIES.filter((c) => c.id !== 'All').map((c) => c.id);
    setOpenCats(new Set(allIds));
  };

  const collapseAllCats = () => {
    setOpenCats(new Set());
  };

  const clearSearch = () => {
    setQuery('');
    searchRef.current?.focus();
  };

  const renderStreamSubTabs = () => (
    <div className="stream-subtabs" role="group" aria-label="Filter sumber Stream">
      {STREAM_SUBSOURCES.map((sub) => {
        const count =
          sub.id === 'all'
            ? ENDPOINTS.filter((e) => e.category === 'Stream').length
            : ENDPOINTS.filter((e) => e.category === 'Stream' && e.subSource === sub.id).length;
        const isActive = streamSource === sub.id;
        return (
          <button
            key={sub.id}
            type="button"
            className={`stream-subpill ${isActive ? 'active' : ''}`}
            onClick={() => selectStreamSource(sub.id)}
            aria-pressed={isActive}
          >
            <span className="stream-subpill-title">{sub.name}</span>
            <span className="stream-subpill-provider">{sub.provider}</span>
            <span className="cat-count">{count}</span>
          </button>
        );
      })}
    </div>
  );

  const activeCatObj = CATEGORIES.find((c) => c.id === activeCat);
  const activeSubObj = STREAM_SUBSOURCES.find((s) => s.id === streamSource);
  const catsToShow = CATEGORIES.filter((c) => {
    if (c.id === 'All') return false;
    if (!q) return true;
    return filtered.some((e) => e.category === c.id);
  });

  const allExpanded =
    catsToShow.length > 0 && catsToShow.every((c) => openCats.has(c.id));

  return (
    <main className="container catalog">
      <section className="catalog-header">
        <div className="catalog-top-row">
          <div>
            <span className="eyebrow eyebrow-dash">ENDPOINT CATALOG</span>
            <h1>Jelajahi &amp; Uji API</h1>
            <p className="catalog-sub">
              <strong>{ENDPOINTS.length}</strong> endpoint aktif di{' '}
              <strong>{totalCategories}</strong> kategori. Pilih endpoint, isi parameter,
              lalu eksekusi langsung dari browser.
            </p>
            <div className="catalog-base-url">
              <span className="catalog-base-label">BASE URL</span>
              <code>{baseUrl}</code>
              <button type="button" className={copiedBase ? 'copied' : ''} onClick={handleCopyBaseUrl} aria-label="Salin API base URL">
                {copiedBase ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                <span>{copiedBase ? 'Tersalin' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {activeCat === 'All' && !q && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={allExpanded ? collapseAllCats : expandAllCats}
            >
              {allExpanded ? 'Tutup Semua' : 'Buka Semua'}
            </button>
          )}
        </div>

        <div className="search-wrap">
          <SearchIcon size={17} />
          <input
            ref={searchRef}
            className="search-input"
            type="search"
            aria-label="Cari endpoint berdasarkan nama, path, atau deskripsi"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, path (/api/...), atau deskripsi endpoint..."
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              aria-label="Hapus pencarian"
              onClick={clearSearch}
            >
              <CloseIcon size={14} />
            </button>
          )}
          {!query && <span className="search-kbd">/</span>}
        </div>

        <div className="cat-pills" aria-label="Filter kategori API">
          {CATEGORIES.map((cat) => {
            const count =
              cat.id === 'All'
                ? ENDPOINTS.length
                : ENDPOINTS.filter((e) => e.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                className={`cat-pill ${activeCat === cat.id ? 'active' : ''}`}
                onClick={() => selectCategory(cat.id)}
                aria-pressed={activeCat === cat.id}
              >
                <CategoryIcon name={cat.icon} size={15} />
                <span>{cat.name}</span>
                <span className="cat-count">{count}</span>
              </button>
            );
          })}
        </div>

        {activeCat === 'Stream' && renderStreamSubTabs()}
      </section>

      <section className="catalog-results" aria-label="Daftar endpoint">
        <div className="catalog-results-meta" aria-live="polite">
          <span key={`${activeCat}-${streamSource}-${q}-${filtered.length}`} className="results-pop">
            <strong>{filtered.length}</strong> endpoint{' '}
            {q
              ? 'ditemukan'
              : activeCat === 'All'
                ? 'tersedia'
                : activeCat === 'Stream' && streamSource !== 'all'
                  ? `di Stream · ${activeSubObj?.name} (${activeSubObj?.provider})`
                  : `di ${activeCatObj?.name || activeCat}`}
          </span>
        </div>
        {activeCat !== 'All' ? (
          filtered.length > 0 ? (
            <div className="ep-direct-list">
              {filtered.map((ep) => (
                <EndpointCard
                  key={ep.id}
                  ep={ep}
                  isOpen={openEps.has(ep.id)}
                  onToggle={() => toggleEp(ep.id)}
                  onToast={onToast}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>
                {q ? (
                  <>
                    Tidak ada endpoint di kategori{' '}
                    <strong>{activeCatObj?.name || activeCat}</strong> yang cocok dengan "
                    <code>{query}</code>".
                  </>
                ) : (
                  <>
                    Belum ada endpoint yang tersedia di kategori ini.
                  </>
                )}
              </p>
              {q && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ marginTop: '10px' }}
                  onClick={clearSearch}
                >
                  Reset pencarian
                </button>
              )}
            </div>
          )
        ) : catsToShow.length > 0 ? (
          catsToShow.map((cat) => {
            const eps = filtered.filter((e) => e.category === cat.id);
            const isOpen = q ? !searchClosed.has(cat.id) : openCats.has(cat.id);
            return (
              <div
                key={cat.id}
                className={`cat-group ${isOpen ? 'open' : ''}`}
                style={{ '--accent': cat.color, '--accent-soft': cat.soft }}
              >
                <button
                  type="button"
                  className="cat-group-head"
                  onClick={() => toggleCat(cat.id)}
                  aria-expanded={isOpen}
                >
                  <span className="cat-accent-bar"></span>
                  <span className="cat-head-left">
                    <span className="cat-icon-box">
                      <CategoryIcon name={cat.icon} size={18} />
                    </span>
                    <span>
                      <span className="cat-title">{cat.name}</span>
                      <span className="cat-sub">
                        {cat.id === 'Stream'
                          ? `${eps.length} endpoint (Anime & Donghua)`
                          : `${eps.length} endpoint tersedia`}
                      </span>
                    </span>
                  </span>
                  <span className="cat-head-right">
                    <span className="cat-count-pill">{eps.length}</span>
                    <span className="chev-btn">
                      <ChevronDownIcon size={15} />
                    </span>
                  </span>
                </button>

                {isOpen && (
                  <div className="cat-group-body">
                    {cat.id === 'Stream' && (
                      <div style={{ paddingTop: '12px' }}>
                        {renderStreamSubTabs()}
                      </div>
                    )}
                    {eps.length > 0 ? (
                      eps.map((ep) => (
                        <EndpointCard
                          key={ep.id}
                          ep={ep}
                          isOpen={openEps.has(ep.id)}
                          onToggle={() => toggleEp(ep.id)}
                          onToast={onToast}
                        />
                      ))
                    ) : (
                      <div className="empty-cat">
                        Belum ada endpoint yang tersedia di kategori ini.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="empty-state">
            <p>
              Tidak ada endpoint yang cocok dengan "<code>{query}</code>".
            </p>
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: '10px' }}
              onClick={clearSearch}
            >
              Reset pencarian
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
