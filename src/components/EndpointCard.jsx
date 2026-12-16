import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ChevronDownIcon,
  PlayIcon,
  CopyIcon,
  CheckIcon
} from './Icons.jsx';
import { copyText } from '../utils/clipboard.js';
import { highlightJson } from '../utils/highlightJson.jsx';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
}

function getDisplayOrigin() {
  if (typeof window === 'undefined') return 'https://api.adamsnyder.my.id';
  const { origin, protocol } = window.location;
  if (origin.includes('localhost') || origin.includes('127.') || protocol === 'file:') {
    return 'https://api.adamsnyder.my.id';
  }
  return origin;
}

export default function EndpointCard({ ep, isOpen, onToggle, onToast }) {
  const initialValues = useMemo(() => {
    const init = {};
    ep.params.forEach((p) => {
      init[p.name] = p.defaultValue ?? '';
    });
    return init;
  }, [ep.params]);

  const [paramValues, setParamValues] = useState(initialValues);
  const [lang, setLang] = useState('js');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedResp, setCopiedResp] = useState(false);
  const [showIntegration, setShowIntegration] = useState(false);
  const [loading, setLoading] = useState(false);
  const [responseState, setResponseState] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const feedbackTimers = useRef({});
  const abortRef = useRef(null);

  useEffect(() => () => {
    Object.values(feedbackTimers.current).forEach((timer) => window.clearTimeout(timer));
    // Cancel an in-flight request if the card unmounts (e.g. category switch).
    abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!isOpen) setShowIntegration(false);
  }, [isOpen]);

  const showCopied = (key, setter) => {
    setter(true);
    window.clearTimeout(feedbackTimers.current[key]);
    feedbackTimers.current[key] = window.setTimeout(() => setter(false), 1500);
  };

  const queryString = useMemo(() => {
    const qs = new URLSearchParams();
    ep.params.forEach((p) => {
      const val = paramValues[p.name] ?? '';
      if (val !== '') qs.append(p.name, val);
    });
    return qs.toString();
  }, [ep.params, paramValues]);

  const fullUrl = useMemo(() => {
    const origin = getDisplayOrigin();
    return `${origin}${ep.path}${queryString ? `?${queryString}` : ''}`;
  }, [ep.path, queryString]);

  const localPath = `${ep.path}${queryString ? `?${queryString}` : ''}`;
  // In Vite dev, use the local functions middleware. In preview/production, use the deployed API origin.
  const executeUrl = import.meta.env.DEV ? localPath : fullUrl;

  const snippet = useMemo(() => {
    if (lang === 'curl') {
      return `curl -s "${fullUrl}" \\\n  -H "Accept: application/json"`;
    }
    if (lang === 'py') {
      return `import requests\n\nres = requests.get("${fullUrl}")\nprint(res.json())`;
    }
    if (lang === 'php') {
      return `<?php\n$res = file_get_contents("${fullUrl}");\n$data = json_decode($res, true);\nprint_r($data);`;
    }
    return `const response = await fetch("${fullUrl}", {\n  headers: { Accept: "application/json" }\n});\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`);\nconst data = await response.json();\nconsole.log(data);`;
  }, [lang, fullUrl]);

  const handleParamChange = (name, value) => {
    setParamValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleResetParams = () => {
    setParamValues(initialValues);
    setFieldErrors({});
    onToast('Parameter di-reset ke default');
  };

  const handleCopyUrl = async () => {
    try {
      await copyText(fullUrl);
      showCopied('url', setCopiedUrl);
      onToast('URL berhasil disalin');
    } catch (error) {
      onToast(error.message || 'Gagal menyalin URL');
    }
  };

  const handleCopyCode = async () => {
    try {
      await copyText(snippet);
      showCopied('code', setCopiedCode);
      onToast('Kode integrasi berhasil disalin');
    } catch (error) {
      onToast(error.message || 'Gagal menyalin kode');
    }
  };

  const handleCopyResp = async () => {
    if (!responseState?.body) return;
    try {
      await copyText(responseState.body);
      showCopied('response', setCopiedResp);
      onToast('JSON response berhasil disalin');
    } catch (error) {
      onToast(error.message || 'Gagal menyalin response');
    }
  };

  const handleExecute = async () => {
    if (loading) return; // Enter-key spam must not fire duplicate requests.
    const missing = ep.params.filter((param) =>
      param.required && !String(paramValues[param.name] ?? '').trim()
    );
    const invalidUrls = ep.params.filter((param) => {
      if (param.type !== 'url') return false;
      const value = String(paramValues[param.name] ?? '').trim();
      if (!value) return false;
      try {
        const parsed = new URL(value);
        return !['http:', 'https:'].includes(parsed.protocol);
      } catch {
        return true;
      }
    });
    if (missing.length || invalidUrls.length) {
      const errors = {};
      missing.forEach((param) => { errors[param.name] = 'Wajib diisi'; });
      invalidUrls.forEach((param) => { errors[param.name] = 'URL harus diawali http:// atau https://'; });
      setFieldErrors(errors);
      const firstBad = (missing[0] || invalidUrls[0]).name;
      window.requestAnimationFrame(() => document.getElementById(`inp_${ep.id}_${firstBad}`)?.focus());
      setResponseState({
        ok: false,
        meta: 'VALIDATION ERROR',
        httpStatus: null,
        durationMs: null,
        sizeBytes: null,
        body: JSON.stringify({
          status: false,
          error: [
            missing.length ? `Parameter wajib diisi: ${missing.map((param) => param.name).join(', ')}` : null,
            invalidUrls.length ? `URL tidak valid: ${invalidUrls.map((param) => param.name).join(', ')}` : null
          ].filter(Boolean).join('. '),
          missing: missing.map((param) => param.name),
          invalid: invalidUrls.map((param) => param.name)
        }, null, 2)
      });
      return;
    }

    setFieldErrors({});
    setLoading(true);
    setResponseState({
      ok: true,
      meta: 'REQUEST IN PROGRESS',
      httpStatus: null,
      durationMs: null,
      sizeBytes: null,
      body: 'Mengirim request...'
    });
    const startedAt = performance.now();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 60000);

    try {
      const res = await fetch(executeUrl, {
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      const rawText = await res.text();
      const durationMs = Math.round(performance.now() - startedAt);
      const sizeBytes = new TextEncoder().encode(rawText).length;
      const contentType = res.headers.get('content-type') || 'unknown';

      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {
          status: false,
          error: `Server mengembalikan respons non-JSON (HTTP ${res.status}).`,
          contentType,
          preview: rawText.trim().slice(0, 3000)
        };
      }

      const isJson = contentType.toLowerCase().includes('json');
      const requestOk = res.ok && isJson && data?.status !== false && data?.operational !== false;
      const body = JSON.stringify(data, null, 2);
      setResponseState({
        ok: requestOk,
        meta: `${res.status} ${res.statusText || (requestOk ? 'OK' : 'ERROR')}`,
        httpStatus: res.status,
        durationMs,
        sizeBytes,
        contentType,
        body
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - startedAt);
      const message = err.name === 'AbortError'
        ? 'Request timeout setelah 60 detik'
        : (err.message || 'Request gagal');
      setResponseState({
        ok: false,
        meta: err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK ERROR',
        httpStatus: null,
        durationMs,
        sizeBytes: null,
        contentType: null,
        body: JSON.stringify({ status: false, error: message }, null, 2)
      });
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  };

  return (
    <div className={`ep-item ${isOpen ? 'open' : ''}`}>
      <button
        type="button"
        className="ep-summary"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={isOpen ? `ep-body-${ep.id}` : undefined}
      >
        <span className="ep-summary-main">
          <span className="ep-method-row">
            <span className="method-badge">{ep.method}</span>
            {ep.subSource && (
              <span className={`subsource-badge subsource-${ep.subSource}`}>
                {ep.subSource === 'donghua' ? 'DONGHUA · DONGHIVE' : 'ANIME · OTAKUDESU'}
              </span>
            )}
            <strong className="ep-title">{ep.name}</strong>
          </span>
          <code className="ep-path">{ep.path}</code>
          <span className="ep-desc">{ep.description}</span>
        </span>
        <span className="ep-expand-btn">
          <ChevronDownIcon size={15} />
        </span>
      </button>

      {isOpen && (
        <div className="ep-body" id={`ep-body-${ep.id}`} role="region" aria-label={`${ep.name} playground`}>
          <div className="step-row">
            <div className="step-num">1</div>
            <div className="step-content">
              <div className="step-title">
                Request URL <small>· JSON output</small>
              </div>
              <div className="url-bar">
                <div className="url-preview">
                  <span className="get-tag">{ep.method}</span>
                  <span className="url-string" title={fullUrl}>{fullUrl}</span>
                </div>
                <div className="url-actions">
                  <button
                    type="button"
                    className={`btn-copy-url ${copiedUrl ? 'copied' : ''}`}
                    onClick={handleCopyUrl}
                  >
                    {copiedUrl ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                    {copiedUrl ? 'Tersalin' : 'Salin URL'}
                  </button>
                  <a
                    href={executeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-copy-url"
                    title="Buka response JSON di tab baru"
                  >
                    Buka ↗
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="step-row">
            <div className="step-num">2</div>
            <div className="step-content">
              <div className="step-title-row">
                <div className="step-title" style={{ marginBottom: 0 }}>
                  Parameter <small>· {ep.params.length} field</small>
                </div>
                {ep.params.length > 0 && (
                  <button
                    type="button"
                    className="btn-reset-mini"
                    onClick={handleResetParams}
                  >
                    Reset default
                  </button>
                )}
              </div>

              {ep.params.length > 0 ? (
                ep.params.map((p) => (
                  <div className="param-block" key={p.name}>
                    <div className="param-head">
                      <label className="param-name" htmlFor={`inp_${ep.id}_${p.name}`}>
                        {p.name}
                        {p.required && <span className="req-tag">required</span>}
                      </label>
                      <span className="param-type">{p.type || 'string'}</span>
                    </div>

                    {Array.isArray(p.options) && p.options.length > 0 ? (
                      <select
                        id={`inp_${ep.id}_${p.name}`}
                        className={`param-input param-select ${fieldErrors[p.name] ? 'is-invalid' : ''}`}
                        value={paramValues[p.name] ?? ''}
                        required={Boolean(p.required)}
                        onChange={(e) => handleParamChange(p.name, e.target.value)}
                      >
                        {p.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={`inp_${ep.id}_${p.name}`}
                        className={`param-input ${fieldErrors[p.name] ? 'is-invalid' : ''}`}
                        aria-invalid={Boolean(fieldErrors[p.name])}
                        value={paramValues[p.name] ?? ''}
                        type={p.type === 'url' ? 'url' : p.type === 'number' ? 'number' : 'text'}
                        required={Boolean(p.required)}
                        placeholder={p.defaultValue || `Masukkan ${p.name}...`}
                        onChange={(e) => handleParamChange(p.name, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleExecute();
                        }}
                      />
                    )}

                    {fieldErrors[p.name] && <div className="field-error" role="alert">{fieldErrors[p.name]}</div>}
                    {p.helper && <div className="param-helper">{p.helper}</div>}
                  </div>
                ))
              ) : (
                <div className="empty-cat" style={{ marginBottom: '10px' }}>
                  Tanpa parameter. Langsung klik tombol di bawah untuk eksekusi.
                </div>
              )}

              <div className="exec-row">
                <button
                  type="button"
                  className="btn-execute"
                  onClick={handleExecute}
                  disabled={loading}
                >
                  {loading ? <span className="spinner" aria-hidden="true"></span> : <PlayIcon size={14} />}
                  {loading ? 'Executing…' : 'Execute Request'}
                </button>
                <span className="exec-hint">Tekan <kbd className="kbd">Enter</kbd> di field untuk eksekusi</span>
              </div>

              {responseState && (
                <section className="response-box" aria-label="Hasil response API" aria-live="polite">
                  <div className="response-viewer-head">
                    <div className="response-viewer-title">
                      <span className="response-eyebrow">RESPONSE</span>
                      <strong>JSON body</strong>
                    </div>
                    <div className="resp-actions">
                      <span className={`response-http-pill ${responseState.ok ? 'is-ok' : 'is-error'}`}>
                        {responseState.httpStatus ? `HTTP ${responseState.httpStatus}` : responseState.meta}
                      </span>
                      <button
                        type="button"
                        className="resp-mini-btn"
                        onClick={handleCopyResp}
                        aria-label="Salin response JSON"
                      >
                        {copiedResp ? 'Tersalin' : 'Copy JSON'}
                      </button>
                      <button
                        type="button"
                        className="resp-mini-btn"
                        onClick={() => setResponseState(null)}
                        aria-label="Tutup response viewer"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                  <div className="response-stats">
                    <span>{responseState.meta}</span>
                    <span>{responseState.durationMs == null ? '—' : `${responseState.durationMs} ms`}</span>
                    <span>{formatBytes(responseState.sizeBytes)}</span>
                    {responseState.contentType && <span className="response-content-type">{responseState.contentType}</span>}
                  </div>
                  {loading ? (
                    <div className="skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
                  ) : (
                    <pre className="response-json">{highlightJson(responseState.body)}</pre>
                  )}
                </section>
              )}
            </div>
          </div>

          <div className="integration-section">
            <button
              type="button"
              className="integration-toggle"
              onClick={() => setShowIntegration((current) => !current)}
              aria-expanded={showIntegration}
              aria-controls={showIntegration ? `integration-${ep.id}` : undefined}
            >
              <span className="integration-toggle-copy">
                <strong>Kode integrasi</strong>
                <small>JavaScript, cURL, Python, PHP</small>
              </span>
              <ChevronDownIcon size={15} />
            </button>
            {showIntegration && (
              <div className="integration-content" id={`integration-${ep.id}`}>
                <div className="code-tabs">
                  {[
                    { id: 'js', label: 'fetch.js' },
                    { id: 'curl', label: 'cURL' },
                    { id: 'py', label: 'Python' },
                    { id: 'php', label: 'PHP' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`code-tab-btn ${lang === t.id ? 'active' : ''}`}
                      onClick={() => setLang(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="code-pre">
                  <button
                    type="button"
                    className={`code-copy-mini ${copiedCode ? 'copied' : ''}`}
                    onClick={handleCopyCode}
                  >
                    {copiedCode ? 'Copied!' : 'Copy'}
                  </button>
                  <pre>{snippet}</pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
