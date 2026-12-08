'use strict';
// Точки кріплення спорядження, прив'язані до самого зображення героя.
// Для кожного файлу heroes/<профіль>-<роль>.webp аналізуємо силует (альфа-канал)
// і кольори шкіри: верх голови, лінія волосся, лінія очей, вісь голови, шия, плечі,
// груди, пояс, вільна кисть. Усі координати — у пікселях саме цього файлу,
// тому речі лишаються на місці за будь-якого розміру екрана й будь-якого розміру рисунка.
// Ручні уточнення для конкретних рисунків: heroes/hero-layers.json (див. DESIGN-CHANGES.md).

const heroFitCache = new Map();      // src -> {w, h, anchors, mask, signature}
const heroFitWaiting = new Map();    // src -> Promise
let heroLayers = { figures: [] };
const heroLayersReady = fetch('heroes/hero-layers.json', { cache: 'no-cache' })
  .then(r => (r.ok ? r.json() : null)).then(json => { if (json && Array.isArray(json.figures)) heroLayers = json; })
  .catch(() => {});

function isSkin(r, g, b) {
  const y = .299 * r + .587 * g + .114 * b, cb = 128 - .168736 * r - .331264 * g + .5 * b, cr = 128 + .5 * r - .418688 * g - .081312 * b;
  return y > 45 && cr > 136 && cr < 172 && cb > 82 && cb < 126 && r > g && g >= b * .9 && r - b > 18;
}

// Повертає точки в пікселях оригіналу (naturalWidth × naturalHeight).
function analyzeHeroPixels(px, w, h, scale) {
  const A = (x, y) => px[(y * w + x) * 4 + 3] > 110;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return null;
  const F = y1 - y0;
  const runs = y => { const out = []; let s = -1; for (let x = 0; x <= w; x++) { const on = x < w && A(x, y); if (on && s < 0) s = x; if (!on && s >= 0) { out.push([s, x - 1]); s = -1; } } return out; };
  // Центр тулуба: середина найдовшого відрізка в середній частині фігури.
  const mids = [];
  for (let y = Math.round(y0 + .3 * F); y < y0 + .55 * F; y += 2) { const r = runs(y).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]; if (r) mids.push((r[0] + r[1]) / 2); }
  mids.sort((a, b) => a - b);
  const bodyCx = mids.length ? mids[mids.length >> 1] : (x0 + x1) / 2;
  // Відстежуємо голову зверху вниз по одному відрізку.
  const L = [], R = [];
  let prev = null;
  for (let y = y0; y <= y0 + .34 * F; y++) {
    const rs = runs(y); if (!rs.length) { L[y] = R[y] = null; continue; }
    let best = null, bestScore = -1e9;
    rs.filter(r => r[1] - r[0] >= 3).forEach(r => {
      const overlap = prev ? Math.min(r[1], prev[1]) - Math.max(r[0], prev[0]) : -Math.abs((r[0] + r[1]) / 2 - bodyCx);
      if (overlap > bestScore) { bestScore = overlap; best = r; }
    });
    if (!best || (prev && bestScore < -4)) { L[y] = R[y] = null; continue; }
    L[y] = best[0]; R[y] = best[1]; prev = best;
  }
  const width = y => (L[y] == null ? 0 : R[y] - L[y] + 1);
  const mid = y => (L[y] == null ? null : (L[y] + R[y]) / 2);
  const smooth = y => (width(y - 1) + width(y) + width(y + 1)) / 3;
  // Шия — найвужче місце між головою і плечима.
  let neckY = Math.round(y0 + .14 * F), neckW = 1e9;
  for (let y = Math.round(y0 + .085 * F); y <= y0 + .2 * F; y++) { const s = smooth(y); if (s > 0 && s < neckW) { neckW = s; neckY = y; } }
  const headH = neckY - y0;
  let headW = 0;
  for (let y = Math.round(y0 + .2 * headH); y <= y0 + .62 * headH; y++) headW = Math.max(headW, width(y));
  // Зразок кольору шкіри беремо з середини обличчя самого героя (щоки й ніс).
  const ycc = (r, g, b) => [.299 * r + .587 * g + .114 * b, 128 - .168736 * r - .331264 * g + .5 * b, 128 + .5 * r - .418688 * g - .081312 * b];
  const roughCx = (() => { let t = 0, n = 0; for (let y = Math.round(y0 + .3 * headH); y <= y0 + .7 * headH; y++) { const m = mid(y); if (m != null) { t += m; n++; } } return n ? t / n : bodyCx; })();
  const sample = [];
  for (let y = Math.round(y0 + .42 * headH); y <= y0 + .64 * headH; y++) for (let x = Math.round(roughCx - .2 * headW); x <= roughCx + .2 * headW; x++) {
    if (x < 0 || x >= w || !A(x, y)) continue; const i = (y * w + x) * 4;
    if (isSkin(px[i], px[i + 1], px[i + 2])) sample.push(ycc(px[i], px[i + 1], px[i + 2]));
  }
  let ref = null;
  if (sample.length > 12) { const med = k => sample.map(c => c[k]).sort((a, b) => a - b)[sample.length >> 1]; ref = [med(0), med(1), med(2)]; }
  const likeFace = (i, tight) => { if (!ref) return false; const c = ycc(px[i], px[i + 1], px[i + 2]); return Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) < (tight ? 13 : 16) && Math.abs(c[0] - ref[0]) < (tight ? 48 : 60); };
  let faceTop = null, faceRows = 0;
  for (let y = y0; y <= neckY; y++) {
    if (L[y] == null) { faceRows = 0; continue; }
    let n = 0;
    for (let x = L[y]; x <= R[y]; x++) if (likeFace((y * w + x) * 4)) n++;
    if (n >= Math.max(3, .28 * width(y))) { faceRows++; if (faceRows >= 2) { faceTop = y - 1; break; } } else faceRows = 0;
  }
  if (faceTop == null || faceTop > y0 + .6 * headH || faceTop < y0 + .12 * headH) faceTop = Math.round(y0 + .3 * headH);
  const hairY = faceTop;
  const chinY = neckY - .06 * headH;
  const eyeY = hairY + .24 * (chinY - hairY);
  // Вісь голови: від середини маківки до середини шиї.
  const avgMid = (a, b) => { let s = 0, n = 0; for (let y = Math.round(a); y <= b; y++) { const m = mid(y); if (m != null) { s += m; n++; } } return n ? s / n : bodyCx; };
  const topMid = avgMid(y0 + .05 * headH, y0 + .3 * headH), lowMid = avgMid(neckY - .25 * headH, neckY);
  const rot = Math.max(-10, Math.min(10, .6 * Math.atan2(topMid - lowMid, headH * .75) * 180 / Math.PI));
  const headCx = avgMid(hairY - .12 * headH, hairY + .12 * headH);
  const hairW = Math.max(width(Math.round(hairY)), headW * .82);
  const neckCx = mid(neckY) != null ? mid(neckY) : bodyCx;
  // Плечі: перший рядок нижче шиї, де силует розширюється вдвічі; обмежуємо, щоб піднята рука не тягнула плече.
  let shY = Math.round(neckY + .45 * headH);
  for (let y = neckY; y < neckY + 1.1 * headH && y < h; y++) {
    const rs = runs(y).filter(r => r[0] <= neckCx && r[1] >= neckCx);
    if (rs.length && rs[0][1] - rs[0][0] > 1.45 * headW) { shY = y; break; }
  }
  const shRow = Math.min(h - 1, Math.round(shY + .08 * headH));
  const shRun = runs(shRow).filter(r => r[0] <= neckCx + headW && r[1] >= neckCx - headW).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] || [neckCx - headW, neckCx + headW];
  const shL = Math.max(shRun[0] + .1 * headW, neckCx - .82 * headW), shR = Math.min(shRun[1] - .1 * headW, neckCx + .82 * headW);
  // Вільна кисть: найнижча пляма шкіри збоку від тулуба нижче пояса.
  let hand = null;
  const hy0 = Math.round(neckY + 1.6 * headH), hy1 = Math.round(Math.min(y1, y0 + .72 * F));
  if (hy1 > hy0) {
    const seen = new Uint8Array(w * h), blobs = [];
    for (let y = hy0; y <= hy1; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (seen[i] || !A(x, y) || Math.abs(x - neckCx) < .5 * headW) continue;
      if (!likeFace(i * 4, true)) continue;
      const stack = [i]; seen[i] = 1; let n = 0, sx = 0, sy = 0, maxY = 0, minY = h;
      while (stack.length) {
        const j = stack.pop(), jx = j % w, jy = (j - jx) / w; n++; sx += jx; sy += jy; if (jy > maxY) maxY = jy; if (jy < minY) minY = jy;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nx = jx + dx, ny = jy + dy; if (nx < 0 || ny < hy0 - 20 || nx >= w || ny > hy1 + 30) return;
          const k = ny * w + nx; if (seen[k] || !A(nx, ny)) return; const q = k * 4;
          if (likeFace(q, true)) { seen[k] = 1; stack.push(k); }
        });
      }
      const size = Math.sqrt(n);
      // Кисть, що звисає, лежить на краю силуету: збоку від неї має бути тло.
      const bx = sx / n, by = Math.round(sy / n), dir = bx > neckCx ? 1 : -1;
      let gap = 0, edge = false;
      for (let x = Math.round(bx); x >= 0 && x < w && gap < .45 * headW; x += dir, gap++) if (!A(x, by)) { edge = true; break; }
      if (edge && size > .14 * headW && size < .85 * headW) blobs.push({ x: bx, y: sy / n, bottom: maxY, top: minY, size });
    }
    blobs.sort((a, b) => b.y - a.y);
    if (blobs[0] && blobs[0].y > neckY + 1.9 * headH) hand = { x: blobs[0].x, y: blobs[0].y, bottom: blobs[0].bottom, size: blobs[0].size };
  }
  const s = 1 / scale, S = v => Math.round(v * s * 10) / 10, Pt = (x, y) => [S(x), S(y)];
  // Відбиток рисунка: кількість непрозорих пікселів у 9 рядках (для перевірки ручних уточнень).
  const sig = [.1, .2, .3, .4, .5, .6, .7, .8, .9].map(f => { const y = Math.round(y0 + f * F); let n = 0; for (let x = 0; x < w; x++) if (A(x, y)) n++; return Math.round(n * s); });
  // Маска волосся: пасма, що спадають на плечі, мають лежати поверх пелерини.
  // Колір беремо з маківки героя, заливаємо від голови вниз лише схожими пікселями.
  let hairMask = null;
  {
    const smp = [];
    for (let y = Math.round(y0 + 2); y < Math.min(faceTop, y0 + .25 * headH + 6); y++) for (let x = Math.round(roughCx - .3 * headW); x <= roughCx + .3 * headW; x++) {
      if (x < 0 || x >= w || !A(x, y)) continue; const i = (y * w + x) * 4; smp.push(ycc(px[i], px[i + 1], px[i + 2]));
    }
    if (smp.length > 20) {
      const md = k => smp.map(c => c[k]).sort((a, b) => a - b)[smp.length >> 1];
      const hc = [md(0), md(1), md(2)];
      const near = i => { const c = ycc(px[i], px[i + 1], px[i + 2]); return Math.abs(c[1] - hc[1]) + Math.abs(c[2] - hc[2]) < 15 && Math.abs(c[0] - hc[0]) < 52 && !(ref && Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) < 6 && Math.abs(c[0] - ref[0]) < 25); };
      const yMax = Math.min(h - 1, Math.round(y0 + .5 * F)), hm = new Uint8Array(w * h), st = [];
      for (let y = Math.round(y0 + 2); y < faceTop; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (A(x, y) && near(k * 4)) { hm[k] = 1; st.push(k); } }
      while (st.length) {
        const k = st.pop(), x = k % w, y = (k - x) / w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || nx >= w || ny < y0 || ny > yMax) continue;
          const q = ny * w + nx; if (hm[q] || !A(nx, ny) || !near(q * 4)) continue; hm[q] = 1; st.push(q);
        }
      }
      hairMask = { w, h, data: hm };
    }
  }
  return {
    detected: true, sig, hairMask, skin: ref ? ref.map(v => Math.round(v)) : null,
    bbox: [S(x0), S(y0), S(x1), S(y1)],
    k: S(headW) / 100,
    head: { x: S(headCx), y: S(hairY), w: S(hairW), top: S(y0), eyeY: S(eyeY), rot: Math.round(rot * 10) / 10 },
    neck: Pt(neckCx, neckY + .2 * headH),
    shoulderL: Pt(shL, shRow), shoulderR: Pt(shR, shRow),
    chest: Pt(neckCx - .42 * headW, neckY + .78 * headH),
    hip: Pt(neckCx + .48 * headW, neckY + 1.75 * headH),
    hemShort: S(neckY + 2.3 * headH), hem: S(y0 + .84 * F),
    hand: hand ? { x: S(hand.x), y: S(hand.y), bottom: S(hand.bottom), size: S(hand.size) } : null
  };
}

function heroSignature(w, h, bbox) { return `${w}x${h}:${bbox.map(v => Math.round(v)).join(',')}`; }

// Ручне уточнення з hero-layers.json застосовується лише до того самого рисунка
// (збігаються розмір файлу й межі силуету); інакше використовується автоматичний аналіз.
function applyHeroLayers(fit, src) {
  const match = (heroLayers.figures || []).find(f => src === `heroes/${f.name}.webp` && f.match && f.match.w === fit.w && f.match.h === fit.h &&
    f.match.bbox.every((v, i) => Math.abs(v - fit.anchors.bbox[i]) <= 3) &&
    (!f.match.sig || f.match.sig.every((v, i) => Math.abs(v - fit.anchors.sig[i]) <= Math.max(3, v * .03))));
  if (!match) return fit;
  const a = fit.anchors;
  Object.entries(match.anchors || {}).forEach(([key, value]) => {
    a[key] = value && typeof value === 'object' && !Array.isArray(value) && a[key] && typeof a[key] === 'object' && !Array.isArray(a[key]) ? { ...a[key], ...value } : value;
  });
  a.source = match.name || 'hero-layers.json';
  if (match.cloakMask) fit.mask = match.cloakMask;
  return fit;
}

function analyzeHeroImage(img, src) {
  const W = img.naturalWidth, H = img.naturalHeight;
  if (!W || !H) return null;
  const scale = Math.min(1, 560 / H), w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  let px; try { px = ctx.getImageData(0, 0, w, h).data; } catch { return null; }
  const anchors = analyzeHeroPixels(px, w, h, scale);
  if (!anchors) return null;
  let hairCut = null;
  if (anchors.hairMask) {
    // Інвертована альфа-маска: непрозоро всюди, крім волосся.
    const hm = anchors.hairMask, c = document.createElement('canvas'); c.width = hm.w; c.height = hm.h;
    const cx = c.getContext('2d'), img2 = cx.createImageData(hm.w, hm.h);
    for (let i = 0; i < hm.data.length; i++) { img2.data[i * 4 + 3] = hm.data[i] ? 0 : 255; }
    cx.putImageData(img2, 0, 0);
    try { hairCut = c.toDataURL('image/png'); } catch {}
  }
  delete anchors.hairMask;
  const fit = applyHeroLayers({ w: W, h: H, anchors, mask: null }, src);
  fit.hairCut = hairCut;
  return fit;
}

// Обіцянка з даними посадки для файлу. Кешується, тому повторні рендери миттєві.
function heroFit(src) {
  if (heroFitCache.has(src)) return Promise.resolve(heroFitCache.get(src));
  if (heroFitWaiting.has(src)) return heroFitWaiting.get(src);
  const job = heroLayersReady.then(() => new Promise(resolve => {
    const img = new Image();
    img.decoding = 'async';
    const finish = fit => {
      heroFitCache.set(src, fit);
      heroFitWaiting.delete(src);
      resolve(fit);
    };
    img.onload = () => {
      let fit = null;
      try { fit = analyzeHeroImage(img, src); } catch {}
      finish(fit);
    };
    img.onerror = () => finish(null);
    img.src = src;
  }));
  heroFitWaiting.set(src, job);
  return job;
}
const heroFitNow = src => (heroFitCache.has(src) ? heroFitCache.get(src) : undefined);
