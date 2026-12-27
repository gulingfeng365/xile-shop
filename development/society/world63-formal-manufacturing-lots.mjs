// Explicit formal manufacturing batch workflow. Uses existing official firm,
// stock, paid material, actual employment and wage escrow; no new DB/ledger.
const schema='world63-formal-manufacturing-lot-v1';
const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const key=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const generation=p=>p?.generation===undefined?1:p.generation;
const fail=reason=>({ok:false,reason});
const HOLD_LIMIT=10,HISTORY_LIMIT=128;
function actual(s,id,firmId,roles,spot,atWork,{done=null,energy=0}={}){
 const f=s?.firms?.[firmId],p=s?.people?.[id];
 if(!key(id)||!int(firmId)||!int(s?.now)||!f||f.sector!==7||f.open!==true||f.sealed||!int(f.stock)||!int(f.cash)||
  !p||!key(p.cid)||!int(generation(p),1)||p.health===0||p.deceased===true||p.lifeStatus==='deceased'||p.incident||p.suspended||
  p.firm!==firmId||!roles.includes(p.role)||!f.staff?.includes(id)||!p.work||typeof p.work.done!=='boolean'||!int(p.work.elapsed)||!int(p.work.last)||!int(p.energy,energy,100))return null;
 if(done!==null&&(p.work.done===true)!==done)return null;
 if(!spot||spot.room==='street'||typeof spot.room!=='string'||!int(spot.x,0,839)||!int(spot.y,0,559)||typeof atWork!=='function'||atWork(f,spot)!==true)return null;
 return {f,p};
}
function validLot(l){
 return l?.schema===schema&&key(l.id)&&key(l.operator?.cid)&&int(l.operator?.generation,1)&&int(l.units,2,3)&&
  int(l.held,0,l.units)&&int(l.shipped,0,l.units)&&int(l.released,0,l.units)&&l.held+l.shipped+l.released===l.units&&
  ['pending','passed','shipped','released','mixed'].includes(l.status);
}
function rows(f){
 if(f.formalManufacturingLots===undefined)return [];
 if(!Array.isArray(f.formalManufacturingLots)||f.formalManufacturingLots.some(l=>!validLot(l)))return null;
 return f.formalManufacturingLots;
}
const heldTotal=a=>a.reduce((sum,l)=>sum+l.held,0);
const lotBy=(a,id)=>a.find(l=>l.id===id);
const inspectionValid=l=>l?.inspection?.scope==='formal-stock-source-consistency-v1'&&key(l.inspection.cid)&&int(l.inspection.generation,1)&&l.inspection.role===2&&l.inspection.verifiedHeld===l.units&&l.inspection.siteSample===true&&!(l.operator.cid===l.inspection.cid&&l.operator.generation===l.inspection.generation);
const sameActor=(p,a)=>p.cid===a?.cid&&generation(p)===a?.generation;
export function prepareFormalLot(s,id,firmId,request,{spot,atWork}={}){
 const v=actual(s,id,firmId,[0,1],spot,atWork,{done:false,energy:10});
 if(!v||!key(request))return fail('actual-operator-workplace-required');
 const a=rows(v.f),lotId=a&&'lot:'+firmId+':'+s.now+':'+(a.length+1);
 if(!a||a.length>=HISTORY_LIMIT||!key(lotId)||lotBy(a,lotId)||heldTotal(a)+3>HOLD_LIMIT)return fail('lot-capacity-or-request-conflict');
 return {ok:true,lotId,operator:{cid:v.p.cid,generation:generation(v.p)},stockBefore:v.f.stock};
}
// Call after canonical formal duty produced goods and reserved the original
// job wage; the candidate must fail/rollback the existing entire transaction
// if this reservation cannot be tied to that exact measured production.
export function reserveFormalLot(s,id,firmId,prepared,receipt,{spot,atWork}={}){
 const v=actual(s,id,firmId,[0,1],spot,atWork,{done:true});
 if(!v||prepared?.ok!==true||!sameActor(v.p,prepared.operator))return fail('operator-changed');
 const a=rows(v.f),r=receipt;
 if(!a||a.length>=HISTORY_LIMIT||!r||!key(r.operationId)||r.formal!==true||r.schema!=='world63-formal-manufacturing-receipt-v1'||r.kind!=='production'||r.firmId!==firmId||
  r.actor?.sourceType!=='formal-society-player'||r.actor.sourceId!==id||!sameActor(v.p,r.actor)||
  r.technologyOutput!=null||r.rawUsed!==1||!int(r.output,2,3)||v.f.stock!==prepared.stockBefore+r.output||
  r.wageEscrow!==v.p.work.escrow||!int(r.wageEscrow,1)||heldTotal(a)+r.output>HOLD_LIMIT||lotBy(a,prepared.lotId))return fail('measured-production-not-verified');
 const mode=r.rawPurchase===30&&int(r.partnerFirmId)?'local-stock':r.rawPurchase===0&&r.partnerFirmId===null?'received-material':null;
 if(!mode)return fail('raw-source-unverified');
 // No invented wheat batch. Reference the real measured source purchase or
 // previously paid material withdrawal; upstream exact physical lot unknown.
 const lot={schema,id:prepared.lotId,formal:true,firmId,sourceOperation:r.operationId,createdAt:s.now,
  operator:prepared.operator,units:r.output,held:r.output,shipped:0,released:0,status:'pending',
  raw:{mode,partnerFirmId:r.partnerFirmId,unitsUsed:1,purchase:r.rawPurchase,upstreamBatchId:null,upstreamBatchVerified:false},
  processing:{publicFee:r.publicFee,operatorWageEscrow:r.wageEscrow,siteSample:true},inspection:null};
 v.f.stock-=lot.held;v.f.formalManufacturingLots=[lot,...a];
 return {ok:true,lotId:lot.id,held:lot.held};
}
// Independent existing formal employee role2 inspects actual held units and
// matching source/quantity receipt. This is a game stock/source consistency
// inspection, not a fabricated laboratory measurement or quality score.
export function inspectFormalLot(s,id,firmId,lotId,jobPay,{spot,atWork}={}){
 const v=actual(s,id,firmId,[2],spot,atWork,{done:false,energy:10});
 if(!v||!key(lotId)||!int(jobPay,1)||v.f.cash<jobPay||v.p.work.escrow)return fail('actual-inspector-workplace-wage-required');
 const a=rows(v.f),l=a&&lotBy(a,lotId);
 if(!l||l.status!=='pending'||l.held!==l.units||sameActor(v.p,l.operator)||!l.raw||l.raw.unitsUsed!==1||
  !['local-stock','received-material'].includes(l.raw.mode)||!key(l.sourceOperation))return fail('independent-batch-proof-required');
 const evidence={scope:'formal-stock-source-consistency-v1',at:s.now,cid:v.p.cid,generation:generation(v.p),role:2,
  verifiedHeld:l.held,upstreamBatchVerified:false,siteSample:true,actualWorkEscrow:jobPay};
 // Existing formal wage/collection path, no direct wallet posting.
 v.f.cash-=jobPay;v.p.work.escrow=jobPay;v.p.work.done=true;v.p.energy-=10;
 l.inspection=evidence;l.status='passed';
 return {ok:true,lotId,message:'批次实际库存与来源核验完成 · 工资已按原班次托管'};
}
// Stage exactly one quality-approved unit for the canonical existing deliver.
// Caller must execute and verify the normal deliver in the same existing
// society transaction; failed later check must abort the entire transaction.
export function stageFormalLotShipment(s,id,firmId,lotId,{spot,atWork}={}){
 const v=actual(s,id,firmId,[0,1,2,3,4],spot,atWork,{done:true});
 if(!v||v.p.work.delivered||!key(lotId)||v.f.stock>=Number.MAX_SAFE_INTEGER)return fail('actual-shipment-workplace-required');
 const a=rows(v.f),l=a&&lotBy(a,lotId);
 if(!l||l.status!=='passed'||l.held-(l.freightOffer?.active===true?1:0)<1||!inspectionValid(l))return fail('independent-quality-not-passed');
 const beforeStock=v.f.stock,beforeCash=v.f.cash,heldBefore=l.held;
 // Do not alter held accounting until the normal stock-consuming deliver
 // proves success below. The staged unit is private to this transaction.
 v.f.stock++;
 return {ok:true,lotId,firmId,beforeStock,beforeCash,heldBefore};
}
export function finishFormalLotShipment(s,stage,receipt){
 const f=s?.firms?.[stage?.firmId],a=f&&rows(f),l=a&&lotBy(a,stage?.lotId);
 if(stage?.ok!==true||!l||l.status!=='passed'||l.held!==stage.heldBefore||!receipt||receipt.formal!==true||
  receipt.schema!=='world63-formal-manufacturing-receipt-v1'||receipt.kind!=='shipment'||receipt.technologyOutput!=null||receipt.firmId!==stage.firmId||
  receipt.shipped!==1||receipt.salesRevenue!==30||receipt.buyerCost!==32||f.stock!==stage.beforeStock||f.cash!==stage.beforeCash+30)return fail('real-shipment-not-verified');
 l.held--;l.shipped++;l.lastShipment={at:s.now,sourceOperation:receipt.operationId,partnerFirmId:receipt.partnerFirmId,revenue:receipt.salesRevenue};
 if(l.held===0)l.status=l.released?'mixed':'shipped';
 return {ok:true};
}
export function releaseFormalLot(s,id,firmId,lotId,{spot,atWork}={}){
 const v=actual(s,id,firmId,[2,4],spot,atWork);
 if(!v)return fail('actual-inspector-or-manager-required');
 const a=rows(v.f),l=a&&lotBy(a,lotId);
 if(!l||l.status!=='passed'||!inspectionValid(l)||l.freightOffer?.active===true||l.held<1||v.f.stock>Number.MAX_SAFE_INTEGER-l.held)return fail('quality-hold-unavailable');
 v.f.stock+=l.held;l.released+=l.held;l.held=0;l.status=l.shipped?'mixed':'released';
 return {ok:true,message:'已检批次剩余产物入正式普通库存'};
}
export function viewFormalManufacturingLots(f){
 const a=rows(f);if(!a)return {formal:true,available:false};
 return {formal:true,available:true,heldUnits:heldTotal(a),lots:a.slice(0,32).map(l=>({id:l.id,units:l.units,held:l.held,shipped:l.shipped,released:l.released,status:l.status,
  rawMode:l.raw?.mode??null,upstreamBatchVerified:false,qualityStockSourceVerified:!!l.inspection,createdAt:l.createdAt,inspectedAt:l.inspection?.at??null}))};
}
