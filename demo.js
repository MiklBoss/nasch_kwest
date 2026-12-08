// Explicit preview only. No network requests or writes to the family spreadsheet.
// Демо-сценарії (лише цей файл): ?fail=1 — перший запис справи «зависає» і потребує повтору;
// ?goal=none|near|done — без мрії / за 2 кроки до мети / мету досягнуто;
// ?journal=empty|first|few — порожній журнал / перший день / мало записів.
if (new URLSearchParams(location.search).get('demo') === '1') {
  const demoParams = new URLSearchParams(location.search);
  let demoFailures = demoParams.get('fail') === '1' ? 1 : 0;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const today = new Date().toISOString().slice(0,10);
  const questNames = ['10 хвилин порядку','Почати уроки в обраний час','Самостійна добра справа','Намалювати щось нове','Приготувати щось разом','20 хвилин читання','Пограти нову мелодію','Вивчити п’ять англійських слів','Допомогти доглянути рослини'];
  const sample = {version:'familyquest-adventure-3',today,purchaseApproval:true,purchasePush:false,chars:{},cosmetics:{},events:[],shop:[{id:1,name:'Фільм на вибір',xp_cost:50,icon:'🎬'},{id:2,name:'Піца',xp_cost:80,icon:'🍕'},{id:3,name:'Вечір з настільними іграми',xp_cost:20,icon:'🍨'}]};
  sample.familyGoals=[{id:'demo-trip',name:'Наш день біля моря',target:120,start:'2026-01-01',status:'active',image:''}];
  sample.faq=[{question:'Як наблизити сімейну подорож?',answer:'Перші три справи кожного за день дають по одному сімейному кроку. Монети залишаються у тебе. У подорож їдемо всі!'},{question:'А якщо я пропущу день?',answer:'Продовжуй, коли повернешся. Досвід та сімейні кроки не згорають.'},{question:'Що означає «Зберігається»?',answer:'Дочекайся підтвердження сервера перед закриттям гри.'}];
  ['a','s','m','p'].forEach((c,i)=>{
    sample.chars[c]={xp:720+i*40,coins:140+i*20,level:4,started:'2026-06-01',hero:['scout','builder','mage','keeper'][i],coat:['mint','rose','base','mint'][i],tool:'lantern',badge:'star',title:'',done:[],rewards:[],quests:questNames.map((name,j)=>({id:(j<3?'daily:':'extra:')+j,name,xp:j<2?10:20,group:j<3?'daily':'extra'}))};
    sample.chars[c].quests.push({id:'goal:demo',name:c==='p'?'Подивитися фільм мовою оригіналу':'Досягнути своєї навчальної цілі',xp:50,group:'goal'});
    sample.cosmetics[c]={title:[{id:'adventurer',name:c==='p'?'Шукач пригод':'Шукачка пригод',requiredLevel:3},{id:'star',name:c==='p'?'Хранитель зірок':'Хранителька зірок',requiredLevel:5}]};
    const journal=demoParams.get('journal');
    if(journal==='first')sample.chars[c].started=today;
    const pastDays=journal==='empty'||journal==='first'?[]:journal==='few'?[1]:Array.from({length:24},(_,k)=>k+1);
    for(const j of pastDays)if(journal==='few'||(j+i)%3!==0){const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-j);sample.events.push({id:'demo-'+c+j,day:date.toISOString().slice(0,10),char:c,kind:'quest',key:'daily:0',xp:10,coins:10,details:{name:questNames[0],familyGoal:'demo-trip',familySteps:1}});}
  });
  {
    const goal=demoParams.get('goal'), steps=sample.events.filter(e=>e.details.familyGoal==='demo-trip').length;
    if(goal==='none')sample.familyGoals=[];
    if(goal==='near')sample.familyGoals[0].target=steps+2;
    if(goal==='done'){sample.familyGoals[0].target=Math.max(1,steps);sample.familyGoals[0].status='achieved';}
  }
  window.familyQuestDemo = async p => {
    // Імітація мережевої затримки, щоб було видно стан «Зберігається…».
    await wait(!p?120:p.action==='login'?200:p.action==='profile'?350:700);
    if(!p)return structuredClone(sample);
    if(p.action==='quest'&&demoFailures>0){demoFailures--;throw new Error('Демо: відповідь сервера загубилась');}
    if(p.action==='login')return p.pin==='1234'?{ok:true,token:'demo'}:{ok:false,error:'Для демонстрації: 1234'};
    const d=sample.chars[p.char];
    if(sample.events.some(e=>e.id===p.id))return {ok:true,duplicate:true};
    let kind=p.action,key=p.key,xp=0,coins=0,details={};
    if(p.action==='quest'){if(d.done.includes(key))return {ok:true,duplicate:true};const q=d.quests.find(q=>q.id===key);xp=q.xp;coins=q.xp;d.done.push(key);details.name=q.name;}
    if(p.action==='profile'){d[p.field]=p.value;details={[p.field]:p.value};}
    if(p.action==='quest' && sample.events.filter(e=>e.char===p.char&&e.day===today&&e.details.familyGoal==='demo-trip').length<3){details.familyGoal='demo-trip';details.familySteps=1;}
    if (p.action==='approve_purchase' || p.action==='reject_purchase') {
      try { ({kind,key,details}=decideFamilyPurchase_(sample,p)); }
      catch(error) { return {ok:false,error:error.message}; }
      if (kind==='purchase') Object.entries(details.charges).forEach(([c,amount])=>{sample.chars[c].coins-=amount;});
    }
    if(p.action==='buy' || p.action==='request_purchase'){
      const item=sample.shop.find(i=>String(i.id)===key),people=p.participants||[p.char];
      if(p.planned&&!['m','p'].includes(p.char))return {ok:false,error:'Потрібен профіль дорослого'};
      if(!p.planned&&people.some(c=>sample.chars[c].coins<item.xp_cost))return {ok:false,error:'Недостатньо монет'};
      if (p.action==='buy' && !p.planned) return {ok:false,error:'Онови сторінку гри'};
      kind=p.planned?'purchase':'purchase_request';
      details={name:item.name,participants:people,planned:!!p.planned,unitCost:item.xp_cost,charges:{}};
      people.forEach(c=>{details.charges[c]=p.planned?0:item.xp_cost;});
    }
    if(p.action==='reward'){d.rewards[Number(key)]=true;details.name='Нагорода за рівень';}
    if(p.action==='fulfill')kind='fulfilled';
    d.xp+=xp;d.coins+=coins;d.level=1;while(d.xp>=d.level*(d.level+1)*50)d.level++;
    sample.events.push({id:p.id,day:today,char:p.char,kind,key,xp,coins,details});
    return {ok:true};
  };
}

function decideFamilyPurchase_(state, command) {
  if (!['m', 'p'].includes(command.char)) throw new Error('Потрібен профіль дорослого');
  const pending = state.events.find(event => event.id === command.key && event.kind === 'purchase_request');
  if (!pending) throw new Error('Запит не знайдено');
  if (state.events.some(event =>
    (event.kind === 'purchase' || event.kind === 'purchase_rejected') &&
    event.details.requestId === pending.id)) {
    throw new Error('Рішення щодо цього запиту вже прийнято');
  }
  const { name, participants, unitCost, charges } = pending.details;
  const common = { name, participants, unitCost, requestId: pending.id, requestedBy: pending.char };
  if (command.action === 'reject_purchase') {
    return { kind: 'purchase_rejected', key: pending.key, details: common };
  }
  if (participants.some(profile => !state.chars[profile] || state.chars[profile].coins < charges[profile])) {
    throw new Error('Недостатньо монет у одного з учасників. Нічого не списано.');
  }
  return { kind: 'purchase', key: pending.key, details: { ...common, charges, planned: false } };
}
