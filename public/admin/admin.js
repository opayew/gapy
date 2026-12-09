// Админ-панель Berk Gapy
(function () {
  const view = document.getElementById('view');
  const tabs = document.getElementById('tabs');
  const dialog = document.getElementById('dialog');
  const toastEl = document.getElementById('toast');
  let data = null;
  let inbox = null;
  let filter = '';

  const STATUS = { new: 'Новая', contacted: 'Позвонили', measured: 'Замер сделан', in_work: 'В работе', done: 'Выполнена', cancelled: 'Отменена' };
  const LANGS = [['ru', 'Русский'], ['tk', 'Türkmençe'], ['en', 'English']];
  const ERRORS = {
    bad_login: 'Неверный логин или пароль', too_many: 'Слишком много попыток, подождите 10 минут',
    category_not_empty: 'В разделе есть товары. Сначала удалите их или перенесите в другой раздел',
    old: 'Старый пароль неверный', next: 'Новый пароль должен быть не короче 8 символов',
    too_large: 'Файл слишком большой',
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => (n === null ? 'по запросу' : `${Number(n).toLocaleString('ru-RU')} TMT`);
  const when = (s) => new Date(s).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

  function toast(text, isError) {
    const el = toastEl;
    el.textContent = text;
    el.className = isError ? 'toast error' : 'toast';
    el.hidden = false;
    // поверх открытого окна
    (dialog.open ? dialog : document.body).append(el);
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { el.hidden = true; }, 4000);
  }

  async function api(method, url, body) {
    const res = await fetch(`/api/admin/${url}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const out = await res.json().catch(() => ({}));
    if (res.status === 401 && url !== 'login') { loginScreen(); throw new Error('Войдите ещё раз'); }
    if (!res.ok) {
      const text = ERRORS[out.field] || ERRORS[out.error] || (out.field ? `Проверьте поле «${out.field}»` : 'Ошибка сервера');
      throw new Error(text);
    }
    return out;
  }

  // любая ошибка показывается внизу экрана
  const safe = (fn) => async (...args) => { try { await fn(...args); } catch (e) { toast(e.message, true); } };

  /* ---------- вход ---------- */

  function loginScreen() {
    dialog.close();
    tabs.hidden = true;
    document.getElementById('logout').hidden = true;
    view.innerHTML = `<form class="login" id="login"><h1>Вход</h1>
      <div class="field"><label for="u">Логин</label><input id="u" name="username" autocomplete="username" value="admin" required></div>
      <div class="field"><label for="p">Пароль</label><input id="p" name="password" type="password" autocomplete="current-password" required></div>
      <button class="btn btn-dark wide">Войти</button></form>`;
  }

  async function load() {
    [data, inbox] = await Promise.all([api('GET', 'data'), api('GET', 'inbox')]);
  }

  async function enter() {
    await load();
    tabs.hidden = false;
    document.getElementById('logout').hidden = false;
    render();
  }

  /* ---------- вкладки ---------- */

  const bar = (title, extra = '') => `<div class="bar"><h1>${title}</h1><div>${extra}</div></div>`;
  const statusSelect = (value) => Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${v}</option>`).join('');
  const filterSelect = () => `<select id="filter" aria-label="Статус"><option value="">Все статусы</option>${statusSelect(filter)}</select>`;

  function card(type, r, body) {
    return `<article class="card ${r.status === 'new' ? 'new' : ''}" data-type="${type}" data-id="${r.id}">
      <header><b>${type === 'orders' ? `Заказ BG-${1000 + r.id}` : `Замер Z-${1000 + r.id}`}</b><span class="muted">${when(r.created_at)}, язык клиента: ${esc(r.lang)}</span></header>
      <p><b>${esc(r.name)}</b>, <a href="tel:${esc(r.phone.replace(/[^+\d]/g, ''))}">${esc(r.phone)}</a></p>
      <p>${esc(r.region_name)}${r.address ? `, ${esc(r.address)}` : ''}</p>
      ${body}
      ${r.comment ? `<p>Комментарий: ${esc(r.comment)}</p>` : ''}
      <div class="ctl"><select name="status" aria-label="Статус">${statusSelect(r.status)}</select>
        <input name="admin_note" aria-label="Заметка" placeholder="Заметка для себя" value="${esc(r.admin_note)}" maxlength="1000">
        <button type="button" class="btn btn-dark s" data-act="save-status">Сохранить</button>
        <button type="button" class="btn danger s" data-act="del-record">Удалить</button></div></article>`;
  }

  const item = (i) => `<li><b>${esc(i.product_name)}</b> × ${i.qty}: ${[
    i.need_measure ? 'НУЖЕН ЗАМЕР' : i.width ? `${i.width}×${i.height} см` : '',
    i.wall ? `стена ${i.wall} см` : '',
    i.opening ? (i.opening === 'left' ? 'левая' : 'правая') : '',
    esc(i.color),
    i.install ? `с установкой (${money(i.install_price)})` : 'без установки',
    `цена ${money(i.unit_price)}`,
  ].filter(Boolean).join(', ')}</li>`;

  const screens = {
    orders() {
      const list = inbox.orders.filter((o) => !filter || o.status === filter);
      return bar('Заказы', filterSelect()) + (list.map((o) => card('orders', o,
        `<ul>${o.items.map(item).join('')}</ul><p>Товары и установка: <b>${money(o.total)}</b>. Доставка: ${o.delivery_price === null ? 'уточнить' : money(o.delivery_price)}</p>`)).join('')
        || '<p class="empty">Заказов пока нет.</p>');
    },

    requests() {
      const list = inbox.requests.filter((o) => !filter || o.status === filter);
      return bar('Заявки на замер', filterSelect()) + (list.map((r) => card('requests', r,
        `<p>${[r.preferred_date ? `Удобная дата: ${esc(r.preferred_date)}` : '', r.doors_count ? `Дверей: ${r.doors_count}` : '', r.product_name ? `Интересует: ${esc(r.product_name)}` : ''].filter(Boolean).join('. ')}</p>`)).join('')
        || '<p class="empty">Заявок пока нет.</p>');
    },

    products() {
      const cat = (id) => data.categories.find((c) => c.id === id)?.name_ru || '';
      const demo = data.products.some((p) => p.is_demo);
      return bar('Товары', `${demo ? '<button type="button" class="btn danger s" data-act="clear-demo">Удалить все примеры</button> ' : ''}<button type="button" class="btn btn-dark s" data-act="edit" data-kind="products">Добавить товар</button>`)
        + `<div class="table-wrap"><table><thead><tr><th>Фото</th><th>Название</th><th>Раздел</th><th>Цена</th><th></th></tr></thead><tbody>
        ${data.products.map((p) => `<tr><td><div class="thumb">${p.images.length ? `<img src="${esc(p.images[0].url)}" alt="">` : Doors.thumb(p.drawing, p.colors[0]?.hex || '#cfcdc7', '')}</div></td>
          <td><b>${esc(p.name_ru)}</b><br>${p.is_new ? '<span class="tag">новинка</span>' : ''}${p.is_demo ? '<span class="tag">пример</span>' : ''}${p.visible ? '' : '<span class="tag">скрыт</span>'}</td>
          <td>${esc(cat(p.category_id))}</td><td>${money(p.price)}</td>
          <td><div class="btns"><button type="button" class="btn btn-line s" data-act="edit" data-kind="products" data-id="${p.id}">Изменить</button>
            <button type="button" class="btn danger s" data-act="delete" data-kind="products" data-id="${p.id}">Удалить</button></div></td></tr>`).join('')}
        </tbody></table></div>`;
    },

    categories: () => simpleList('categories', 'Разделы каталога', 'Добавить раздел', ['Название', 'Товаров', 'Размеры'],
      (c) => [`<b>${esc(c.name_ru)}</b>${c.visible ? '' : ' <span class="tag">скрыт</span>'}`, data.products.filter((p) => p.category_id === c.id).length, c.has_sizes ? 'спрашивать' : 'нет']),

    regions: () => simpleList('regions', 'Доставка по регионам', 'Добавить регион', ['Регион', 'Стоимость', 'Срок, дней'],
      (r) => [`<b>${esc(r.name_ru)}</b>${r.visible ? '' : ' <span class="tag">скрыт</span>'}`, r.delivery_price === null ? 'уточняется' : money(r.delivery_price), esc(r.days) || 'по договорённости']),

    settings() {
      const s = data.settings;
      const input = (k, label) => `<div class="field"><label for="s-${k}">${label}</label><input id="s-${k}" name="${k}" value="${esc(s[k])}" maxlength="300"></div>`;
      const toggle = (k, label) => `<label class="check"><input type="checkbox" name="${k}" ${s[k] === '1' ? 'checked' : ''}> ${label}</label>`;
      return `${bar('Настройки')}<form id="settings" class="narrow">
        ${input('phone', 'Телефон')}${input('phone2', 'Второй телефон')}${input('instagram', 'Instagram')}
        ${input('address_ru', 'Адрес (русский)')}${input('address_tk', 'Адрес (туркменский)')}${input('address_en', 'Адрес (английский)')}
        ${input('hours', 'Часы работы')}
        <div class="field"><label for="s-lang">Язык сайта для нового посетителя</label><select id="s-lang" name="default_lang">
          ${[['tk', 'Туркменский'], ['ru', 'Русский'], ['en', 'Английский']].map(([k, v]) => `<option value="${k}" ${s.default_lang === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        ${toggle('online_orders', 'Принимать онлайн-заказы (если выключить, останется каталог с заявками на замер)')}
        ${toggle('show_prices', 'Показывать цены на сайте')}
        ${toggle('demo_note', 'Показывать надпись «Пробная версия»')}
        <button class="btn btn-dark">Сохранить настройки</button></form>
        <form id="password" class="narrow" style="margin-top:40px"><h2>Сменить пароль</h2>
          <div class="field"><label for="old">Старый пароль</label><input id="old" name="old" type="password" autocomplete="current-password" required></div>
          <div class="field"><label for="next">Новый пароль (не короче 8 символов)</label><input id="next" name="next" type="password" autocomplete="new-password" minlength="8" required></div>
          <button class="btn btn-line">Сменить пароль</button></form>`;
    },
  };

  function simpleList(kind, title, add, heads, cells) {
    return bar(title, `<button type="button" class="btn btn-dark s" data-act="edit" data-kind="${kind}">${add}</button>`)
      + `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}<th></th></tr></thead><tbody>
      ${data[kind].map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}
        <td><div class="btns"><button type="button" class="btn btn-line s" data-act="edit" data-kind="${kind}" data-id="${r.id}">Изменить</button>
        <button type="button" class="btn danger s" data-act="delete" data-kind="${kind}" data-id="${r.id}">Удалить</button></div></td></tr>`).join('')}
      </tbody></table></div>`;
  }

  const current = () => (screens[location.hash.slice(1)] ? location.hash.slice(1) : 'orders');

  function renderTabs() {
    const fresh = (list) => { const n = list.filter((x) => x.status === 'new').length; return n ? `<b>${n}</b>` : ''; };
    const names = [['orders', `Заказы${fresh(inbox.orders)}`], ['requests', `Замеры${fresh(inbox.requests)}`], ['products', 'Товары'],
      ['categories', 'Разделы'], ['regions', 'Доставка'], ['settings', 'Настройки']];
    tabs.innerHTML = names.map(([k, v]) => `<a href="#${k}" ${current() === k ? 'aria-current="page"' : ''}>${v}</a>`).join('');
  }

  function render() {
    if (!data) return;
    renderTabs();
    view.innerHTML = screens[current()]();
  }

  /* ---------- окна редактирования ---------- */

  const text = (name, label, value, attrs = '') => `<div class="field"><label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label></div>`;
  const number = (name, label, value) => text(name, label, value, 'type="number" min="0" step="1"');
  const check = (name, label, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> ${label}</label>`;
  const select = (name, label, options, value) => `<div class="field"><label>${label}<select name="${name}">
    ${options.map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(value) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label></div>`;
  const trio = (base, label, row, area) => `<div class="three">${LANGS.map(([l, n]) => (area
    ? `<div class="field"><label>${label} (${n})<textarea name="${base}_${l}" rows="4" maxlength="2000">${esc(row[`${base}_${l}`])}</textarea></label></div>`
    : text(`${base}_${l}`, `${label} (${n})`, row[`${base}_${l}`], 'maxlength="120"'))).join('')}</div>`;

  const colorRow = (c = { hex: '#b08457' }) => `<div class="color-row"><input type="color" value="${esc(c.hex)}" aria-label="Цвет">
    ${LANGS.map(([l, n]) => `<input type="text" data-l="${l}" placeholder="${n}" value="${esc(c[l])}" maxlength="40">`).join('')}
    <button type="button" class="link" data-act="del-color">убрать</button></div>`;

  const forms = {
    products: (p) => `
      ${select('category_id', 'Раздел', data.categories.map((c) => [c.id, c.name_ru]), p.category_id)}
      ${trio('name', 'Название', p)}
      <p class="muted">Если заполнить только один язык, текст подставится в остальные.</p>
      ${trio('desc', 'Описание', p, true)}
      ${trio('material', 'Материал', p)}
      <div class="row">${number('price', 'Цена, TMT (пусто = по запросу)', p.price)}${number('install_price', 'Установка, TMT (пусто = не предлагается)', p.install_price)}</div>
      ${text('sizes', 'Стандартные размеры в см, через запятую', p.sizes, 'placeholder="70x200, 80x200, 90x200"')}
      <fieldset><legend>Цвета</legend><div class="colors" id="colors">${(p.colors || []).map(colorRow).join('')}</div>
        <button type="button" class="btn btn-line s" data-act="add-color">Добавить цвет</button></fieldset>
      <fieldset><legend>Фотографии</legend>
        ${p.id ? `<div class="photos">${p.images.map((i) => `<figure><img src="${esc(i.url)}" alt=""><button type="button" class="link" data-act="del-image" data-image="${i.id}">удалить</button></figure>`).join('')}</div>
          <input type="file" id="photo" accept="image/*" multiple>` : '<p class="muted">Сначала сохраните товар, потом добавьте фото.</p>'}
        ${select('drawing', 'Рисунок, пока нет фото', Object.entries(Doors.DRAWINGS), p.drawing)}</fieldset>
      <div class="checks">${check('is_new', 'Новинка', p.is_new)}${check('in_stock', 'Есть в наличии', p.in_stock)}${check('visible', 'Показывать на сайте', p.visible)}${check('is_demo', 'Это пример', p.is_demo)}</div>
      ${number('sort', 'Порядок (меньше — выше)', p.sort)}`,
    categories: (c) => `${trio('name', 'Название', c)}
      ${select('drawing', 'Рисунок раздела', Object.entries(Doors.DRAWINGS), c.drawing)}
      ${check('has_sizes', 'Спрашивать размеры при заказе (для дверей; для ручек и замков выключите)', c.has_sizes)}
      ${check('visible', 'Показывать на сайте', c.visible)}
      ${number('sort', 'Порядок', c.sort)}`,
    regions: (r) => `${trio('name', 'Название', r)}
      <div class="row">${number('delivery_price', 'Доставка, TMT (пусто = уточняется, 0 = бесплатно)', r.delivery_price)}${text('days', 'Срок в днях, например 2-3', r.days, 'maxlength="20"')}</div>
      ${check('visible', 'Показывать на сайте', r.visible)}
      ${number('sort', 'Порядок', r.sort)}`,
  };

  const blank = {
    products: () => ({ category_id: data.categories[0]?.id, colors: [], images: [], drawing: 'classic', is_new: 1, in_stock: 1, visible: 1, sort: 0, sizes: '60x200, 70x200, 80x200, 90x200' }),
    categories: () => ({ has_sizes: 1, visible: 1, drawing: 'classic', sort: data.categories.length + 1 }),
    regions: () => ({ visible: 1, sort: data.regions.length + 1 }),
  };
  const titles = { products: 'Товар', categories: 'Раздел', regions: 'Регион' };

  function openEditor(kind, id) {
    const row = id ? data[kind].find((x) => x.id === Number(id)) : blank[kind]();
    dialog.innerHTML = `<form id="editor" data-kind="${kind}" data-id="${row.id || ''}"><h2>${titles[kind]}${row.id ? '' : ': новый'}</h2>
      ${forms[kind](row)}
      <div class="actions"><button class="btn btn-dark">Сохранить</button><button type="button" class="btn btn-line" data-act="close">Закрыть</button></div></form>`;
    if (!dialog.open) dialog.showModal();
  }

  function collect(form) {
    const out = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string'));
    form.querySelectorAll('input[type="checkbox"]').forEach((c) => { out[c.name] = c.checked; });
    if (form.dataset.kind === 'products') {
      out.colors = [...form.querySelectorAll('.color-row')].map((r) => ({
        hex: r.querySelector('[type="color"]').value,
        ...Object.fromEntries([...r.querySelectorAll('[data-l]')].map((i) => [i.dataset.l, i.value])),
      }));
    }
    return out;
  }

  async function saveEditor(form) {
    const { kind, id } = form.dataset;
    const result = await api(id ? 'PUT' : 'POST', id ? `${kind}/${id}` : kind, collect(form));
    await load();
    render();
    // после создания товара сразу можно добавить фото
    if (kind === 'products' && !id) openEditor(kind, result.id);
    else dialog.close();
    toast('Сохранено');
  }

  // Фото уменьшается прямо в браузере: быстрее загрузка и меньше трафик
  async function shrink(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * k);
    canvas.height = Math.round(bitmap.height * k);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  async function upload(input) {
    const form = input.closest('form');
    const { id } = form.dataset;
    const draft = collect(form);
    toast('Загружаю фото…');
    for (const file of input.files) await api('POST', `products/${id}/images`, { data: await shrink(file) });
    await load();
    render();
    refreshPhotos(id, draft);
    toast('Фото добавлено');
  }

  // обновляет список фото, не стирая несохранённые изменения в форме
  function refreshPhotos(id, draft) {
    openEditor('products', id);
    const form = document.getElementById('editor');
    for (const [k, v] of Object.entries(draft)) {
      const el = form.elements[k];
      if (!el || k === 'colors') continue;
      if (el.type === 'checkbox') el.checked = v; else el.value = v;
    }
    document.getElementById('colors').innerHTML = draft.colors.map(colorRow).join('');
  }

  /* ---------- события ---------- */

  const actions = {
    close: () => dialog.close(),
    edit: (b) => openEditor(b.dataset.kind, b.dataset.id),
    'add-color': () => document.getElementById('colors').insertAdjacentHTML('beforeend', colorRow()),
    'del-color': (b) => b.closest('.color-row').remove(),
    async delete(b) {
      if (!confirm('Удалить без возможности восстановить?')) return;
      await api('DELETE', `${b.dataset.kind}/${b.dataset.id}`);
      await load(); render(); toast('Удалено');
    },
    async 'del-image'(b) {
      if (!confirm('Удалить фото?')) return;
      const form = b.closest('form');
      const draft = collect(form);
      await api('DELETE', `images/${b.dataset.image}`);
      await load(); render(); refreshPhotos(form.dataset.id, draft);
    },
    async 'clear-demo'() {
      if (!confirm('Удалить все товары-примеры? Ваши товары останутся.')) return;
      const r = await api('POST', 'clear-demo', {});
      await load(); render(); toast(`Удалено примеров: ${r.removed}`);
    },
    async 'save-status'(b) {
      const c = b.closest('.card');
      await api('PUT', `${c.dataset.type}/${c.dataset.id}`, { status: c.querySelector('[name="status"]').value, admin_note: c.querySelector('[name="admin_note"]').value });
      await load(); render(); toast('Сохранено');
    },
    async 'del-record'(b) {
      if (!confirm('Удалить запись без возможности восстановить?')) return;
      const c = b.closest('.card');
      await api('DELETE', `${c.dataset.type}/${c.dataset.id}`);
      await load(); render(); toast('Удалено');
    },
  };

  document.addEventListener('click', safe(async (ev) => {
    const b = ev.target.closest('[data-act]');
    if (b) await actions[b.dataset.act](b);
  }));

  document.addEventListener('change', safe(async (ev) => {
    if (ev.target.id === 'filter') { filter = ev.target.value; render(); }
    if (ev.target.id === 'photo') await upload(ev.target);
  }));

  document.addEventListener('submit', safe(async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const values = Object.fromEntries(new FormData(form));
    if (form.id === 'login') { await api('POST', 'login', values); await enter(); }
    if (form.id === 'editor') await saveEditor(form);
    if (form.id === 'settings') {
      form.querySelectorAll('input[type="checkbox"]').forEach((c) => { values[c.name] = c.checked ? '1' : '0'; });
      await api('PUT', 'settings', values);
      await load(); render(); toast('Настройки сохранены');
    }
    if (form.id === 'password') {
      await api('POST', 'password', values);
      loginScreen();
      toast('Пароль изменён. Войдите с новым паролем');
    }
  }));

  document.getElementById('logout').addEventListener('click', safe(async () => {
    await api('POST', 'logout', {});
    data = null;
    loginScreen();
  }));

  window.addEventListener('hashchange', () => { filter = ''; render(); });

  // новые заявки проверяются раз в минуту
  setInterval(safe(async () => {
    if (!data || tabs.hidden || dialog.open) return;
    const next = await api('GET', 'inbox');
    const count = (x) => x.orders.length + x.requests.length;
    const added = count(next) > count(inbox);
    inbox = next;
    renderTabs();
    if (added) {
      toast('Поступила новая заявка');
      if (['orders', 'requests'].includes(current()) && !view.contains(document.activeElement)) render();
    }
  }), 60000);

  api('GET', 'me').then(enter).catch(loginScreen);
})();
