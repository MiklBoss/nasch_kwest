'use strict';
// Оригінальна графіка світу «Сімейного квесту»: значки, сцени, карта маршруту.
// Кольори задаються класами art-* у expedition.css, тому денна й ліхтарна теми
// використовують ті самі рисунки.

const ICON_SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<symbol id="i-today" viewBox="0 0 24 24"><path d="M3 16h18M5.5 19.5h13"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M12 5.5v2.5M5.6 8.6l1.7 1.7M18.4 8.6l-1.7 1.7"/></symbol>
<symbol id="i-hero" viewBox="0 0 24 24"><circle cx="12" cy="6" r="2.8"/><path d="M8.5 21l1-7.5-2.5 1.5M15.5 21l-1-7.5 2.5 1.5"/><path d="M9.5 13.5Q12 10 14.5 13.5"/><path d="M8 11Q6 16 4.5 20l4-1M16 11q2 5 3.5 9l-4-1"/></symbol>
<symbol id="i-journal" viewBox="0 0 24 24"><path d="M4 5.5Q8 4 12 6.5Q16 4 20 5.5V19Q16 17.5 12 20Q8 17.5 4 19Z"/><path d="M12 6.5V20"/><path d="m14.2 11.5 1.6 1.6 2.6-3.2"/></symbol>
<symbol id="i-family" viewBox="0 0 24 24"><path d="M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2Z"/><path d="M9 4.5v13M15 6.5v13" opacity=".45"/><path d="M6 15c2-1 2.5-4 5-4s3-3 6.5-4" stroke-dasharray="1.6 2"/></symbol>
<symbol id="i-shop" viewBox="0 0 24 24"><path d="M3.5 9 5 4.5h14L20.5 9"/><path d="M3.5 9q1.4 2 2.8 0 1.4 2 2.9 0 1.4 2 2.8 0 1.4 2 2.9 0 1.4 2 2.8 0 1.4 2 2.8 0"/><path d="M5 11v8.5h14V11"/><path d="M9.5 19.5V15h5v4.5"/></symbol>
<symbol id="i-compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m12 5.5 2 6.5-2 6.5-2-6.5Z" fill="currentColor" fill-opacity=".25"/><path d="M5.5 12h2M16.5 12h2"/></symbol>
<symbol id="i-lantern" viewBox="0 0 24 24"><path d="M9.5 5.5Q12 2 14.5 5.5"/><path d="M8.5 5.5h7l1 2.5h-9Z"/><rect x="8" y="8" width="8" height="10" rx="1.5"/><path d="M12 11q2 2.2 0 4.2-2-2 0-4.2Z" fill="currentColor" fill-opacity=".35"/><path d="M7.5 18.5h9l-1 2h-7Z"/></symbol>
<symbol id="i-sail" viewBox="0 0 24 24"><path d="M12 3v14"/><path d="M12 4q6 4.5 6.5 11H12Z" fill="currentColor" fill-opacity=".18"/><path d="M11 6Q7 9.5 6.5 15H11"/><path d="M4 17.5h16l-2.5 3h-11Z"/></symbol>
<symbol id="i-anchor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><path d="M12 7v13M8.5 10.5h7"/><path d="M5 14q1 6 7 6t7-6"/><path d="m3.5 15.5 1.5-1.5 1.5 1.5M17.5 15.5l1.5-1.5 1.5 1.5"/></symbol>
<symbol id="i-flag" viewBox="0 0 24 24"><path d="M5.5 21V3.5"/><path d="M5.5 4.5q4-2 7 0t6.5 0v8.5q-3.5 2-6.5 0t-7 0" fill="currentColor" fill-opacity=".2"/></symbol>
<symbol id="i-star" viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z"/></symbol>
<symbol id="i-spark" viewBox="0 0 24 24"><path d="M12 2.5q1 7.5 8.5 9.5-7.5 2-8.5 9.5-1-7.5-8.5-9.5 7.5-2 8.5-9.5Z" fill="currentColor" fill-opacity=".25"/></symbol>
<symbol id="i-coin" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="8" ry="8.5"/><ellipse cx="12" cy="12" rx="5" ry="5.5" opacity=".6"/><path d="m12 9 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3Z" fill="currentColor"/></symbol>
<symbol id="i-level" viewBox="0 0 24 24"><path d="M12 3 19 6v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6Z"/><path d="m8.5 12.5 3.5-3.5 3.5 3.5M8.5 16l3.5-3.5 3.5 3.5"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><rect x="5.5" y="10.5" width="13" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><path d="M12 14.5v2.5"/></symbol>
<symbol id="i-hourglass" viewBox="0 0 24 24"><path d="M7 3.5h10M7 20.5h10"/><path d="M8 3.5q0 5 4 8.5-4 3.5-4 8.5M16 3.5q0 5-4 8.5 4 3.5 4 8.5"/><path d="M10 18h4l-2-2.5Z" fill="currentColor"/></symbol>
<symbol id="i-retry" viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.5 4.5v4h-4"/></symbol>
<symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></symbol>
<symbol id="i-moon" viewBox="0 0 24 24"><path d="M19 15.5A8 8 0 0 1 8.5 5a8 8 0 1 0 10.5 10.5Z"/><path d="m17 4 .6 1.4L19 6l-1.4.6L17 8l-.6-1.4L15 6l1.4-.6Z" fill="currentColor"/></symbol>
<symbol id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></symbol>
<symbol id="i-cloak" viewBox="0 0 24 24"><path d="M9 4.5h6"/><path d="M9 4.5Q6 5 5.5 8L3.5 20q8.5 2 17 0L18.5 8Q18 5 15 4.5"/><path d="M9 4.5 12 9l3-4.5"/></symbol>
<symbol id="i-hat" viewBox="0 0 24 24"><path d="M2.5 15q9.5-5 19 0-9.5 3.5-19 0Z"/><path d="M6.5 13.5Q7 6 12 6t5.5 7.5"/><path d="M15 8q3-3 2.5-6"/></symbol>
<symbol id="i-brooch" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21"/></symbol>
<symbol id="i-tree" viewBox="0 0 24 24"><path d="M12 2.5 6.5 10h3L5.5 15h4l-3 4h11l-3-4h4l-4-5h3Z"/><path d="M12 19v2.5"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></symbol>
<symbol id="i-gift" viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="11.5" rx="1.5"/><path d="M3 9h18M12 9v11.5"/><path d="M12 9Q9 3.5 7 6t5 3Q15 3.5 17 6t-5 3"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
<symbol id="i-chevron" viewBox="0 0 24 24"><path d="m6 9.5 6 6 6-6"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
<symbol id="i-people" viewBox="0 0 24 24"><circle cx="8.5" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3 19.5q.5-6 5.5-6t5.5 6M14 14q5-1.5 7 5"/></symbol>
<symbol id="i-refresh" viewBox="0 0 24 24"><path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path d="M5 3.5v4h4M19 20.5v-4h-4"/></symbol>
</defs></svg>`;

const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;

/* ---------- Сцена героя: гавань на світанку / при ліхтарі ---------- */
function drawHeroBackdrop(role) {
  return `<svg class="hero-backdrop role-${role}" viewBox="0 0 400 440" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="bd-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="art-sky1"/><stop offset="1" class="art-sky2"/></linearGradient>
      <radialGradient id="bd-glow" cx=".5" cy=".55" r=".55"><stop offset="0" class="art-glow-in"/><stop offset="1" class="art-glow-out"/></radialGradient>
    </defs>
    <path d="M24 440V150Q24 26 200 22Q376 26 376 150V440Z" fill="url(#bd-sky)"/>
    <path d="M24 440V150Q24 26 200 22Q376 26 376 150V440Z" fill="url(#bd-glow)"/>
    <g class="art-sun-group"><circle class="art-sun" cx="300" cy="118" r="26"/><path class="art-moon" d="M296 92a26 26 0 1 0 26 34 20 20 0 1 1-26-34Z"/></g>
    <g class="art-stars"><path d="m84 84 2 5 5 1-5 2-2 5-2-5-5-2 5-1Z"/><circle cx="130" cy="58" r="1.6"/><circle cx="250" cy="64" r="1.4"/><circle cx="340" cy="176" r="1.6"/><path d="m60 170 1.4 3.4 3.4 1-3.4 1.2-1.4 3.4-1.2-3.4-3.4-1.2 3.4-1Z"/></g>
    <path class="art-far" d="M24 262q40-26 74-10t60-4 52 10 30-6v28H24Z"/>
    <path class="art-far2" d="M240 256q30-30 62-18t74 14v28H240Z"/>
    <g class="art-boat" transform="translate(300 232)"><path d="M-20 14h40l-6 8h-28Z"/><path d="M0 14V-22q16 14 18 34Z"/><path d="M-2 14V-14q-12 12-14 26Z" opacity=".7"/></g>
    <path class="art-sea" d="M24 270h352v170H24Z"/>
    <path class="art-wave" d="M44 300q12-6 24 0t24 0M260 312q12-6 24 0t24 0M120 334q12-6 24 0t24 0M300 352q10-5 20 0t20 0M40 370q10-5 20 0t20 0" fill="none" stroke-width="3" stroke-linecap="round"/>
    <ellipse class="art-dock" cx="200" cy="418" rx="150" ry="26"/>
    <ellipse class="art-dock-top" cx="200" cy="412" rx="132" ry="18"/>
    <path class="art-rose" d="M200 398l6 14-6 14-6-14ZM176 412l24-5 24 5-24 5Z"/>
  </svg>`;
}

/* ---------- Маршрут до сімейної мрії ---------- */
let ROUTE_STAGES;
registerGameLabels(() => {
  ROUTE_STAGES = [
    { at: 0, name: gameText('Гавань Світанку'), icon: 'anchor', note: gameText('Звідси вирушає вся родина.') },
    { at: .25, name: gameText('Острів Ліхтарів'), icon: 'lantern', note: gameText('Маяк освітлює шлях у сутінках.') },
    { at: .5, name: gameText('Скеля Компаса'), icon: 'compass', note: gameText('На камені вирізана стара роза вітрів.') },
    { at: .75, name: gameText('Бухта Зоряних Вітрил'), icon: 'sail', note: gameText('Тут кораблі чекають на попутний вітер.') },
    { at: 1, name: gameText('Зачарований ліс'), icon: 'tree', note: gameText('Мета подорожі. Ліс світиться, коли ми поруч.') }
  ];
});
const stageSteps = (stage, target) => Math.ceil(stage.at * target);

const MAP_POINTS = [[70, 430], [262, 350], [104, 252], [262, 156], [178, 64]];
const MAP_SEGMENTS = [
  'M70 430C130 448 230 408 262 350',
  'M262 350C290 296 140 304 104 252',
  'M104 252C70 200 236 210 262 156',
  'M262 156C292 96 214 86 178 64'
];
const STRIP_POINTS = [[22, 52], [104, 40], [184, 58], [264, 38], [340, 48]];
const STRIP_SEGMENTS = ['M22 52C50 70 80 30 104 40', 'M104 40C130 52 156 70 184 58', 'M184 58C214 44 238 26 264 38', 'M264 38C292 50 316 58 340 48'];

function islandArt(i, x, y) {
  const g = (body) => `<g class="island island-${i}" transform="translate(${x} ${y})">${body}</g>`;
  switch (i) {
    case 0: return g(`<ellipse class="art-shallow" rx="46" ry="16" cy="6"/><path class="art-sand" d="M-38 4q20-14 40-10t36 8q-30 12-76 2Z"/><path class="art-wood" d="M8 0h30v5H8Z"/><path class="art-wood" d="M12 5v9M22 5v9M32 5v9" stroke-width="2.5"/>
      <path class="art-roof" d="M-26 -6l10-12 10 12Z"/><rect class="art-wall" x="-24" y="-6" width="16" height="10"/><rect class="art-window" x="-19" y="-3" width="5" height="5"/>
      <g class="art-boat-mini" transform="translate(44 -2)"><path d="M-9 6h18l-3 4h-12Z"/><path d="M0 6V-12q8 8 9 18Z"/></g>`);
    case 1: return g(`<ellipse class="art-shallow" rx="40" ry="15" cy="10"/><path class="art-land" d="M-34 10q10-22 34-24t32 24Z"/><path class="art-land2" d="M-20 8q8-12 22-14t16 14Z"/>
      <circle class="art-beam" cx="2" cy="-38" r="22"/><path class="art-tower" d="M-6 0l3-34h10l3 34Z"/><path class="art-tower-band" d="M-5 -10h14M-4 -22h12" stroke-width="4"/><path class="art-roof" d="M-6 -34h16l-8-9Z"/><rect class="art-lamp" x="-2" y="-40" width="8" height="6" rx="1"/>`);
    case 2: return g(`<ellipse class="art-shallow" rx="44" ry="15" cy="12"/><path class="art-rock" d="M-36 12l8-24 16-14 18 6 16-4 14 20 4 16Z"/><path class="art-rock2" d="M-12 -26l18 6 16-4 6 10-20 4-24-4Z"/>
      <g class="art-rose-carve" transform="translate(4 -2)"><circle r="11"/><path d="M0 -10 3 0 0 10 -3 0ZM-10 0 0 -3 10 0 0 3Z"/></g>`);
    case 3: return g(`<ellipse class="art-shallow" rx="48" ry="16" cy="10"/><path class="art-land" d="M-44 10q6-18 26-20l6 12q14 6 28-6l12-8q18 4 20 22Z"/>
      <g class="art-ship" transform="translate(6 2)"><path d="M-18 4h36l-6 8h-24Z"/><path d="M-4 4V-28q14 12 16 32Z"/><path d="M-6 4V-20q-10 10-12 24Z" opacity=".75"/><path d="m-4 -30 8 3-8 3Z" class="art-flag"/></g>
      <path class="art-starlet" d="m-30 -22 2 4 4 1-4 2-2 4-2-4-4-2 4-1ZM32 -26l1.5 3 3 1-3 1.5-1.5 3-1.5-3-3-1.5 3-1Z"/>`);
    default: return g(`<ellipse class="art-shallow" rx="66" ry="20" cy="16"/><path class="art-land" d="M-62 16q8-24 34-28 28-12 52-2 26 2 36 30Z"/>
      <g class="art-forest"><path d="M-44 10l12-30 12 30Z"/><path d="M-28 8l14-40 14 40Z"/><path d="M-6 8l16-48 16 48Z"/><path d="M16 10l13-34 13 34Z"/><path d="M34 12l10-24 10 24Z"/></g>
      <path class="art-arch" d="M-6 12v-16q0-12 12-12t12 12v16" fill="none" stroke-width="3.5"/>
      <g class="art-fireflies"><circle cx="-36" cy="-18" r="2.2"/><circle cx="-14" cy="-40" r="1.8"/><circle cx="24" cy="-34" r="2.4"/><circle cx="46" cy="-10" r="1.8"/><circle cx="6" cy="-56" r="2"/></g>`);
  }
}
function fogArt(i, x, y) {
  return `<g class="fog fog-${i}" transform="translate(${x} ${y - 10})"><path d="M-40 10q-4-14 12-14 4-14 20-10 10-12 24-2 18-4 18 12 14 4 4 14Z"/></g>`;
}

// Повна карта: pct — частка пройденого шляху 0..1, reachedCount — скільки етапів відкрито.
function drawRouteMap({ pct, reachedCount, achieved, empty, label }) {
  const pathEls = MAP_SEGMENTS.map((d, i) => `<path class="route-base" d="${d}"/><path class="route-done" data-seg="${i}" d="${d}" pathLength="1"/>`).join('');
  const islands = MAP_POINTS.map(([x, y], i) => islandArt(i, x, y) + (i >= reachedCount ? fogArt(i, x, y) : '')).join('');
  const marks = MAP_POINTS.map(([x, y], i) => `<g class="route-mark ${i < reachedCount ? 'reached' : 'locked'}" transform="translate(${x} ${y + 26})"><circle r="11"/><text y="4.5" text-anchor="middle">${i + 1}</text></g>`).join('');
  return `<svg class="route-map ${achieved ? 'achieved' : ''} ${empty ? 'empty' : ''}" viewBox="0 0 360 480" role="img" aria-label="${label}">
    <defs><linearGradient id="map-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="art-sea-top"/><stop offset="1" class="art-sea-bottom"/></linearGradient></defs>
    <rect width="360" height="480" rx="18" fill="url(#map-sea)"/>
    <path class="art-mapwave" d="M24 120q10-6 20 0t20 0M300 230q10-6 20 0t20 0M30 330q10-6 20 0t20 0M190 440q10-6 20 0t20 0M300 410q10-6 20 0t20 0M200 300q8-5 16 0t16 0" fill="none" stroke-width="2.5" stroke-linecap="round"/>
    <g class="map-rose" transform="translate(316 444)"><circle r="20"/><path d="M0 -24 5 0 0 24 -5 0Z"/><path d="M-24 0 0 -5 24 0 0 5Z" opacity=".6"/><text y="-28" text-anchor="middle">${gameText("Пн")}</text></g>
    ${islands}
    <g class="route">${pathEls}</g>
    ${marks}
    <g class="route-ship" data-ship="map"><circle class="ship-halo" r="20"/><path class="ship-hull" d="M-13 4h26l-5 7h-16Z"/><path class="ship-sail" d="M0 4V-17q11 9 12 21Z"/><path class="ship-sail2" d="M-2 4V-11q-8 7-9 15Z"/><path class="ship-flag" d="m0 -18 7 2.5-7 2.5Z"/></g>
    <rect x="1" y="1" width="358" height="478" rx="17" class="map-frame"/>
  </svg>`;
}
function drawRouteStrip({ reachedCount, label }) {
  const pathEls = STRIP_SEGMENTS.map((d, i) => `<path class="route-base" d="${d}"/><path class="route-done" data-seg="${i}" d="${d}" pathLength="1"/>`).join('');
  const dots = STRIP_POINTS.map(([x, y], i) => `<g class="strip-stop ${i < reachedCount ? 'reached' : 'locked'}" transform="translate(${x} ${y})"><circle r="13"/><use href="#i-${ROUTE_STAGES[i].icon}" x="-8" y="-8" width="16" height="16"/></g>`).join('');
  return `<svg class="route-strip" viewBox="0 0 360 92" role="img" aria-label="${label}"><path class="art-mapwave" d="M40 84q8-5 16 0t16 0M200 86q8-5 16 0t16 0M300 80q8-5 16 0t16 0" fill="none" stroke-width="2" stroke-linecap="round"/><g class="route">${pathEls}</g>${dots}<g class="route-ship" data-ship="strip"><path class="ship-hull" d="M-10 3h20l-4 6h-12Z"/><path class="ship-sail" d="M0 3V-14q9 7 10 17Z"/><path class="ship-flag" d="m0 -15 6 2-6 2Z"/></g></svg>`;
}

// Розташовує кораблик і пройдену частину маршруту. Анімує від from до to (частки 0..1).
function placeRoute(svg, from, to, animate) {
  if (!svg) return;
  const segs = [...svg.querySelectorAll('.route-done')];
  const ship = svg.querySelector('.route-ship');
  const n = segs.length;
  const set = p => {
    p = Math.max(0, Math.min(1, p));
    segs.forEach((seg, i) => { const local = Math.max(0, Math.min(1, p * n - i)); seg.style.strokeDasharray = `${local} 1`; });
    const i = Math.min(n - 1, Math.floor(p * n)), local = p * n - i;
    try {
      const seg = segs[i], len = seg.getTotalLength(), pt = seg.getPointAtLength(local * len);
      ship.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    } catch { ship.setAttribute('transform', 'translate(-100 -100)'); }
  };
  if (!animate || from === to) { set(to); return; }
  const start = performance.now(), dur = 1100;
  const step = now => {
    const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 3);
    set(from + (to - from) * e);
    if (t < 1) requestAnimationFrame(step);
  };
  set(from); requestAnimationFrame(step);
}

/* ---------- Лавка експедиції ---------- */
function drawShopBanner() {
  return `<svg class="scene-banner shop-banner" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="360" height="140" class="art-sky2-fill"/>
    <path class="art-sea" d="M0 104h360v36H0Z"/><path class="art-wave" d="M20 118q8-5 16 0t16 0M250 124q8-5 16 0t16 0" fill="none" stroke-width="2.5" stroke-linecap="round"/>
    <path class="art-wood" d="M70 40v74M290 40v74" stroke-width="7"/>
    <path class="art-awning-a" d="M56 30h248l10 26H46Z"/>
    <path class="art-awning-b" d="M46 56q12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 24 0 12 12 28 0Z"/>
    <path class="art-awning-b" d="M90 30h32l-4 26h-32ZM154 30h32l-2 26h-32ZM218 30h32l2 26h-32ZM282 30h22l10 26h-26Z"/>
    <path class="art-counter" d="M60 92h240v22H60Z"/><path class="art-counter-top" d="M54 86h252v8H54Z"/>
    <g class="art-chest" transform="translate(118 72)"><rect x="-20" y="0" width="40" height="16" rx="2"/><path d="M-20 0q0-12 20-12t20 12Z"/><rect x="-4" y="-2" width="8" height="8" rx="1" class="art-brass"/></g>
    <g class="art-coins"><ellipse cx="160" cy="84" rx="8" ry="3.5"/><ellipse cx="166" cy="80" rx="8" ry="3.5"/><ellipse cx="158" cy="77" rx="8" ry="3.5"/></g>
    <g class="art-scroll" transform="translate(212 76)"><rect x="-18" y="-4" width="36" height="12" rx="6"/><path d="M-12 2h24" stroke-width="1.5"/></g>
    <g class="art-hanging"><path d="M100 56v12M260 56v12" stroke-width="1.6"/><g transform="translate(100 74)"><circle class="art-lamp-glow" r="13"/><rect x="-5" y="-6" width="10" height="13" rx="2" class="art-brass"/></g><g transform="translate(260 74)"><circle class="art-lamp-glow" r="13"/><rect x="-5" y="-6" width="10" height="13" rx="2" class="art-brass"/></g></g>
    <path class="art-flag" d="M180 30V8l18 6-18 6"/><path class="art-wood" d="M180 30V6" stroke-width="2.5"/>
  </svg>`;
}

/* ---------- Журнал: порожня сторінка ---------- */
function drawJournalArt() {
  return `<svg class="journal-art" viewBox="0 0 160 110" aria-hidden="true">
    <path class="art-page" d="M80 22Q50 8 14 16v78q36-8 66 8Z"/><path class="art-page" d="M80 22q30-14 66-6v78q-36-8-66 8Z"/>
    <path class="art-line" d="M26 34q24-4 44 4M26 48q24-4 44 4M26 62q24-4 44 4M92 38q20-8 42-4M92 52q20-8 42-4" fill="none" stroke-width="2" stroke-linecap="round"/>
    <g transform="translate(112 74)" class="art-rose-carve"><circle r="12"/><path d="M0 -11 3 0 0 11 -3 0ZM-11 0 0 -3 11 0 0 3Z"/></g>
    <path class="art-quill" d="M120 6q28 4 30 22-14-2-30-22Zm2 3 18 38" fill="none" stroke-width="2"/>
  </svg>`;
}

/* ---------- Святкова реакція ---------- */
function drawCelebrationArt(kind) {
  const center = kind === 'item' ? `<use href="#i-gift" x="-22" y="-22" width="44" height="44" class="celebrate-icon"/>`
    : kind === 'family' ? `<use href="#i-tree" x="-22" y="-22" width="44" height="44" class="celebrate-icon"/>`
    : `<use href="#i-level" x="-22" y="-22" width="44" height="44" class="celebrate-icon"/>`;
  const rays = Array.from({ length: 12 }, (_, i) => `<path d="M0 -38 4 -62 -4 -62Z" transform="rotate(${i * 30})"/>`).join('');
  return `<svg class="celebrate-art" viewBox="-80 -80 160 160" aria-hidden="true"><g class="celebrate-rays">${rays}</g><circle r="36" class="celebrate-disc"/>${center}<g class="celebrate-stars"><path d="m-58 -40 3 7 7 1-5 4 1 7-6-3-6 3 1-7-5-4 7-1Z"/><path d="m54 30 2.4 5 5.6.8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.6-.8Z"/><circle cx="50" cy="-50" r="3"/><circle cx="-52" cy="44" r="2.6"/></g></svg>`;
}

document.body.insertAdjacentHTML('afterbegin', ICON_SPRITE);
