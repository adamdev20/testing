/** Copy text using the async Clipboard API with a legacy fallback. */
export async function copyText(value) {
  const text = String(value ?? '');
  if (!text) throw new Error('Tidak ada teks untuk disalin.');

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Continue with the fallback for browsers/contexts that reject clipboard access.
    }
  }

  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.setAttribute('aria-hidden', 'true');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  field.style.pointerEvents = 'none';
  field.style.left = '-9999px';
  document.body.appendChild(field);

  try {
    field.focus();
    field.select();
    field.setSelectionRange(0, field.value.length);
    if (!document.execCommand('copy')) {
      throw new Error('Browser menolak akses clipboard.');
    }
    return true;
  } finally {
    field.remove();
  }
}
