// Все запросы /api/...
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const q = require('./db');
const auth = require('./auth');
const v = require('./validate');

const STATUSES = ['new', 'contacted', 'measured', 'in_work', 'done', 'cancelled'];
const LANGS = ['tk', 'ru', 'en'];

const lang = (x) => (LANGS.includes(x) ? x : 'tk');

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// Простое ограничение частоты запросов (защита от спама и подбора пароля)
function limiter(max, windowMs) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) throw new HttpError(429, 'too_many');
    list.push(now);
    hits.set(key, list);
    if (hits.size > 5000) hits.clear();
  };
}

function region(db, id) {
  const r = q.get(db, 'SELECT * FROM regions WHERE id = ? AND visible = 1', v.int(id, 'region', { required: true }));
  if (!r) throw new v.BadInput('region');
  return r;
}

function contact(db, b) {
  const r = region(db, b.region);
  return {
    name: v.text(b.name, 'name', { max: 100, required: true }),
    phone: v.phone(b.phone),
    region_id: r.id,
    region_name: r.name_ru,
    address: v.text(b.address, 'address', { max: 300 }),
    comment: v.text(b.comment, 'comment', { max: 1000 }),
    lang: lang(b.lang),
  };
}

// Цены считаются на сервере по базе: тому, что прислал браузер, не доверяем
function createOrder(db, b) {
  const s = q.settings(db);
  if (s.online_orders !== '1') throw new HttpError(403, 'orders_off');
  const who = contact(db, b);
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) throw new v.BadInput('items');

  let total = 0;
  let known = true;
  const items = b.items.map((it) => {
    const p = q.get(db, `SELECT p.*, c.has_sizes FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.id = ? AND p.visible = 1 AND c.visible = 1`, v.int(it?.product_id, 'items', { required: true }));
    if (!p) throw new v.BadInput('items', 'unavailable');
    const qty = v.int(it.qty, 'qty', { min: 1, max: 50, required: true });
    const needMeasure = p.has_sizes ? v.flag(it.need_measure) : 0;
    const sized = p.has_sizes && !needMeasure;
    const install = p.install_price === null ? 0 : v.flag(it.install);
    const colors = JSON.parse(p.colors || '[]');
    const color = colors.find((c) => c.hex === it.color) || colors[0];
    if (p.price === null) known = false;
    else total += qty * (p.price + (install ? p.install_price : 0));
    return {
      product_id: p.id,
      product_name: p.name_ru,
      qty,
      width: sized ? v.int(it.width, 'width', { min: 40, max: 300, required: true }) : null,
      height: sized ? v.int(it.height, 'height', { min: 100, max: 350, required: true }) : null,
      wall: p.has_sizes ? v.int(it.wall, 'wall', { min: 3, max: 100 }) : null,
      opening: p.has_sizes && ['left', 'right'].includes(it.opening) ? it.opening : null,
      color: color ? color.ru : '',
      install,
      need_measure: needMeasure,
      unit_price: p.price,
      install_price: install ? p.install_price : null,
    };
  });

  const delivery = q.get(db, 'SELECT delivery_price AS d FROM regions WHERE id = ?', who.region_id).d;
  return q.tx(db, () => {
    const id = q.insert(db, 'orders', { ...who, total: known ? total : null, delivery_price: delivery });
    for (const item of items) q.insert(db, 'order_items', { order_id: id, ...item });
    return { ok: true, number: `BG-${1000 + id}` };
  });
}

function createRequest(db, b) {
  const who = contact(db, b);
  const date = v.text(b.preferred_date, 'preferred_date', { max: 10 });
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new v.BadInput('preferred_date');
  const product = b.product_id ? q.get(db, 'SELECT name_ru FROM products WHERE id = ?', v.int(b.product_id, 'product_id')) : null;
  const id = q.insert(db, 'requests', {
    ...who,
    preferred_date: date,
    doors_count: v.int(b.doors_count, 'doors_count', { min: 1, max: 200 }),
    product_name: product?.name_ru || '',
  });
  return { ok: true, number: `Z-${1000 + id}` };
}

/* ---------- Админ-панель ---------- */

const names = (b, base, max = 120, required = true) => Object.fromEntries(
  LANGS.map((l) => [`${base}_${l}`, v.text(b[`${base}_${l}`], `${base}_${l}`, { max, required })]),
);

// Если заполнен только один язык, он подставляется в остальные
function fillLangs(b, base) {
  const first = [b[`${base}_ru`], b[`${base}_tk`], b[`${base}_en`]].find((x) => typeof x === 'string' && x.trim());
  for (const l of LANGS) if (!String(b[`${base}_${l}`] || '').trim()) b[`${base}_${l}`] = first || '';
}

const drawing = (x) => (typeof x === 'string' && /^[a-z_]{1,30}$/.test(x) ? x : 'classic');

const shapes = {
  categories(b) {
    fillLangs(b, 'name');
    return {
      ...names(b, 'name'),
      has_sizes: v.flag(b.has_sizes),
      drawing: drawing(b.drawing),
      sort: v.int(b.sort, 'sort') ?? 0,
      visible: v.flag(b.visible),
    };
  },
  products(b, db) {
    ['name', 'desc', 'material'].forEach((base) => fillLangs(b, base));
    const category = v.int(b.category_id, 'category_id', { required: true });
    if (!q.get(db, 'SELECT id FROM categories WHERE id = ?', category)) throw new v.BadInput('category_id');
    const colors = (Array.isArray(b.colors) ? b.colors : []).slice(0, 12).map((c) => {
      if (!/^#[0-9a-fA-F]{6}$/.test(c?.hex)) throw new v.BadInput('colors');
      const first = [c.ru, c.tk, c.en].find((x) => String(x || '').trim()) || c.hex;
      return { hex: c.hex, ...Object.fromEntries(LANGS.map((l) => [l, v.text(c[l], 'colors', { max: 40 }) || first])) };
    });
    return {
      category_id: category,
      ...names(b, 'name'),
      ...names(b, 'desc', 2000, false),
      ...names(b, 'material', 200, false),
      price: v.int(b.price, 'price'),
      install_price: v.int(b.install_price, 'install_price'),
      sizes: v.text(b.sizes, 'sizes', { max: 300 }),
      colors: JSON.stringify(colors),
      drawing: drawing(b.drawing),
      is_new: v.flag(b.is_new),
      in_stock: v.flag(b.in_stock),
      visible: v.flag(b.visible),
      is_demo: v.flag(b.is_demo),
      sort: v.int(b.sort, 'sort') ?? 0,
    };
  },
  regions(b) {
    fillLangs(b, 'name');
    return {
      ...names(b, 'name'),
      delivery_price: v.int(b.delivery_price, 'delivery_price'),
      days: v.text(b.days, 'days', { max: 20 }),
      sort: v.int(b.sort, 'sort') ?? 0,
      visible: v.flag(b.visible),
    };
  },
};

const SETTING_KEYS = ['phone', 'phone2', 'instagram', 'address_tk', 'address_ru', 'address_en', 'hours',
  'default_lang', 'show_prices', 'online_orders', 'demo_note'];

const IMAGE_TYPES = [
  { ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', test: (b) => b.subarray(0, 4).toString('hex') === '89504e47' },
  { ext: 'webp', test: (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
];

function addImage(db, uploads, productId, body) {
  if (!q.get(db, 'SELECT id FROM products WHERE id = ?', productId)) throw new HttpError(404, 'not_found');
  const m = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)$/.exec(body.data || '');
  if (!m) throw new v.BadInput('data');
  const buf = Buffer.from(m[1], 'base64');
  const type = IMAGE_TYPES.find((t) => t.test(buf));
  if (!type || buf.length > 4 * 1024 * 1024) throw new v.BadInput('data');
  const file = `${crypto.randomBytes(12).toString('hex')}.${type.ext}`;
  fs.mkdirSync(uploads, { recursive: true });
  fs.writeFileSync(path.join(uploads, file), buf);
  const sort = q.get(db, 'SELECT COALESCE(MAX(sort),0)+1 AS n FROM product_images WHERE product_id = ?', productId).n;
  const id = q.insert(db, 'product_images', { product_id: productId, file, sort });
  return { id, url: `/uploads/${file}` };
}

function removeFiles(uploads, rows) {
  for (const r of rows) fs.rmSync(path.join(uploads, path.basename(r.file)), { force: true });
}

function deleteProducts(db, uploads, where, ...args) {
  const files = q.all(db, `SELECT file FROM product_images WHERE product_id IN (SELECT id FROM products WHERE ${where})`, ...args);
  const n = q.run(db, `DELETE FROM products WHERE ${where}`, ...args).changes;
  removeFiles(uploads, files);
  return n;
}

function inbox(db) {
  const orders = q.all(db, 'SELECT * FROM orders ORDER BY id DESC LIMIT 500');
  const items = q.all(db, 'SELECT * FROM order_items WHERE order_id IN (SELECT id FROM orders ORDER BY id DESC LIMIT 500)');
  return {
    orders: orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })),
    requests: q.all(db, 'SELECT * FROM requests ORDER BY id DESC LIMIT 500'),
  };
}

function admin({ db, uploads, me, method, parts, body }) {
  const [what, rawId, sub] = parts;
  const id = rawId === undefined ? null : v.int(rawId, 'id', { required: true });

  if (what === 'me' && method === 'GET') return me;
  if (what === 'data' && method === 'GET') {
    return {
      settings: q.settings(db),
      categories: q.all(db, 'SELECT * FROM categories ORDER BY sort, id'),
      products: q.products(db, false),
      regions: q.all(db, 'SELECT * FROM regions ORDER BY sort, id'),
    };
  }
  if (what === 'inbox' && method === 'GET') return inbox(db);

  if (what === 'password' && method === 'POST') {
    if (!auth.checkPassword(db, me.username, body.old)) throw new v.BadInput('old');
    const next = v.text(body.next, 'next', { max: 200, required: true });
    if (next.length < 8) throw new v.BadInput('next', 'too_short');
    auth.setPassword(db, me.username, next);
    return { ok: true, relogin: true };
  }

  if (what === 'settings' && method === 'PUT') {
    for (const key of SETTING_KEYS) {
      if (!(key in body)) continue;
      q.run(db, 'INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        key, v.text(body[key], key, { max: 300 }));
    }
    return { ok: true };
  }

  if (what === 'clear-demo' && method === 'POST') {
    const removed = deleteProducts(db, uploads, 'is_demo = 1');
    q.run(db, "UPDATE settings SET value = '0' WHERE key = 'demo_note'");
    return { ok: true, removed };
  }

  if (what === 'products' && sub === 'images' && method === 'POST') return addImage(db, uploads, id, body);
  if (what === 'images' && method === 'DELETE') {
    const row = q.get(db, 'SELECT * FROM product_images WHERE id = ?', id);
    if (!row) throw new HttpError(404, 'not_found');
    q.run(db, 'DELETE FROM product_images WHERE id = ?', id);
    removeFiles(uploads, [row]);
    return { ok: true };
  }

  if (Object.hasOwn(shapes, what)) {
    if (method === 'POST' && id === null) return { id: q.insert(db, what, shapes[what](body, db)) };
    if (method === 'PUT' && id !== null) {
      if (!q.update(db, what, id, shapes[what](body, db))) throw new HttpError(404, 'not_found');
      return { id };
    }
    if (method === 'DELETE' && id !== null) {
      if (what === 'products') deleteProducts(db, uploads, 'id = ?', id);
      else {
        if (what === 'categories' && q.get(db, 'SELECT COUNT(*) AS n FROM products WHERE category_id = ?', id).n) {
          throw new HttpError(409, 'category_not_empty');
        }
        q.run(db, `DELETE FROM ${what} WHERE id = ?`, id);
      }
      return { ok: true };
    }
  }

  if (what === 'orders' || what === 'requests') {
    if (method === 'PUT' && id !== null) {
      if (!STATUSES.includes(body.status)) throw new v.BadInput('status');
      q.update(db, what, id, { status: body.status, admin_note: v.text(body.admin_note, 'admin_note', { max: 1000 }) });
      return { ok: true };
    }
    if (method === 'DELETE' && id !== null) {
      q.run(db, `DELETE FROM ${what} WHERE id = ?`, id);
      return { ok: true };
    }
  }

  throw new HttpError(404, 'not_found');
}

function createApi({ db, uploads, secureCookie }) {
  const limitLogin = limiter(8, 10 * 60 * 1000);
  const limitForms = limiter(10, 10 * 60 * 1000);

  return function handle({ req, method, pathname, body, ip }) {
    const parts = pathname.split('/').filter(Boolean).slice(1); // без "api"
    if (method === 'GET' && parts[0] === 'catalog') return { data: q.publicCatalog(db) };
    if (method === 'POST' && parts[0] === 'orders') { limitForms(ip); return { data: createOrder(db, body) }; }
    if (method === 'POST' && parts[0] === 'measure') { limitForms(ip); return { data: createRequest(db, body) }; }

    if (parts[0] === 'admin') {
      if (parts[1] === 'login' && method === 'POST') {
        limitLogin(ip);
        const a = auth.checkPassword(db, body.username, body.password);
        if (!a) throw new HttpError(401, 'bad_login');
        return { data: { ok: true }, cookie: auth.cookie(auth.createSession(db, a.id), secureCookie(req)) };
      }
      if (parts[1] === 'logout' && method === 'POST') {
        auth.destroySession(db, req);
        return { data: { ok: true }, cookie: auth.cookie('', secureCookie(req)) };
      }
      const me = auth.currentAdmin(db, req);
      if (!me) throw new HttpError(401, 'unauthorized');
      return { data: admin({ db, uploads, me, method, parts: parts.slice(1), body }) };
    }
    throw new HttpError(404, 'not_found');
  };
}

module.exports = { createApi, HttpError };
