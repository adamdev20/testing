import { jsonResponse, optionsResponse } from '../_utils.js';
import { API_ROUTE_PATHS } from '../index.js';

const BOOT_TIME = Date.now();

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = () => {
  return jsonResponse({
    status: true,
    service: 'SnyderAPI',
    domain: 'api.adamsnyder.my.id',
    version: '2.0.0',
    runtime: 'Cloudflare Workers',
    total_endpoints: API_ROUTE_PATHS.length,
    uptime_seconds: Math.round((Date.now() - BOOT_TIME) / 1000),
    timestamp: new Date().toISOString(),
    operational: true
  });
};
