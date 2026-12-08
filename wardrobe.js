'use strict';
// Гардероб героя: каталог речей, точки кріплення для кожного базового рисунка,
// шари (задній під рисунком / передній над ним) і локальне сховище комплектів.
// Речі лише змінюють вигляд: не впливають на завдання, XP, монети чи баланс.

const WARDROBE_VERSION = 1;

let WARDROBE_SLOTS, WARDROBE_ITEMS, ROLE_POSES;
registerGameLabels(() => {
  WARDROBE_SLOTS = [
    { id: 'cloak', name: gameText('Плащ'), icon: 'cloak' },
    { id: 'head', name: gameText('Головний убір'), icon: 'hat' },
    { id: 'chest', name: gameText('Прикраса'), icon: 'brooch' },
    { id: 'hand', name: gameText('У руці'), icon: 'lantern' }
  ];
  WARDROBE_ITEMS = [
    { id: 'cape-embroidered', slot: 'cloak', name: gameText('Пелерина з вишивкою'), xp: 0, note: gameText('Льон із червоно-золотим орнаментом. Тримається на плечах.') },
    { id: 'cloak-starsea', slot: 'cloak', name: gameText('Зоряна мантія'), xp: 300, rare: true, note: gameText('Рідкісна мантія мореплавців: нічне небо і золоті зорі.') },
    { id: 'wreath-fern', slot: 'head', name: gameText('Вінок з папороті'), xp: 0, note: gameText('Лісовий вінок зі стрічками, що огинає волосся.') },
    { id: 'hat-captain', slot: 'head', name: gameText('Капітанський капелюх'), xp: 100, note: gameText('Святковий капелюх з пером для капітанів експедиції.') },
    { id: 'brooch-compass', slot: 'chest', name: gameText('Брошка-компас'), xp: 0, note: gameText('Латунна брошка, що лежить на тканині біля серця.') },
    { id: 'belt-pouch', slot: 'chest', name: gameText('Поясна сумка'), xp: 180, note: gameText('Шкіряна сумка з вишитим клапаном на поясі.') },
    { id: 'lantern-brass', slot: 'hand', name: gameText('Латунний ліхтар'), xp: 0, roles: ['scout', 'keeper'], note: gameText('Рука тримає дужку, світло падає вниз.') },
    { id: 'compass-hand', slot: 'hand', name: gameText('Компас мореплавця'), xp: 240, roles: ['scout', 'keeper'], note: gameText('Компас на ланцюжку звисає з руки.') }
  ];
  ROLE_POSES = {
    scout: gameText('Мандрівниці'), mage: gameText('Чарівниці'), builder: gameText('Винахідниці'), keeper: gameText('Вартового')
  };
});

// xp — поріг відкриття за накопиченим загальним XP профілю. Пороги можна змінювати тут.
// roles — для яких базових поз річ перевірена. Без roles річ підходить до всіх.




const wardrobeKey = profile => (window.familyQuestDemo ? 'fq-demo-wardrobe:' : 'fq-wardrobe:') + profile;

function wardrobeLoad(profile) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(wardrobeKey(profile)) || 'null'); } catch {}
  const equipped = {};
  WARDROBE_SLOTS.forEach(slot => {
    const id = saved && saved.equipped ? saved.equipped[slot.id] : null;
    equipped[slot.id] = WARDROBE_ITEMS.some(item => item.id === id && item.slot === slot.id) ? id : null;
  });
  const unlocked = Array.isArray(saved && saved.unlocked) ? saved.unlocked.filter(id => WARDROBE_ITEMS.some(item => item.id === id)) : [];
  return { version: WARDROBE_VERSION, profile, equipped, unlocked, updatedAt: saved && saved.updatedAt || null };
}
function wardrobeSave(state) {
  state.updatedAt = new Date().toISOString();
  try { localStorage.setItem(wardrobeKey(state.profile), JSON.stringify(state)); return true; } catch { return false; }
}
const wardrobeItem = id => WARDROBE_ITEMS.find(item => item.id === id) || null;
const itemFits = (item, role) => !item.roles || item.roles.includes(role);
function itemUnlocked(item, xp, state) { return item.xp <= xp || (state && state.unlocked.includes(item.id)); }
// Додає до списку відкритих речі, чий поріг уже досягнуто. Повертає нові.
function wardrobeRecordUnlocks(profile, xp) {
  const state = wardrobeLoad(profile);
  const fresh = WARDROBE_ITEMS.filter(item => item.xp > 0 && item.xp <= xp && !state.unlocked.includes(item.id));
  if (fresh.length) { state.unlocked.push(...fresh.map(item => item.id)); wardrobeSave(state); }
  return fresh;
}
// Знімає з поточного образу речі, не перевірені для пози. Вони лишаються в гардеробі.
function wardrobeReconcile(profile, role) {
  const state = wardrobeLoad(profile), removed = [];
  WARDROBE_SLOTS.forEach(slot => {
    const item = wardrobeItem(state.equipped[slot.id]);
    if (item && !itemFits(item, role)) { state.equipped[slot.id] = null; removed.push(item); }
  });
  if (removed.length) wardrobeSave(state);
  return removed;
}

/* ---------- Малювання речей ----------
   Усі речі малюються в координатах конкретного файлу героя (viewBox = його naturalWidth × naturalHeight).
   Розміри задані в частках ширини голови (a.head.w), тому річ однаково сидить на великому і малому рисунку.
   Задній шар лежить під рисунком (тканина за спиною, задня половина вінка і полів, дужка під пальцями),
   передній — над ним (драпування на плечах, передня половина вінка, наголовок, прикраси, корпус предмета). */

let outfitUid = 0;
const P = n => Math.round(n * 10) / 10;
// Пози, у яких одна рука вільна; для решти предмети в руці не пропонуються.
const FREE_HAND_ROLES = ['scout', 'keeper'];

function outfitDefs(u, fit, src) {
  const W = fit ? fit.w : 440, H = fit ? fit.h : 627, k = fit ? fit.anchors.k : 1;
  return `<defs>
  <linearGradient id="${u}-wool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b3474a"/><stop offset="1" stop-color="#7a2530"/></linearGradient>
  <linearGradient id="${u}-woolSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4f1520"/><stop offset=".5" stop-color="#8e2f36"/><stop offset="1" stop-color="#4a1420"/></linearGradient>
  <linearGradient id="${u}-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34397a"/><stop offset=".55" stop-color="#202a5c"/><stop offset="1" stop-color="#43307a"/></linearGradient>
  <linearGradient id="${u}-nightSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#111739"/><stop offset=".5" stop-color="#283070"/><stop offset="1" stop-color="#111739"/></linearGradient>
  <linearGradient id="${u}-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe3a0"/><stop offset=".45" stop-color="#c99a45"/><stop offset="1" stop-color="#7d5220"/></linearGradient>
  <linearGradient id="${u}-leather" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6238"/><stop offset="1" stop-color="#5e361c"/></linearGradient>
  <linearGradient id="${u}-felt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4b70"/><stop offset="1" stop-color="#15233a"/></linearGradient>
  <linearGradient id="${u}-feltTop" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b2c46"/><stop offset=".55" stop-color="#3a5a84"/><stop offset="1" stop-color="#16243b"/></linearGradient>
  <radialGradient id="${u}-glow"><stop offset="0" stop-color="#fff6c8" stop-opacity=".9"/><stop offset=".35" stop-color="#ffd166" stop-opacity=".45"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <linearGradient id="${u}-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5b3a22"/><stop offset=".5" stop-color="#9a6a3e"/><stop offset="1" stop-color="#4a2e1a"/></linearGradient>
  <pattern id="${u}-stitch" width="${P(12 * k)}" height="${P(8 * k)}" patternUnits="userSpaceOnUse"><g transform="scale(${P(k * 100) / 100})"><rect width="12" height="8" fill="#efdcb4"/><path d="M0 4 6 0 12 4 6 8Z" fill="#a8302a"/><path d="M3 4 6 2 9 4 6 6Z" fill="#2b2118"/></g></pattern>
  <pattern id="${u}-stars" width="${P(34 * k)}" height="${P(38 * k)}" patternUnits="userSpaceOnUse"><g transform="scale(${P(k * 100) / 100})"><path d="m8 6 1.6 3.4 3.6.5-2.6 2.5.6 3.6L8 14.3l-3.2 1.7.6-3.6L2.8 9.9l3.6-.5Z" fill="#f2c65b"/><circle cx="25" cy="22" r="1.4" fill="#ffe9a8"/><circle cx="18" cy="33" r="1" fill="#cdb8ff"/></g></pattern>
  <filter id="${u}-drop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${P(1.6 * k)}" stdDeviation="${P(1.3 * k)}" flood-color="#1a0f05" flood-opacity=".38"/></filter>
  ${src ? `<filter id="${u}-shade" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB">
    <feImage href="${src}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="hero"/>
    <feGaussianBlur in="hero" stdDeviation="${P(3.2 * k)}" result="soft"/>
    <feColorMatrix in="soft" type="matrix" values=".5 1 .18 0 .12  .5 1 .18 0 .12  .5 1 .18 0 .12  0 0 0 1 0" result="light"/>
    <feBlend in="SourceGraphic" in2="light" mode="multiply" result="lit"/>
    <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="0" k2=".42" k3=".58" k4="0" result="mixed"/>
    <feComposite in="mixed" in2="hero" operator="in" result="onBody"/>
    <feComposite in="onBody" in2="SourceGraphic" operator="in"/>
  </filter>` : ''}
</defs>`;
}

// Плащі. Без маски: задня частина від плечей за тулубом, драпування на плечах і застібка біля шиї;
// драпування затінюється світлом самого малюнка і обрізається по силуету.
// З маскою намальованого плаща (cloakMask у hero-layers.json): нова тканина замінює намальовану
// в її межах, зберігаючи складки і світло малюнка.
function cloakLayers(item, a, u, fit) {
  const k = a.k, w = a.head.w;
  const [nx, ny] = a.neck, [lx, ly] = a.shoulderL, [rx, ry] = a.shoulderR;
  const long = item.id === 'cloak-starsea';
  const fabric = long ? `url(#${u}-night)` : `url(#${u}-wool)`;
  const trim = long ? '#e8b84f' : `url(#${u}-stitch)`;
  const clasp = long
    ? `<g filter="url(#${u}-drop)"><path d="M${P(nx - .2 * w)} ${P(ny + .1 * w)}Q${nx} ${P(ny + .24 * w)} ${P(nx + .2 * w)} ${P(ny + .08 * w)}" stroke="#e8b84f" stroke-width="${P(2.4 * k)}" fill="none"/><circle cx="${P(nx - .2 * w)}" cy="${P(ny + .1 * w)}" r="${P(.055 * w)}" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="${P(k)}"/><circle cx="${P(nx + .2 * w)}" cy="${P(ny + .08 * w)}" r="${P(.055 * w)}" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="${P(k)}"/></g>`
    : `<g filter="url(#${u}-drop)"><circle cx="${nx}" cy="${P(ny + .12 * w)}" r="${P(.07 * w)}" fill="#a3302c" stroke="#4a1410" stroke-width="${P(1.3 * k)}"/><circle cx="${nx}" cy="${P(ny + .12 * w)}" r="${P(.026 * w)}" fill="#f2c65b"/></g>`;
  if (fit && fit.mask) {
    return {
      back: '',
      front: `<g class="layer-cloak-mask"><mask id="${u}-cmask" maskUnits="userSpaceOnUse" x="0" y="0" width="${fit.w}" height="${fit.h}" style="mask-type:alpha"><image href="${fit.mask}" width="${fit.w}" height="${fit.h}" preserveAspectRatio="none"/></mask>
        <g mask="url(#${u}-cmask)" filter="url(#${u}-shade)"><rect width="${fit.w}" height="${fit.h}" fill="${long ? `url(#${u}-nightSide)` : `url(#${u}-woolSide)`}"/>${long ? `<rect width="${fit.w}" height="${fit.h}" fill="url(#${u}-stars)" opacity=".85"/>` : ''}</g></g>`
    };
  }
  const hem = long ? a.hem : Math.min(a.hem, a.hemShort);
  const spread = rx - lx, flare = spread * (long ? .34 : .16);
  const hl = lx - flare, hr = rx + flare, mid = (lx + rx) / 2, o = .16 * w;
  const body = `M${nx} ${P(ny - .12 * w)}Q${P(lx - .04 * w)} ${P(ly - .16 * w)} ${P(lx - o)} ${P(ly + .08 * w)}C${P(lx - 2 * o)} ${P(ly + (hem - ly) * .35)} ${P(hl - .06 * w)} ${P(hem - (hem - ly) * .35)} ${P(hl)} ${P(hem)}Q${P(mid)} ${P(hem + (long ? .26 : .5) * w)} ${P(hr)} ${P(hem)}C${P(hr + .06 * w)} ${P(hem - (hem - ry) * .35)} ${P(rx + 2 * o)} ${P(ry + (hem - ry) * .35)} ${P(rx + o)} ${P(ry + .08 * w)}Q${P(rx + .04 * w)} ${P(ry - .16 * w)} ${nx} ${P(ny - .12 * w)}Z`;
  const folds = [.22, .5, .78].map(t => { const x = hl + (hr - hl) * t; return `<path d="M${P(x)} ${P(hem - 4 * k)}Q${P(x + (t - .5) * .2 * w)} ${P((ly + hem) / 2)} ${P(lx + (rx - lx) * t)} ${P(ly + .3 * w)}" stroke="#00000030" stroke-width="${P(5 * k)}" fill="none"/>`; }).join('');
  const back = `<g class="layer-cloak-back"><path d="${body}" fill="url(#${u}-${long ? 'nightSide' : 'woolSide'})" stroke="#2a140e" stroke-opacity=".5" stroke-width="${P(1.6 * k)}"/>${long ? `<path d="${body}" fill="url(#${u}-stars)" opacity=".85"/>` : ''}${folds}
    <path d="M${P(hl + 2 * k)} ${P(hem - 4 * k)}Q${P(mid)} ${P(hem + (long ? .2 : .44) * w)} ${P(hr - 2 * k)} ${P(hem - 4 * k)}" stroke="${trim}" stroke-width="${P((long ? 4 : 8) * k)}" fill="none"/>
    ${long ? `<path d="M${P(nx - .4 * w)} ${P(ny - .02 * w)}Q${nx} ${P(ny - .4 * w)} ${P(nx + .4 * w)} ${P(ny - .04 * w)}L${P(nx + .28 * w)} ${P(ny + .05 * w)}Q${nx} ${P(ny - .2 * w)} ${P(nx - .28 * w)} ${P(ny + .07 * w)}Z" fill="url(#${u}-night)" stroke="#e8b84f" stroke-width="${P(1.8 * k)}"/>` : ''}</g>`;
  // Передня частина пелерини: від основи шиї плавно вниз по лінії плеча, далі по руці; край з оздобленням.
  const drape = (sx, sy, dir) => {
    const tx = nx - dir * .12 * w, ty = ny + .02 * w;                 // основа шиї
    const ox = sx + dir * .02 * w, oy = sy + .04 * w;                 // зовнішній край плеча
    const ax = sx + dir * .04 * w, ay = sy + (long ? .42 : .36) * w;  // по руці вниз
    const cx = nx - dir * .06 * w, cy = ny + (long ? .52 : .44) * w;  // на грудях біля застібки
    const edge = `M${P(ax)} ${P(ay)}Q${P((ax + cx) / 2 + dir * .03 * w)} ${P(Math.max(ay, cy) + .1 * w)} ${P(cx)} ${P(cy)}`;
    return `<path d="M${P(tx)} ${P(ty)}C${P(tx - dir * .2 * w)} ${P(ty - .02 * w)} ${P(ox + dir * .02 * w)} ${P(oy - .14 * w)} ${P(ox)} ${P(oy)}Q${P(ox + dir * .03 * w)} ${P((oy + ay) / 2)} ${P(ax)} ${P(ay)}Q${P((ax + cx) / 2 + dir * .03 * w)} ${P(Math.max(ay, cy) + .1 * w)} ${P(cx)} ${P(cy)}Q${P(nx - dir * .03 * w)} ${P(ny + .22 * w)} ${P(tx)} ${P(ty)}Z" fill="${fabric}"/>
      <path d="${edge}" stroke="${trim}" stroke-width="${P((long ? 2.8 : 6) * k)}" fill="none" stroke-linecap="round"/>
      <path d="M${P(ox - dir * .06 * w)} ${P(oy + .04 * w)}Q${P((ox + cx) / 2)} ${P((oy + cy) / 2 + .06 * w)} ${P(cx + dir * .05 * w)} ${P(cy - .1 * w)}" stroke="#00000024" stroke-width="${P(4 * k)}" fill="none"/>`;
  };
  const hair = fit && fit.hairCut ? `<mask id="${u}-hair" maskUnits="userSpaceOnUse" x="0" y="0" width="${fit.w}" height="${fit.h}" style="mask-type:alpha"><image href="${fit.hairCut}" width="${fit.w}" height="${fit.h}" preserveAspectRatio="none"/></mask>` : '';
  const front = `<g class="layer-cloak-front">${hair}<g ${hair ? `mask="url(#${u}-hair)"` : ''}><g ${fit && fit.src ? `filter="url(#${u}-shade)"` : ''}>${drape(lx, ly, 1)}${drape(rx, ry, -1)}</g>${clasp}</g></g>`;
  return { back, front };
}

function headLayers(item, a, u) {
  const h = a.head, w = h.w, k = a.k;
  if (item.id === 'wreath-fern') {
    // Кільце огинає голову на лінії волосся: передня дуга трохи заходить на волосся, задня — за голову.
    const rx = w * .5, ry = w * .075, cy = h.y + .02 * w - ry;
    const t = `translate(${P(h.x)} ${P(cy)}) rotate(${h.rot})`;
    const s = w / 100;
    const leaf = (x, y, ang, c) => `<path transform="translate(${P(x)} ${P(y)}) rotate(${P(ang)}) scale(${P(s * 100) / 100})" d="M0 0Q7 -9 16 0Q7 7 0 0Z" fill="${c}" stroke="#1f3a1c" stroke-width=".8"/>`;
    const ring = (from, to, n) => { let out = ''; for (let i = 0; i <= n; i++) { const t2 = from + (to - from) * i / n; out += leaf(Math.cos(t2) * rx, Math.sin(t2) * ry, t2 * 57.3 + 90, i % 2 ? '#4f8a3a' : '#2f6b3a'); } return out; };
    const flowers = [[-.75, '#d8432f'], [-.3, '#f2c65b'], [.15, '#d8432f'], [.55, '#7e5bc4'], [.95, '#f2c65b']].map(([kk, c]) => {
      const ang = Math.PI * .5 + kk * 1.1, x = Math.cos(ang) * rx * .97, y = Math.sin(ang) * ry * 1.02 - 2 * s;
      return `<g transform="translate(${P(x)} ${P(y)}) scale(${P(s * 100) / 100})"><circle r="5" fill="${c}" stroke="#4a1d12" stroke-width=".8"/><circle r="1.7" fill="#fff3c4"/></g>`;
    }).join('');
    // Стрічки спадають з потилиці за голову, тож їх закриває волосся.
    const ribbons = ['#b8322b', '#f2c65b', '#3d6fb4'].map((c, i) => `<path d="M${P(-rx * .2 + i * 5 * s)} ${P(-ry * .6)}q${P((-4 + i * 3) * s)} ${P(.35 * w)} ${P((-2 + i * 4) * s)} ${P((.62 + i * .06) * w)}" stroke="${c}" stroke-width="${P(4 * s)}" fill="none" stroke-linecap="round"/>`).join('');
    return {
      back: `<g class="layer-head-back" transform="${t}">${ribbons}<g transform="scale(1 .8)">${ring(Math.PI * 1.06, Math.PI * 1.94, 8)}</g></g>`,
      front: `<g class="layer-head-front" transform="${t}" filter="url(#${u}-drop)">${ring(Math.PI * .02, Math.PI * .98, 11)}${flowers}</g>`
    };
  }
  // Капітанський капелюх: тулія на маківці, поля — еліпс у перспективі.
  // Нижній край полів не опускається нижче за лінію над очима.
  const brx = w * .8, bry = w * .085;
  const brimFront = Math.min(h.y + .12 * w, h.eyeY - .08 * w);
  const by = brimFront - bry;
  // Тулія охоплює маківку: її верх трохи вище за верх голови.
  const crownW = w * .56, crownH = Math.max(w * .42, (by - h.top) + w * .22);
  const t = `translate(${P(h.x)} ${P(by)}) rotate(${h.rot})`;
  const half = top => `M${P(-brx)} 0A${P(brx)} ${P(bry)} 0 0 ${top ? 1 : 0} ${P(brx)} 0`;
  return {
    back: `<g class="layer-head-back" transform="${t}"><path d="${half(true)}Z" fill="url(#${u}-feltTop)" stroke="#0d1626" stroke-width="${P(1.6 * k)}"/></g>`,
    front: `<g class="layer-head-front" transform="${t}" filter="url(#${u}-drop)">
      <path d="M${P(-crownW)} ${P(-.02 * w)}C${P(-crownW)} ${P(-crownH * 1.1)} ${P(crownW)} ${P(-crownH * 1.1)} ${P(crownW)} ${P(-.02 * w)}Q0 ${P(.08 * w)} ${P(-crownW)} ${P(-.02 * w)}Z" fill="url(#${u}-felt)" stroke="#0d1626" stroke-width="${P(1.6 * k)}"/>
      <path d="M${P(-crownW)} ${P(-.06 * w)}Q0 ${P(.04 * w)} ${P(crownW)} ${P(-.06 * w)}" stroke="#e0ac45" stroke-width="${P(.05 * w)}" fill="none"/>
      <path d="${half(false)}Q0 ${P(bry * .55)} ${P(-brx)} 0Z" fill="url(#${u}-felt)" stroke="#0d1626" stroke-width="${P(1.6 * k)}"/>
      <path d="${half(false)}" stroke="#e0ac45" stroke-width="${P(1.6 * k)}" fill="none"/>
      <g transform="translate(${P(crownW * .55)} ${P(-.1 * w)}) scale(${P(w / 100 * 100) / 100})"><circle r="6.5" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.1"/><path d="m0 -4.6 1.4 3 3.2.4-2.3 2.1.6 3.2L0 2.6l-2.9 1.5.6-3.2-2.3-2.1 3.2-.4Z" fill="#fff1c2"/>
        <path d="M4 -2Q30 -30 22 -58Q14 -34 2 -6" fill="#f2e7cf" stroke="#8a6d4a" stroke-width="1"/><path d="M4 -4Q17 -26 20 -50" stroke="#b8322b" stroke-width="1.4" fill="none"/></g>
    </g>`
  };
}

function chestLayers(item, a, u) {
  const k = a.k, w = a.head.w, s = P(w / 100 * 100) / 100;
  if (item.id === 'brooch-compass') {
    const [x, y] = a.chest;
    return { back: '', front: `<g class="layer-chest" transform="translate(${x} ${y}) scale(${s})" filter="url(#${u}-drop)"><circle r="12" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.5"/><circle r="8" fill="#efe2c4" stroke="#8a5a1c"/><path d="M0 -7 2 0 0 7 -2 0Z" fill="#a8302a"/><path d="M-7 0 0 -2 7 0 0 2Z" fill="#2b2118" opacity=".7"/><circle r="1.4" fill="#5a3a12"/></g>` };
  }
  const [x, y] = a.hip;
  // Сумка висить на ремінці, перекинутому через пояс: ремінець видно над клапаном.
  return { back: '', front: `<g class="layer-chest" transform="translate(${x} ${y}) scale(${s})" filter="url(#${u}-drop)">
    <path d="M-12 -10v10M12 -10v10" stroke="#4a2a12" stroke-width="3.4"/>
    <path d="M-19 0h38l-2 31q-17 6-34 0Z" fill="url(#${u}-leather)" stroke="#3a1f0e" stroke-width="1.5"/>
    <path d="M-20 -1h40l-4 17q-16 5-32 0Z" fill="#7d4524" stroke="#3a1f0e" stroke-width="1.5"/>
    <path d="M-14 5h28" stroke="url(#${u}-stitch)" stroke-width="5"/>
    <rect x="-4" y="11" width="8" height="7" rx="1.5" fill="url(#${u}-brass)" stroke="#5a3a12"/>
  </g>` };
}

// Предмет у руці: дужка або ланцюжок іде крізь кулак (задній шар — під пальцями малюнка),
// корпус висить нижче кисті (передній шар).
function handScale(hand, a) {
  const k = a.head.w / 100;
  return P(Math.max(.75 * k, Math.min(1.35 * k, hand.size ? hand.size / 22 : 1.05 * k)) * 100) / 100;
}
function lanternAt(hand, a, u, cls) {
  const s = handScale(hand, a), x = hand.x, top = hand.y, bottom = hand.bottom;
  const inside = (bottom - top) / s;
  return {
    // Дужка проходить крізь кулак: ця частина під пальцями малюнка.
    back: `<g class="${cls}-back" transform="translate(${P(x)} ${P(top)}) scale(${s})"><path d="M-8 ${P(inside + 2)}Q-9 -3 0 -5Q9 -3 8 ${P(inside + 2)}" stroke="#5a3a12" stroke-width="3" fill="none"/></g>`,
    // Нижче кисті дужку й корпус видно поверх одягу.
    front: `<g class="${cls}-front" transform="translate(${P(x)} ${P(bottom)}) scale(${s})">
      <path d="M-8 -3Q-8 3 -9 7M8 -3Q8 3 9 7" stroke="#5a3a12" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle class="lantern-glow" cx="0" cy="28" r="38" fill="url(#${u}-glow)"/>
      <g filter="url(#${u}-drop)"><path d="M-10 6h20l3 6h-26Z" fill="url(#${u}-brass)" stroke="#4a2e10" stroke-width="1.3"/>
      <rect x="-12" y="12" width="24" height="32" rx="3" fill="#ffe08a" fill-opacity=".88" stroke="#4a2e10" stroke-width="1.6"/>
      <path d="M-12 24h24M0 12v32" stroke="#8a5a1c" stroke-width="2"/>
      <path class="lantern-flame" d="M0 19q6 8 0 14q-6 -6 0 -14Z" fill="#fff8d8"/>
      <path d="M-14 44h28l-3 6h-22Z" fill="url(#${u}-brass)" stroke="#4a2e10" stroke-width="1.3"/></g>
    </g>`
  };
}
function handLayers(item, a, u) {
  const hand = a.hand;
  if (item.id === 'lantern-brass') return lanternAt(hand, a, u, 'layer-hand');
  // Компас на ланцюжку: ланцюжок затиснутий у кулаці й звисає нижче пальців.
  const s = handScale(hand, a), x = hand.x, top = hand.y, bottom = hand.bottom;
  return {
    back: `<g class="layer-hand-back"><path d="M${P(x)} ${P(top)}V${P(bottom + 2)}" stroke="#a7792e" stroke-width="${P(2 * s)}" stroke-dasharray="${P(3 * s)} ${P(1.6 * s)}"/></g>`,
    front: `<g class="layer-hand-front" transform="translate(${P(x)} ${P(bottom - 3 * s)}) scale(${s})"><path d="M0 0q2 10 0 20" stroke="#b78a3a" stroke-width="2" stroke-dasharray="3 1.6" fill="none"/>
      <g transform="translate(0 36)" filter="url(#${u}-drop)"><rect x="-3" y="-18" width="6" height="5" rx="1.5" fill="url(#${u}-brass)" stroke="#4a2e10"/><circle r="14" fill="url(#${u}-brass)" stroke="#4a2e10" stroke-width="1.5"/><circle r="10" fill="#efe2c4" stroke="#8a5a1c"/><path d="M0 -8.5 2.3 0 0 8.5 -2.3 0Z" fill="#a8302a" transform="rotate(24)"/><circle r="1.6" fill="#4a2e10"/></g></g>`
  };
}

// Спорядження з профілю (сервер): видно, якщо відповідний слот гардероба вільний.
function serverGearLayers(d, role, a, u, equipped) {
  const out = { back: '', front: '' }, w = a.head.w, s = P(w / 100 * 100) / 100;
  const hand = FREE_HAND_ROLES.includes(role) ? a.hand : null;
  if (!equipped.hand && hand) {
    if (d.tool === 'lantern') { const l = lanternAt(hand, a, u, 'layer-gear'); out.back += l.back; out.front += l.front; }
    if (d.tool === 'staff') {
      const top = hand.y - 1.6 * w, bot = Math.min(a.bbox[3], hand.y + 2.6 * w);
      out.back += `<g class="layer-gear-back"><path d="M${P(hand.x + .03 * w)} ${P(top)}L${P(hand.x - .02 * w)} ${P(bot)}" stroke="url(#${u}-wood)" stroke-width="${P(.075 * w)}" stroke-linecap="round"/></g>`;
      out.front += `<g class="layer-gear-front" transform="translate(${P(hand.x + .03 * w)} ${P(top)}) scale(${s})" filter="url(#${u}-drop)"><path d="m0 -24 9 13 -9 15 -9 -15Z" fill="#7fe0d2" stroke="#1d5c58" stroke-width="1.4"/></g>`;
    }
  }
  if (!equipped.chest && d.badge === 'star') {
    const [x, y] = a.chest;
    out.front += `<g class="layer-gear-front" transform="translate(${x} ${y}) scale(${s})" filter="url(#${u}-drop)"><path d="m0 -11 3.2 6.8 7.4 1-5.4 5 1.3 7.4L0 5.6l-6.5 3.6 1.3-7.4-5.4-5 7.4-1Z" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.3"/></g>`;
  }
  if (!equipped.head && d.badge === 'crown') {
    const h = a.head, base = h.top + .45 * (h.y - h.top);
    out.front += `<g class="layer-gear-front" transform="translate(${P(h.x)} ${P(base)}) rotate(${h.rot}) scale(${s})" filter="url(#${u}-drop)"><path d="M-22 4-26 -18-11 -8 0 -24 11 -8 26 -18 22 4Z" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.5"/><circle cx="0" cy="-6" r="3.2" fill="#b8322b"/></g>`;
  }
  return out;
}

const poseFreeHand = (role, fit) => FREE_HAND_ROLES.includes(role) && !!(fit && fit.anchors.hand);
// Чи сидить річ на цій позі цього рисунка. Поки рисунок не проаналізовано — за каталогом.
function itemFitsFigure(item, role, fit) {
  if (!itemFits(item, role)) return false;
  if (item.slot === 'hand') return fit === undefined ? FREE_HAND_ROLES.includes(role) : poseFreeHand(role, fit);
  return true;
}

function outfitLayers(role, equippedIds, d, u, fit, src) {
  const a = fit.anchors;
  const parts = {}, equipped = {};
  WARDROBE_SLOTS.forEach(slot => {
    const item = wardrobeItem(equippedIds[slot.id]);
    if (!item || !itemFitsFigure(item, role, fit)) return;
    equipped[slot.id] = item;
    parts[slot.id] = { cloak: cloakLayers, head: headLayers, chest: chestLayers, hand: handLayers }[slot.id](item, a, u, { ...fit, src });
  });
  const gear = serverGearLayers(d || {}, role, a, u, equipped);
  const back = ['cloak', 'head', 'hand'].map(s => parts[s] ? parts[s].back : '').join('') + gear.back;
  const front = gear.front + ['cloak', 'chest', 'hand', 'head'].map(s => parts[s] ? parts[s].front : '').join('');
  return { back, front };
}

// Фігура: задній шар + рисунок + колір одягу + передній шар. Рамка всіх шарів дорівнює
// розміру самого файлу героя, тому речі не зсуваються ні при зміні екрана, ні при іншому рисунку.
function figureLayersHTML(spec, fit) {
  const u = 'o' + (++outfitUid);
  const src = `heroes/${spec.profile}-${spec.role}.webp`;
  const layers = outfitLayers(spec.role, spec.equipped || {}, spec.d, u, fit, src);
  return {
    viewBox: `0 0 ${fit.w} ${fit.h}`,
    back: outfitDefs(u, fit, src) + layers.back,
    front: layers.front
  };
}
function heroFigureHTML(spec) {
  const { profile, role, coat, label, fallback } = spec;
  const src = `heroes/${profile}-${role}.webp`;
  const fit = heroFitNow(src);
  const ready = fit ? figureLayersHTML(spec, fit) : null;
  const tint = coat === 'mint' || coat === 'rose'
    ? `<img class="figure-tint" data-coat="${coat}" src="heroes/${profile}-${role}-coat.webp" alt="" aria-hidden="true" data-optional>` : '';
  const ar = fit ? `style="--ar:${fit.w}/${fit.h};--arn:${(fit.w / fit.h).toFixed(5)}"` : '';
  return `<span class="figure ${ready ? 'fitted' : fit === null ? 'fit-failed' : 'fitting'}" role="img" aria-label="${label}" ${ar} data-fit-src="${src}" data-fit-spec="${esc(JSON.stringify({ profile, role, equipped: spec.equipped || {}, d: { tool: spec.d.tool, badge: spec.d.badge } }))}">
    <svg class="figure-layer figure-back" viewBox="${ready ? ready.viewBox : '0 0 440 627'}" aria-hidden="true">${ready ? ready.back : ''}</svg>
    <img class="figure-art" src="${src}" alt="" data-fallback="${fallback || ''}">
    ${tint}
    <svg class="figure-layer figure-front" viewBox="${ready ? ready.viewBox : '0 0 440 627'}" aria-hidden="true">${ready ? ready.front : ''}</svg>
  </span>`;
}
// Дорисовує шари, щойно рисунок проаналізовано (перший показ файлу).
// onChange викликається, якщо від аналізу залежить доступність речей (вільна рука).
function hydrateFigures(root, onChange) {
  root.querySelectorAll('.figure.fitting').forEach(el => {
    const src = el.dataset.fitSrc;
    heroFit(src).then(fit => {
      if (!el.isConnected) return;
      el.classList.remove('fitting');
      const spec = JSON.parse(el.dataset.fitSpec);
      if (!fit) {
        el.classList.add('fit-failed');
        if (onChange && FREE_HAND_ROLES.includes(spec.role)) onChange();
        return;
      }
      const ready = figureLayersHTML(spec, fit);
      el.style.setProperty('--ar', `${fit.w}/${fit.h}`); el.style.setProperty('--arn', (fit.w / fit.h).toFixed(5));
      el.querySelectorAll('.figure-layer').forEach(svg => svg.setAttribute('viewBox', ready.viewBox));
      el.querySelector('.figure-back').innerHTML = ready.back;
      el.querySelector('.figure-front').innerHTML = ready.front;
      el.classList.add('fitted');
      if (onChange && FREE_HAND_ROLES.includes(spec.role) && !fit.anchors.hand) onChange();
    });
  });
}

// Мініатюра речі для картки гардероба (умовна фігура 100 × 100).
function wardrobeThumb(item) {
  const u = 't' + (++outfitUid);
  const fake = {
    k: .62, bbox: [0, 0, 100, 100], neck: [50, 22], shoulderL: [27, 30], shoulderR: [73, 30], hem: 94, hemShort: 94,
    head: { x: 50, y: 60, w: 62, top: 40, eyeY: 90, rot: 0 }, chest: [50, 50], hip: [50, 36], hand: { x: 50, y: 4, bottom: 10 }
  };
  let body = '';
  if (item.slot === 'cloak') { const l = cloakLayers(item, fake, u, null); body = l.back + l.front; }
  if (item.slot === 'head') { const l = headLayers(item, item.id === 'wreath-fern' ? { ...fake, head: { ...fake.head, y: 56, w: 70 } } : { ...fake, head: { x: 50, y: 70, w: 66, top: 40, eyeY: 100, rot: 0 } }, u); body = l.back + l.front; }
  if (item.slot === 'chest') {
    const l = chestLayers(item, item.id === 'belt-pouch' ? { ...fake, hip: [50, 36] } : fake, u);
    body = `<g transform="${item.id === 'brooch-compass' ? 'translate(-90 -90) scale(2.8)' : 'translate(-60 -38) scale(2.2)'}">${l.front}</g>`;
  }
  if (item.slot === 'hand') { const l = handLayers(item, { ...fake, head: { ...fake.head, w: 100 }, hand: { x: 50, y: 6, bottom: 12 } }, u); body = `<g transform="translate(-30 -4) scale(1.6)">${l.back}${l.front}</g>`; }
  return `<svg class="item-thumb" viewBox="0 0 100 100" aria-hidden="true">${outfitDefs(u, null, null)}${body}</svg>`;
}
