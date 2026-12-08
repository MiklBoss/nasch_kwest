'use strict';

const purchaseCopy = {
  section:['Сімейні покупки','Familieneinkäufe','Семейные покупки'],
  rule:['Монети списуються після схвалення одним із батьків.','Münzen werden erst nach Zustimmung eines Elternteils abgebucht.','Монеты списываются после одобрения одним из родителей.'],
  pending:['Очікує схвалення','Wartet auf Zustimmung','Ожидает одобрения'],
  approved:['Схвалено','Genehmigt','Одобрено'],
  rejected:['Відхилено','Abgelehnt','Отклонено'],
  approve:['Схвалити','Genehmigen','Одобрить'],
  reject:['Відхилити','Ablehnen','Отклонить'],
  buyer:['Запит від','Anfrage von','Запрос от'],
  requestSaved:['Запит збережено. Монети ще на рахунку.','Anfrage gespeichert. Die Münzen bleiben vorerst auf dem Konto.','Запрос сохранён. Монеты пока на счету.'],
  approvedInfo:['Покупку схвалено. Монети списано.','Einkauf genehmigt. Münzen wurden abgebucht.','Покупка одобрена. Монеты списаны.'],
  rejectedInfo:['Запит відхилено. Монети залишились на рахунку.','Anfrage abgelehnt. Die Münzen bleiben auf dem Konto.','Запрос отклонён. Монеты остались на счету.'],
  approveConfirm:['Схвалити й списати монети?','Genehmigen und Münzen abbuchen?','Одобрить и списать монеты?'],
  rejectConfirm:['Відхилити цей запит?','Diese Anfrage ablehnen?','Отклонить этот запрос?'],
  newServer:['Покупки доступні після оновлення сервера гри.','Einkäufe sind nach dem Server-Update verfügbar.','Покупки доступны после обновления сервера игры.'],
  startPush:['Увімкнути пуші на цьому пристрої','Push auf diesem Gerät aktivieren','Включить пуши на этом устройстве'],
  stopPush:['Вимкнути пуші','Push deaktivieren','Выключить пуши'],
  pushOn:['Сповіщення увімкнено.','Benachrichtigungen aktiviert.','Уведомления включены.'],
  pushOff:['Сповіщення вимкнено.','Benachrichtigungen deaktiviert.','Уведомления выключены.'],
  pushDenied:['Дозволь сповіщення в налаштуваннях пристрою.','Erlaube Benachrichtigungen in den Geräteeinstellungen.','Разреши уведомления в настройках устройства.'],
  pushUnsupported:['Пуші недоступні в цьому браузері.','Push ist in diesem Browser nicht verfügbar.','Пуши недоступны в этом браузере.'],
  pushSetup:['Сервіс сповіщень ще не налаштовано','Der Benachrichtigungsdienst ist noch nicht eingerichtet','Сервис уведомлений ещё не настроен'],
  pushUnavailable:['Сервіс сповіщень тимчасово недоступний','Der Benachrichtigungsdienst ist vorübergehend nicht verfügbar','Сервис уведомлений временно недоступен'],
  alreadyDecided:['Рішення щодо цього запиту вже прийнято','Über diese Anfrage wurde bereits entschieden','Решение по этому запросу уже принято']
};
const purchaseText = key => purchaseCopy[key][{ uk:0, de:1, ru:2 }[document.documentElement.lang] ?? 0];
const purchaseAdult = profile => ['m','p'].includes(profile);
const purchaseShopActions = ['buy','reward','fulfill','approve_purchase','reject_purchase'];
let familyPushRegistration;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(registration=>{ familyPushRegistration = registration; });
}

function familyPurchaseHistory(events, profile, pushEnabled) {
  const adult = purchaseAdult(profile);
  const decisions = new Map(events.filter(event => event.details.requestId &&
    ['purchase','purchase_rejected'].includes(event.kind)).map(event => [event.details.requestId,event]));
  const delivered = new Set(events.filter(event => event.kind==='fulfilled').map(event => event.key));
  const visible = events.filter(event => {
    if (event.kind==='purchase') return !event.details.requestId;
    if (event.kind!=='purchase_request') return false;
    if (decisions.get(event.id)?.kind==='purchase') return true;
    return adult || event.char===profile || (event.details.participants || [event.char]).includes(profile);
  });
  const waiting = visible.filter(event=>event.kind==='purchase_request' && !decisions.has(event.id));
  const waitingIds = new Set(waiting.map(event=>event.id));
  const ordered = [...waiting.reverse(),...visible.filter(event=>!waitingIds.has(event.id)).reverse().slice(0,20)];
  const rows = ordered.map(event=>{
    const decision = decisions.get(event.id);
    const approved = event.kind==='purchase' ? event : decision?.kind==='purchase' ? decision : null;
    const pending = !decision && event.kind==='purchase_request';
    const title = esc(gameContentText(event.details.name));
    const participants = event.details.participants || [event.char];
    const namesList = participants.map(id=>esc(names[id])).join(', ');
    const charged = approved ? approved.details.charges : event.details.charges;
    const shares = event.details.planned ? gameText('Заплановано батьками · без списання') :
      !charged ? '' : participants.map(id=>`${esc(names[id])}: ${charged[id]} ${coinsWord(charged[id])}`).join(' · ');
    const who = `${purchaseText('buyer')} ${esc(names[event.char])} · ${namesList}`;
    const status = pending ? purchaseText('pending') : approved ?
      delivered.has(approved.id) ? gameText('Видано') : purchaseText('approved') : purchaseText('rejected');
    let actions = '';
    if (adult && pending) {
      actions = `<button type="button" class="primary" data-action="approve_purchase" data-key="${esc(event.id)}">${purchaseText('approve')}</button>
        <button type="button" data-action="reject_purchase" data-key="${esc(event.id)}">${purchaseText('reject')}</button>`;
    } else if (adult && approved && !delivered.has(approved.id)) {
      actions = `<button type="button" data-action="fulfill" data-key="${esc(approved.id)}">${gameText('Позначити: видано')}</button>`;
    }
    return `<li id="purchase-${esc(event.id)}"><div><span class="who">${title}</span><small>${who}</small><small>${shares}</small>
      <span class="status-chip ${pending?'wait':approved?'done':''}">${status}</span></div>${actions?'<div class="item-actions">'+actions+'</div>':''}</li>`;
  });
  const push = adult && pushEnabled && !window.familyQuestDemo
    ? `<div class="item-actions"><button type="button" data-push="on">${purchaseText('startPush')}</button><button type="button" data-push="off">${purchaseText('stopPush')}</button></div>` : '';
  return `<section id="family-purchases"><div class="section-head">${icon('hourglass')}<div><h2>${purchaseText('section')}</h2><p>${purchaseText('rule')}</p></div></div>
    ${push}${rows.length?'<ul class="requests">'+rows.join('')+'</ul>':gameText('<p class="empty">Запитів поки немає.</p>')}</section>`;
}

async function changeFamilyPush(enable) {
  if (busy || !purchaseAdult(char) || window.familyQuestDemo) return;
  if (!('Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator)) {
    toast(purchaseText('pushUnsupported'));
    return;
  }
  const profile = char;
  busy = true;
  let newSubscription;
  try {
    const registration = familyPushRegistration;
    if (!registration?.active) throw new Error(purchaseText('pushUnsupported'));
    let subscription;
    if (enable) {
      if (Notification.permission === 'denied') throw new Error(purchaseText('pushDenied'));
      const publicKey = data.purchasePush.replace(/-/g,'+').replace(/_/g,'/');
      const key = Uint8Array.from(atob(publicKey.padEnd(Math.ceil(publicKey.length/4)*4,'=')), char=>char.charCodeAt(0));
      const previous = registration.pushManager.getSubscription();
      // Start subscription directly within the button gesture, before PIN or network awaits.
      [subscription] = await Promise.all([
        registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key}), previous
      ]);
      if (!await previous) newSubscription = subscription;
    } else {
      subscription = await registration.pushManager.getSubscription();
    }
    if (!tokens[profile] && !await login(profile)) return;
    const relayRequest = async (action, params = {}) => {
      const body = () => ({action,char:profile,token:tokens[profile],...params});
      let result = await request(body());
      if (result.auth) {
        if (!await login(profile)) return null;
        result = await request(body());
      }
      if (!result.ok) throw new Error(result.error);
      return result;
    };
    if (enable) {
      if (!await relayRequest('push_subscribe',{locale:document.documentElement.lang,subscription:subscription.toJSON()})) return;
      newSubscription = null;
    } else if (subscription) {
      if (!await relayRequest('push_unsubscribe',{endpoint:subscription.endpoint})) return;
      await subscription.unsubscribe();
    }
    toast(purchaseText(enable?'pushOn':'pushOff'));
  } catch (error) {
    const key = Object.keys(purchaseCopy).find(key=>purchaseCopy[key][0] === error.message);
    toast(key ? purchaseText(key) : gameContentText(error.message));
  } finally {
    if (newSubscription) await newSubscription.unsubscribe().catch(()=>{});
    busy = false;
    render();
  }
}
