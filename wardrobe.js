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




// Measured on the 440 × 627 family portraits, grouped by profile and pose.
// Neck, left/right shoulder, hat center/width, brooch, belt, free hand.
const HERO_FITTINGS = {
  a: {
    scout: [244, 140, 187, 154, 274, 149, 232, 54, 93, 260, 184, 256, 257, 327, 353],
    keeper: [238, 140, 188, 153, 277, 149, 231, 53, 92, 257, 189, 256, 240, 324, 349],
    mage: [246, 140, 192, 154, 276, 150, 230, 54, 93, 255, 190, 258, 233, 0, 0],
    builder: [220, 137, 174, 157, 273, 151, 216, 54, 91, 254, 186, 263, 253, 0, 0],
  },
  s: {
    scout: [251, 135, 192, 147, 282, 149, 254, 55, 91, 270, 169, 267, 240, 323, 350],
    keeper: [249, 125, 203, 149, 286, 148, 258, 54, 91, 276, 183, 278, 236, 338, 351],
    mage: [247, 133, 204, 147, 280, 148, 251, 54, 89, 259, 173, 269, 232, 0, 0],
    builder: [230, 136, 181, 160, 287, 156, 244, 56, 89, 250, 176, 265, 231, 0, 0],
  },
  m: {
    scout: [230, 136, 173, 147, 272, 151, 211, 54, 87, 244, 174, 233, 248, 316, 348],
    keeper: [221, 133, 180, 147, 264, 151, 227, 54, 90, 244, 163, 262, 234, 337, 346],
    mage: [235, 133, 181, 150, 273, 154, 230, 54, 90, 256, 169, 263, 231, 0, 0],
    builder: [230, 132, 172, 153, 270, 159, 223, 56, 89, 247, 179, 255, 245, 0, 0],
  },
  p: {
    scout: [248, 126, 185, 146, 295, 150, 248, 52, 84, 268, 168, 278, 251, 332, 355],
    keeper: [238, 123, 180, 142, 289, 148, 240, 52, 85, 269, 165, 276, 246, 326, 350],
    mage: [224, 124, 170, 140, 280, 144, 225, 51, 82, 250, 162, 264, 242, 0, 0],
    builder: [224, 126, 177, 142, 277, 145, 211, 52, 84, 198, 168, 257, 262, 0, 0],
  },
};

function heroAnchors(profile, role) {
  const fittings = HERO_FITTINGS[profile] || HERO_FITTINGS.a;
  const [nx, ny, lx, ly, rx, ry, hx, hy, width, cx, cy, bx, by, handX, handY] =
    fittings[role] || fittings.scout;
  return {
    neck: [nx, ny], shoulderL: [lx, ly], shoulderR: [rx, ry],
    hem: role === 'scout' || role === 'builder' ? 465 : 515,
    head: { x: hx, y: hy, w: width, rot: -5 },
    chest: [cx, cy], hip: [bx, by],
    hand: handX ? { x: handX, y: handY } : null
  };
}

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

/* ---------- Малювання речей ---------- */

let outfitUid = 0;
const P = n => Math.round(n * 10) / 10;
function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

function outfitDefs(u) {
  return `<defs>
  <linearGradient id="${u}-linen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4e7c9"/><stop offset="1" stop-color="#d9c39b"/></linearGradient>
  <linearGradient id="${u}-linenBack" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c7ad82"/><stop offset=".5" stop-color="#e8d6b0"/><stop offset="1" stop-color="#bfa278"/></linearGradient>
  <linearGradient id="${u}-wool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a33a3c"/><stop offset="1" stop-color="#6e1f27"/></linearGradient>
  <linearGradient id="${u}-woolSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a1820"/><stop offset=".5" stop-color="#963238"/><stop offset="1" stop-color="#521620"/></linearGradient>
  <linearGradient id="${u}-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f6b"/><stop offset=".55" stop-color="#1b2550"/><stop offset="1" stop-color="#3d2a6b"/></linearGradient>
  <linearGradient id="${u}-nightSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#131a3d"/><stop offset=".5" stop-color="#2a3170"/><stop offset="1" stop-color="#131a3d"/></linearGradient>
  <linearGradient id="${u}-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".45" stop-color="#d4a040"/><stop offset="1" stop-color="#8a5a1c"/></linearGradient>
  <linearGradient id="${u}-leather" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8683a"/><stop offset="1" stop-color="#6e3f20"/></linearGradient>
  <linearGradient id="${u}-felt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d4a73"/><stop offset="1" stop-color="#16263f"/></linearGradient>
  <radialGradient id="${u}-glow"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd166" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <linearGradient id="${u}-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5b3a22"/><stop offset=".5" stop-color="#9a6a3e"/><stop offset="1" stop-color="#4a2e1a"/></linearGradient>
  <pattern id="${u}-stitch" width="12" height="8" patternUnits="userSpaceOnUse"><rect width="12" height="8" fill="#f3e3bf"/><path d="M0 4 6 0 12 4 6 8Z" fill="#b8322b"/><path d="M3 4 6 2 9 4 6 6Z" fill="#2b2118"/><circle cx="0" cy="4" r="1" fill="#d4a040"/></pattern>
  <pattern id="${u}-stars" width="34" height="38" patternUnits="userSpaceOnUse"><path d="m8 6 1.6 3.4 3.6.5-2.6 2.5.6 3.6L8 14.3l-3.2 1.7.6-3.6L2.8 9.9l3.6-.5Z" fill="#f2c65b"/><circle cx="25" cy="22" r="1.4" fill="#ffe9a8"/><circle cx="18" cy="33" r="1" fill="#cdb8ff"/><path d="m27 4 .8 1.8 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3Z" fill="#ffe9a8"/></pattern>
  <filter id="${u}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".6"/></filter>
</defs>`;
}

// Плащі: задній шар від плечей за спину, передній — драпування на плечах і застібка.
function cloakLayers(item, a, u) {
  const [nx, ny] = a.neck, [lx, ly] = a.shoulderL, [rx, ry] = a.shoulderR;
  const long = item.id === 'cloak-starsea';
  const hem = long ? a.hem + 30 : Math.min(a.hem, ny + 210);
  const spread = rx - lx, flare = spread * (long ? .42 : .3);
  const hl = lx - flare, hr = rx + flare, mid = (lx + rx) / 2;
  const body = `M${nx} ${ny - 10}Q${lx - 4} ${ly - 16} ${lx - 16} ${ly + 8}C${lx - 34} ${ly + (hem - ly) * .35} ${hl - 6} ${hem - (hem - ly) * .35} ${hl} ${hem}Q${mid} ${hem + (long ? 26 : 16)} ${hr} ${hem}C${hr + 6} ${hem - (hem - ry) * .35} ${rx + 34} ${ry + (hem - ry) * .35} ${rx + 16} ${ry + 8}Q${rx + 4} ${ry - 16} ${nx} ${ny - 10}Z`;
  const folds = [.25, .5, .75].map(t => { const x = hl + (hr - hl) * t; return `<path d="M${P(x)} ${hem - 4}Q${P(x + (t - .5) * 18)} ${P((ly + hem) / 2)} ${P(lerp(a.shoulderL, a.shoulderR, t)[0])} ${P(ly + 30)}" stroke="#00000022" stroke-width="5" fill="none"/>`; }).join('');
  const hemBand = `<path d="M${hl + 2} ${hem - 6}Q${mid} ${hem + (long ? 20 : 10)} ${hr - 2} ${hem - 6}" stroke="${long ? '#e8b84f' : `url(#${u}-stitch)`}" stroke-width="${long ? 4 : 9}" fill="none"/>`;
  const back = `<g class="layer-cloak-back"><path d="${body}" fill="url(#${u}-${long ? 'nightSide' : 'woolSide'})" stroke="#3a2716" stroke-opacity=".55" stroke-width="2"/>${long ? `<path d="${body}" fill="url(#${u}-stars)" opacity=".9"/>` : ''}${folds}${hemBand}${long ? `<path d="M${nx - 36} ${ny - 4}Q${nx} ${ny - 34} ${nx + 36} ${ny - 6}L${nx + 26} ${ny + 4}Q${nx} ${ny - 16} ${nx - 26} ${ny + 6}Z" fill="url(#${u}-night)" stroke="#e8b84f" stroke-width="2"/>` : ''}</g>`;
  // Драпування: тканина лягає на плечі й трохи спадає вперед.
  const drape = (sx, sy, dir) => {
    const ix = nx - dir * 12, iy = ny + 4, ox = sx - dir * 10, oy = sy + 2;
    return `<path d="M${ix} ${iy}Q${P((ix + ox) / 2)} ${P(Math.min(iy, oy) - 10)} ${ox} ${oy}Q${ox - dir * 3} ${oy + 12} ${sx + dir * 2} ${oy + 22}Q${P((ix + sx) / 2)} ${P((iy + oy) / 2 + 12)} ${ix - dir * 2} ${iy + 14}Z" fill="url(#${u}-${long ? 'night' : 'wool'})" stroke="#2a140e" stroke-opacity=".55" stroke-width="1.4"/>
      <path d="M${ox - dir * 1} ${oy + 6}Q${ox - dir * 3} ${oy + 14} ${sx + dir * 2} ${oy + 20}Q${P((ix + sx) / 2)} ${P((iy + oy) / 2 + 10)} ${ix - dir * 2} ${iy + 12}" stroke="${long ? '#e8b84f' : `url(#${u}-stitch)`}" stroke-width="${long ? 2.4 : 4.5}" fill="none"/>`;
  };
  const clasp = long
    ? `<path d="M${nx - 18} ${ny + 14}Q${nx} ${ny + 26} ${nx + 18} ${ny + 12}" stroke="#e8b84f" stroke-width="2.4" fill="none"/><circle cx="${nx - 18}" cy="${ny + 14}" r="5" fill="url(#${u}-brass)" stroke="#5a3a12"/><circle cx="${nx + 18}" cy="${ny + 12}" r="5" fill="url(#${u}-brass)" stroke="#5a3a12"/>`
    : `<circle cx="${nx}" cy="${ny + 16}" r="6.5" fill="#b8322b" stroke="#5a1a14" stroke-width="1.5"/><circle cx="${nx}" cy="${ny + 16}" r="2.4" fill="#f2c65b"/>`;
  const front = `<g class="layer-cloak-front">${drape(lx, ly, 1)}${drape(rx, ry, -1)}${clasp}</g>`;
  return { back, front };
}

function headLayers(item, a, u) {
  const h = a.head, w = h.w, rx = w / 2 + 6, ry = w * .1;
  const t = `translate(${h.x} ${h.y}) rotate(${h.rot})`;
  if (item.id === 'wreath-fern') {
    const leaf = (x, y, ang, s, c) => `<path transform="translate(${P(x)} ${P(y)}) rotate(${P(ang)}) scale(${s})" d="M0 0Q7 -9 16 0Q7 7 0 0Z" fill="${c}" stroke="#1f3a1c" stroke-width=".8"/>`;
    const ring = (from, to, n) => {
      let s = '';
      for (let i = 0; i <= n; i++) {
        const k = from + (to - from) * i / n, x = Math.cos(k) * rx, y = Math.sin(k) * ry;
        s += leaf(x, y, k * 57.3 + 90, 1.05, i % 2 ? '#4f8a3a' : '#2f6b3a');
      }
      return s;
    };
    const flowers = [[-.7, '#d8432f'], [-.25, '#f2c65b'], [.2, '#d8432f'], [.62, '#7e5bc4'], [1.0, '#f2c65b']].map(([k, c]) => {
      const ang = Math.PI * .5 + k * 1.15, x = Math.cos(ang) * rx * .98, y = Math.sin(ang) * ry * 1.05 - 3;
      return `<g transform="translate(${P(x)} ${P(y)})"><circle r="5.2" fill="${c}" stroke="#4a1d12" stroke-width=".8"/><circle r="1.8" fill="#fff3c4"/></g>`;
    }).join('');
    const ribbons = ['#b8322b', '#f2c65b', '#3d6fb4'].map((c, i) => `<path d="M${P(-rx * .78 + i * 4)} ${P(ry * .3)}q${-10 - i * 3} ${44} ${-4 + i * 5} ${86 + i * 12}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('');
    return {
      back: `<g class="layer-head-back" transform="${t}">${ribbons}${ring(Math.PI * 1.05, Math.PI * 1.95, 8)}</g>`,
      front: `<g class="layer-head-front" transform="${t}">${ring(Math.PI * .02, Math.PI * .98, 10)}${flowers}</g>`
    };
  }
  // Капітанський капелюх: сидить на маківці, поля трохи перекривають волосся.
  const s = w / 104;
  return {
    back: '',
    front: `<g class="layer-head-front" transform="${t} scale(${P(s * 100) / 100})">
      <path d="M-74 6Q-40 -10 0 -12Q40 -10 76 4Q52 18 0 16Q-50 18 -74 6Z" fill="url(#${u}-felt)" stroke="#0d1626" stroke-width="2"/>
      <path d="M-46 2Q-44 -44 0 -50Q44 -46 48 2Q0 -8 -46 2Z" fill="url(#${u}-felt)" stroke="#0d1626" stroke-width="2"/>
      <path d="M-46 0Q0 -9 48 0" stroke="#e8b84f" stroke-width="5" fill="none"/>
      <path d="M-74 6Q-40 -10 0 -12Q40 -10 76 4" stroke="#e8b84f" stroke-width="2" fill="none"/>
      <circle cx="18" cy="-8" r="7" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.2"/><path d="m18 -13 1.6 3.4 3.6.5-2.6 2.4.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.4 3.6-.5Z" fill="#fff1c2"/>
      <path d="M28 -6Q60 -40 50 -74Q40 -46 24 -12" fill="#f4ead3" stroke="#8a6d4a" stroke-width="1.2"/><path d="M28 -8Q44 -36 48 -66" stroke="#b8322b" stroke-width="1.6" fill="none"/>
    </g>`
  };
}

function chestLayers(item, a, u) {
  if (item.id === 'brooch-compass') {
    const [x, y] = a.chest;
    return { back: '', front: `<g class="layer-chest" transform="translate(${x} ${y})"><circle r="13" fill="#00000030" cx="1.5" cy="2.5"/><circle r="12" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.6"/><circle r="8" fill="#f4ead3" stroke="#8a5a1c"/><path d="M0 -7 2 0 0 7 -2 0Z" fill="#b8322b"/><path d="M-7 0 0 -2 7 0 0 2Z" fill="#2b2118" opacity=".7"/><circle r="1.4" fill="#5a3a12"/></g>` };
  }
  const [x, y] = a.hip;
  return { back: '', front: `<g class="layer-chest" transform="translate(${x} ${y})">
    <path d="M-17 -6h34v6h-34Z" fill="#5a3418" opacity=".9"/>
    <path d="M-18 0h36l-2 30q-16 6-32 0Z" fill="url(#${u}-leather)" stroke="#3a1f0e" stroke-width="1.6"/>
    <path d="M-19 0h38l-4 16q-15 5-30 0Z" fill="#8a4f28" stroke="#3a1f0e" stroke-width="1.6"/>
    <path d="M-13 6h26" stroke="url(#${u}-stitch)" stroke-width="5"/>
    <rect x="-4" y="11" width="8" height="7" rx="1.5" fill="url(#${u}-brass)" stroke="#5a3a12"/>
  </g>` };
}

// Предмет у руці: дужка (задній шар) проходить під пальцями рисунка, корпус — попереду.
function lanternAt(x, y, u, cls) {
  return {
    back: `<g class="${cls}-back"><path d="M${x - 9} ${y + 22}Q${x - 10} ${y - 2} ${x} ${y - 4}Q${x + 10} ${y - 2} ${x + 9} ${y + 22}" stroke="#5a3a12" stroke-width="3.2" fill="none"/></g>`,
    front: `<g class="${cls}-front lantern-glow-group" transform="translate(${x} ${y + 20})">
      <circle class="lantern-glow" cx="0" cy="26" r="40" fill="url(#${u}-glow)"/>
      <path d="M-10 0h20l3 6h-26Z" fill="url(#${u}-brass)" stroke="#4a2e10" stroke-width="1.3"/>
      <rect x="-12" y="6" width="24" height="34" rx="3" fill="#ffe08a" fill-opacity=".85" stroke="#4a2e10" stroke-width="1.6"/>
      <path d="M-12 18h24M0 6v34" stroke="#8a5a1c" stroke-width="2"/>
      <path class="lantern-flame" d="M0 14q6 8 0 14q-6 -6 0 -14Z" fill="#fff8d8"/>
      <path d="M-14 40h28l-3 6h-22Z" fill="url(#${u}-brass)" stroke="#4a2e10" stroke-width="1.3"/>
    </g>`
  };
}
function handLayers(item, a, u) {
  const h = a.hand;
  if (item.id === 'lantern-brass') return lanternAt(h.x, h.y, u, 'layer-hand');
  return {
    back: `<g class="layer-hand-back"><path d="M${h.x} ${h.y - 4}l2 10" stroke="#8a5a1c" stroke-width="2.4" stroke-dasharray="3 2"/></g>`,
    front: `<g class="layer-hand-front"><path d="M${h.x + 1} ${h.y + 10}q3 14 -1 26" stroke="#b78a3a" stroke-width="2.2" stroke-dasharray="3 2" fill="none"/>
      <g transform="translate(${h.x} ${h.y + 52})"><circle r="17" fill="#00000030" cx="2" cy="3"/><circle r="16" fill="url(#${u}-brass)" stroke="#4a2e10" stroke-width="1.6"/><circle r="11.5" fill="#f4ead3" stroke="#8a5a1c"/><path d="M0 -10 2.6 0 0 10 -2.6 0Z" fill="#b8322b" transform="rotate(24)"/><circle r="1.8" fill="#4a2e10"/><rect x="-3" y="-20" width="6" height="5" rx="1.5" fill="url(#${u}-brass)" stroke="#4a2e10"/></g></g>`
  };
}

// Спорядження з профілю (сервер): показується, якщо відповідний слот гардероба вільний.
function serverGearLayers(d, role, a, u, equipped) {
  const out = { back: '', front: '' };
  if (!equipped.hand && a.hand) {
    if (d.tool === 'lantern') { const l = lanternAt(a.hand.x, a.hand.y, u, 'layer-gear'); out.back += l.back; out.front += l.front; }
    if (d.tool === 'staff') {
      const { x, y } = a.hand;
      out.back += `<g class="layer-gear-back"><path d="M${x + 4} ${y - 150}L${x - 2} ${y + 250}" stroke="url(#${u}-wood)" stroke-width="7" stroke-linecap="round"/><path d="M${x + 4} ${y - 150}q-12 -10 -4 -26q10 8 4 26Z" fill="#3e7a4a"/></g>`;
      out.front += `<g class="layer-gear-front"><path d="m${x + 5} ${y - 176} 9 14 -9 16 -9 -16Z" fill="#7fe0d2" stroke="#1d5c58" stroke-width="1.5"/></g>`;
    }
  }
  if (!equipped.chest && d.badge === 'star') {
    const [x, y] = a.chest;
    out.front += `<g class="layer-gear-front" transform="translate(${x} ${y})"><path d="m0 -11 3.2 6.8 7.4 1-5.4 5 1.3 7.4L0 5.6l-6.5 3.6 1.3-7.4-5.4-5 7.4-1Z" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.3"/></g>`;
  }
  if (!equipped.head && d.badge === 'crown') {
    const h = a.head;
    out.front += `<g class="layer-gear-front" transform="translate(${h.x} ${h.y - 6}) rotate(${h.rot})"><path d="M-22 6-26 -16-11 -6 0 -22 11 -6 26 -16 22 6Z" fill="url(#${u}-brass)" stroke="#5a3a12" stroke-width="1.6"/><circle cx="0" cy="-4" r="3.2" fill="#b8322b"/></g>`;
  }
  return out;
}

// Зібраний комплект поверх рисунка. trial — річ, яку зараз приміряють (не збережена).
function outfitLayers(profile, role, equippedIds, d, u) {
  const a = heroAnchors(profile, role);
  const layers = { back: [], front: [] }, equipped = {};
  WARDROBE_SLOTS.forEach(slot => {
    const item = wardrobeItem(equippedIds[slot.id]);
    if (!item || !itemFits(item, role)) return;
    if (slot.id === 'hand' && !a.hand) return;
    equipped[slot.id] = item;
    const draw = { cloak: cloakLayers, head: headLayers, chest: chestLayers, hand: handLayers }[slot.id](item, a, u);
    layers.back.push(draw.back); layers.front.push(draw.front);
  });
  const gear = serverGearLayers(d || {}, role, a, u, equipped);
  // Порядок: плащ і дужки позаду, далі передні шари: плащ → прикраса → рука → голова.
  const order = { cloak: 0, chest: 1, hand: 2, head: 3 };
  const front = Object.keys(equipped).sort((x, y) => order[x] - order[y]).map(slot => layers.front[Object.keys(equipped).indexOf(slot)]);
  return { back: layers.back.join('') + gear.back, front: gear.front + front.join('') };
}

// Повна фігура: задній шар + рисунок + передній шар + колір одягу. Усі шари в одній рамці 440 × 627,
// тому при зміні розміру речі лишаються на своїх місцях.
function heroFigureHTML({ profile, role, equipped, d, coat, label, fallback }) {
  const u = 'o' + (++outfitUid);
  const layers = outfitLayers(profile, role, equipped || {}, d, u);
  const tint = coat === 'mint' || coat === 'rose'
    ? `<img class="figure-tint" data-coat="${coat}" src="heroes/${profile}-${role}-coat.webp" alt="" aria-hidden="true" data-optional>` : '';
  return `<span class="figure" role="img" aria-label="${label}">
    <svg class="figure-layer figure-back" viewBox="0 0 440 627" aria-hidden="true">${outfitDefs(u)}${layers.back}</svg>
    <img class="figure-art" src="heroes/${profile}-${role}.webp" width="440" height="627" alt="" data-fallback="${fallback || ''}">
    ${tint}
    <svg class="figure-layer figure-front" viewBox="0 0 440 627" aria-hidden="true">${layers.front}</svg>
  </span>`;
}

// Мініатюра речі для картки гардероба.
function wardrobeThumb(item) {
  const u = 't' + (++outfitUid);
  const fake = {
    neck: [50, 22], shoulderL: [28, 30], shoulderR: [72, 30], hem: 92,
    head: { x: 50, y: 62, w: 62, rot: 0 }, chest: [50, 50], hip: [50, 38], hand: { x: 50, y: 6 }
  };
  let body = '';
  if (item.slot === 'cloak') { const l = cloakLayers(item, { ...fake, neck: [50, 24], hem: 96 }, u); body = l.back + l.front; }
  if (item.slot === 'head') {
    if (item.id === 'wreath-fern') { const l = headLayers(item, fake, u); body = `<g transform="translate(0 -6)">${l.back}${l.front}</g>`; }
    else { const l = headLayers(item, { ...fake, head: { x: 50, y: 66, w: 70, rot: 0 } }, u); body = l.front; }
  }
  if (item.slot === 'chest') {
    const l = chestLayers(item, item.id === 'belt-pouch' ? { ...fake, hip: [50, 32] } : fake, u);
    body = `<g transform="${item.id === 'brooch-compass' ? 'translate(-75 -75) scale(2.5)' : 'translate(-50 -40) scale(2)'}">${l.front}</g>`;
  }
  if (item.slot === 'hand') {
    const l = handLayers(item, { hand: { x: 50, y: item.id === 'lantern-brass' ? 4 : -8 } }, u);
    body = `<g transform="translate(-25 -2) scale(1.5)">${l.back}${l.front}</g>`;
  }
  return `<svg class="item-thumb" viewBox="0 0 100 100" aria-hidden="true">${outfitDefs(u)}${body}</svg>`;
}
