import React from 'react';

export default function Toast({ message, visible }) {
  return (
    <div id="snyd-toast" className={visible ? 'show' : ''} role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
