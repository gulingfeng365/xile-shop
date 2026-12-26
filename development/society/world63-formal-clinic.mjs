// Formal personal hospital care. The ordinary authenticated society command
// remains the only economic authority. This module uses an existing person,
// hospital and stock, returns the established bank delta (-12), and writes no DB.
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const fail=reason=>({ok:false,reason});
const receiptSchema='world63-formal-clinic-receipt-v1';
const terminal=p=>p.health===0||p.deceased===true||p.lifeStatus==='deceased'||p.incident?.stage==='dead';
const health=p=>p.health===undefined?100:p.health;
// Legacy formal identities already carrying CID may use generation 1 when
// the field is absent. Never manufacture CID or overwrite an explicit value.
const generation=p=>p?.generation===undefined?1:p.generation;
function verifiedArrival(p,firmIndex,now,readArrival){
 const e=readArrival?.({cid:p.cid,generation:generation(p),firmIndex,worldMs:now});
 return e?.scope==='official-clinic-arrival-v1'&&e.formal===true&&e.cid===p.cid&&e.generation===generation(p)&&
  e.firmIndex===firmIndex&&e.worldMs===now&&integer(e.arrivedAt)&&e.arrivedAt<=now&&e.atCounter===true;
}
function resolveProvider(s,firmIndex,now,readProvider){
 const e=readProvider?.({firmIndex,worldMs:now});
 if(e?.scope!=='official-clinic-duty-v1'||e.formal!==true||e.firmIndex!==firmIndex||e.worldMs!==now||
  !key(e.cid)||!integer(e.generation,1)||!integer(e.role,0,1)||e.checkedIn!==true)return null;
 if(e.kind==='player'){
  const p=s.people?.[e.actorId];
  if(!p||terminal(p)||p.cid!==e.cid||generation(p)!==e.generation||p.firm!==firmIndex||p.role!==e.role||
   !p.work||p.suspended||!s.firms[firmIndex].staff?.includes(e.actorId))return null;
 }else if(e.kind==='npc'){
  if(e.entityIndex!==firmIndex*5+e.role||!s.npcs?.[e.entityIndex]||terminal(s.npcs[e.entityIndex]))return null;
 }else return null;
 // A trusted internal authority, not a source schedule or client field,
 // admits the exact current identity. Never expose provider CID publicly.
 return {kind:e.kind,role:e.role};
}
export function performFormalClinicCare(s,actorId,firmIndex,requestId,{recover,serverSpot,atHospital,requirePresence=true,readArrival,readProvider,requireArrival=false,requireProvider=false}={}){
 if(!key(actorId)||!key(requestId)||!integer(firmIndex)||!integer(s?.now)||!integer(s.tick))return fail('invalid-formal-request');
 const p=s.people?.[actorId],f=s.firms?.[firmIndex];
 if(!p||!key(p.cid)||!integer(generation(p),1)||terminal(p))return fail('formal-identity-unavailable');
 if(!f||f.sector!==4||f.open!==true||f.sealed||!integer(f.city)||!integer(f.cash)||!integer(f.stock))return fail('hospital-unavailable');
 const rows=Array.isArray(p.formalClinicReceipts)?p.formalClinicReceipts:[];
 const previous=rows.find(r=>r?.schema===receiptSchema&&r.requestId===requestId);
 if(previous){
  if(previous.firmId!==firmIndex||previous.cid!==p.cid||previous.generation!==generation(p))return fail('request-conflict');
  return {ok:true,replay:true,delta:0,message:'原护理已核实，无重复结算',receipt:previous};
 }
 const hp=health(p),energy=p.energy;
 if(!integer(hp,1,100)||!integer(energy,0,100)||!integer(f.stock,1)||f.cash>Number.MAX_SAFE_INTEGER-12)return fail('invalid-state-or-stock');
 if(!(energy<=60||hp<100||Object.keys(p.habits||{}).length))return fail('care-not-needed');
 const presence=typeof atHospital==='function'&&serverSpot&&typeof serverSpot.room==='string'&&serverSpot.room!=='street'&&Number.isSafeInteger(serverSpot.x)&&Number.isSafeInteger(serverSpot.y)&&atHospital(f,serverSpot)===true;
 if(requirePresence&&!presence)return fail('hospital-presence-required');
 const arrived=verifiedArrival(p,firmIndex,s.now,readArrival)===true;
 const provider=resolveProvider(s,firmIndex,s.now,readProvider);
 if(requireArrival&&!arrived)return fail('formal-arrival-unverified');
 if(requireProvider&&!provider)return fail('formal-provider-unverified');
 if(typeof recover!=='function')return fail('existing-recovery-unavailable');
 // Stage only the existing habit recovery fields so an exception cannot
 // partially mutate the source. No other player's state is touched.
 const copy={...p,habits:p.habits===undefined?undefined:structuredClone(p.habits)};
 recover(copy,45);
 const nextHealth=Math.min(100,hp+35),nextEnergy=Math.min(100,energy+40);
 const receipt={schema:receiptSchema,formal:true,requestId,cid:p.cid,generation:generation(p),
  firmId:firmIndex,city:f.city,worldMs:s.now,healthBefore:hp,healthAfter:nextHealth,
  energyBefore:energy,energyAfter:nextEnergy,stockUsed:1,amount:12,currency:'联邦币',
  hospitalPresenceVerified:presence===true,arrivalVerified:arrived,providerVerified:!!provider,providerRole:provider?.role??null,
  careKind:'existing-hospital-care',settlement:'existing-society-receipt'};
 // Model mutations and private evidence participate in the exact same
 // existing society_receipts atomic D1 batch and bank trigger. Never write
 // wallets, duplicate the charge, or import isolated-pilot balances here.
 p.health=nextHealth;p.energy=nextEnergy;
 if(p.habits!==undefined)p.habits=copy.habits;
 p.formalClinicReceipts=[receipt,...rows].slice(0,12);
 f.stock--;f.cash+=12;
 return {ok:true,replay:false,delta:-12,message:'医院护理完成 · 体力 '+p.energy,receipt};
}
export function viewFormalClinicReceipts(person){
 if(!person||!key(person.cid)||!integer(generation(person),1))return [];
 return (Array.isArray(person.formalClinicReceipts)?person.formalClinicReceipts:[])
  .filter(x=>x?.schema===receiptSchema&&x.formal===true&&x.cid===person.cid&&x.generation===generation(person))
  .map(({cid,generation,...publicToOwner})=>({...publicToOwner})).slice(0,12);
}
