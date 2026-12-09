// Вход администратора: пароль хранится только в виде хеша scrypt
const crypto = require('node:crypto');
const q = require('./db');

const SESSION_DAYS = 7;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hash = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');

function setPassword(db, username, password) {
  const salt = crypto.randomBytes(16).toString('hex');
  q.run(db, `INSERT INTO admins (username, pass_hash, salt) VALUES (?,?,?)
    ON CONFLICT(username) DO UPDATE SET pass_hash = excluded.pass_hash, salt = excluded.salt`,
  username, hash(password, salt), salt);
  q.run(db, 'DELETE FROM sessions WHERE admin_id = (SELECT id FROM admins WHERE username = ?)', username);
}

function checkPassword(db, username, password) {
  const a = q.get(db, 'SELECT * FROM admins WHERE username = ?', String(username));
  if (!a) return null;
  const given = Buffer.from(hash(String(password), a.salt), 'hex');
  return crypto.timingSafeEqual(given, Buffer.from(a.pass_hash, 'hex')) ? a : null;
}

function createSession(db, adminId) {
  const token = crypto.randomBytes(32).toString('hex');
  q.run(db, 'DELETE FROM sessions WHERE expires < ?', Date.now());
  q.run(db, 'INSERT INTO sessions (token_hash, admin_id, expires) VALUES (?,?,?)',
    sha(token), adminId, Date.now() + SESSION_DAYS * 864e5);
  return token;
}

const tokenFrom = (req) => /(?:^|;\s*)bg_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];

function currentAdmin(db, req) {
  const token = tokenFrom(req);
  if (!token) return null;
  return q.get(db, `SELECT a.id, a.username FROM sessions s JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ? AND s.expires > ?`, sha(token), Date.now()) || null;
}

function destroySession(db, req) {
  const token = tokenFrom(req);
  if (token) q.run(db, 'DELETE FROM sessions WHERE token_hash = ?', sha(token));
}

function cookie(token, secure) {
  const age = token ? SESSION_DAYS * 86400 : 0;
  return `bg_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
}

// При первом запуске создаётся пользователь admin
function ensureAdmin(db, envPassword) {
  if (q.get(db, 'SELECT COUNT(*) AS n FROM admins').n) return null;
  const password = envPassword || crypto.randomBytes(9).toString('base64url');
  setPassword(db, 'admin', password);
  return password;
}

module.exports = { setPassword, checkPassword, createSession, currentAdmin, destroySession, cookie, ensureAdmin };
