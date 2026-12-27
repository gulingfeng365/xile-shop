// Formal manufacturing adapter: no new currency, inventory, identity, clock or database.
// Call entirely inside the existing authoritative society transaction, never from
// client JSON. Its receipts describe measured deltas; they do not make transfers.
import {productionBonus} from './world63-career-development.mjs';
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const key=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const validFirm=f=>!!f&&f.open===true&&!f.sealed&&int(f.cash)&&int(f.stock);
const same=(a,b)=>a===b;
const officialIdentity=p=>{const generation=p?.generation===undefined?1:p.generation;return p&&key(p.cid)&&int(generation,1)?{cid:p.cid,generation}:null};
const numeric=(x,otherwise=0)=>int(x)?x:otherwise;
function checkedFirm(s,index,sector){
 if(!int(index)||!validFirm(s?.firms?.[index]))return null;
 const f=s.firms[index];
 if(!int(f.city)||!int(f.sector)||(sector!==undefined&&f.sector!==sector)||!key(f.name))return null;
 return f;
}
function captureActor(s,firmIndex,role,actor,identityOf,attendanceOf){
 if(!int(role)||role>4||!actor||typeof actor!=='object')return null;
 const f=s.firms[firmIndex];let p,sourceId,identity=null,sourceType,form;
 if(actor.kind==='npc'){
  // Existing formal row/array index: not a newly invented CID.
  if(!int(actor.index)||actor.index!==firmIndex*5+role)return null;
  p=s.npcs?.[actor.index]; if(!p||!int(p.funds)||!int(p.skill))return null;
  sourceId='civic-'+actor.index;sourceType='formal-society-npc';
  const proof=identityOf?.({kind:'npc',entityIndex:actor.index,firmIndex,role});
  if(proof?.scope==='official-npc-cid-v1'&&proof.entityIndex===actor.index&&
     proof.firmIndex===firmIndex&&proof.role===role&&proof.formal===true)identity=officialIdentity(proof);
  form={funds:p.funds,skill:p.skill,activity:typeof p.activity==='string'?p.activity:null};
 }else if(actor.kind==='player'){
  if(!key(actor.id)||!Array.isArray(f.staff)||!f.staff.includes(actor.id))return null;
  p=s.people?.[actor.id];if(!p||p.firm!==firmIndex||p.role!==role)return null;
  sourceType='formal-society-player';sourceId=actor.id;identity=officialIdentity(p);
  form={work:p.work&&typeof p.work==='object'?{elapsed:p.work.elapsed,done:p.work.done===true,escrow:numeric(p.work.escrow),delivered:p.work.delivered===true}:null};
 }else return null;
 const attendance=identity&&attendanceOf?.({sourceType,sourceId,firmIndex,role,...identity});
 // On-duty requires positive server-owned physical attendance evidence, not
 // source activity text or a client-provided position. An observed payroll
 // delta remains a financial observation even if that proof is not available.
 const presence=attendance?.scope==='official-duty-arrival-v1'&&attendance.formal===true&&
  attendance.firmIndex===firmIndex&&attendance.role===role&&attendance.cid===identity?.cid&&
  attendance.generation===identity?.generation&&attendance.onDuty===true&&
  int(attendance.arrivedAt)&&attendance.arrivedAt<=s.now&&attendance.worldMs===s.now;
 return {sourceType,sourceId,role,identity,confirmedDuty:presence===true,...form};
}
const firmFields=f=>({city:f.city,sector:f.sector,cash:f.cash,stock:f.stock,orders:numeric(f.orders),material:numeric(f.material),tuned:f.tuned===true});
export function captureFormalManufacturing(s,{firmIndex,role,actor,sourceIndex=null,sourceMode='local-stock',identityOf,attendanceOf,ordinaryUpgradedLine=false}={}){
 const f=checkedFirm(s,firmIndex,7);if(!f||!int(s.now)||!int(s.tick)||!int(s.treasury)||!['local-stock','received-material','shipment'].includes(sourceMode))return null;
 const employee=captureActor(s,firmIndex,role,actor,identityOf,attendanceOf);if(!employee)return null;
 let source=null;
 if(sourceMode!=='received-material'){
  const g=checkedFirm(s,sourceIndex);
  if(!g||sourceIndex===firmIndex||g.city!==f.city||(sourceMode==='local-stock'&&g.sector!==8)||(sourceMode==='shipment'&&g.sector!==6))return null;
  // Sector-specific downstream relationship must be validated by the existing
  // canonical deliver command; this capture only measures the actual buyer.
  source={id:sourceIndex,...firmFields(g)};
 }else if(sourceIndex!==null)return null;
 const line=sourceMode==='shipment'?s.firms[sourceIndex]:f;
 const bonus=ordinaryUpgradedLine?productionBonus(line):0;
 return {formal:true,worldMs:s.now,tick:s.tick,treasury:s.treasury,firm:{id:firmIndex,...firmFields(f)},sourceMode,source,actor:employee,
  ...(bonus?{technologyOutput:bonus}:{})};
}
function sameContext(a,b){
 return a?.formal===true&&b?.formal===true&&same(a.worldMs,b.worldMs)&&same(a.tick,b.tick)&&
  same(a.firm.id,b.firm.id)&&same(a.sourceMode,b.sourceMode)&&same(a.source?.id,b.source?.id)&&
  same(a.actor.sourceId,b.actor.sourceId)&&same(a.actor.sourceType,b.actor.sourceType)&&same(a.actor.role,b.actor.role)&&
  same(a.actor.identity?.cid,b.actor.identity?.cid)&&same(a.actor.identity?.generation,b.actor.identity?.generation);
}
const measured=(a,b,name)=>b[name]-a[name];
export function deriveFormalManufacturingReceipt(before,after,{operationId,expectedPay,kind='production'}={}){
 if(!sameContext(before,after)||!key(operationId)||!['production','shipment'].includes(kind)||!int(expectedPay))return null;
 const a=before,b=after,fa=a.firm,fb=b.firm;
 if(a.technologyOutput!==b.technologyOutput||![0,1,2].includes(a.technologyOutput??0))return null;
 if(measured(a,b,'treasury')!==2)return null;
 let detail;
 if(kind==='production'){
  if(a.sourceMode==='shipment'||expectedPay<1)return null;
  const output=(fa.tuned?3:2)+(a.technologyOutput??0);
  if(measured(fa,fb,'stock')!==output||fb.tuned)return null;
  const local=a.sourceMode==='local-stock';
  if(measured(fa,fb,'cash')!==-(local?32+expectedPay:2+expectedPay))return null;
  if(local){
   if(!a.source||!b.source||measured(a.source,b.source,'cash')!==30||
      measured(a.source,b.source,'stock')!==-1||measured(a.source,b.source,'orders')!==1||
      measured(fa,fb,'material')!==0)return null;
  } else if(measured(fa,fb,'material')!==-1)return null;
  if(a.actor.sourceType==='formal-society-npc'){
   if(measured(a.actor,b.actor,'funds')!==expectedPay||measured(a.actor,b.actor,'skill')!==1)return null;
  }else{
   if(!a.actor.work||!b.actor.work||a.actor.work.done||!b.actor.work.done||
      a.actor.work.escrow!==0||b.actor.work.escrow!==expectedPay)return null;
  }
  detail={rawUsed:1,output,rawPurchase:local?30:0,publicFee:2,
   wagePosted:a.actor.sourceType==='formal-society-npc'?expectedPay:0,
   wageEscrow:a.actor.sourceType==='formal-society-player'?expectedPay:0,
   payrollFinal:a.actor.sourceType==='formal-society-npc',
   factoryCashDelta:measured(fa,fb,'cash')};
 }else{
  if(a.sourceMode!=='shipment'||expectedPay!==0||!a.source||!b.source)return null;
  const output=(a.source.tuned?3:2)+(a.technologyOutput??0);
  if(measured(fa,fb,'stock')!==-1||measured(fa,fb,'cash')!==30||
     measured(fa,fb,'orders')!==1||measured(a.source,b.source,'cash')!==-32||
     measured(a.source,b.source,'stock')!==output||b.source.tuned)return null;
  if(a.actor.sourceType==='formal-society-player'&&(!a.actor.work?.done||a.actor.work?.delivered||!b.actor.work?.delivered))return null;
  if(a.actor.sourceType==='formal-society-npc')return null; // existing formal NPC period does not execute the player delivery command
  detail={shipped:1,salesRevenue:30,buyerCost:32,buyerOutput:output,publicFee:2};
 }
 return {schema:'world63-formal-manufacturing-receipt-v1',formal:true,operationId,kind,
  worldMs:a.worldMs,tick:a.tick,firmId:fa.id,city:fa.city,partnerFirmId:a.source?.id??null,
  actor:{sourceType:a.actor.sourceType,sourceId:a.actor.sourceId,role:a.actor.role,
   cid:a.actor.identity?.cid??null,generation:a.actor.identity?.generation??null,
   identityVerified:!!a.actor.identity,physicalDutyVerified:a.actor.confirmedDuty&&b.actor.confirmedDuty},
  ...detail,...(a.technologyOutput?{technologyOutput:a.technologyOutput}:{}),
  qualityVerified:false,qualityReason:'no-independent-formal-quality-receipt',currency:'联邦币'};
}
// Pure append; returns existing rows for duplicate requests. The sole owner of
// the existing society revision may persist this alongside the measured
// mutation. Never copy an isolated pilot receipt into the formal record.
export function appendFormalManufacturingReceipt(existing,receipt){
 const rows=Array.isArray(existing)?existing:[];
 if(receipt?.schema!=='world63-formal-manufacturing-receipt-v1'||receipt.formal!==true||!key(receipt.operationId))return rows;
 if(rows.some(x=>x.operationId===receipt.operationId))return rows;
 return [receipt,...rows].slice(0,32);
}
export function publicManufacturingEvidence(rows){
 // Public totals deliberately contain no actual player UID, CID or funds.
 const r=(Array.isArray(rows)?rows:[]).filter(x=>x?.schema==='world63-formal-manufacturing-receipt-v1'&&x.formal===true);
 return {formal:true,observedReceipts:r.length,production:r.filter(x=>x.kind==='production').length,
  shipments:r.filter(x=>x.kind==='shipment').length,physicalDutyVerified:r.filter(x=>x.actor?.physicalDutyVerified).length,
  identityUnresolved:r.filter(x=>!x.actor?.identityVerified).length,
  independentlyQualityVerified:r.filter(x=>x.qualityVerified).length,historyBounded:true};
}
