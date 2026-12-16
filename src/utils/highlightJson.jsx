import React from 'react';

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

/** Turn a JSON string into highlighted React nodes. Falls back to plain text. */
export function highlightJson(text) {
  const src = String(text ?? '');
  // Avoid heavy work on very large payloads.
  if (src.length > 60000) return src;

  const out = [];
  let last = 0;
  let i = 0;
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(src)) !== null) {
    if (m.index > last) out.push(src.slice(last, m.index));
    const [full, str, colon, bool] = m;
    let cls = 'j-num';
    if (str) cls = colon ? 'j-key' : 'j-str';
    else if (bool) cls = 'j-bool';
    else if (full === 'null') cls = 'j-null';
    if (str && colon) {
      out.push(<span key={i++} className={cls}>{str}</span>, colon);
    } else {
      out.push(<span key={i++} className={cls}>{full}</span>);
    }
    last = m.index + full.length;
  }
  if (last < src.length) out.push(src.slice(last));
  return out;
}
