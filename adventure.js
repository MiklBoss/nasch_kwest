'use strict';
let names, gear, rewardNames, gearSlotNames, greetings, monthsShort, weekdayShort, kindMeta;
registerGameLabels(() => {
  names = { a: gameText('Ангеліна'), s: gameText('Світлана'), m: gameText('Мама'), p: gameText('Тато') };
  gear = { coat: [['base',gameText('Морський'),1],['mint',gameText('М’ятний'),2],['rose',gameText('Кораловий'),3]], tool: [['none',gameText('Без предмета'),1],['staff',gameText('Посох'),2],['lantern',gameText('Ліхтар'),3]], badge: [['none',gameText('Без прикраси'),1],['star',gameText('Зірка'),2],['crown',gameText('Корона'),3]] };
  rewardNames = { a:[gameText('Кіно на вибір'),gameText('Спа-вечір'),gameText('Шопінг на 20€'),gameText('Поїздка на вибір')], s:[gameText('Кіно на вибір'),gameText('Нове LEGO'),gameText('Шопінг на 20€'),gameText('Поїздка на вибір')], m:[gameText('Спа-вечір'),gameText('Вечеря в ресторані'),gameText('Нова спальня'),gameText('Поїздка разом')], p:[gameText('День рибалки'),gameText('Вечір для себе'),gameText('Нова спальня'),gameText('Рибальська поїздка')] };
  gearSlotNames = {coat:gameText('Колір одягу'), tool:gameText('Предмет героя'), badge:gameText('Знак героя')};
  greetings = {scout:gameText('Пригоди чекають!'),mage:gameText('Час творити дива!'),builder:gameText('Маю чудову ідею!'),keeper:gameText('Разом усе під силу!')};
  monthsShort = [gameText('січ'),gameText('лют'),gameText('бер'),gameText('квіт'),gameText('трав'),gameText('черв'),gameText('лип'),gameText('серп'),gameText('вер'),gameText('жовт'),gameText('лист'),gameText('груд')];
  weekdayShort = [gameText('Пн'),gameText('Вт'),gameText('Ср'),gameText('Чт'),gameText('Пт'),gameText('Сб'),gameText('Нд')];
  kindMeta = {
    routine: {icon:'anchor', label:gameText('Щоденна справа'), cls:'kind-daily'},
    adventure: {icon:'sail', label:gameText('Додаткова пригода'), cls:'kind-extra'},
    goal: {icon:'flag', label:gameText('Велика ціль'), cls:'kind-goal'}
  };
});
const heroes = {
  get scout() { return char === 'p' ? gameText('Мандрівник') : gameText('Мандрівниця'); },
  get mage() { return char === 'p' ? gameText('Чарівник') : gameText('Чарівниця'); },
  get builder() { return char === 'p' ? gameText('Винахідник') : gameText('Винахідниця'); },
  get keeper() { return char === 'p' ? gameText('Вартовий') : gameText('Вартова'); }
};

const storagePrefix = window.familyQuestDemo ? 'fq-demo-' : 'fq-';
const purchaseLink = new URLSearchParams(location.search);
let requestedPurchase = purchaseLink.get('purchase');
let data, char = localStorage.getItem(storagePrefix+'profile') || 'a', view = purchaseLink.get('view')==='shop' ? 'shop' : 'today', period = 'week', busy = false, fresh = false;
let confirmedData, stateEpoch = 0, questSending = false, syncInFlight = null;
let questQueue = [];
try { questQueue = JSON.parse(sessionStorage.getItem(storagePrefix+'quest-outbox') || '[]').map(q => ({...q, status:'uncertain'})); } catch {}
if (!names[char]) char = 'a';
const tokens = JSON.parse(sessionStorage.getItem(storagePrefix+'tokens') || '{}');
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayDate = day => new Date(day + 'T12:00:00Z');
const dayKey = date => date.toISOString().slice(0,10);
function shift(day, n) { const date = dayDate(day); date.setUTCDate(date.getUTCDate() + n); return dayKey(date); }
function startWeek(day) { const date = dayDate(day); return shift(day, -((date.getUTCDay() + 6) % 7)); }
function ranges(today, selected) {
  if (selected === 'week') { const start = startWeek(today); return { start, previous: shift(start,-7), previousEnd: shift(start,-1), completedStart: shift(start,-7), earlierStart: shift(start,-14), earlierEnd: shift(start,-8) }; }
  const start = today.slice(0,7) + '-01';
  const previousEnd = shift(start,-1), previous = previousEnd.slice(0,7) + '-01';
  const earlierEnd = shift(previous,-1);
  return { start, previous, previousEnd, completedStart: previous, earlierStart: earlierEnd.slice(0,7) + '-01', earlierEnd };
}
function stats(events) { return { days:new Set(events.map(e=>e.day)).size, count:events.length, xp:events.reduce((sum,e)=>sum+e.xp,0) }; }
function questsFor(c) { return data.events.filter(e=>e.char===c && e.kind==='quest'); }
function nextText(d) {
  const next = d.level*(d.level+1)*50;
  return `${gameText("До рівня")} ${d.level+1}: ${Math.max(0,next-d.xp)} XP`;
}

// ---------- Стан інтерфейсу (лише вигляд; не надсилається на сервер) ----------
const coatColors = {base:'#2f5f8a', mint:'#4f9f86', rose:'#c96a78'};

const gearIcons = {none:'x', staff:'spark', lantern:'lantern', star:'star', crown:'level'};

let pendingAction = null, shopNotice = null, trial = null, wardrobeTab = 'cloak';
const justDone = new Map(), lastShown = {};
const celebrations = [];
let roleHint = '';
const reducedMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const germanGameDate = new Intl.DateTimeFormat('de-DE', { day:'numeric', month:'short', timeZone:'UTC' });
const fmtDay = day => { const d = dayDate(day); if (gameLanguage === 'de') return germanGameDate.format(d); return `${d.getUTCDate()} ${monthsShort[d.getUTCMonth()]}`; };
const female = c => c !== 'p';
const plural = (n, one, few, many) => { if (gameLanguage === 'de') return n === 1 ? one : many; const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
const steps = n => `${n} ${plural(n,gameText('крок'),gameText('кроки'),gameText('кроків'))}`;
const coinsWord = n => plural(n,gameText('монета'),gameText('монети'),gameText('монет'));
const isPending = (action, key, field) => pendingAction && pendingAction.char === char && pendingAction.action === action && (key === undefined || pendingAction.key === String(key)) && (field === undefined || pendingAction.field === field);
const xpForLevel = level => level * (level - 1) * 50;

function profilePortrait(profile) {
  return `<img class="profile-portrait portrait-${profile}" src="portraits/${profile}.webp" width="200" height="200" alt="" data-optional>`;
}
function currentRole(d) {
  return isPending('profile', undefined, 'hero') ? pendingAction.key : (Object.hasOwn(heroes, d.hero) ? d.hero : 'scout');
}
function currentCoat(d) { return isPending('profile', undefined, 'coat') ? pendingAction.key : d.coat; }
function outfitFor(c, withTrial) {
  const state = wardrobeLoad(c), equipped = {...state.equipped};
  if (withTrial && trial && trial.char === c) equipped[trial.slot] = trial.id;
  return { state, equipped };
}
function heroStage(d, withTrial) {
  const role = currentRole(d), { equipped } = outfitFor(char, withTrial);
  const label = `${names[char]} — ${heroes[role]}`;
  return `<button class="hero-stage" type="button" data-greet title="${gameText("Привітатися з героєм")}" aria-label="${gameText("Привітатися з героєм:")} ${esc(label)}">${drawHeroBackdrop(role)}${heroFigureHTML({profile:char, role, equipped, d:{...d, hero:role}, coat:currentCoat(d), label:esc(label), fallback:`heroes/${char}.webp`})}<span class="hero-reaction" aria-hidden="true">${gameText("Дай п’ять!")}</span></button>`;
}
function levelTrack(d) {
  const floor = xpForLevel(d.level), next = d.level*(d.level+1)*50, width = Math.max(0, Math.min(100, (d.xp-floor)/(next-floor)*100));
  return `<div class="level-track"><div class="track-label"><span class="num">${d.xp-floor} ${gameText("з")} ${next-floor} XP</span><span class="num">${nextText(d)}</span></div><div class="track" role="progressbar" aria-label="${gameText("Шлях до рівня")} ${d.level+1}" aria-valuemin="${floor}" aria-valuemax="${next}" aria-valuenow="${d.xp}"><span data-anim="track:${char}" data-to="${width.toFixed(1)}" style="width:${width.toFixed(1)}%"></span></div></div>`;
}
function levelValue(level) {
  const number = '<strong>' + level + '</strong>';
  const label = gameText('рівень');
  return gameLanguage === 'de' ? label + ' ' + number : number + ' ' + label;
}
function statChips(d) {
  return `<ul class="stat-chips"><li class="stat-level">${icon('level')}${levelValue(d.level)}</li><li class="stat-xp">${icon('spark')}<strong>${d.xp}</strong> XP</li><li class="stat-coins">${icon('coin')}<strong>${d.coins}</strong> ${coinsWord(d.coins)}</li></ul>`;
}
function intro(d) {
  const role = currentRole(d);
  const title = (((data.cosmetics[char]||{}).title||[]).find(t=>t.id===d.title)||{}).name;
  return `<section class="panel intro role-${role}"><div class="hero-summary"><p class="eyebrow">${icon('compass')}${esc(heroes[role])}</p><h1>${esc(names[char])}</h1>${title?`<p class="title-line">${esc(gameContentText(title))}</p>`:''}<p class="hero-greeting">${greetings[role]||greetings.scout}</p>${statChips(d)}</div>${heroStage(d,false)}${levelTrack(d)}</section>`;
}

/* ---------- Справи ---------- */
const kindOf = q => q.group==='goal' ? 'goal' : q.group==='daily' ? 'routine' : 'adventure';

const kindChip = kind => `<span class="kind ${kindMeta[kind].cls}">${icon(kindMeta[kind].icon)}${kindMeta[kind].label}</span>`;
function questState(q, d) {
  const queued = questQueue.find(e => e.char===char && e.key===q.id);
  if (queued) return queued.status==='uncertain' ? 'uncertain' : 'pending';
  return d.done.includes(q.id) ? 'done' : 'open';
}
function rewardText(q) { return q.group==='goal' ? `${gameText("За досягнення:")} +${q.xp} XP · +${q.xp} ${coinsWord(q.xp)}` : `+${q.xp} XP · +${q.xp} ${coinsWord(q.xp)}`; }
function questRow(q, d) {
  const kind = kindOf(q), state = questState(q, d), jd = justDone.get(char+':'+q.id);
  const small = state==='done' ? (q.group==='goal' ? gameText('Ціль досягнута') : gameText('Виконано сьогодні'))
    : state==='pending' ? `${icon('hourglass')}${gameText("Зберігається…")}`
    : state==='uncertain' ? `${icon('retry')}${gameText("Збереження не підтверджене. Натисни «Повторити збереження».")}`
    : `${icon('spark')}${rewardText(q)}`;
  const label = state==='done' ? `${icon('check')}${gameText("Виконано")}` : state==='pending' ? `${icon('hourglass')}${gameText("Зберігається…")}` : state==='uncertain' ? `${icon('retry')}${gameText("Не підтверджено")}` : `${icon(q.group==='goal'?'flag':'check')}${q.group==='goal'?gameText('Відмітити'):gameText('Виконати')}`;
  const disabled = state!=='open' || busy || !fresh;
  const fresh2 = jd && Date.now()-jd.at < 4000;
  return `<article class="quest ${state} ${q.group==='goal'?'big-goal':''} ${fresh2?'just-done':''}">
    <span class="quest-emblem" aria-hidden="true">${icon(kindMeta[kind].icon)}</span>
    <div class="body"><h3>${esc(gameContentText(q.name))}</h3><small>${small}</small>${state==='done'&&q.group==='goal'?gameText('<p class="goal-congratulation">Чудова робота! Це досягнення залишиться у твоїй історії.</p>'):''}</div>
    <button class="quest-btn" type="button" data-action="quest" data-key="${esc(q.id)}" aria-label="${state==='done'?gameText('Виконано'):state==='open'?gameText('Виконати'):gameText('Зберігається')}: ${esc(gameContentText(q.name))}" ${disabled?'disabled':''}>${label}</button>
    ${fresh2?`<span class="reward-pop" aria-hidden="true">+${jd.xp} XP · +${jd.coins} ${coinsWord(jd.coins)}</span>`:''}
  </article>`;
}
function questList(list, d, kind) {
  return `<div class="quest-list" data-kind="${kind}" ${list.length>3?'data-fold':''}>${list.map(q=>questRow(q,d)).join('')}</div>`;
}
function nextQuest(d) {
  const active = questQueue.find(e => e.char===char);
  if (active) return d.quests.find(q => q.id===active.key) || null;
  return d.quests.filter(q=>q.group==='daily').find(q=>!d.done.includes(q.id))
    || d.quests.filter(q=>q.group==='extra').find(q=>!d.done.includes(q.id)) || null;
}
function nextStepCard(d) {
  const q = nextQuest(d);
  const recent = [...justDone.entries()].filter(([k,v])=>k.startsWith(char+':') && Date.now()-v.at<4000).pop();
  const confirmed = recent ? `<p class="reward" role="status">${icon('check')} ${gameText("Зараховано:")} +${recent[1].xp} XP · +${recent[1].coins} ${coinsWord(recent[1].coins)}${recent[1].family?gameText(' · +1 сімейний крок'):''}</p>` : '';
  if (!q) {
    const goal = d.quests.find(x=>x.group==='goal' && !d.done.includes(x.id));
    return `<section class="panel next-step all-done"><span class="step-emblem">${icon('check')}</span><div><p class="eyebrow">${icon('compass')}${gameText("Наступний крок")}</p><h2>${gameText("Усі справи на сьогодні виконано!")}</h2></div><div class="step-meta">${confirmed||`<span class="muted">${gameText("Відпочинь або повертайся завтра.")}${goal?gameText(' Велика ціль чекає, коли будеш готов')+(female(char)?gameText('а'):gameText('ий'))+'.':''}</span>`}</div></section>`;
  }
  const kind = kindOf(q), state = questState(q, d);
  const btn = state==='open'
    ? `<button class="primary" type="button" data-action="quest" data-key="${esc(q.id)}" aria-label="${gameText("Виконати:")} ${esc(gameContentText(q.name))}" ${busy||!fresh?'disabled':''}>${icon('check')}${gameText("Виконати")} · +${q.xp} XP</button>`
    : state==='pending' ? `<button class="primary" type="button" disabled>${icon('hourglass')}${gameText("Зберігається…")}</button>`
    : `<button class="primary" type="button" disabled>${icon('retry')}${gameText("Не підтверджено")}</button>`;
  return `<section class="panel next-step"><span class="step-emblem">${icon(kindMeta[kind].icon)}</span><div><p class="eyebrow">${icon('compass')}${gameText("Наступний крок")}</p><h2>${esc(gameContentText(q.name))}</h2></div><div class="step-meta">${kindChip(kind)}<span class="reward">${rewardText(q)}</span></div>${confirmed?`<div class="step-actions" style="margin-top:0">${confirmed}</div>`:''}<div class="step-actions">${btn}</div>${state==='uncertain'?gameText('<p class="muted" style="grid-column:1/-1;margin:6px 0 0">Сервер ще не підтвердив запис. Його можна безпечно повторити кнопкою «Повторити збереження» вгорі.</p>'):''}</section>`;
}

/* ---------- Сімейна мета ---------- */
function familyState() {
  const goals = data.familyGoals || [];
  const goal = goals.find(g=>g.status==='active' && g.start<=data.today) || goals.find(g=>g.status==='achieved');
  if (!goal) return null;
  const events = data.events.filter(e=>e.kind==='quest' && e.details.familyGoal===goal.id);
  const contribution = c => events.filter(e=>e.char===c).reduce((sum,e)=>sum+(Number(e.details.familySteps)||0),0);
  const total = Object.keys(names).reduce((sum,c)=>sum+contribution(c),0), remaining = Math.max(0, goal.target-total);
  const achieved = goal.status==='achieved' || remaining===0;
  const pct = Math.min(1, total/goal.target);
  const reachedCount = ROUTE_STAGES.filter(s => total >= stageSteps(s, goal.target)).length;
  const today = c => events.filter(e=>e.char===c && e.day===data.today).reduce((sum,e)=>sum+(Number(e.details.familySteps)||0),0);
  return {goal, total, remaining, achieved, pct, reachedCount, contribution, today};
}
function routeCard() {
  const f = familyState();
  if (!f) return `<section class="panel route-card"><p class="eyebrow">${icon('family')}${gameText("Наша спільна мрія")}</p><h2>${gameText("Нова мрія ще не обрана")}</h2><p class="muted">${gameText("Оберімо наступну пригоду разом. Батьки додадуть її до гри.")}</p></section>`;
  const mine = f.today(char);
  return `<section class="panel route-card"><div class="route-head"><div><p class="eyebrow">${icon('family')}${gameText("Наша спільна мрія")}</p><h2>${esc(gameContentText(f.goal.name))}</h2></div><button type="button" class="open-map" data-goto="family">${icon('family')}${gameText("Карта")}</button></div>
    ${drawRouteStrip({reachedCount:f.reachedCount, label:`${gameText("Маршрут родини:")} ${f.total} ${gameText("з")} ${f.goal.target} ${gameText("кроків")}`}).replace('<svg ', `<svg data-anim="route" data-to="${f.pct.toFixed(4)}" `)}
    <p class="route-numbers num"><strong>${f.total}</strong> ${gameText("з")} ${f.goal.target} ${gameText("кроків")} · ${f.achieved?gameText('Ми дійшли!'):`${gameText("залишилось")} ${f.remaining}`}</p>
    <p class="my-steps"><span>${gameText("Твої сімейні кроки сьогодні:")} <strong>${Math.min(mine,3)} ${gameText("з 3")}</strong></span><span>${gameText("Монети залишаються у тебе")}</span></p></section>`;
}

function render() {
  const focusKey = focusSignature(document.activeElement);
  document.querySelectorAll('nav button').forEach(b=> { if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current'); });
  if(!data){$('main').innerHTML=gameText('<p class="empty">Пригода з’явиться після підключення.</p>');return;}
  if(view!=='hero' && trial) trial=null;
  const d=data.chars[char]; let html='';
  if(view==='today') html=renderToday(d);
  else if(view==='hero') html=renderHero(d);
  else if(view==='history') html=renderHistory(d);
  else if(view==='family') html=renderFamily(d);
  else if(view==='help') html=renderHelp();
  else html=renderShop(d);
  $('main').innerHTML=html;
  $('main').dataset.view=view;
  if (view === 'shop' && requestedPurchase) {
    const row = document.getElementById('purchase-' + requestedPurchase);
    requestedPurchase = null;
    requestAnimationFrame(()=>(row || $('family-purchases'))?.scrollIntoView());
  }
  if(busy||!fresh)$('main').querySelectorAll('[data-action]').forEach(b=>b.disabled=true);
  if(questQueue.length)$('main').querySelectorAll('[data-action]:not([data-action="quest"])').forEach(b=>b.disabled=true);
  foldLists();
  hydrateFigures($('main'), render);
  animateProgress();
  restoreFocus(focusKey);
}

function renderToday(d) {
  const daily=d.quests.filter(q=>q.group==='daily'), extra=d.quests.filter(q=>q.group==='extra'), goals=d.quests.filter(q=>q.group==='goal');
  let html=`<div class="today-grid"><div class="stack">${intro(d)}</div><div class="stack">${nextStepCard(d)}${routeCard()}</div></div>`;
  html+=`<div class="section-head">${icon('anchor')}<div><h2>${gameText("Щоденні справи")}</h2><p>${gameText("Звичні справи дня. Перші три справи за день дають сімейний крок.")}</p></div></div>${questList(daily,d,'routine')}`;
  if(extra.length)html+=`<div class="section-head">${icon('sail')}<div><h2>${gameText("Додаткові пригоди")}</h2><p>${gameText("Обирай, що до душі. Більше досвіду.")}</p></div></div>${questList(extra,d,'adventure')}`;
  if(goals.length)html+=`<div class="section-head">${icon('flag')}<div><h2>${gameText("Моя велика ціль")}</h2><p>${gameText("Відмічається один раз, з підтвердженням.")}</p></div></div>${questList(goals,d,'goal')}`;
  return html;
}

/* ---------- Герой і гардероб ---------- */
function outfitRows(d, role, equipped) {
  const coat = currentCoat(d);
  const coatName = (gear.coat.find(([id])=>id===coat)||[])[1]||'—';
  const rows = [
    ['hero', gameText('Образ'), esc(heroes[role])],
    ['cloak', gameText('Колір одягу'), `<span class="swatch" style="background:${coatColors[coat]||coatColors.base}"></span>${esc(coatName)}`]
  ];
  WARDROBE_SLOTS.forEach(slot => {
    const id = equipped[slot.id], item = wardrobeItem(id), isTrial = trial && trial.char===char && trial.slot===slot.id;
    const fits = item && itemFitsFigure(item, role, heroFitNow(`heroes/${char}-${role}.webp`));
    rows.push([slot.icon, slot.name, item ? (fits ? `<span class="${isTrial?'trial':''}">${esc(item.name)}${isTrial?gameText(' · приміряєш'):''}</span>` : `<span class="none">${esc(item.name)} ${gameText("не підходить до цієї пози")}</span>`) : gameText('<span class="slot-value none">Вільно</span>')]);
  });
  const tool = (gear.tool.find(([id])=>id===d.tool)||[])[1], badge = (gear.badge.find(([id])=>id===d.badge)||[])[1];
  const title = (((data.cosmetics[char]||{}).title||[]).find(t=>t.id===d.title)||{}).name;
  rows.push(['lantern', gameText('Предмет героя'), d.tool==='none'||!tool ? gameText('<span class="slot-value none">Без предмета</span>') : esc(tool) + (equipped.hand ? gameText(' <small>(у руці зараз річ з гардероба)</small>') : !itemFitsFigure({slot:'hand'}, role, heroFitNow(`heroes/${char}-${role}.webp`)) ? gameText(' <small>(у цій позі руки зайняті)</small>') : '')]);
  rows.push(['star', gameText('Знак героя'), d.badge==='none'||!badge ? gameText('<span class="slot-value none">Без прикраси</span>') : esc(badge)]);
  rows.push(['level', gameText('Титул'), title ? esc(gameContentText(title)) : gameText('<span class="slot-value none">Без титулу</span>')]);
  return `<ul class="outfit-list">${rows.map(([ic, name, value])=>`<li>${icon(ic==='hero'?'hero':ic)}<div><span class="slot-name">${name}</span><span class="slot-value">${value}</span></div></li>`).join('')}</ul>`;
}
function trialBar(d, role) {
  if (!trial || trial.char!==char) return '';
  const item = wardrobeItem(trial.id), state = wardrobeLoad(char), unlocked = itemUnlocked(item, d.xp, state);
  return `<div class="trial-bar" role="status"><p>${gameText("Приміряєш:")} ${esc(item.name)}${unlocked?'':` · ${icon('lock')} ${gameText("ще")} ${item.xp-d.xp} XP`}</p>
    <div class="trial-actions">${unlocked?`<button type="button" class="primary" data-wardrobe="wear" data-item="${item.id}">${icon('check')}${gameText("Одягнути")}</button>`:`<button type="button" disabled>${icon('lock')}${gameText("Відкриється з")} ${item.xp} XP</button>`}<button type="button" data-wardrobe="cancel">${gameText("Скасувати примірку")}</button></div></div>`;
}
function wardrobeCards(d, role) {
  const state = wardrobeLoad(char);
  const tabs = WARDROBE_SLOTS.map(slot=>`<button type="button" data-wardrobe="tab" data-slot="${slot.id}" aria-pressed="${wardrobeTab===slot.id}">${icon(slot.icon)}<span>${slot.name}${state.equipped[slot.id]?gameText('<span class="slot-dot" title="Є надягнута річ"></span>'):''}</span></button>`).join('');
  const items = WARDROBE_ITEMS.filter(item=>item.slot===wardrobeTab).map(item=>{
    const unlocked = itemUnlocked(item, d.xp, state), fits = itemFitsFigure(item, role, heroFitNow(`heroes/${char}-${role}.webp`));
    const worn = state.equipped[item.slot]===item.id, trying = trial && trial.char===char && trial.id===item.id;
    const status = !fits ? `<span class="item-state no">${icon('x')}${gameText("Не підходить до пози")} ${ROLE_POSES[role]}</span>`
      : worn ? `<span class="item-state ok">${icon('check')}${gameText("Надягнуто")}</span>`
      : !unlocked ? `<span class="item-state lock">${icon('lock')}${gameText("Ще")} ${item.xp-d.xp} XP · ${gameText("відкриється з")} ${item.xp} XP</span>`
      : `<span class="item-state ok">${icon('check')}${item.xp?`${gameText("Відкрито за")} ${item.xp} XP`:gameText('Стартова річ')}</span>`;
    return `<article class="ward-item ${worn?'worn':''} ${trying?'trying':''} ${unlocked?'':'locked'}">${wardrobeThumb(item)}<h3>${esc(item.name)}${item.rare?gameText('<span class="rare">рідкісна</span>'):''}</h3>${status}<p class="item-note">${esc(item.note)}</p>
      <div class="item-actions"><button type="button" data-wardrobe="try" data-item="${item.id}" ${!fits||trying?'disabled':''}>${trying?gameText('Приміряєш'):gameText('Приміряти')}</button><button type="button" class="${unlocked&&fits&&!worn?'primary':''}" data-wardrobe="wear" data-item="${item.id}" ${!unlocked||!fits||worn?'disabled':''}>${worn?gameText('Надягнуто'):unlocked?gameText('Одягнути'):`${icon('lock')}${gameText("Одягнути")}`}</button></div></article>`;
  }).join('');
  const wornId = state.equipped[wardrobeTab], slotName = WARDROBE_SLOTS.find(s=>s.id===wardrobeTab).name;
  return `<div class="slot-tabs" role="group" aria-label="${gameText("Слоти гардероба")}">${tabs}</div><div class="wardrobe-items">${items}</div><button type="button" class="slot-off" data-wardrobe="off" data-slot="${wardrobeTab}" ${wornId?'':'disabled'}>${icon('x')}${gameText("Зняти:")} ${slotName.toLowerCase()}</button>`;
}
function optionButton(field, id, name, level, d, extra='') {
  const locked = d.level < level, pressed = (field==='coat'?currentCoat(d):field==='hero'?currentRole(d):d[field])===id, saving = isPending('profile', id, field);
  const state = saving ? `${icon('hourglass')}${gameText("Зберігається…")}` : locked ? `${icon('lock')}${gameText("Рівень")} ${level}` : pressed ? `${icon('check')}${gameText("Обрано")}` : gameText('Відкрито');
  return `<button type="button" class="choice ${locked?'locked':''}" data-action="profile" data-field="${field}" data-key="${esc(id)}" aria-pressed="${pressed}" ${locked?'disabled':''}>${extra}<span>${esc(name)}</span><span class="state">${state}</span></button>`;
}
function renderHero(d) {
  const role = currentRole(d), { equipped } = outfitFor(char, true);
  let html = `<div class="page-title"><div><p class="eyebrow">${icon('hero')}${gameText("Примірочна експедиції")}</p><h1>${gameText("Герой")}</h1><p>${gameText("Приміряй речі й збирай власний образ. Одяг змінює лише вигляд.")}</p></div></div>`;
  html += `<div class="dressing"><section class="panel dressing-stage" aria-label="${gameText("Герой у повний зріст")}"><div class="stage-caption"><span class="kind kind-daily">${icon('hero')}${esc(heroes[role])}</span>${trial&&trial.char===char?`<span class="kind kind-goal">${icon('cloak')}${gameText("Примірка")}</span>`:''}</div>${heroStage(d,true)}${trialBar(d, role)}</section>
    <section class="panel"><h2>${gameText("Що надягнуто")}</h2>${outfitRows(d, role, equipped)}</section></div>`;
  html += `<div class="section-head">${icon('hero')}<div><h2>${gameText("Образ")}</h2><p>${gameText("Чотири ролі. Сумісні речі гардероба лишаються на героєві.")}</p></div></div><div class="choice-grid roles">${Object.entries(heroes).map(([id,name])=>{
    const pressed = role===id, saving = isPending('profile', id, 'hero');
    return `<button type="button" class="choice role-card" data-action="profile" data-field="hero" data-key="${id}" aria-pressed="${pressed}"><span class="role-thumb"><img src="heroes/${char}-${id}.webp" width="440" height="627" alt="" loading="lazy"></span><span class="role-name">${name}</span><span class="state">${saving?`${icon('hourglass')}${gameText("Зберігається…")}`:pressed?`${icon('check')}${gameText("Обрано")}`:gameText('Обрати')}</span>${pressed?`<span class="check-badge" aria-hidden="true">${icon('check')}</span>`:''}</button>`;
  }).join('')}</div>`;
  html += `<div class="section-head">${icon('cloak')}<div><h2>${gameText("Гардероб")}</h2><p>«${gameText("Приміряти» показує річ одразу. «Одягнути» зберігає комплект на цьому пристрої.")}</p></div></div>${wardrobeCards(d, role)}`;
  html += `<div class="section-head">${icon('spark')}<div><h2>${gameText("Спорядження героя")}</h2><p>${gameText("Зберігається в родині разом із профілем.")}</p></div></div><div class="server-gear">`;
  Object.entries(gear).forEach(([field,items])=>{
    html += `<h3 style="margin:12px 0 8px">${gearSlotNames[field]}</h3><div class="options">${items.map(([id,name,level])=>optionButton(field,id,name,level,d, field==='coat'?`<span class="swatch" style="background:${coatColors[id]}"></span>`:icon(gearIcons[id]||'spark'))).join('')}</div>`;
    if(field==='tool')html+=`<p class="gear-note">${gameText("Видно в руці героя, якщо слот гардероба «У руці» вільний і поза дозволяє.")}</p>`;
  });
  const titles=(data.cosmetics[char]||{}).title||[];
  if(titles.length) html+=`<h3 style="margin:16px 0 8px">${gameText("Титул")}</h3><div class="options">${titles.map(t=>optionButton('title',t.id,gameContentText(t.name),t.requiredLevel,d,icon('level'))).join('')}</div>`;
  html += `</div>`;
  return html;
}

/* ---------- Мій шлях ---------- */
function achievements() {
  const completed=questsFor(char).filter(e=>e.key==='goal'||e.key.startsWith('goal:'));
  if(!completed.length)return '';
  return `<section class="achievements" aria-label="${gameText("Мої досягнення")}"><h2>${gameText("Мої досягнення")}</h2>${completed.slice().reverse().map(e=>`<article class="achievement ${e.pending?'pending':''}"><span class="medal" aria-hidden="true">${icon('star')}</span><div><h3>${esc(gameContentText(e.details.name))}</h3><p>${e.pending?gameText('Зберігаємо досягнення…'):`${gameText("Ти це")} ${char==='p'?gameText('зробив'):gameText('зробила')}! · ${fmtDay(e.day)}`}</p></div></article>`).join('')}</section>`;
}
function renderHistory(d) {
  const r=ranges(data.today,period), events=questsFor(char), current=events.filter(e=>e.day>=r.start&&e.day<=data.today), completed=events.filter(e=>e.day>=r.completedStart&&e.day<=r.previousEnd), earlier=events.filter(e=>e.day>=r.earlierStart&&e.day<=r.earlierEnd), s=stats(current), a=stats(completed), b=stats(earlier);
  const enough=d.started<=r.earlierStart;
  const end = period==='week' ? shift(r.start,6) : shift(shift(r.start.slice(0,7)+'-28',4).slice(0,7)+'-01',-1);
  const perDay = {}; current.forEach(e=>perDay[e.day]=(perDay[e.day]||0)+1);
  const max = Math.max(1, ...Object.values(perDay));
  let cols='', labels='', i=0;
  for(let date=r.start; date<=end; date=shift(date,1), i++){
    const n=perDay[date]||0, future=date>data.today;
    cols+=`<div class="col ${n?'':'zero'} ${date===data.today?'today':''}" ${future?'style="opacity:.35"':''} role="img" aria-label="${fmtDay(date)}: ${future?gameText('ще попереду'):n+' '+plural(n,gameText('справа'),gameText('справи'),gameText('справ'))}"><div class="bar" style="height:${future?0:Math.max(3,n/max*118)}px"></div></div>`;
    const day=dayDate(date).getUTCDate();
    labels+=`<span>${period==='week'?weekdayShort[i]:(day===1||day%5===0?day:'')}</span>`;
  }
  const firstDay = d.started===data.today, none=!events.length;
  const state = firstDay&&none ? `<div class="notice">${icon('compass')}<p><strong>${gameText("Перший день експедиції!")}</strong> ${gameText("Виконай першу справу на «Сьогодні», і тут з’явиться перша відмітка.")}</p></div>`
    : none ? `<div class="empty">${drawJournalArt()}<p><strong>${gameText("Журнал поки порожній.")}</strong></p><p>${gameText("Кожна виконана справа ставить у ньому відмітку. Почни з «Наступного кроку» на «Сьогодні».")}</p></div>`
    : s.count<3 ? `<div class="notice">${icon('journal')}<p>${gameLanguage === "de" ? "Für diesen Zeitraum gibt es erst wenige Einträge." : gameText("Поки мало записів за цей") + " " + (period === "week" ? gameText("тиждень") : gameText("місяць")) + "."} ${gameText("Ще кілька справ, і з’явиться візерунок твого шляху.")}</p></div>` : '';
  const compare = enough ? `${gameLanguage === "de" ? (period === "week" ? "Letzte abgeschlossene Woche" : "Letzter abgeschlossener Monat") : gameText("За останній завершений") + " " + (period === "week" ? gameText("тиждень") : gameText("місяць"))}: <strong>${a.days}</strong> ${plural(a.days,gameText('день'),gameText('дні'),gameText('днів'))} ${gameText("з пригодами. За попередній:")} <strong>${b.days}</strong>.` : gameText('Порівняння з’явиться після двох повних періодів спостереження.');
  const log = events.slice().sort((x,y)=>x.day<y.day?-1:x.day>y.day?1:0).slice(-12).reverse().map(e=>`<li><span class="stamp" aria-hidden="true">${icon('check')}</span><span class="what">${esc(gameContentText(e.details.name))}</span><span class="when">${fmtDay(e.day)}<strong>+${e.xp} XP</strong></span></li>`).join('');
  return `<div class="journal-head"><div><p class="eyebrow">${icon('journal')}${gameText("Журнал експедиції")}</p><h1>${gameText("Мій шлях")}</h1><p class="muted">${gameText("Відмітки про виконані справи. Історія з")} ${fmtDay(d.started)} ${d.started.slice(0,4)}.</p></div>${drawJournalArt()}</div>
  ${achievements()}
  <div class="segmented" role="group" aria-label="${gameText("Період")}"><button type="button" data-period="week" aria-pressed="${period==='week'}">${gameText("Тиждень")}</button><button type="button" data-period="month" aria-pressed="${period==='month'}">${gameText("Місяць")}</button></div>
  ${state}
  <div class="journal-columns"><div class="stack">
  <div class="tiles"><div class="tile"><strong>${s.days}</strong><span>${plural(s.days,gameText('день'),gameText('дні'),gameText('днів'))} ${gameText("з пригодами")}</span></div><div class="tile"><strong>${s.count}</strong><span>${plural(s.count,gameText('виконана справа'),gameText('виконані справи'),gameText('виконаних справ'))}</span></div><div class="tile"><strong>${s.xp}</strong><span>${gameText("нового досвіду")}, XP</span></div></div>
  <section class="panel chart-panel" style="margin-top:12px"><div class="chart" role="group" aria-label="${gameText("Виконання за днями")}">${cols}</div><div class="chart-labels" aria-hidden="true">${labels}</div><div class="chart-range"><span>${fmtDay(r.start)}</span><span>${gameText("сьогодні")}, ${fmtDay(data.today)}</span></div></section>
  <div class="notice" style="margin-top:12px">${icon('compass')}<p>${compare}</p></div></div>
  <section class="panel"><h2>${gameText("Останні відмітки")}</h2>${log?`<ul class="log">${log}</ul>`:gameText('<p class="muted">Тут буде твоя перша пригода.</p>')}<p class="muted" style="margin:10px 0 0">${gameText("Досвід до оновлення збережено.")}</p></section></div>`;
}

/* ---------- Родина ---------- */
function renderFamily(d) {
  const f = familyState();
  if (!f) return `<div class="page-title"><div><p class="eyebrow">${icon('family')}${gameText("Карта родини")}</p><h1>${gameText("Наша сімейна мрія")}</h1></div></div><div class="family-layout"><section class="panel map-panel">${drawRouteMap({pct:0, reachedCount:0, empty:true, label:gameText('Карта без обраної мрії')}).replace('<svg ', '<svg data-anim="route" data-to="0" ')}</section><section class="panel goal-panel"><h2>${gameText("Мрія ще не обрана")}</h2><p>${gameText("Оберімо наступну пригоду разом. Батьки додадуть її до гри, і на карті з’явиться маршрут.")}</p><p class="rule">${gameText("Поки мрії немає, справи все одно дають тобі")} XP ${gameText("і монети.")}</p></section></div>`;
  const map = drawRouteMap({pct:f.pct, reachedCount:f.reachedCount, achieved:f.achieved, label:`${gameText("Маршрут до мрії")} «${esc(gameContentText(f.goal.name))}»: ${f.total} ${gameText("з")} ${f.goal.target} ${gameText("кроків, відкрито етапів:")} ${f.reachedCount} ${gameText("з 5")}`}).replace('<svg ', `<svg data-anim="route" data-to="${f.pct.toFixed(4)}" `);
  const stages = ROUTE_STAGES.map((s,i)=>{const at=stageSteps(s,f.goal.target), ok=i<f.reachedCount;return `<li class="${ok?'reached':''}"><span class="stage-icon">${icon(s.icon)}</span><div><strong>${i+1}. ${s.name}</strong><small>${s.note}</small></div><span class="stage-state">${ok?`${icon('check')}${gameText("Відкрито")}`:`${icon('lock')}${gameLanguage === "de" ? "Ab Schritt " + at : gameText("з") + " " + at + " " + gameText("кроку")}`}</span></li>`;}).join('');
  const maxC = Math.max(1, ...Object.keys(names).map(c=>f.contribution(c)));
  const crew = Object.keys(names).map(c=>`<li class="${c===char?'me':''}">${profilePortrait(c)}<div><strong>${names[c]}</strong><div class="bar-wrap" aria-hidden="true"><span style="width:${f.contribution(c)/maxC*100}%"></span></div></div><span class="count">${steps(f.contribution(c))}</span></li>`).join('');
  return `<div class="page-title"><div><p class="eyebrow">${icon('family')}${gameText("Карта родини")}</p><h1>${esc(gameContentText(f.goal.name))}</h1><p>${f.achieved?gameText('Ми це зробили! Обираємо дату разом.'):gameText('Пливемо всі разом: кожен крок рухає наш корабель.')}</p></div></div>
  <div class="family-layout"><section class="panel map-panel">${map}</section>
  <div class="stack"><section class="panel goal-panel"><div class="goal-count"><span class="big num">${f.total}</span><span class="of">${gameText("з")} ${f.goal.target} ${gameText("сімейних кроків")}</span><span class="left">${f.achieved?`${icon('star')} ${gameText("Мету досягнуто")}`:`${gameText("Залишилось")} ${steps(f.remaining)}`}</span></div><div class="track" role="progressbar" aria-label="${gameText("Прогрес сімейної мети")}" aria-valuemin="0" aria-valuemax="${f.goal.target}" aria-valuenow="${Math.min(f.total,f.goal.target)}"><span style="width:${(f.pct*100).toFixed(1)}%"></span></div>
  <h2 style="margin-top:8px">${gameText("Етапи маршруту")}</h2><ol class="stage-list">${stages}</ol></section>
  <section class="panel" style="margin-top:14px"><h2>${gameText("Кожен крок важливий")}</h2><ul class="crew" style="margin-top:10px">${crew}</ul><p class="rule" style="margin:12px 0 0">${gameText("Перші три справи кожного за день наближають мрію. У подорож їдемо всі. Прогрес не згорає, монети залишаються у вас.")}</p></section></div></div>`;
}

/* ---------- Крамниця ---------- */
function renderShop(d) {
  const notice = shopNotice && shopNotice.char===char ? `<div class="notice ${shopNotice.kind}" role="status">${icon(shopNotice.kind==='ok'?'check':shopNotice.kind==='bad'?'x':'hourglass')}<p>${esc(shopNotice.text)}</p></div>` : '';
  let html = `<section class="panel shop-hero">${drawShopBanner()}<div class="shop-head"><div><p class="eyebrow">${icon('shop')}${gameText("Лавка експедиції")}</p><h1>${gameText("Крамниця")}</h1></div><ul class="stat-chips wallet" aria-label="${gameText("Мій гаманець")}"><li class="stat-coins">${icon('coin')}<strong>${d.coins}</strong> ${coinsWord(d.coins)}</li><li class="stat-level">${icon('level')}${levelValue(d.level)}</li></ul></div></section>${notice}`;
  html += familyPurchaseHistory(data.events,char,data.purchasePush);
  if (!data.purchaseApproval) html += `<p class="notice">${purchaseText('newServer')}</p>`;
  html += `<div class="section-head">${icon('coin')}<div><h2>${gameText("Пригоди за монети")}</h2></div></div><div class="shop-grid">${data.shop.map(item=>{
    const short = item.xp_cost-d.coins, saving = isPending('buy', item.id);
    return `<article class="item"><span class="reward-icon" aria-hidden="true">${esc(item.icon)}</span><h3>${esc(gameContentText(item.name))}</h3><p class="price"><span class="coins">${icon('coin')}${item.xp_cost} ${coinsWord(item.xp_cost)}</span>${gameText("за учасника")}</p><p class="price">${short>0?`<span class="req short">${icon('x')}${gameText("Тобі не вистачає")} ${short} ${coinsWord(short)}</span>`:`<span class="req ok">${icon('check')}${gameText("Тобі вистачає")}</span>`}<span class="req info">${icon('level')}${gameText("Без вимог до рівня")}</span></p><div class="item-actions"><button type="button" class="${saving?'':'primary'}" data-action="buy" data-key="${item.id}" ${data.purchaseApproval?"":"disabled"}>${saving?`${icon('hourglass')}${gameText("Зберігається…")}`:`${icon('people')}${gameText("Обрати учасників")}`}</button></div></article>`;
  }).join('')}</div>`;
  html += `<div class="section-head">${icon('gift')}<div><h2>${gameText("Нагороди за рівні")}</h2><p>${gameText("Відкриваються з рівнем. Запит отримують дорослі.")}</p></div></div><div class="shop-grid">${[3,5,8,10].map((level,i)=>{
    const requested = d.rewards[i], locked = d.level<level, saving = isPending('reward', i);
    const req = requested ? `<span class="req ok">${icon('check')}${gameText("Запит збережено")}</span>` : locked ? `<span class="req short">${icon('lock')}${gameText("Потрібен рівень")} ${level} · ${gameText("ще")} ${xpForLevel(level)-d.xp} XP</span>` : `<span class="req ok">${icon('check')}${gameText("Рівень")} ${level} ${gameText("досягнуто")}</span>`;
    return `<article class="item ${locked&&!requested?'locked':''}"><span class="reward-icon" aria-hidden="true">${icon(locked?'lock':'gift')}</span><h3>${esc(rewardNames[char][i])}</h3><p class="price"><span class="req info">${icon('level')}${gameText("Рівень")} ${level}</span>${req}</p><div class="item-actions"><button type="button" class="${requested||locked||saving?'':'primary'}" data-action="reward" data-key="${i}" ${requested||locked?'disabled':''}>${saving?`${icon('hourglass')}${gameText("Зберігається…")}`:requested?gameText('Запит надіслано'):locked?`${icon('lock')}${gameText("Ще закрито")}`:gameText('Надіслати запит')}</button></div></article>`;
  }).join('')}</div>`;
  const adult = ['m','p'].includes(char);
  const requests=data.events.filter(e=>e.kind==='reward'&&(adult||e.char===char));
  html += `<div class="section-head">${icon('hourglass')}<div><h2>${gameText("Запити на нагороди")}</h2><p>${adult?gameText('Ти бачиш запити всієї родини й можеш позначити видачу.'):gameText('Тут видно, що вже видали дорослі.')}</p></div></div>`;
  html += requests.length ? `<ul class="requests">${requests.slice(-20).reverse().map(e=>{const done=data.events.some(x=>x.kind==='fulfilled'&&x.key===e.id);const people=e.details.participants||[e.char];const saving=isPending('fulfill',e.id);return `<li><div><span class="who">${esc(people.map(c=>names[c]).join(', '))}: ${esc(gameContentText(e.details.name))}</span>${e.details.charges?`<small>${e.details.planned?gameText('Заплановано батьками · без списання'):people.map(c=>`${esc(names[c])}: ${e.details.charges[c]} ${coinsWord(e.details.charges[c])}`).join(' · ')}</small>`:''}<span class="status-chip ${done?'done':'wait'}">${icon(done?'check':'hourglass')}${done?gameText('Видано'):gameText('Очікує на дорослого')}</span></div>${!done&&adult?`<button type="button" data-action="fulfill" data-key="${esc(e.id)}">${saving?`${icon('hourglass')}${gameText("Зберігається…")}`:gameText('Позначити: видано')}</button>`:''}</li>`;}).join('')}</ul>` : gameText('<p class="empty">Запитів поки немає.</p>');
  return html;
}

function renderHelp() {
  return `<div class="page-title"><div><p class="eyebrow">${icon('help')}${gameText("Порадник мандрівника")}</p><h1>${gameText("Як ми граємо?")}</h1></div></div><div class="game-help">${(data.faq||[]).map(f=>`<details><summary>${esc(gameContentText(f.question))}</summary><p>${esc(gameContentText(f.answer))}</p></details>`).join('')||gameText('<p>Питання з’являться після оновлення сервера.</p>')}<details><summary>${gameText("Як працює гардероб?")}</summary><p>«${gameText("Приміряти» одразу показує річ на героєві. «Одягнути» зберігає комплект на цьому пристрої. Закриту річ можна приміряти — поруч видно, скільки")} XP ${gameText("ще потрібно. Одяг не змінює")} XP, ${gameText("монети чи завдання.")}</p></details></div>`;
}

/* ---------- Допоміжне: згортання, анімація, фокус ---------- */
const expandedLists = new Map();
function foldLists() {
  $('main').querySelectorAll('[data-fold]').forEach((list,index)=>{
    const rows=[...list.children];
    const key=`${char}:${view}:${index}`, id=`fold-${index}`;
    list.id=id;
    const toggle=document.createElement('button');toggle.className='list-toggle';toggle.type='button';toggle.setAttribute('aria-controls',id);toggle.dataset.fold=key;
    const preview=new Set(rows.slice(0,3));
    rows.forEach(row=>{ if(row.matches('.pending,.uncertain,.just-done') && !preview.has(row)) preview.add(row); });
    const update=()=>{
      const open=expandedLists.get(key)===true;
      rows.forEach(row=>row.hidden=!open&&!preview.has(row));
      toggle.setAttribute('aria-expanded',String(open));
      toggle.innerHTML=`<span>${open?gameText('Згорнути'):gameText('Показати ще ')+(rows.length-preview.size)}</span>${icon('chevron')}`;
      toggle.hidden = rows.length<=preview.size && !open;
    };
    toggle.onclick=()=>{expandedLists.set(key,expandedLists.get(key)!==true);update();};
    list.after(toggle);update();
  });
}
function animateProgress() {
  const still = reducedMotion();
  $('main').querySelectorAll('[data-anim]').forEach(el=>{
    const key = el.dataset.anim, to = Number(el.dataset.to), from = lastShown[key];
    lastShown[key] = to;
    if (key==='route') { placeRoute(el, from===undefined?to:from, to, !still && from!==undefined && from!==to); return; }
    if (from===undefined || from===to || still) return;
    el.style.transition='none'; el.style.width=from+'%';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.transition='';el.style.width=to+'%';}));
  });
}
const focusAttrs = ['data-wardrobe','data-item','data-slot','data-action','data-key','data-field','data-period','data-goto','data-greet','data-fold'];
function focusSignature(el) {
  if (!el || !$('main').contains(el) || el===$('main')) return null;
  return focusAttrs.filter(a=>el.hasAttribute(a)).map(a=>`[${a}="${CSS.escape(el.getAttribute(a))}"]`).join('') || null;
}
function restoreFocus(sig) {
  if (!sig) return;
  let el = $('main').querySelector(sig);
  if (el && (el.disabled || el.hidden)) el = null;
  if (el) el.focus({preventScroll:true});
  else if (document.activeElement===document.body) $('main').focus({preventScroll:true});
}

/* ---------- Святкові реакції ---------- */
function celebrate(item) { celebrations.push(item); showCelebration(); }
let celebrationTimer;
function showCelebration() {
  const dlg = $('celebration');
  if (dlg.open || !celebrations.length) return;
  if (document.querySelector('dialog[open]')) { setTimeout(showCelebration, 600); return; }
  const c = celebrations.shift();
  $('celebration-art').innerHTML = drawCelebrationArt(c.kind);
  $('celebration-title').textContent = c.title;
  $('celebration-copy').textContent = c.copy;
  dlg.showModal();
  clearTimeout(celebrationTimer);
  celebrationTimer = setTimeout(()=>{ if(dlg.open) dlg.close(); }, 8000);
}
$('celebration-close').onclick = () => $('celebration').close();
$('celebration').addEventListener('close', () => setTimeout(showCelebration, 250));

// Порівнює попередній і новий підтверджений стан. Реакції показуються лише після
// підтвердження сервером і не повторюються при перерисовці чи повторній відповіді.
function noticeChanges(prev, next) {
  if (!prev) {
    Object.keys(names).forEach(c=>{ if(next.chars[c]){ wardrobeRecordUnlocks(c, next.chars[c].xp); wardrobeReconcile(c, next.chars[c].hero); } });
    return;
  }
  const known = new Set(prev.events.map(e=>e.id));
  const added = next.events.filter(e=>!known.has(e.id));
  let mine = null;
  added.filter(e=>e.kind==='quest').forEach(e=>{
    justDone.set(e.char+':'+e.key, {xp:e.xp, coins:e.coins, family:Number(e.details.familySteps)||0, at:Date.now()});
    if (e.char===char) mine = e;
    setTimeout(()=>{ if(view==='today') render(); }, 4200);
  });
  if (mine) toast(`${gameText("Зараховано:")} +${mine.xp} XP · +${mine.coins} ${coinsWord(mine.coins)}${mine.details.familySteps?gameText(' · +1 сімейний крок'):''}`);
  Object.keys(names).forEach(c=>{
    const a = prev.chars[c], b = next.chars[c];
    if (!a || !b) return;
    if (b.level > a.level) celebrate({kind:'level', title:`${gameText("Рівень")} ${b.level}!`, copy:`${names[c]} ${female(c)?gameText('досягла'):gameText('досяг')} ${gameText("нового рівня. Нові нагороди чекають у крамниці.")}`});
    if (b.xp > a.xp) wardrobeRecordUnlocks(c, b.xp).forEach(item=>celebrate({kind:'item', title:gameText('Нова річ у гардеробі'), copy:`${names[c]}: «${item.name}». ${gameText("Приміряй її в розділі «Герой».")}`}));
    if (b.hero !== a.hero) {
      const removed = wardrobeReconcile(c, b.hero);
      if (removed.length && c===char) { roleHint=`${removed.map(i=>i.name).join(', ')}: ${gameText("не підходить до пози")} ${ROLE_POSES[b.hero]}. ${gameText("Зняли з образу, річ лишилась у гардеробі.")}`; toast(roleHint); }
    }
  });
  const goalTotal = (state) => { const g=(state.familyGoals||[]).find(g=>g.status==='active'); if(!g) return null; return {g, total:state.events.filter(e=>e.kind==='quest'&&e.details.familyGoal===g.id).reduce((s,e)=>s+(Number(e.details.familySteps)||0),0)}; };
  const before = goalTotal(prev), after = goalTotal(next);
  if (before && after && before.g.id===after.g.id && before.total<after.g.target && after.total>=after.g.target)
    celebrate({kind:'family', title:gameText('Ми дійшли до мрії!'), copy:`«${gameContentText(after.g.name)}»: ${after.total} ${gameText("з")} ${after.g.target} ${gameText("кроків. Обираємо дату разом!")}`});
  return Boolean(mine);
}
function greetHero() {
  const stage=$('main').querySelector('.hero-stage');if(!stage)return;
  stage.classList.remove('cheering');void stage.offsetWidth;stage.classList.add('cheering');
  setTimeout(()=>stage.classList.remove('cheering'),1700);
}
async function request(payload) {
  if(window.familyQuestDemo) return window.familyQuestDemo(payload);
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),25000);
  try { const response=await fetch(window.FAMILYQUEST_API,{...(payload?{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)}:{}),signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error(gameText('Не вдалося підключитися'));return await response.json(); }
  finally {clearTimeout(timer);}
}
function saveQuestQueue() {
  sessionStorage.setItem(storagePrefix+'quest-outbox',JSON.stringify(questQueue));
}
function connectionStatus() {
  if(!navigator.onLine)$('connection').textContent=gameText('Немає інтернету. Очікуємо підключення.');
  else if(questQueue.some(q=>q.status==='uncertain'))$('connection').textContent=gameText('Не всі виконання підтверджені сервером.');
  else if(questQueue.length)$('connection').textContent=`${gameText("Зберігаємо виконання:")} ${questQueue.length}…`;
  else if(fresh)$('connection').textContent=window.familyQuestDemo?gameText('Демонстрація · сімейні дані не змінюються · PIN 1234'):gameText('Збережено в родині');
  $('connection').classList.toggle('warn',!navigator.onLine||questQueue.some(q=>q.status==='uncertain')||!fresh);
  $('retry-save').hidden=!questQueue.some(q=>q.status==='uncertain');
  $('retry-save').disabled=questSending||busy||!navigator.onLine;
}
function rebaseQuestView() {
  if(!confirmedData)return;
  data=structuredClone(confirmedData);
  for(const entry of questQueue) {
    const d=data.chars[entry.char],q=d?.quests.find(q=>q.id===entry.key);
    if(!q||entry.day!==data.today||d.done.includes(entry.key))continue;
    // Keep the action marked as pending, while balances and history stay confirmed.
    d.done.push(entry.key);
  }
  render();connectionStatus();
}
function acceptState(result) {
  if(result.version!=='familyquest-adventure-3')throw Error(gameText('Потрібне оновлення гри на сервері.'));
  const previous=confirmedData;
  confirmedData=result;fresh=true;
  const confirmed=new Set(result.events.map(e=>e.id));
  questQueue=questQueue.filter(q=>!confirmed.has(q.id));
  const expired=questQueue.filter(q=>q.day!==result.today);
  if(expired.length){questQueue=questQueue.filter(q=>q.day===result.today);toast(gameText('Незбережені виконання минулого дня не перенесено на сьогодні.'));}
  const completedQuest = noticeChanges(previous,result);
  saveQuestQueue();rebaseQuestView();
  if (completedQuest) greetHero();
}
async function sync() {
  if(questSending)return false;
  if(syncInFlight)return syncInFlight;
  const epoch=stateEpoch;
  syncInFlight=(async()=>{
    try {const result=await request();if(epoch!==stateEpoch)return false;acceptState(result);return true;}
    catch(e){if(epoch!==stateEpoch)return false;fresh=false;$('connection').textContent=navigator.onLine?gameContentText(e.message):gameText('Немає інтернету. Підключись, щоб зарахувати справу.');render();connectionStatus();return false;}
    finally{syncInFlight=null;}
  })();
  return syncInFlight;
}
async function queueQuest(button) {
  if(busy||!fresh)return;
  const c=char,key=button.dataset.key,q=data.chars[c].quests.find(q=>q.id===key);
  if(!q||data.chars[c].done.includes(key))return;
  if(!tokens[c]||q.group==='goal') {
    busy=true;render();
    try {
      if(!tokens[c]&&!await login(c))return;
      if(q.group==='goal'&&!await confirmAction(gameText('Велику ціль досягнуто?'),gameText('Нагороду за цю ціль можна отримати один раз.')))return;
    }finally{busy=false;render();}
  }
  if(!fresh||data.chars[c].done.includes(key))return;
  questQueue.push({id:crypto.randomUUID(),char:c,key,day:data.today,status:'queued'});
  saveQuestQueue();rebaseQuestView();
  toast(`${gameText("Зберігається…")} «${gameContentText(q.name)}»`);
  pumpQuests();
}
async function pumpQuests() {
  if(questSending||!navigator.onLine||!questQueue.length||questQueue[0].status==='uncertain')return;
  questSending=true;
  try {
    while(questQueue.length && questQueue[0].status!=='uncertain' && navigator.onLine) {
      const entry=questQueue[0];entry.status='sending';saveQuestQueue();stateEpoch++;
      const result=await request({action:'quest',char:entry.char,key:entry.key,day:entry.day,id:entry.id,token:tokens[entry.char]});
      stateEpoch++;
      if(result.auth){entry.status='uncertain';delete tokens[entry.char];sessionStorage.setItem(storagePrefix+'tokens',JSON.stringify(tokens));saveQuestQueue();toast(gameText('Підтвердь PIN, щоб зберегти виконання.'));break;}
      if(!result.ok){questQueue=questQueue.filter(q=>q.id!==entry.id);saveQuestQueue();rebaseQuestView();toast(gameContentText(result.error)||gameText('Виконання не збережено. Очки повернено.'));continue;}
      if(result.state){questQueue=questQueue.filter(q=>q.id!==entry.id);acceptState(result.state);}
      else {
        // Compatibility with the earlier Apps Script deployment.
        const latest=await request();acceptState(latest);
        if(questQueue.some(q=>q.id===entry.id)){entry.status='uncertain';saveQuestQueue();break;}
      }
    }
  }catch(e){if(questQueue.length)questQueue[0].status='uncertain';saveQuestQueue();toast(gameText('Сервер ще не підтвердив збереження. Можна безпечно повторити.'));}
  finally{questSending=false;rebaseQuestView();}
}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');setTimeout(()=>$('toast').classList.remove('visible'),3500);}
let loginResolve;
function login(c){$('login-name').textContent=names[c];$('login-error').textContent='';$('pin').value='';$('login').showModal();$('pin').focus();return new Promise(resolve=>loginResolve={resolve,char:c});}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();if(!loginResolve)return;const button=e.submitter;button.disabled=true;try{const result=await request({action:'login',char:loginResolve.char,pin:$('pin').value});if(!result.ok)throw Error(result.error);tokens[loginResolve.char]=result.token;sessionStorage.setItem(storagePrefix+'tokens',JSON.stringify(tokens));const pending=loginResolve;loginResolve=null;$('login').close();pending.resolve(true);}catch(e){$('login-error').textContent=gameContentText(e.message);}finally{button.disabled=false;}});
$('login').addEventListener('close',()=>{if(loginResolve){loginResolve.resolve(false);loginResolve=null;}});
$('cancel-login').onclick=()=>$('login').close();
function confirmAction(title,copy){$('confirm-title').textContent=title;$('confirm-copy').textContent=copy;$('confirm').returnValue='';$('confirm').showModal();return new Promise(resolve=>$('confirm').addEventListener('close',()=>resolve($('confirm').returnValue==='yes'),{once:true}));}
$('cancel-confirm').onclick=()=>$('confirm').close('no');$('accept-confirm').onclick=()=>$('confirm').close('yes');
function chooseParticipants(item,c) {
  $('outing-title').textContent=gameContentText(item.name);
  $('outing-price').textContent=`${item.xp_cost} ${gameText("монет за учасника")}`;
  $('outing-people').innerHTML=gameText('<legend>Хто бере участь?</legend>')+Object.entries(names).map(([id,name])=>`<label class="participant"><input type="checkbox" value="${id}" ${id===c?'checked':''}>${name} · ${data.chars[id].coins} ${gameText("монет")}</label>`).join('');
  $('outing-planned').checked=false;
  $('outing-planned-label').hidden=!['m','p'].includes(c);
  function selection(){return {participants:[...$('outing-people').querySelectorAll('input:checked')].map(i=>i.value),planned:['m','p'].includes(c)&&$('outing-planned').checked};}
  function update(){const s=selection();const short=s.participants.filter(id=>data.chars[id].coins<item.xp_cost);$('outing-total').textContent=`${gameText("Разом:")} ${s.planned?0:s.participants.length*item.xp_cost} ${gameText("монет")}`;$('outing-error').textContent=!s.participants.length?gameText('Обери хоча б одного учасника'):!s.planned&&short.length?gameText('Не вистачає монет: ')+short.map(id=>names[id]).join(', '):'';$('outing-accept').disabled=!!$('outing-error').textContent;}
  $('outing-people').onchange=update;$('outing-planned').onchange=update;
  $('outing').returnValue='';update();$('outing').showModal();
  $('outing-cancel').onclick=()=>$('outing').close('no');
  $('outing-accept').onclick=()=>$('outing').close('yes');
  return new Promise(resolve=>$('outing').addEventListener('close',()=>resolve($('outing').returnValue==='yes'?selection():null),{once:true}));
}
async function mutate(button){
  if(busy||!fresh||questQueue.length)return;const c=char, action=button.dataset.action,key=button.dataset.key,field=button.dataset.field;
  let celebrate=false;
  busy=true;stateEpoch++;render();
  try{
    if(!tokens[c]&&!await login(c))return;
    let purchase = {};
    if(action==='buy'){
      if (!data.purchaseApproval) return;
      const item=data.shop.find(i=>String(i.id)===key);
      purchase=await chooseParticipants(item,c);if(!purchase)return;
      purchase.consents={};
      if(!purchase.planned)for(const participant of purchase.participants){
        if(participant!==c){if(!await login(participant))return;purchase.consents[participant]=tokens[participant];}
      }
    }
    if(action==='quest'&&data.chars[c].quests.find(q=>q.id===key)?.group==='goal'&&!await confirmAction(gameText('Велику ціль досягнуто?'),gameText('Нагороду за цю ціль можна отримати один раз.')))return;
    if(action==='reward'&&!await confirmAction(rewardNames[c][Number(key)],gameText('Надіслати запит на нагороду дорослим?')))return;
    if (action === 'approve_purchase' || action === 'reject_purchase') {
      const entry = data.events.find(event=>event.id===key && event.kind==='purchase_request');
      if (!entry || !purchaseAdult(c)) return;
      if (!await confirmAction(gameContentText(entry.details.name),purchaseText(action==='approve_purchase'?'approveConfirm':'rejectConfirm'))) return;
    }
    pendingAction={char:c,action,key:String(key),field};
    if(purchaseShopActions.includes(action))shopNotice={char:c,kind:'wait',text:gameText('Зберігається… Дочекайся підтвердження.')};
    render();
    const storageKey=storagePrefix+'pending:'+c;
    const fingerprint=JSON.stringify([action,key,field||'',data.today,purchase.participants||[],!!purchase.planned]);
    const pending=JSON.parse(sessionStorage.getItem(storageKey)||'null');
    const id=pending&&pending.fingerprint===fingerprint?pending.id:crypto.randomUUID();
    sessionStorage.setItem(storageKey,JSON.stringify({fingerprint,id}));
    const serverAction = action==='buy' && !purchase.planned ? 'request_purchase' : action;
    const payload=()=>({action:serverAction,char:c,key,field,value:key,token:tokens[c],id,...purchase});
    let result=await request(payload());
    if(result.auth){delete tokens[c];if(!await login(c))return;result=await request(payload());}
    if(result.consent){if(!await login(result.consent))return;purchase.consents[result.consent]=tokens[result.consent];result=await request(payload());}
    if(!result.ok){sessionStorage.removeItem(storageKey);throw Error(result.error==='Рішення щодо цього запиту вже прийнято'?purchaseText('alreadyDecided'):result.error||gameText('Не вдалося зберегти'));}
    sessionStorage.removeItem(storageKey);
    stateEpoch++;
    if(result.state)acceptState(result.state);else await sync();
    const itemName=action==='buy'?(data.shop.find(i=>String(i.id)===key)||{}).name:action==='reward'?rewardNames[c][Number(key)]:'';
    if(action==='buy')shopNotice={char:c,kind:'ok',text:result.duplicate?gameText('Цей запит уже збережено раніше.'):`${gameText("Готово!")} «${gameContentText(itemName)}» — ${gameText("запит надіслано дорослим.")} ${purchase.planned?gameText('Без списання монет.'):purchaseText('requestSaved')}`};
    if(action==='reward')shopNotice={char:c,kind:'ok',text:result.duplicate?gameText('Цей запит уже збережено раніше.'):`${gameText("Запит на")} «${gameContentText(itemName)}» ${gameText("надіслано дорослим.")}`};
    if (action==='approve_purchase' || action==='reject_purchase') {
      shopNotice={char:c,kind:'ok',text:result.duplicate?gameText('Уже збережено'):purchaseText(action==='approve_purchase'?'approvedInfo':'rejectedInfo')};
    }
    if(action==='fulfill')shopNotice={char:c,kind:'ok',text:gameText('Позначено: нагороду видано.')};
    toast(result.duplicate?gameText('Уже збережено'):action==='quest'?gameText('Ще один крок у твоїй пригоді!'):action==='profile'?(roleHint?gameText('Образ збережено. ')+roleHint:gameText('Образ збережено')):gameText('Збережено'));roleHint='';
    celebrate=action==='quest'&&!result.duplicate;
  }catch(e){if(purchaseShopActions.includes(action))shopNotice={char:c,kind:'bad',text:`${gameText("Не вийшло:")} ${gameContentText(e.message)}`};toast(e.name==='AbortError'?gameText('Відповідь затрималась. Онови дані перед повторною спробою.'):gameContentText(e.message));await sync();}
  finally{pendingAction=null;if(shopNotice&&shopNotice.kind==='wait')shopNotice=null;busy=false;render();if(celebrate&&char===c)greetHero();}
}

/* ---------- Події інтерфейсу ---------- */
function wardrobeAction(button) {
  const kind = button.dataset.wardrobe, d = data && data.chars[char];
  if (!d) return;
  const state = wardrobeLoad(char), role = currentRole(d);
  if (kind === 'tab') { wardrobeTab = button.dataset.slot; render(); return; }
  if (kind === 'cancel') { trial = null; render(); return; }
  if (kind === 'off') {
    const slot = button.dataset.slot, item = wardrobeItem(state.equipped[slot]);
    state.equipped[slot] = null;
    if (!wardrobeSave(state)) { toast(gameText('Не вдалося зберегти комплект на цьому пристрої.')); return; }
    if (trial && trial.slot === slot) trial = null;
    render(); if (item) toast(`${gameText("Знято:")} ${item.name}. ${gameText("Річ лишилась у гардеробі.")}`);
    return;
  }
  const item = wardrobeItem(button.dataset.item);
  if (!item || !itemFitsFigure(item, role, heroFitNow(`heroes/${char}-${role}.webp`))) return;
  if (kind === 'try') {
    trial = { char, slot: item.slot, id: item.id };
    render();
    const stage = $('main').querySelector('.dressing-stage');
    if (stage) {
      const box = stage.getBoundingClientRect();
      if (box.bottom < 80 || box.top > innerHeight * .5) stage.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      stage.querySelector('.figure')?.classList.add('swap');
    }
    return;
  }
  if (kind === 'wear') {
    if (!itemUnlocked(item, d.xp, state)) return;
    state.equipped[item.slot] = item.id;
    if (!wardrobeSave(state)) { toast(gameText('Не вдалося зберегти комплект на цьому пристрої.')); return; }
    trial = null; render();
    $('main').querySelector('.dressing-stage .figure')?.classList.add('swap');
    toast(`${gameText("Одягнуто:")} ${item.name}. ${gameText("Комплект збережено.")}`);
  }
}
$('main').addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button||button.disabled)return;
  if(button.dataset.push)changeFamilyPush(button.dataset.push==='on');
  else if(button.dataset.wardrobe)wardrobeAction(button);
  else if(button.hasAttribute('data-greet'))greetHero();
  else if(button.dataset.goto){view=button.dataset.goto;render();scrollTo({top:0});$('main').focus({preventScroll:true});}
  else if(button.dataset.period){period=button.dataset.period;render();}
  else if(button.dataset.action==='quest')queueQuest(button);
  else if(button.dataset.action)mutate(button);
});
$('retry-save').onclick=async()=>{
  if(busy||questSending)return;
  busy=true;render();
  try {
    for(const c of new Set(questQueue.map(q=>q.char)))if(!tokens[c]&&!await login(c))return;
    questQueue.forEach(q=>q.status='queued');saveQuestQueue();
  }finally{busy=false;rebaseQuestView();}
  pumpQuests();
};
document.querySelector('nav').addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(b){view=b.dataset.view;render();scrollTo({top:0});}});
function renderProfile(){$('profile').value=char;const img=$('profile-portrait');img.style.visibility='';img.src=`portraits/${char}.webp`;}
renderProfile();
$('profile').onchange=e=>{char=e.target.value;trial=null;localStorage.setItem(storagePrefix+'profile',char);renderProfile();render();};
function renderTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('theme').querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  $('theme').title = dark ? gameText('Світла тема') : gameText('Темна тема');
  $('theme').setAttribute('aria-label', $('theme').title);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#0d1724' : '#f2e6cb';
}
$('theme').onclick = () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(storagePrefix+'theme', theme); } catch {}
  renderTheme();
};
renderTheme();
$('refresh').onclick=()=>{if(!busy)sync();};
$('help').onclick=()=>{view='help';render();scrollTo({top:0});};
// Штатний режим без декоративних зображень: фігура → загальний рисунок профілю → портрет.
document.addEventListener('error',e=>{
  const img=e.target;if(!(img instanceof HTMLImageElement))return;
  if(img.classList.contains('figure-art')){
    const figure=img.closest('.figure');
    if(img.dataset.fallback&&!img.dataset.tried){img.dataset.tried='1';figure?.classList.add('fallback-art');img.src=img.dataset.fallback;return;}
    if(figure&&!figure.querySelector('.portrait-fallback')){figure.classList.add('art-missing');figure.insertAdjacentHTML('beforeend',`<img class="portrait-fallback" src="portraits/${char}.webp" alt="" data-optional>`);}
    return;
  }
  img.style.visibility='hidden';
},true);
window.addEventListener('online',()=>{if(!busy)sync();});window.addEventListener('offline',()=>{fresh=false;$('connection').textContent=gameText('Немає інтернету. Виконання буде доступне після підключення.');render();connectionStatus();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)sync();});setInterval(()=>{if(!document.hidden&&!busy)sync();},60000);
let installPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true;}};
function renderInstallNote() {
  if(/iPad|iPhone|iPod/.test(navigator.userAgent)&&!navigator.standalone)$('install-note').textContent=gameText('Встановити: меню «Поділитися» → «На початковий екран».');
}
renderInstallNote();
document.addEventListener('gamelanguagechange', () => {
  shopNotice = null;
  roleHint = '';
  $('toast').classList.remove('visible');
  renderTheme();
  renderInstallNote();
  render();
  connectionStatus();
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
render();sync();
