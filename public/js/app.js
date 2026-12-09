// Логика сайта: страницы, заказ, заявки
(function () {
  const view = document.getElementById('view');
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* приватный режим */ } },
  };
  const DEMO = window.BG_DEMO || null;
  let data = null;
  let lang = store.get('bg_lang', null);
  let cart = store.get('bg_cart', []);
  let lastDone = null;

  const t = (k) => window.I18N[lang][k] ?? k;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (obj, field) => esc(obj[`${field}_${lang}`] || obj[`${field}_ru`] || '');
  const money = (n) => `${Number(n).toLocaleString('ru-RU')} ${t('cur')}`;
  const product = (id) => data.products.find((p) => p.id === Number(id));
  const category = (id) => data.categories.find((c) => c.id === Number(id));
  const canOrder = () => data.settings.online_orders === '1';
  const showPrices = () => data.settings.show_prices === '1';
  const colorOf = (p, hex) => p.colors.find((c) => c.hex === hex) || p.colors[0] || { hex: '#cfcdc7' };
  const priceText = (p) => (p.price === null ? t('onRequest') : money(p.price));

  /* ---------- общие блоки ---------- */

  function picture(p) {
    return p.images.length
      ? `<img src="${esc(p.images[0].url)}" alt="${L(p, 'name')}" loading="lazy">`
      : Doors.thumb(p.drawing, colorOf(p).hex, L(p, 'name'));
  }

  function grid(list) {
    if (!list.length) return `<p class="empty">${t('nothing')}</p>`;
    return `<ul class="grid">${list.map((p) => `
      <li><a class="item" href="#/product/${p.id}">
        <span class="item-pic">${picture(p)}${p.is_new ? `<span class="badge">${t('newBadge')}</span>` : ''}</span>
        <span class="item-name">${L(p, 'name')}</span>
        <span class="item-meta">${L(category(p.category_id), 'name')}</span>
        <span class="item-price">${priceText(p)}</span>
      </a></li>`).join('')}</ul>`;
  }

  function regionsTable() {
    return `<div class="table-wrap"><table><thead><tr><th>${t('region')}</th><th>${t('delivery')}</th><th>${t('term')}</th></tr></thead><tbody>
      ${data.regions.map((r) => `<tr><th scope="row">${L(r, 'name')}</th>
        <td>${r.delivery_price === null ? t('clarify') : r.delivery_price === 0 ? t('free') : money(r.delivery_price)}</td>
        <td>${r.days ? `${esc(r.days)} ${t('days')}` : t('byAgreement')}</td></tr>`).join('')}
    </tbody></table></div>`;
  }

  const field = (name, label, input, hint) => `<div class="field" data-field="${name}">
    <label for="f-${name}">${label}${hint ? ` <small>(${hint})</small>` : ''}</label>${input}<p class="err" role="alert"></p></div>`;

  function contactFields() {
    const saved = store.get('bg_contact', {});
    const val = (k) => esc(saved[k] || '');
    return field('name', t('name'), `<input id="f-name" name="name" autocomplete="name" maxlength="100" required value="${val('name')}">`)
      + field('phone', t('phone'), `<input id="f-phone" name="phone" type="tel" autocomplete="tel" maxlength="25" placeholder="+993" required value="${val('phone')}">`)
      + field('region', t('region'), `<select id="f-region" name="region" required><option value="">${t('pickRegion')}</option>
          ${data.regions.map((r) => `<option value="${r.id}" ${String(r.id) === String(saved.region) ? 'selected' : ''}>${L(r, 'name')}</option>`).join('')}</select>`)
      + field('address', t('address'), `<input id="f-address" name="address" autocomplete="street-address" maxlength="300" value="${val('address')}">`, t('optional'));
  }

  const commentField = () => field('comment', t('comment'), '<textarea id="f-comment" name="comment" rows="3" maxlength="1000"></textarea>', t('optional'));

  /* ---------- страницы ---------- */

  const pages = {
    home() {
      const fresh = data.products.filter((p) => p.is_new).slice(0, 4);
      return `
      <section class="hero"><div class="wrap hero-in">
        <div>
          <h1>${t('heroTitle')}</h1>
          <p>${t('heroText')}</p>
          <div class="actions"><a class="btn btn-brass" href="#/catalog">${t('choose')}</a><a class="btn btn-ghost" href="#/measure">${t('callMeasure')}</a></div>
        </div>
        <div class="hero-door">${window.HERO_DOOR}</div>
      </div></section>
      <section class="wrap block"><h2>${t('sections')}</h2>
        <ul class="sections">${data.categories.map((c) => `<li><a href="#/catalog/${c.id}">
          <span>${Doors.thumb(c.drawing, '#e9e7e2', '')}</span><b>${L(c, 'name')}</b></a></li>`).join('')}</ul>
      </section>
      ${fresh.length ? `<section class="wrap block"><div class="head"><h2>${t('newTitle')}</h2><a href="#/catalog">${t('seeAll')}</a></div>${grid(fresh)}</section>` : ''}
      <section class="band"><div class="wrap block"><h2>${t('howTitle')}</h2>
        <ol class="steps">${[1, 2, 3, 4].map((n) => `<li><b>${t(`step${n}`)}</b><span>${t(`step${n}t`)}</span></li>`).join('')}</ol>
      </div></section>
      <section class="wrap block"><h2>${t('regionsTitle')}</h2>${regionsTable()}</section>`;
    },

    catalog(arg) {
      const isNew = arg === 'new';
      const cat = isNew ? null : category(arg);
      const list = isNew ? data.products.filter((p) => p.is_new) : cat ? data.products.filter((p) => p.category_id === cat.id) : data.products;
      const chip = (href, label, on) => `<a class="chip" href="${href}" ${on ? 'aria-current="page"' : ''}>${label}</a>`;
      return `<section class="wrap block"><h1>${isNew ? t('newTitle') : cat ? L(cat, 'name') : t('catalog')}</h1>
        <nav class="chips" aria-label="${t('sections')}">
          ${chip('#/catalog', t('all'), !isNew && !cat)}${chip('#/catalog/new', t('new'), isNew)}
          ${data.categories.map((c) => chip(`#/catalog/${c.id}`, L(c, 'name'), cat?.id === c.id)).join('')}
        </nav>${grid(list)}</section>`;
    },

    product(id) {
      const p = product(id);
      if (!p) return pages.missing();
      const cat = category(p.category_id);
      const sized = Boolean(cat.has_sizes);
      const sizes = p.sizes.split(',').map((s) => s.trim().split(/[x×х*]/i).map(Number)).filter((s) => s.length === 2 && s.every(Boolean));
      const first = sizes[Math.min(2, sizes.length - 1)] || [80, 200];
      const radio = (name, value, label, checked) => `<label class="opt"><input type="radio" name="${name}" value="${value}" ${checked ? 'checked' : ''}><span>${label}</span></label>`;
      const group = (label, body, hint) => `<fieldset><legend>${label}</legend><div class="opts">${body}</div>${hint ? `<p class="hint">${hint}</p>` : ''}</fieldset>`;
      const colors = p.colors.length ? group(t('color'), p.colors.map((c, i) =>
        radio('color', c.hex, `<i style="background:${esc(c.hex)}"></i>${esc(c[lang] || c.ru)}`, i === 0)).join('')) : '';
      const installLabel = p.install_price > 0 ? `${t('withInstall')} <small>+${money(p.install_price)}</small>` : t('withInstall');

      return `<section class="wrap block product" data-id="${p.id}">
        <div class="stage">
          ${p.images.length ? `<img id="main-photo" src="${esc(p.images[0].url)}" alt="${L(p, 'name')}">
            ${p.images.length > 1 ? `<div class="thumbs">${p.images.map((i, n) => `<button type="button" data-photo="${esc(i.url)}" aria-label="${n + 1}"><img src="${esc(i.url)}" alt=""></button>`).join('')}</div>` : ''}` : ''}
          <div id="scheme" class="${p.images.length ? 'scheme small' : 'scheme'}" ${p.images.length && !sized ? 'hidden' : ''}></div>
        </div>
        <div class="info">
          <p class="crumbs"><a href="#/catalog/${cat.id}">${L(cat, 'name')}</a></p>
          <h1>${L(p, 'name')}</h1>
          <p class="price">${priceText(p)}</p>
          <p>${L(p, 'desc')}</p>
          <p class="facts">${L(p, 'material') ? `${t('material')}: ${L(p, 'material')}<br>` : ''}<span class="${p.in_stock ? 'ok' : 'wait'}">${p.in_stock ? t('inStock') : t('toOrder')}</span></p>
          <form id="config" novalidate>
            ${sized ? `<fieldset><legend>${t('size')}</legend>
              ${sizes.length ? `<div class="opts" aria-label="${t('standard')}">${sizes.map(([w, h]) => `<button type="button" class="chip" data-size="${w}x${h}">${w}×${h}</button>`).join('')}</div>` : ''}
              <div class="row">
                ${field('width', t('width'), `<input id="f-width" name="width" type="number" inputmode="numeric" min="40" max="300" value="${first[0]}">`)}
                ${field('height', t('height'), `<input id="f-height" name="height" type="number" inputmode="numeric" min="100" max="350" value="${first[1]}">`)}
              </div>
              <label class="check"><input type="checkbox" name="need_measure"> ${t('noSize')}</label>
              ${field('wall', t('wall'), '<input id="f-wall" name="wall" type="number" inputmode="numeric" min="3" max="100">', t('optional'))}
            </fieldset>
            ${group(t('opening'), radio('opening', 'left', t('left'), true) + radio('opening', 'right', t('right')), t('openingHint'))}` : ''}
            ${colors}
            ${p.install_price !== null ? group(t('installation'), radio('install', '1', installLabel, sized) + radio('install', '0', t('noInstall'), !sized)) : ''}
            ${canOrder() ? `
              ${field('qty', t('qty'), '<input id="f-qty" name="qty" type="number" inputmode="numeric" min="1" max="50" value="1">')}
              ${showPrices() && p.price !== null ? `<p class="total">${t('total')}: <output id="sum"></output></p><p class="hint">${t('sizeNote')}</p>` : ''}
              <div class="actions"><button class="btn btn-dark" type="submit">${t('addToOrder')}</button>
                <a class="btn btn-line" href="#/measure/${p.id}">${t('callMeasure')}</a></div>
              <p id="added" class="added" role="status"></p>`
    : `<div class="actions"><a class="btn btn-dark" href="#/measure/${p.id}">${t('leaveRequest')}</a></div>`}
          </form>
        </div>
      </section>`;
    },

    order() {
      cart = cart.filter((i) => product(i.product_id));
      saveCart();
      if (!canOrder() || !cart.length) {
        return `<section class="wrap block"><h1>${t('yourOrder')}</h1><p class="empty">${t('emptyOrder')}</p><a class="btn btn-dark" href="#/catalog">${t('choose')}</a></section>`;
      }
      const rows = cart.map((i, n) => {
        const p = product(i.product_id);
        const sized = category(p.category_id).has_sizes;
        const c = colorOf(p, i.color);
        const details = [
          sized ? (i.need_measure ? t('measureNeeded') : `${i.width}×${i.height} ${t('sm')}`) : '',
          i.wall ? `${t('wallShort')} ${i.wall} ${t('sm')}` : '',
          sized ? `${t('openingShort')}: ${t(i.opening)}` : '',
          c[lang] ? esc(c[lang]) : '',
          p.install_price !== null ? (i.install ? t('withInstall') : t('noInstall')) : '',
        ].filter(Boolean).join(', ');
        return `<li class="line">
          <span class="line-pic">${p.images.length ? picture(p) : Doors.thumb(p.drawing, c.hex, '')}</span>
          <div><a href="#/product/${p.id}">${L(p, 'name')}</a><p>${details}</p>
            <div class="line-ctl"><label>${t('qty')} <input type="number" min="1" max="50" value="${i.qty}" data-qty="${n}"></label>
              <button type="button" class="link" data-remove="${n}">${t('remove')}</button></div></div>
          <strong>${lineSum(i) === null ? t('onRequest') : money(lineSum(i))}</strong></li>`;
      }).join('');
      return `<section class="wrap block"><h1>${t('yourOrder')}</h1>
        <div class="order">
          <ul class="lines">${rows}</ul>
          <form id="order-form" novalidate><h2>${t('contactData')}</h2>${contactFields()}${commentField()}
            <div id="totals"></div>
            <p class="err form-err" role="alert"></p>
            <button class="btn btn-dark wide" type="submit">${t('sendOrder')}</button>
            <p class="hint">${t('noPay')}</p></form>
        </div></section>`;
    },

    measure(productId) {
      const p = productId ? product(productId) : null;
      const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      return `<section class="wrap block narrow"><h1>${t('measureTitle')}</h1><p>${t('measureText')}</p>
        <form id="measure-form" novalidate data-product="${p ? p.id : ''}">
          ${p ? `<p class="about">${t('about')}: <a href="#/product/${p.id}">${L(p, 'name')}</a></p>` : ''}
          ${contactFields()}
          <div class="row">
            ${field('preferred_date', t('date'), `<input id="f-preferred_date" name="preferred_date" type="date" min="${today}">`, t('optional'))}
            ${field('doors_count', t('count'), '<input id="f-doors_count" name="doors_count" type="number" inputmode="numeric" min="1" max="200">', t('optional'))}
          </div>
          ${commentField()}
          <p class="err form-err" role="alert"></p>
          <button class="btn btn-dark" type="submit">${t('sendRequest')}</button>
        </form></section>`;
    },

    services() {
      return `<section class="wrap block"><h1>${t('services')}</h1><p class="lead">${t('servicesText')}</p>
        <div class="two"><div><h2>${t('withInstall')}</h2><p>${t('withInstallText')}</p></div>
          <div><h2>${t('noInstall')}</h2><p>${t('noInstallText')}</p></div></div>
        <h2>${t('regionsTitle')}</h2>${regionsTable()}
        <div class="actions"><a class="btn btn-dark" href="#/measure">${t('callMeasure')}</a></div></section>`;
    },

    contacts() {
      const s = data.settings;
      const tel = (n) => `<a href="tel:${esc(n.replace(/[^+\d]/g, ''))}">${esc(n)}</a>`;
      return `<section class="wrap block narrow"><h1>${t('contacts')}</h1>
        <dl class="contacts">
          <dt>${t('phone')}</dt><dd>${tel(s.phone)}${s.phone2 ? `<br>${tel(s.phone2)}` : ''}</dd>
          <dt>${t('address_')}</dt><dd>${L(s, 'address')}</dd>
          <dt>${t('hours')}</dt><dd>${esc(s.hours)}</dd>
          ${s.instagram ? `<dt>Instagram</dt><dd>${esc(s.instagram)}</dd>` : ''}
        </dl>
        <div class="actions"><a class="btn btn-dark" href="#/measure">${t('callMeasure')}</a></div></section>`;
    },

    done() {
      if (!lastDone) return pages.home();
      return `<section class="wrap block narrow done"><h1>${t('thanks')}</h1>
        <p class="lead">${t('received')} <b>${esc(lastDone)}</b></p><p>${DEMO ? t('demoSend') : t('weCall')}</p>
        <a class="btn btn-dark" href="#/">${t('back')}</a></section>`;
    },

    missing: () => `<section class="wrap block"><h1>${t('notFound')}</h1><a class="btn btn-dark" href="#/">${t('back')}</a></section>`,
  };

  /* ---------- заказ ---------- */

  function lineSum(i) {
    const p = product(i.product_id);
    if (!showPrices() || p.price === null) return null;
    return i.qty * (p.price + (i.install && p.install_price > 0 ? p.install_price : 0));
  }

  function saveCart() {
    store.set('bg_cart', cart);
    const n = cart.reduce((a, i) => a + i.qty, 0);
    const el = document.getElementById('cart-count');
    el.textContent = n;
    el.hidden = !n;
  }

  function totals() {
    const box = document.getElementById('totals');
    if (!box) return;
    if (!showPrices()) { box.innerHTML = ''; return; }
    const sums = cart.map(lineSum);
    const goods = sums.includes(null) ? null : sums.reduce((a, b) => a + b, 0);
    const r = data.regions.find((x) => String(x.id) === document.getElementById('f-region').value);
    const d = r ? r.delivery_price : null;
    box.innerHTML = `<dl class="sum">
      <dt>${t('goods')}</dt><dd>${goods === null ? t('clarify') : money(goods)}</dd>
      <dt>${t('delivery')}</dt><dd>${d === null ? t('clarify') : d === 0 ? t('free') : money(d)}</dd>
      <dt class="big">${t('total')}</dt><dd class="big">${goods === null ? t('clarify') : `${money(goods + (d || 0))}${d === null ? ` + ${t('delivery').toLowerCase()}` : ''}`}</dd></dl>`;
  }

  function readConfig(form) {
    const f = new FormData(form);
    const num = (k) => (f.get(k) ? Number(f.get(k)) : null);
    return {
      width: num('width'), height: num('height'), wall: num('wall'),
      qty: Math.min(50, Math.max(1, Math.round(num('qty') || 1))),
      opening: f.get('opening'), color: f.get('color'),
      install: f.get('install') === '1', need_measure: f.has('need_measure'),
    };
  }

  // Перерисовывает чертёж и сумму при каждом изменении
  function refreshProduct() {
    const section = view.querySelector('.product');
    if (!section) return;
    const p = product(section.dataset.id);
    const form = document.getElementById('config');
    const cfg = readConfig(form);
    const sized = category(p.category_id).has_sizes;
    ['width', 'height'].forEach((k) => { if (form.elements[k]) form.elements[k].disabled = cfg.need_measure; });
    const color = colorOf(p, cfg.color).hex;
    document.getElementById('scheme').innerHTML = sized
      ? Doors.scheme(p.drawing, color, cfg.need_measure ? null : cfg.width, cfg.need_measure ? null : cfg.height, cfg.opening, t('sm'))
      : Doors.thumb(p.drawing, color, L(p, 'name'));
    form.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', !cfg.need_measure && b.dataset.size === `${cfg.width}x${cfg.height}`));
    const sum = document.getElementById('sum');
    if (sum) sum.textContent = money(lineSum({ ...cfg, product_id: p.id }));
  }

  /* ---------- ошибки и отправка ---------- */

  const errorText = (name) => t({ phone: 'errPhone', width: 'errWidth', height: 'errHeight', wall: 'errWall' }[name] || 'errRequired');

  function fieldError(form, name) {
    const box = form.querySelector(`[data-field="${name}"]`);
    if (!box) return false;
    box.classList.add('bad');
    box.querySelector('.err').textContent = errorText(name);
    box.querySelector('input,select,textarea').focus();
    return true;
  }

  const clearErrors = (form) => {
    form.querySelectorAll('.bad').forEach((b) => b.classList.remove('bad'));
    form.querySelectorAll('.err').forEach((e) => { e.textContent = ''; });
  };

  function checkContact(form) {
    const f = form.elements;
    if (!f.name.value.trim()) return fieldError(form, 'name') && false;
    if (f.phone.value.replace(/\D/g, '').length < 8) return fieldError(form, 'phone') && false;
    if (!f.region.value) return fieldError(form, 'region') && false;
    return true;
  }

  async function send(form, url, payload, onOk) {
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      let result = { number: 'DEMO' };
      if (!DEMO) {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        result = await res.json();
        if (!res.ok) throw Object.assign(new Error(result.error), result);
      }
      const { name, phone, region, address } = payload;
      store.set('bg_contact', { name, phone, region, address });
      lastDone = result.number;
      onOk?.();
      location.hash = '#/done';
    } catch (e) {
      if (!(e.field && fieldError(form, e.field))) {
        form.querySelector('.form-err').textContent = t(e.error === 'too_many' ? 'errMany' : 'errSend');
      }
      button.disabled = false;
    }
  }

  view.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    clearErrors(form);

    if (form.id === 'config') {
      const id = Number(view.querySelector('.product').dataset.id);
      const cfg = readConfig(form);
      const p = product(id);
      if (category(p.category_id).has_sizes) {
        if (!cfg.need_measure) {
          if (!(cfg.width >= 40 && cfg.width <= 300)) return fieldError(form, 'width');
          if (!(cfg.height >= 100 && cfg.height <= 350)) return fieldError(form, 'height');
          cfg.width = Math.round(cfg.width);
          cfg.height = Math.round(cfg.height);
        }
        if (cfg.wall !== null) {
          if (!(cfg.wall >= 3 && cfg.wall <= 100)) return fieldError(form, 'wall');
          cfg.wall = Math.round(cfg.wall);
        }
      }
      cart.push({ product_id: id, ...cfg });
      saveCart();
      document.getElementById('added').innerHTML = `${t('added')}. <a href="#/order">${t('goOrder')}</a>`;
      return;
    }

    if (!checkContact(form)) return;
    const payload = { ...Object.fromEntries(new FormData(form)), lang };
    if (form.id === 'order-form') {
      send(form, '/api/orders', { ...payload, items: cart }, () => { cart = []; saveCart(); });
    } else {
      send(form, '/api/measure', { ...payload, product_id: form.dataset.product || null });
    }
  });

  view.addEventListener('input', (ev) => {
    if (ev.target.closest('#config')) refreshProduct();
    if (ev.target.id === 'f-region') totals();
  });

  view.addEventListener('change', (ev) => {
    const n = ev.target.dataset.qty;
    if (n === undefined) return;
    cart[n].qty = Math.min(50, Math.max(1, Math.round(Number(ev.target.value) || 1)));
    keepForm(render);
  });

  view.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.size) {
      const [w, h] = b.dataset.size.split('x');
      const form = document.getElementById('config');
      form.elements.need_measure.checked = false;
      form.elements.width.value = w;
      form.elements.height.value = h;
      refreshProduct();
    }
    if (b.dataset.photo) document.getElementById('main-photo').src = b.dataset.photo;
    if (b.dataset.remove !== undefined) {
      cart.splice(Number(b.dataset.remove), 1);
      keepForm(render);
    }
  });

  // чтобы введённые контакты не пропадали при изменении заказа
  function keepForm(redraw) {
    const form = document.getElementById('order-form');
    const saved = form ? Object.fromEntries(new FormData(form)) : {};
    saveCart();
    redraw();
    const next = document.getElementById('order-form');
    if (!next) return;
    for (const [k, value] of Object.entries(saved)) next.elements[k].value = value;
    totals();
  }

  /* ---------- шапка, язык, маршруты ---------- */

  function chrome() {
    document.documentElement.lang = lang;
    document.title = t('title');
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    const s = data.settings;
    document.getElementById('foot-address').textContent = s[`address_${lang}`] || '';
    const phone = document.getElementById('foot-phone');
    phone.textContent = s.phone;
    phone.href = `tel:${s.phone.replace(/[^+\d]/g, '')}`;
    document.getElementById('foot-hours').textContent = s.hours;
    document.getElementById('demo-note').hidden = s.demo_note !== '1';
    document.getElementById('cart-link').hidden = !canOrder();
  }

  function render() {
    const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
    const page = pages[name || 'home'] || pages.missing;
    view.innerHTML = page(arg);
    document.querySelectorAll('.nav a').forEach((a) => {
      const on = a.getAttribute('href') === `#/${name}`;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    refreshProduct();
    totals();
    saveCart();
  }

  const menuButton = document.getElementById('menu-button');
  const header = document.querySelector('.top');
  const setMenu = (open) => { header.classList.toggle('open', open); menuButton.setAttribute('aria-expanded', open); };
  menuButton.addEventListener('click', () => setMenu(!header.classList.contains('open')));

  document.getElementById('langs').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-lang]');
    if (!b) return;
    lang = b.dataset.lang;
    store.set('bg_lang', lang);
    chrome();
    keepForm(render);
  });

  window.addEventListener('hashchange', () => { setMenu(false); render(); window.scrollTo(0, 0); });

  async function start() {
    try {
      data = DEMO || await (await fetch('/api/catalog')).json();
      if (!window.I18N[lang]) lang = window.I18N[data.settings.default_lang] ? data.settings.default_lang : 'tk';
      chrome();
      render();
    } catch (e) {
      console.error(e);
      view.innerHTML = `<section class="wrap block"><p>${window.I18N[lang || 'tk'].loadError}</p></section>`;
    }
  }
  start();
})();
