function decodeBase64Safe(input) {
  const clean = decodeURIComponent(input)
    .replace(/ /g, '+')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  return atob(clean)
}

async function resolveOtakudesuServer(baseUrl, serverId) {
  const payload = JSON.parse(decodeBase64Safe(serverId)) // { id, i, q }
  const ajaxUrl = `${baseUrl.replace(/\/$/, '')}/wp-admin/admin-ajax.php`

  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    'X-Requested-With': 'XMLHttpRequest',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Origin': baseUrl,
    'Referer': `${baseUrl}/`
  }

  // Tahap 1: Ambil nonce
  const nonceRes = await fetch(ajaxUrl, {
    method: 'POST',
    headers,
    body: new URLSearchParams({
      action: 'aa1208d27f29ca340c92c66d1926f13f'
    }).toString()
  })

  const nonceText = await nonceRes.text()
  let nonceJson
  try {
    nonceJson = JSON.parse(nonceText)
  } catch {
    throw new Error(`Nonce gagal (${nonceRes.status}): ${nonceText.slice(0, 120)}`)
  }

  if (!nonceJson?.data) {
    throw new Error(`Nonce kosong: ${nonceText}`)
  }

  // Tahap 2: Ambil HTML iframe
  const videoRes = await fetch(ajaxUrl, {
    method: 'POST',
    headers,
    body: new URLSearchParams({
      id: String(payload.id),
      i: String(payload.i),
      q: String(payload.q),
      nonce: nonceJson.data,
      action: '2a3505c93b0035d3f455df82bf976b84'
    }).toString()
  })

  const videoText = await videoRes.text()
  let videoJson
  try {
    videoJson = JSON.parse(videoText)
  } catch {
    throw new Error(`Video ajax gagal (${videoRes.status}): ${videoText.slice(0, 120)}`)
  }

  if (!videoJson?.data) {
    throw new Error(`Data iframe kosong: ${videoText}`)
  }

  const decodedHtml = atob(videoJson.data)
  const iframeMatch = decodedHtml.match(/<iframe[^>]+src=["']([^"']+)["']/i)
  if (!iframeMatch?.[1]) {
    throw new Error(`Tag iframe tidak ditemukan di HTML: ${decodedHtml.slice(0, 120)}`)
  }

  return iframeMatch[1]
}
