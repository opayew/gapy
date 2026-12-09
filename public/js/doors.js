// Рисунки дверей и ручек — показываются, пока у товара нет фотографий
(function () {
  const DRAWINGS = {
    classic: 'Классическая (2 филёнки)', flush: 'Гладкая', lines: 'С линиями', glass: 'Со стеклом',
    entrance: 'Входная металлическая', entrance_panel: 'Входная с филёнками', sliding: 'Раздвижная стеклянная',
    barn: 'На рельсе (лофт)', lever: 'Ручка-рычаг', knob: 'Ручка-кноб',
  };

  const isDark = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140;
  };

  const rect = (x, y, w, h, fill = 'none', extra = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const circle = (x, y, r, fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const line = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;

  // Полотно в прямоугольнике x,y,w,h. Петли слева, ручка справа.
  function leaf(style, color, x, y, w, h) {
    const X = (f) => +(x + w * f).toFixed(2);
    const Y = (f) => +(y + h * f).toFixed(2);
    const R = (a, b, c, d, fill, extra) => rect(X(a), Y(b), +(w * c).toFixed(2), +(h * d).toFixed(2), fill, extra);
    const glass = 'rgba(190,214,222,.85)';
    let s = rect(x, y, w, h, color);
    const handle = () => {
      const hx = X(0.87);
      const hy = Y(0.52);
      return `<g stroke-width="2">${circle(hx, hy, 2.6, color)}<path d="M${hx} ${hy}h-11" stroke-linecap="round"/>${circle(hx, hy + 10, 1.8)}</g>`;
    };

    if (style === 'classic') {
      s += R(0.17, 0.07, 0.66, 0.53) + R(0.22, 0.1, 0.56, 0.47) + R(0.17, 0.66, 0.66, 0.27) + R(0.22, 0.69, 0.56, 0.21);
      const cx = X(0.5);
      const cy = Y(0.24);
      for (let i = 0; i < 8; i++) s += `<circle cx="${cx}" cy="${cy - 8}" r="2.6" fill="none" transform="rotate(${i * 45} ${cx} ${cy})"/>`;
      s += circle(cx, cy, 5.5) + circle(cx, cy, 1.6);
    } else if (style === 'lines') {
      [0.18, 0.34, 0.5, 0.66, 0.82].forEach((f) => { s += R(0.05, f, 0.72, 0.012); });
    } else if (style === 'glass') {
      s += R(0.2, 0.08, 0.22, 0.84, glass) + line(X(0.25), Y(0.3), X(0.37), Y(0.2));
    } else if (style === 'entrance') {
      s += R(0.07, 0.04, 0.86, 0.92) + R(0.2, 0.1, 0.12, 0.8) + circle(X(0.6), Y(0.28), 2.2);
      s += circle(X(0.87), Y(0.42), 2) + circle(X(0.87), Y(0.64), 2);
    } else if (style === 'entrance_panel') {
      s += R(0.14, 0.06, 0.72, 0.2) + R(0.14, 0.3, 0.72, 0.4) + R(0.14, 0.74, 0.72, 0.2) + circle(X(0.5), Y(0.16), 2.2);
    } else if (style === 'sliding' || style === 'barn') {
      if (style === 'sliding') {
        s = rect(x, y, w, h, color) + R(0.07, 0.035, 0.86, 0.93, glass);
        [0.27, 0.5, 0.73].forEach((f) => { s += R(0.07, f, 0.86, 0.014, color); });
        s += line(X(0.2), Y(0.2), X(0.45), Y(0.08));
      } else {
        s += R(0.1, 0.06, 0.8, 0.88) + line(X(0.1), Y(0.94), X(0.9), Y(0.5)) + line(X(0.1), Y(0.5), X(0.9), Y(0.06)) + line(X(0.1), Y(0.5), X(0.9), Y(0.5));
      }
      s += `<path d="M${X(0.9)} ${Y(0.44)}V${Y(0.6)}" stroke-width="3" stroke-linecap="round"/>`;
      return s;
    }
    return s + handle();
  }

  function door(style, color, x, y, w, h, opening) {
    const ink = isDark(color) ? '#f1f0ec' : '#333333';
    const sliding = style === 'sliding' || style === 'barn';
    const f = 5; // коробка
    let s = '';
    if (!sliding) s += rect(x, y, w, h, '#fff', 'stroke="#333"') + line(x, y + h, x + w, y + h);
    const lx = sliding ? x : x + f;
    const lw = sliding ? w : w - f * 2;
    const ly = sliding ? y + 6 : y + f;
    const lh = sliding ? h - 6 : h - f;
    let body = leaf(style, color, lx, ly, lw, lh);
    if (!sliding) [0.12, 0.3, 0.82].forEach((p) => { body += rect(lx - 1.5, ly + lh * p, 3, 12, '#b8925a'); });
    if (opening === 'right') body = `<g transform="matrix(-1 0 0 1 ${2 * x + w} 0)">${body}</g>`;
    s += `<g stroke="${ink}" stroke-width="1">${body}</g>`;
    if (sliding) {
      s += `<g stroke="#333" stroke-width="2" fill="#333">${line(x - 8, y, x + w + 8, y)}${circle(x + w * 0.18, y + 3, 3, '#333')}${circle(x + w * 0.82, y + 3, 3, '#333')}</g>`;
    }
    return s;
  }

  function hardware(style, color) {
    const ink = isDark(color) ? '#f1f0ec' : '#333333';
    let s = style === 'knob'
      ? circle(60, 52, 34, color) + circle(60, 52, 24, color) + circle(60, 52, 8) + circle(60, 108, 14, color)
        + `<path d="M60 102v12" stroke-width="3" stroke-linecap="round"/>`
      : circle(86, 52, 20, color)
        + `<path d="M86 43H30c-10 0-16 4-16 9s6 9 14 8c20-3 36 1 58 1a9 9 0 000-18z" fill="${color}"/>`
        + circle(86, 52, 4) + circle(86, 104, 17, color) + `<path d="M86 97v14" stroke-width="3" stroke-linecap="round"/>`;
    return `<g stroke="${ink}" stroke-width="1.4">${s}</g>`;
  }

  const isHardware = (style) => style === 'lever' || style === 'knob';

  // Картинка для карточки товара
  function thumb(style, color, label) {
    const body = isHardware(style) ? hardware(style, color) : door(style, color, 15, 15, 90, 200);
    const box = isHardware(style) ? '-15 -35 150 200' : '-22 0 164 230';
    const floor = isHardware(style) ? '' : '<path d="M-22 215H142" stroke="#c9c9c3"/>';
    return `<svg viewBox="${box}" role="img" aria-label="${label || ''}">${floor}${body}</svg>`;
  }

  // Чертёж с размерами: меняется, когда покупатель вводит ширину и высоту
  function scheme(style, color, width, height, opening, unit) {
    const w = Math.min(Math.max(width || 80, 40), 300);
    const h = Math.min(Math.max(height || 200, 100), 350);
    const pad = 44;
    const fs = Math.max(9, Math.max(h, w) * 0.045);
    const bottom = h + 20;
    const side = w + 20;
    const dim = `<g stroke="#8a6a38" stroke-width="1" fill="none">
      <path d="M0 ${bottom}H${w}M0 ${bottom - 6}v12M${w} ${bottom - 6}v12M${side} 0V${h}M${side - 6} 0h12M${side - 6} ${h}h12"/></g>
      <g fill="#333" font-size="${fs}" font-weight="700" text-anchor="middle">
      <text x="${w / 2}" y="${bottom + fs + 5}">${width || '—'} ${unit}</text>
      <text transform="translate(${side + fs + 4} ${h / 2}) rotate(-90)">${height || '—'} ${unit}</text></g>`;
    return `<svg viewBox="${-pad} -18 ${w + pad * 2} ${h + 66}" role="img" aria-label="${w}×${h} ${unit}">${door(style, color, 0, 0, w, h, opening)}${dim}</svg>`;
  }

  window.Doors = { DRAWINGS, thumb, scheme, isHardware };
})();
