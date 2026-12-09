// Проверка всего, что приходит из браузера
class BadInput extends Error {
  constructor(field, code = 'invalid') {
    super(`${field}: ${code}`);
    this.field = field;
    this.code = code;
  }
}

function text(v, field, { max = 200, required = false } = {}) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new BadInput(field, 'required');
  if (s.length > max) throw new BadInput(field, 'too_long');
  return s;
}

function int(v, field, { min = 0, max = 1e9, required = false } = {}) {
  if (v === '' || v === null || v === undefined) {
    if (required) throw new BadInput(field, 'required');
    return null;
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new BadInput(field);
  return n;
}

const flag = (v) => (v === true || v === 1 || v === '1' ? 1 : 0);

function phone(v) {
  const s = text(v, 'phone', { max: 25, required: true });
  const digits = s.replace(/\D/g, '');
  if (!/^[+\d\s()-]+$/.test(s) || digits.length < 8 || digits.length > 15) throw new BadInput('phone');
  return s;
}

module.exports = { BadInput, text, int, flag, phone };
