// Berk Gapy — сервер сайта. Запуск: node server.js  (нужен Node.js 22.13 или новее)
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`Нужен Node.js 22.13 или новее, у вас ${process.versions.node}. Скачайте LTS-версию с nodejs.org`);
  process.exit(1);
}

const { openDb } = require('./lib/db');
const auth = require('./lib/auth');
const { createApi, HttpError } = require('./lib/api');
const { BadInput } = require('./lib/validate');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
};
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

function createServer({ dataDir = process.env.DATA_DIR || path.join(__dirname, 'data'), db } = {}) {
  const uploads = path.join(dataDir, 'uploads');
  const database = db || openDb(path.join(dataDir, 'berkgapy.db'));
  const trustProxy = process.env.TRUST_PROXY === '1';
  const secureCookie = (req) => trustProxy && req.headers['x-forwarded-proto'] === 'https';
  const api = createApi({ db: database, uploads, secureCookie });

  function send(req, res, status, body, type, headers = {}) {
    const h = { ...SECURITY, 'Content-Type': type, ...headers };
    let out = Buffer.from(body);
    // сжатие экономит трафик при медленном интернете
    if (out.length > 1024 && /text|json|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      out = zlib.gzipSync(out);
      h['Content-Encoding'] = 'gzip';
    }
    h['Content-Length'] = out.length;
    res.writeHead(status, h);
    res.end(req.method === 'HEAD' ? undefined : out);
  }

  const json = (req, res, status, data, headers) =>
    send(req, res, status, JSON.stringify(data), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store', ...headers });

  function readBody(req, limit) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > limit) { reject(new HttpError(413, 'too_large')); req.resume(); return; }
        chunks.push(c);
      });
      req.on('end', () => {
        try {
          const parsed = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
          resolve(parsed && typeof parsed === 'object' ? parsed : {});
        } catch { reject(new HttpError(400, 'bad_json')); }
      });
      req.on('error', reject);
    });
  }

  function serveFile(req, res, root, rel, cache) {
    const file = path.join(root, path.normalize(`/${rel}`));
    const type = TYPES[path.extname(file)];
    if (!file.startsWith(root + path.sep) || !type) return json(req, res, 404, { error: 'not_found' });
    fs.readFile(file, (err, buf) => {
      if (err) return json(req, res, 404, { error: 'not_found' });
      send(req, res, 200, buf, type, { 'Cache-Control': cache });
    });
  }

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      const decoded = decodeURIComponent(pathname);

      if (decoded.startsWith('/api/')) {
        const method = req.method;
        let body = {};
        if (method !== 'GET') {
          // защита от запросов с чужих сайтов
          const origin = req.headers.origin;
          const host = (trustProxy && req.headers['x-forwarded-host']) || req.headers.host;
          if (origin && new URL(origin).host !== host) throw new HttpError(403, 'bad_origin');
          if (method !== 'DELETE' && !/^application\/json/.test(req.headers['content-type'] || '')) {
            throw new HttpError(415, 'json_only');
          }
          const isUpload = /^\/api\/admin\/products\/\d+\/images$/.test(decoded);
          body = await readBody(req, isUpload ? 6 * 1024 * 1024 : 64 * 1024);
        }
        const forwarded = trustProxy && req.headers['x-forwarded-for'];
        const ip = forwarded ? forwarded.split(',').pop().trim() : req.socket.remoteAddress;
        const { data, cookie } = api({ req, method, pathname: decoded, body, ip });
        return json(req, res, 200, data, cookie ? { 'Set-Cookie': cookie } : {});
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, res, 405, { error: 'method' });
      if (decoded.startsWith('/uploads/')) {
        return serveFile(req, res, uploads, path.basename(decoded), 'public, max-age=31536000, immutable');
      }
      if (decoded === '/admin') { res.writeHead(301, { Location: '/admin/' }); return res.end(); }
      const rel = decoded.endsWith('/') ? `${decoded}index.html` : decoded;
      const cache = /^\/(fonts|assets)\//.test(rel) ? 'public, max-age=604800' : 'no-cache';
      return serveFile(req, res, PUBLIC, rel, cache);
    } catch (e) {
      if (e instanceof BadInput) return json(req, res, 400, { error: e.code, field: e.field });
      if (e instanceof HttpError) return json(req, res, e.status, { error: e.code });
      if (e instanceof URIError) return json(req, res, 400, { error: 'bad_url' });
      console.error(e);
      return json(req, res, 500, { error: 'server' });
    }
  }).on('close', () => { if (!db) database.close(); });
}

if (require.main === module) {
  const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
  const db = openDb(path.join(dataDir, 'berkgapy.db'));

  const reset = process.argv.indexOf('--reset-password');
  if (reset !== -1) {
    const next = process.argv[reset + 1];
    if (!next || next.length < 8) { console.error('Пример: node server.js --reset-password НовыйПароль (не меньше 8 символов)'); process.exit(1); }
    auth.setPassword(db, 'admin', next);
    console.log('Пароль администратора изменён.');
    process.exit(0);
  }

  const created = auth.ensureAdmin(db, process.env.ADMIN_PASSWORD);
  const port = Number(process.env.PORT) || 3000;
  createServer({ dataDir, db }).listen(port, process.env.HOST || '0.0.0.0', () => {
    console.log(`\nСайт:         http://localhost:${port}\nАдмин-панель: http://localhost:${port}/admin/`);
    if (created) console.log(`\nЛогин: admin\nПароль: ${created}\nЗапишите пароль — он показывается только один раз.\n`);
  });
}

module.exports = { createServer };
