// Proxy poster Donghive: /api/stream/donghua/image?url=...
export async function onRequestGet({ request }) {
  let target;
  try {
    target = new URL(new URL(request.url).searchParams.get('url'));
  } catch {
    return new Response('url tidak valid', { status: 400 });
  }
  if (target.protocol !== 'https:' || target.hostname !== 'donghive.vip' || !target.pathname.startsWith('/wp-content/uploads/')) {
    return new Response('url tidak diizinkan', { status: 403 });
  }
  const res = await fetch(target, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      Referer: 'https://donghive.vip/',
      Accept: 'image/avif,image/webp,image/*'
    }
  });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !type.startsWith('image/')) {
    return new Response(`Gagal ambil gambar (HTTP ${res.status}, ${type})`, { status: 502 });
  }
  return new Response(res.body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
