// Собирает preview.html — демо сайта одним файлом (без сервера и админ-панели):  node tools/make_preview.js
const fs = require('node:fs');
const path = require('node:path');
const { openDb, publicCatalog } = require('../lib/db');

const pub = (f) => path.join(__dirname, '..', 'public', f);
const read = (f) => fs.readFileSync(pub(f), 'utf8');
const dataUri = (f, type) => `data:${type};base64,${fs.readFileSync(pub(f)).toString('base64')}`;

const catalog = publicCatalog(openDb(':memory:'));
catalog.settings.default_lang = 'ru';

const css = read('css/style.css').replace('url(../fonts/montserrat.woff)', `url(${dataUri('fonts/montserrat.woff', 'font/woff')})`);
const script = (code) => `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;
let html = read('index.html')
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>${css}</style>`)
  .replace(/(?:src|href)="(assets\/[\w-]+\.svg)"/g, (m, f) => m.replace(f, dataUri(f, 'image/svg+xml')))
  .replace(/\s*<script src="js\/[\w-]+\.js"><\/script>/g, '')
  .replace('</body>', () => [
    script(`window.BG_DEMO = ${JSON.stringify(catalog).replace(/</g, '\\u003c')};`),
    ...['i18n', 'doors', 'hero', 'app'].map((n) => script(read(`js/${n}.js`))),
    '</body>',
  ].join('\n'));

const out = process.argv[2] || path.join(__dirname, '..', 'preview.html');
fs.writeFileSync(out, html);
console.log(out, `${Math.round(html.length / 1024)} КБ`);
