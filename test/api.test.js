// Автоматическая проверка сервера: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server');
const { openDb } = require('../lib/db');
const auth = require('../lib/auth');

test('сайт и админ-панель', async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-'));
  const db = openDb(path.join(dataDir, 'test.db'));
  auth.ensureAdmin(db, 'test-password-123');
  const server = createServer({ dataDir, db });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.close(); db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

  let cookie = '';
  const call = async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, headers: res.headers, body: await res.json().catch(() => null) };
  };
  const client = { name: 'Test', phone: '+993 65 123456', region: 1, lang: 'tk' };

  const catalog = (await call('GET', '/api/catalog')).body;
  assert.equal(catalog.products.length, 10);
  assert.equal(catalog.regions.length, 7);

  await t.test('заказ: цена считается на сервере', async () => {
    const p = catalog.products.find((x) => x.name_ru === 'Классика');
    const r = await call('POST', '/api/orders', { ...client, items: [{ product_id: p.id, qty: 2, width: 80, height: 200, install: true, unit_price: 1 }] });
    assert.equal(r.status, 200);
    assert.match(r.body.number, /^BG-\d+$/);
    assert.equal(db.prepare('SELECT total FROM orders').get().total, 2 * (1800 + 300));
  });

  await t.test('неверные данные отклоняются', async () => {
    assert.equal((await call('POST', '/api/measure', { ...client, phone: 'abc' })).body.field, 'phone');
    assert.equal((await call('POST', '/api/orders', { ...client, items: [{ product_id: 1, qty: 1, width: 5, height: 200 }] })).body.field, 'width');
    assert.equal((await call('POST', '/api/measure', client, { Origin: 'http://evil.example' })).status, 403);
    assert.equal((await call('POST', '/api/measure', client)).status, 200);
  });

  await t.test('админка закрыта без входа', async () => {
    assert.equal((await call('GET', '/api/admin/inbox')).status, 401);
    assert.equal((await call('POST', '/api/admin/login', { username: 'admin', password: 'нет' })).status, 401);
  });

  await t.test('файлы вне public недоступны', async () => {
    for (const url of ['/..%2fserver.js', '/%2e%2e/%2e%2e/server.js', '/data/berkgapy.db', '/uploads/..%2ftest.db']) {
      assert.equal((await call('GET', url)).status, 404, url);
    }
  });

  await t.test('администратор управляет разделами и товарами', async () => {
    const login = await call('POST', '/api/admin/login', { username: 'admin', password: 'test-password-123' });
    cookie = login.headers.get('set-cookie').split(';')[0];
    const cat = await call('POST', '/api/admin/categories', { name_ru: 'Замки', has_sizes: false, visible: true });
    assert.equal(cat.status, 200);
    const prod = await call('POST', '/api/admin/products', { category_id: cat.body.id, name_ru: 'Замок', price: 250, visible: true, colors: [{ hex: '#222222', ru: 'Чёрный' }] });
    assert.equal(prod.status, 200);
    assert.equal((await call('DELETE', `/api/admin/categories/${cat.body.id}`)).status, 409);

    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const img = await call('POST', `/api/admin/products/${prod.body.id}/images`, { data: png });
    assert.equal(img.status, 200);
    assert.equal((await fetch(base + img.body.url)).status, 200);
    const fake = await call('POST', `/api/admin/products/${prod.body.id}/images`, { data: `data:image/png;base64,${Buffer.from('<script>').toString('base64')}` });
    assert.equal(fake.status, 400);

    const seen = (await call('GET', '/api/catalog')).body.products.find((x) => x.id === prod.body.id);
    assert.equal(seen.name_tk, 'Замок');

    await call('PUT', '/api/admin/settings', { show_prices: '0', online_orders: '0' });
    assert.ok((await call('GET', '/api/catalog')).body.products.every((x) => x.price === null));
    assert.equal((await call('POST', '/api/orders', { ...client, items: [] })).status, 403);

    assert.equal((await call('POST', '/api/admin/clear-demo', {})).body.removed, 10);
    assert.equal((await call('DELETE', `/api/admin/products/${prod.body.id}`)).status, 200);
    assert.equal((await fetch(base + img.body.url)).status, 404);
    const inbox = (await call('GET', '/api/admin/inbox')).body;
    assert.equal(inbox.orders[0].items[0].product_name, 'Классика');
    assert.equal((await call('PUT', `/api/admin/orders/${inbox.orders[0].id}`, { status: 'done' })).status, 200);

    await call('POST', '/api/admin/logout', {});
    assert.equal((await call('GET', '/api/admin/inbox')).status, 401);
  });
});
