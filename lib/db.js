// Работа с базой SQLite (встроена в Node.js, ничего устанавливать не нужно)
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SQL_DIR = path.join(__dirname, '..', 'db');

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(fs.readFileSync(path.join(SQL_DIR, 'schema.sql'), 'utf8'));
  // стартовые данные заливаются только в пустую базу
  if (!db.prepare('SELECT COUNT(*) AS n FROM settings').get().n) {
    tx(db, () => db.exec(fs.readFileSync(path.join(SQL_DIR, 'seed.sql'), 'utf8')));
  }
  return db;
}

function tx(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const plain = (row) => (row ? { ...row } : row);
const all = (db, sql, ...args) => db.prepare(sql).all(...args).map(plain);
const get = (db, sql, ...args) => plain(db.prepare(sql).get(...args));
const run = (db, sql, ...args) => db.prepare(sql).run(...args);

// Имена таблиц и колонок берутся только из кода, значения передаются параметрами
function insert(db, table, data) {
  const keys = Object.keys(data);
  const r = run(db, `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
    ...keys.map((k) => data[k]));
  return Number(r.lastInsertRowid);
}

function update(db, table, id, data) {
  const keys = Object.keys(data);
  return run(db, `UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(',')} WHERE id = ?`,
    ...keys.map((k) => data[k]), id).changes;
}

const settings = (db) => Object.fromEntries(all(db, 'SELECT key, value FROM settings').map((r) => [r.key, r.value]));

function products(db, onlyVisible) {
  const rows = all(db, onlyVisible
    ? `SELECT p.* FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.visible = 1 AND c.visible = 1 ORDER BY p.sort, p.id DESC`
    : 'SELECT * FROM products ORDER BY sort, id DESC');
  const images = all(db, 'SELECT * FROM product_images ORDER BY sort, id');
  return rows.map((p) => ({
    ...p,
    colors: JSON.parse(p.colors || '[]'),
    images: images.filter((i) => i.product_id === p.id).map((i) => ({ id: i.id, url: `/uploads/${i.file}` })),
  }));
}

// То, что видит посетитель сайта
function publicCatalog(db) {
  const s = settings(db);
  let list = products(db, true);
  if (s.show_prices !== '1') list = list.map((p) => ({ ...p, price: null, install_price: p.install_price === null ? null : -1 }));
  return {
    settings: s,
    categories: all(db, 'SELECT * FROM categories WHERE visible = 1 ORDER BY sort, id'),
    products: list,
    regions: all(db, 'SELECT * FROM regions WHERE visible = 1 ORDER BY sort, id'),
  };
}

module.exports = { openDb, tx, all, get, run, insert, update, settings, products, publicCatalog };
