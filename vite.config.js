import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { API_ROUTES, API_ROUTE_PATHS } from './functions/api/index.js';
import { errorResponse, jsonResponse } from './functions/api/_utils.js';

function findRoute(pathSegments) {
  let current = API_ROUTES;
  for (const segment of pathSegments) {
    if (!current || typeof current !== 'object') return null;
    current = current[segment];
  }
  return current && typeof current === 'object' ? current : null;
}

function resolveHandler(mod, method) {
  if (method === 'OPTIONS') return mod.onRequestOptions || mod.onRequest || null;
  if (method === 'POST') return mod.onRequestPost || mod.onRequestGet || mod.onRequest || null;
  if (method === 'GET') return mod.onRequestGet || mod.onRequest || null;
  return mod.onRequest || null;
}

function isRouteModule(mod) {
  return Boolean(
    mod &&
      (typeof mod.onRequestGet === 'function' ||
        typeof mod.onRequestPost === 'function' ||
        typeof mod.onRequest === 'function' ||
        typeof mod.onRequestOptions === 'function')
  );
}

async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

function cloudflareFunctionsDevPlugin() {
  return {
    name: 'cloudflare-functions-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !(req.url === '/api' || req.url.startsWith('/api/'))) return next();

        try {
          const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
          const slug = parsedUrl.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');

          if (!slug) {
            const response = jsonResponse({
              status: true,
              service: 'SnyderAPI',
              version: '2.0.0',
              endpoints: API_ROUTE_PATHS.map((path) => `/api/${path}`)
            });
            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(await response.text());
            return;
          }

          const mod = findRoute(slug.split('/').filter(Boolean));
          if (!isRouteModule(mod)) {
            const response = errorResponse(`Endpoint /api/${slug} tidak ditemukan`, 404, {
              available_endpoints: API_ROUTE_PATHS.map((path) => `/api/${path}`)
            });
            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(await response.text());
            return;
          }

          const method = String(req.method || 'GET').toUpperCase();
          const handler = resolveHandler(mod, method);
          if (!handler) {
            const response = errorResponse(`Method ${method} tidak didukung pada /api/${slug}`, 405);
            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(await response.text());
            return;
          }

          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
            else if (Array.isArray(value)) headers.set(key, value.join(', '));
          }

          const body = ['GET', 'HEAD'].includes(method) ? undefined : await readRequestBody(req);
          const webReq = new Request(parsedUrl.toString(), {
            method,
            headers,
            ...(body ? { body } : {})
          });

          const webRes = await handler({
            request: webReq,
            env: process.env,
            params: {},
            waitUntil: () => {},
            next: () => new Response('Not Found', { status: 404 })
          });

          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => res.setHeader(key, value));
          const responseBody = Buffer.from(await webRes.arrayBuffer());
          res.end(responseBody);
        } catch (error) {
          const response = errorResponse(error?.message || 'Internal Server Error', 500);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), cloudflareFunctionsDevPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
