/* Persistent, fictional NPC interaction state for the open world.
 * This local layer never reads account data or sends player text to a server. */
(() => {
  'use strict';
  if (window.XileNpcInteractions) return;
  const DAY=86400000, OFFSET=28800000, KEY='xile-npc-interactions-v1', MAX=150, MAX_MEMORIES=12;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const ms=v=>Number.isFinite(v)?Math.round(v):Date.now();
  const uid=v=>{const x=typeof v==='string'?v.trim().toUpperCase():'';return /^NPC-\d{3}$/.test(x)&&+x.slice(4)>=1&&+x.slice(4)<=MAX?x:null;};
  const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
  const minute=t=>{const x=ms(t)+OFFSET;return Math.floor((((x%DAY)+DAY)%DAY)/60000);};
  const fallback={
    'NPC-001':{name:'岚见',role:'常客',workplace:'archive',style:'curious',greeting:'你好。刚才我在想一段旧站名的来处。'},
    'NPC-147':{name:'林葭',role:'档案志愿者',workplace:'archive',style:'careful',greeting:'我在给资料卡补索引。你记得一段描写，也可以拿来找。'},
    'NPC-148':{name:'周栗',role:'值班店长',workplace:'shop',style:'practical',greeting:'货架刚理好。你是来找东西，还是想聊聊街区？'},
    'NPC-149':{name:'方澄',role:'原耽银行柜员',workplace:'bank',style:'measured',greeting:'想核账还是想聊聊最近的安排？'},
    'NPC-150':{name:'乔粒',role:'集市理货员',workplace:'shop',style:'bright',greeting:'这一排刚换过位置。你慢慢看，我在这里。'}
  };
  const styles={
    curious:{topic:'旧地图和路口',work:'把地点、年代和证据分开记',ask:'你最近在哪个街口停得最久？'},
    careful:{topic:'档案索引',work:'先确认来源，再决定要不要相信',ask:'你还记得那条线索出自哪一页吗？'},
    practical:{topic:'货架和街坊',work:'先把眼前的事安排好，再照顾长期计划',ask:'你今天想解决一件什么小事？'},
    measured:{topic:'账本和计划',work:'把要用的、要留的和暂时不用的分开',ask:'你想把哪件事留给下周？'},
    bright:{topic:'货架和新鲜发现',work:'边做边记，发现有趣的地方就留下',ask:'今天哪件小东西让你停下来多看了一眼？'}
  };
  const quests={
    '档案志愿者':['archive-route','帮我把一条旧街线索和它的来源对上。'],
    '值班店长':['shop-check','帮我看看店门口和货架有没有需要提醒的地方。'],
    '原耽银行柜员':['budget-note','告诉我一个你准备留到下周的计划。'],
    '集市理货员':['shelf-find','找一件你觉得包装细节特别好的商品。'],
    '常客':['street-memory','和我分享一个你在街区记住的路口。']
  };
  let records={};try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');if(x&&typeof x==='object')records=x;}catch(_){records={};}
  function profile(id){
    const p=window.XileNpcDirectory?.get?.(id), f=fallback[id]||{}, n=+id.slice(4), names=Object.keys(styles), style=f.style||names[n%names.length];
    return {uid:id,name:p?.name||f.name||`街坊${id.slice(4)}`,role:p?.role||f.role||(n%4?'街区居民':'常客'),workplace:p?.workplace||f.workplace||(n%3?'shop':'reading'),style,greeting:p?.greeting||f.greeting||'你好。今天在街区过得怎么样？'};
  }
  function fresh(id,t){return {uid:id,familiarity:0,trust:35,affinity:50,energy:.78,hunger:.18,stress:.08,mood:'平静',turns:0,lastWorldMs:t,lastSeenWorldMs:0,memories:[],quests:[],flags:{}};}
  function load(id,t){
    const x=records[id];if(!x||typeof x!=='object')return fresh(id,t);
    return {uid:id,familiarity:clamp(+x.familiarity||0,0,100),trust:clamp(+x.trust||35,0,100),affinity:clamp(+x.affinity||50,0,100),energy:clamp(Number.isFinite(x.energy)?x.energy:.78,0,1),hunger:clamp(Number.isFinite(x.hunger)?x.hunger:.18,0,1),stress:clamp(Number.isFinite(x.stress)?x.stress:.08,0,1),mood:typeof x.mood==='string'?x.mood:'平静',turns:+x.turns||0,lastWorldMs:Number.isFinite(x.lastWorldMs)?x.lastWorldMs:t,lastSeenWorldMs:Number.isFinite(x.lastSeenWorldMs)?x.lastSeenWorldMs:0,memories:Array.isArray(x.memories)?x.memories.slice(-MAX_MEMORIES):[],quests:Array.isArray(x.quests)?x.quests.slice(-8):[],flags:x.flags&&typeof x.flags==='object'?{...x.flags}:{}};
  }
  function advance(s,t){
    const hours=clamp(Math.max(0,t-s.lastWorldMs)/3600000,0,72);if(hours){s.energy=clamp(s.energy-hours*.028,.08,1);s.hunger=clamp(s.hunger+hours*.025,0,1);s.stress=clamp(s.stress-hours*.018,0,1);if(minute(t)<420||minute(t)>=1380)s.energy=clamp(s.energy+hours*.055,.08,1);s.lastWorldMs=t;}
    s.mood=s.stress>.7?'有些紧绷':s.hunger>.78?'想找点吃的':s.energy<.3?'有点疲惫':(minute(t)<420||minute(t)>=1380)?'准备休息':'平静';return s;
  }
  function save(s){records[s.uid]=s;const keys=Object.keys(records);if(keys.length>MAX)delete records[keys.sort((a,b)=>(records[a].lastSeenWorldMs||0)-(records[b].lastSeenWorldMs||0))[0]];try{localStorage.setItem(KEY,JSON.stringify(records));}catch(_){} }
  function state(s,p){return Object.freeze({uid:s.uid,npc:{...p},familiarity:Math.round(s.familiarity),trust:Math.round(s.trust),affinity:Math.round(s.affinity),energy:+s.energy.toFixed(3),hunger:+s.hunger.toFixed(3),stress:+s.stress.toFixed(3),mood:s.mood,turns:s.turns,memories:s.memories.map(x=>({...x})),activeQuests:s.quests.filter(x=>x.status==='active').map(x=>({...x}))});}
  function emit(type,result){const detail=Object.freeze({type,...result,at:ms(result.worldMs)});window.dispatchEvent(new CustomEvent('xile:npc-interaction',{detail}));return detail;}
  function remember(s,kind,topic,t,place){s.memories.push({kind,topic,worldMs:t,place:place||null});s.memories=s.memories.slice(-MAX_MEMORIES);}
  function classify(text){const x=String(text||'').trim();if(!x)return'quiet';if(/再见|先走|下次|晚点|不打扰/.test(x))return'farewell';if(/记得|上次|以前|还记|回忆/.test(x))return'memory';if(/帮忙|任务|需要我|能做什么|帮你/.test(x))return'help';if(/工作|上班|忙吗|在做|店里|档案|银行|货架/.test(x))return'work';if(/累|饿|吃|休息|心情|怎么样/.test(x))return'needs';if(/街|路|建筑|天气|下雨|散步|附近/.test(x))return'place';return'chat';}
  function offer(s,p,t){if(s.quests.some(q=>q.status==='active'))return null;const q=quests[p.role]||quests['常客'];const x={id:q[0],title:q[1],status:'active',offeredAt:t,progress:0};s.quests.push(x);return x;}
  function begin(who,options={}){
    if(typeof options==='string'){const place=who;who=options;options={place};}
    else if(who&&typeof who==='object'){options={...who,...options};who=options.npc||options.uid;}
    const id=uid(who);if(!id)throw Error('unknown_npc');const t=ms(options.worldMs),p=profile(id),s=advance(load(id,t),t);s.lastSeenWorldMs=t;const quest=offer(s,p,t);remember(s,'encounter',options.place||p.workplace,t,options.place);save(s);const reply=`${p.greeting} ${s.mood==='想找点吃的'?'我正想找点吃的。':'今天想聊点什么？'}`;const r={uid:id,place:options.place||p.workplace,reply,intent:'begin',worldMs:t,quest,state:state(s,p),event:'begin'};emit('begin',r);return Object.freeze(r);
  }
  function say(who,text,options={}){
    const id=uid(who);if(!id)throw Error('unknown_npc');const t=ms(options.worldMs),p=profile(id),s=advance(load(id,t),t),kind=classify(text),tone=styles[p.style]||styles.curious;let reply,reason=kind,delta={familiarity:2,trust:0,affinity:1};
    if(s.stress>.82&&kind!=='farewell'){reply=`${p.name}看起来有些紧绷。先让我缓一缓，等会儿再认真聊。`;delta={familiarity:0,trust:0,affinity:-1};reason='overloaded';}
    else if(kind==='memory'){const m=s.memories.at(-1);reply=m?`我记得我们上次聊到${m.topic}。${tone.ask}`:`我们还没有留下很多共同经历。${tone.ask}`;delta={familiarity:3,trust:m?2:0,affinity:2};}
    else if(kind==='work'){reply=`${tone.work}。我今天的心思还在${tone.topic}上。`;delta={familiarity:2,trust:1,affinity:1};}
    else if(kind==='needs'){reply=s.hunger>.7?'我有点饿了，先找点东西再继续。':s.energy<.35?'今天有点累，坐一会儿会好些。':`现在心情${s.mood}。谢谢你问我。`;delta={familiarity:2,trust:2,affinity:2};}
    else if(kind==='help'){const q=s.quests.find(x=>x.status==='active')||offer(s,p,t);reply=q?`如果你愿意，可以帮我做这件事：${q.title}`:'谢谢你愿意帮忙。我们先从眼前的小事开始。';delta={familiarity:3,trust:3,affinity:2};}
    else if(kind==='place'){reply=`${tone.ask} 我最近常在${p.workplace==='archive'?'档案馆附近':p.workplace==='bank'?'银行门口':'街区店铺'}停留。`;delta={familiarity:2,trust:1,affinity:2};}
    else if(kind==='farewell'){reply=s.familiarity>20?'好，下次见。我会记得今天聊过的事。':'好，下次见。路上慢一点。';delta={familiarity:1,trust:1,affinity:2};}
    else{reply=`${p.greeting} ${tone.ask}`;delta={familiarity:2,trust:1,affinity:1};}
    s.familiarity=clamp(s.familiarity+delta.familiarity,0,100);s.trust=clamp(s.trust+delta.trust,0,100);s.affinity=clamp(s.affinity+delta.affinity,0,100);s.turns++;s.lastSeenWorldMs=t;remember(s,'conversation',kind,t,options.place);const q=s.quests.find(x=>x.status==='active');if(q&&['help','work','place'].includes(kind))q.progress=Math.min(1,(q.progress||0)+.34);save(s);const r={uid:id,reply,intent:kind,reason,worldMs:t,state:state(s,p),event:'conversation'};emit('conversation',r);return Object.freeze(r);
  }
  function complete(who,questId,outcome='done',options={}){const id=uid(who);if(!id)throw Error('unknown_npc');const t=ms(options.worldMs),p=profile(id),s=advance(load(id,t),t),q=s.quests.find(x=>x.id===questId&&x.status==='active');if(!q)return Object.freeze({ok:false,reason:'quest_not_active',uid:id,state:state(s,p)});q.status=outcome==='done'?'completed':'paused';q.completedAt=t;q.outcome=outcome;q.progress=outcome==='done'?1:q.progress;if(outcome==='done'){s.trust=clamp(s.trust+8,0,100);s.familiarity=clamp(s.familiarity+6,0,100);s.affinity=clamp(s.affinity+4,0,100);}else s.trust=clamp(s.trust-2,0,100);remember(s,'quest',q.id,t,options.place);save(s);const r={ok:true,uid:id,quest:{...q},reply:outcome==='done'?`${p.name}认真听完了。谢谢你把这件事做好。`:'没关系，我们之后再继续。',worldMs:t,state:state(s,p),event:'quest'};emit('quest',r);return Object.freeze(r);}
  function get(who,t=Date.now()){const id=uid(who);if(!id)return null;const x=ms(t),p=profile(id),s=advance(load(id,x),x);return state(s,p);}
  function reset(who){const id=uid(who);if(!id)return false;delete records[id];try{localStorage.setItem(KEY,JSON.stringify(records));}catch(_){}return true;}
  const api=Object.freeze({begin,open:begin,say,turn:say,complete,get,reset,profile,classify,key:KEY});
  window.XileNpcInteractions=api;window.XileNpcInteraction=api;
})();
