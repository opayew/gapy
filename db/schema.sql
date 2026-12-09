-- База данных магазина Berk Gapy (SQLite)
PRAGMA foreign_keys = ON;

-- Разделы каталога (двери, ручки и т.д.)
CREATE TABLE IF NOT EXISTS categories (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name_tk   TEXT NOT NULL,
  name_ru   TEXT NOT NULL,
  name_en   TEXT NOT NULL,
  has_sizes INTEGER NOT NULL DEFAULT 1,   -- 1 = при заказе спрашивать размеры (двери)
  drawing   TEXT NOT NULL DEFAULT 'classic',
  sort      INTEGER NOT NULL DEFAULT 0,
  visible   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id   INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name_tk       TEXT NOT NULL,
  name_ru       TEXT NOT NULL,
  name_en       TEXT NOT NULL,
  desc_tk       TEXT NOT NULL DEFAULT '',
  desc_ru       TEXT NOT NULL DEFAULT '',
  desc_en       TEXT NOT NULL DEFAULT '',
  material_tk   TEXT NOT NULL DEFAULT '',
  material_ru   TEXT NOT NULL DEFAULT '',
  material_en   TEXT NOT NULL DEFAULT '',
  price         INTEGER,                   -- в манатах (TMT); NULL = по запросу
  install_price INTEGER,                   -- NULL = установка не предлагается
  sizes         TEXT NOT NULL DEFAULT '',  -- стандартные размеры, см: "70x200, 80x200"
  colors        TEXT NOT NULL DEFAULT '[]',-- JSON: [{"hex","tk","ru","en"}]
  drawing       TEXT NOT NULL DEFAULT 'classic', -- рисунок, пока нет фото
  is_new        INTEGER NOT NULL DEFAULT 0,
  in_stock      INTEGER NOT NULL DEFAULT 1,
  visible       INTEGER NOT NULL DEFAULT 1,
  is_demo       INTEGER NOT NULL DEFAULT 0,
  sort          INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS product_images (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file       TEXT NOT NULL,
  sort       INTEGER NOT NULL DEFAULT 0
);

-- Регионы доставки по Туркменистану
CREATE TABLE IF NOT EXISTS regions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name_tk        TEXT NOT NULL,
  name_ru        TEXT NOT NULL,
  name_en        TEXT NOT NULL,
  delivery_price INTEGER,                 -- NULL = уточняется
  days           TEXT NOT NULL DEFAULT '',-- например "2-3"
  sort           INTEGER NOT NULL DEFAULT 0,
  visible        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  phone          TEXT NOT NULL,
  region_id      INTEGER REFERENCES regions(id) ON DELETE SET NULL,
  region_name    TEXT NOT NULL,
  address        TEXT NOT NULL DEFAULT '',
  comment        TEXT NOT NULL DEFAULT '',
  lang           TEXT NOT NULL DEFAULT 'tk',
  total          INTEGER,                 -- NULL = менеджер посчитает
  delivery_price INTEGER,
  status         TEXT NOT NULL DEFAULT 'new',
  admin_note     TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name  TEXT NOT NULL,
  qty           INTEGER NOT NULL,
  width         INTEGER,
  height        INTEGER,
  wall          INTEGER,
  opening       TEXT,
  color         TEXT NOT NULL DEFAULT '',
  install       INTEGER NOT NULL DEFAULT 0,
  need_measure  INTEGER NOT NULL DEFAULT 0,
  unit_price    INTEGER,
  install_price INTEGER
);

-- Заявки на замер
CREATE TABLE IF NOT EXISTS requests (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  phone          TEXT NOT NULL,
  region_id      INTEGER REFERENCES regions(id) ON DELETE SET NULL,
  region_name    TEXT NOT NULL,
  address        TEXT NOT NULL DEFAULT '',
  preferred_date TEXT NOT NULL DEFAULT '',
  doors_count    INTEGER,
  product_name   TEXT NOT NULL DEFAULT '',
  comment        TEXT NOT NULL DEFAULT '',
  lang           TEXT NOT NULL DEFAULT 'tk',
  status         TEXT NOT NULL DEFAULT 'new',
  admin_note     TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admins (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  username  TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  salt      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id   INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
