// Formal voluntary public-area sanitation; uses existing hospital and actor state.
// No wages, material inventory, garbage, staff or independent database invented.
const schema='world63-formal-hospital-sanitation-v1';
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const gen=p=>p?.generation===undefined?1:p.generation;
const terminal=p=>p?.health===0||p?.deceased===true||p?.lifeStatus==='deceased'||p?.incident?.stage==='dead';
const fail=reason=>({ok:false,reason});
const duration=120000,expiry=600000,energyCost=5;
const validHospital=f=>f?.open===true&&!f.sealed&&f.sector===4&&int(f.city);
const validState=x=>x?.schema===schema&&int(x.visits)&&int(x.completed)&&x.completed<=x.visits;
function state(f){
 const x=f?.formalSanitation;
 if(x===undefined)return {schema,visits:0,completed:0,claim:null};
 return validState(x)?x:null;
}
// Only call after the existing formal clinic stage succeeds and returns a
// non-replayed -12 delta, inside the same bank+society atomic transaction.
export function noteFormalHospitalUse(f,firmId,care){
 const r=care?.receipt,x=state(f);
 if(!validHospital(f)||!x||care?.ok!==true||care.replay!==false||care.delta!==-12||
    r?.schema!=='world63-formal-clinic-receipt-v1'||r.formal!==true||r.firmId!==firmId||r.city!==f.city||r.amount!==12||r.stockUsed!==1||x.visits>=Number.MAX_SAFE_INTEGER)return false;
 f.formalSanitation={...x,visits:x.visits+1};
 return true;
}
const owned=(c,p,id,firm)=>c&&c.actorId===id&&c.cid===p.cid&&c.generation===gen(p)&&c.firmId===firm;
const fresh=(spot,f,atHospital)=>spot&&typeof spot.room==='string'&&spot.room!=='street'&&int(spot.x,0,839)&&int(spot.y,0,559)&&typeof atHospital==='function'&&atHospital(f,spot)===true;
function active(c,now){return c&&int(c.startedAt)&&int(c.expiresAt)&&c.startedAt<=now&&c.expiresAt>=now}
export function operateFormalSanitation(s,id,firm,op,request,{spot,atHospital}={}){
 if(!key(id)||!key(request)||!int(firm)||!int(s?.now)||!['clean-start','clean-finish','clean-cancel'].includes(op))return fail('invalid-request');
 const p=s.people?.[id],f=s.firms?.[firm];if(!p||!key(p.cid)||!int(gen(p),1)||terminal(p))return fail('identity-unavailable');
 if(!f||f.sector!==4||(!validHospital(f)&&op!=='clean-cancel'))return fail('hospital-unavailable');
 const x=state(f);if(!x)return fail('sanitation-state-unavailable');
 const old=x.claim;
 if(op==='clean-cancel'){
  if(!owned(old,p,id,firm))return fail('not-your-claim');
  f.formalSanitation={...x,claim:null};
  if(p.formalSanitationClaim?.firmId===firm)delete p.formalSanitationClaim;
  return {ok:true,delta:0,message:'已取消义务清洁，无收费、无工资'};
 }
 if(!fresh(spot,f,atHospital))return fail('hospital-presence-required');
 if(p.work||p.assignment||p.suspended||p.incident||p.tram)return fail('not-available');
 if(!int(p.energy,energyCost,100))return fail('energy-insufficient');
 if(op==='clean-start'){
  if(x.visits-x.completed<=0)return fail('no-real-cleaning-need');
  if(active(old,s.now))return fail(owned(old,p,id,firm)?'already-claimed':'work-claimed');
  const own=p.formalSanitationClaim;
  if(own){const other=s.firms?.[own.firmId]?.formalSanitation?.claim;
   if(active(other,s.now)&&owned(other,p,id,own.firmId))return fail('another-active-cleaning')}
  if(s.now>Number.MAX_SAFE_INTEGER-expiry)return fail('invalid-clock');
  const claim={actorId:id,cid:p.cid,generation:gen(p),firmId:firm,request,room:spot.room,
   startX:spot.x,startY:spot.y,startedAt:s.now,expiresAt:s.now+expiry};
  f.formalSanitation={...x,claim};p.formalSanitationClaim={firmId:firm,startedAt:s.now};
  return {ok:true,delta:0,message:'已领取真实医院使用后的义务清洁，请在当前区域整理两游戏分钟'};
 }
 if(!active(old,s.now)||!owned(old,p,id,firm))return fail('claim-unavailable');
 if(x.visits-x.completed<=0||old.room!==spot.room||!int(old.startX,0,839)||!int(old.startY,0,559)||
   s.now-old.startedAt<duration||Math.hypot(spot.x-old.startX,spot.y-old.startY)<30)return fail('work-not-complete');
 const prior=Array.isArray(p.formalSanitationReceipts)?p.formalSanitationReceipts:[];
 if(prior.some(r=>r?.request===request&&r?.cid===p.cid&&r?.generation===gen(p)))return fail('request-conflict');
 const receipt={schema,formal:true,request,cid:p.cid,generation:gen(p),firmId:firm,city:f.city,
  startedAt:old.startedAt,completedAt:s.now,elapsed:s.now-old.startedAt,energyUsed:energyCost,
  cleaningUnits:1,roomSampleVerified:true,routeVerified:false,paidWage:0,currency:'联邦币',role:'volunteer'};
 // Exactly one existing need and actual person's energy; no formal wage,
 // stock transfer, payer, employment or material created.
 p.energy-=energyCost;f.formalSanitation={...x,completed:x.completed+1,claim:null};
 delete p.formalSanitationClaim;p.formalSanitationReceipts=[receipt,...prior].slice(0,12);
 return {ok:true,delta:0,message:'义务清洁完成 · 体力 −5 · 无工资',receipt};
}
export function viewFormalSanitation(f,p,id,firm,now){
 const x=state(f);if(!validHospital(f)||!x)return undefined;
 const c=active(x.claim,now)?x.claim:null,mine=!!(p&&owned(c,p,id,firm));
 return {formal:true,role:'volunteer',pending:x.visits-x.completed,completed:x.completed,
  actualUseEvents:x.visits,claimed:!!c,mine,canFinishAt:mine?c.startedAt+duration:null,
  expiresAt:mine?c.expiresAt:null,formalCleanerPostAvailable:false,paidWage:0,materialStockVerified:false};
}
export function ownFormalSanitation(p){
 if(!p||!key(p.cid)||!int(gen(p),1))return [];
 return (Array.isArray(p.formalSanitationReceipts)?p.formalSanitationReceipts:[])
 .filter(r=>r?.schema===schema&&r.formal===true&&r.cid===p.cid&&r.generation===gen(p))
 .map(({cid,generation,...r})=>({...r})).slice(0,12);
}
