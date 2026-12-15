interface Env {
  ANIME_API_BASE_URL?: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Api-Base",
      },
    });
  }

  // Bisa override lewat header X-Api-Base saat testing di UI, atau pakai Env Variable di Cloudflare Pages
  const customBase = request.headers.get("X-Api-Base")?.trim();
  const baseUrl = (customBase || env.ANIME_API_BASE_URL || "http://localhost:3001").replace(/\/$/, "");

  const pathSegments = Array.isArray(params.path)
    ? params.path.join("/")
    : params.path || "";
  const incomingUrl = new URL(request.url);
  const targetUrl = `${baseUrl}/${pathSegments}${incomingUrl.search}`;

  try {
    const response = await fetch(targetUrl, {
      method: request.method === "POST" ? "POST" : "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "Cloudflare-Pages-Anime-Proxy/1.0",
      },
    });

    const body = await response.text();
    const isPlayerEndpoint =
      pathSegments.includes("episode") || pathSegments.includes("server");

    return new Response(body, {
      status: response.status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "X-Proxied-Target": targetUrl,
        "Cache-Control": response.ok
          ? `public, s-maxage=${isPlayerEndpoint ? 90 : 300}, stale-while-revalidate=60`
          : "no-store",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        statusCode: 502,
        statusMessage: "Bad Gateway",
        message: `Gagal terhubung ke backend API: ${targetUrl}. Pastikan ANIME_API_BASE_URL sudah diset di Cloudflare Pages.`,
        data: null,
      }),
      {
        status: 502,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
        },
      },
    );
  }
};
