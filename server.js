import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  txt: 'text/plain',
};
const assets = new Map();
async function asset(name) {
  if (!assets.has(name)) {
    const bytes = await readFile(new URL('./dist/' + name, import.meta.url));
    assets.set(name, { bytes, gzip: gzipSync(bytes) });
  }
  return assets.get(name);
}
function failure(res, status, message) {
  if (res.headersSent) return res.destroy();
  res
    .writeHead(status, { 'content-type': 'application/json' })
    .end(JSON.stringify({ error: { message } }));
}
function proxy(req, res, base, url) {
  const host = req.headers.host;
  if (
    (req.headers.origin && !['https://' + host, 'http://' + host].includes(req.headers.origin)) ||
    req.headers['sec-fetch-site'] === 'cross-site'
  )
    return failure(res, 403, 'Use the same origin.');
  const headers = {
    'x-forwarded-host': host,
    'x-forwarded-proto': req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http',
  };
  for (const key of [
    'accept',
    'content-type',
    'content-length',
    'if-match',
    'idempotency-key',
    'last-event-id',
    'upload-offset',
  ])
    if (req.headers[key] != null) headers[key] = req.headers[key];
  const session = req.headers.cookie?.split(/;\s*/).find((x) => x.startsWith('fleet_session='));
  if (session) headers.cookie = session;
  const transport = base.protocol === 'https:' ? https : http;
  const path = base.pathname.replace(/\/$/, '') + url.pathname.slice(4) + url.search;
  const target = transport.request(base, { method: req.method, path, headers }, (stream) => {
    for (const key of [
      'content-type',
      'content-length',
      'content-security-policy',
      'content-disposition',
      'cross-origin-resource-policy',
      'read-revision',
      'upload-length',
      'upload-offset',
      'etag',
      'set-cookie',
      'retry-after',
    ])
      if (stream.headers[key] != null) res.setHeader(key, stream.headers[key]);
    res.writeHead(stream.statusCode);
    res.flushHeaders();
    stream.on('error', () => res.destroy()).pipe(res);
  });
  target.setTimeout(65000, () => target.destroy());
  target.on('error', () => failure(res, 502, 'Fleet is unavailable. Check FLEET_API_URL.'));
  res.on('close', () => target.destroy());
  req.on('error', () => target.destroy()).pipe(target);
}
export function serve(address = 'http://127.0.0.1:1337') {
  const base = new URL(address);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password)
    throw Error('Expected HTTP(S) FLEET_API_URL, without credentials');
  return http.createServer(async (req, res) => {
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader(
      'content-security-policy',
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; img-src 'self' blob:; form-action 'self'",
    );
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && /^\/api\/blobs\/\d+$/.test(url.pathname))
        return proxy(req, res, base, url);
      if (/^\/api\/(agents|roles|session)(\/|$)/.test(url.pathname))
        return proxy(req, res, base, url);
      if (!['GET', 'HEAD'].includes(req.method)) return failure(res, 405, 'Method not allowed');
      if (url.pathname === '/health') return res.end('ok');
      const name = url.pathname.slice(1) || 'index.html';
      if (!/^[\w.-]+$/.test(name) || !Object.hasOwn(types, name.split('.').pop()))
        return failure(res, 404, 'Not found');
      const file = await asset(name);
      const gzip = /\bgzip\b/.test(req.headers['accept-encoding']);
      const data = gzip ? file.gzip : file.bytes;
      if (gzip) res.setHeader('content-encoding', 'gzip');
      res
        .writeHead(200, {
          'content-type': types[name.split('.').pop()],
          'cache-control': 'no-cache',
          vary: 'Accept-Encoding',
          'content-length': data.length,
        })
        .end(data);
    } catch (e) {
      failure(res, e.code === 'ENOENT' ? 404 : 500, 'Could not serve request');
    }
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  serve(process.env.FLEET_API_URL).listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || '127.0.0.1',
  );
