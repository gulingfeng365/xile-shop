// Formal contract batch provenance. Only existing freight transaction performs
// transfers and stock movement. Explicit seller authorization does not change
// original contract, price, carrier, bank, or any owner's existing rights.
const schema='world63-formal-batch-freight-v1',lotSchema='world63-formal-manufacturing-lot-v1';
const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const key=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const gen=p=>p?.generation===undefined?1:p.generation;
const fail=reason=>({ok:false,reason});
const active=f=>f&&f.open===true&&!f.sealed&&int(f.city)&&int(f.stock)&&int(f.cash);
const lots=f=>Array.isArray(f?.formalManufacturingLots)?f.formalManufacturingLots:[];
const lot=(f,id)=>lots(f).find(q=>q?.schema===lotSchema&&q.id===id);
function inspected(l){
 return l?.formal===true&&l.status==='passed'&&int(l.held,1,3)&&int(l.units,2,3)&&int(l.shipped,0,l.units)&&
  int(l.released,0,l.units)&&l.held+l.shipped+l.released===l.units&&l.inspection?.scope==='formal-stock-source-consistency-v1'&&
  key(l.inspection.cid)&&int(l.inspection.generation,1)&&l.inspection.role===2&&l.inspection.verifiedHeld===l.units&&
  l.inspection.siteSample===true&&!(l.operator?.cid===l.inspection.cid&&l.operator?.generation===l.inspection.generation);
}
const offerActive=l=>l?.freightOffer?.schema===schema&&l.freightOffer.active===true;
function permitted(s,id,sourceId,spot,atWork){
 const p=s?.people?.[id],f=s?.firms?.[sourceId];
 return key(id)&&int(sourceId)&&active(f)&&f.sector===7&&p&&key(p.cid)&&int(gen(p),1)&&p.firm===sourceId&&
  [2,4].includes(p.role)&&f.staff?.includes(id)&&p.work&&typeof p.work.done==='boolean'&&int(p.work.last)&&int(p.work.elapsed)&&!p.incident&&!p.suspended&&
  p.health!==0&&p.deceased!==true&&p.lifeStatus!=='deceased'&&spot&&spot.room!=='street'&&typeof spot.room==='string'&&
  int(spot.x,0,839)&&int(spot.y,0,559)&&typeof atWork==='function'&&atWork(f,spot)===true;
}
function contract(s,buyerId,sourceId){
 const b=s?.firms?.[buyerId],f=s?.firms?.[sourceId];
 return int(buyerId)&&int(sourceId)&&active(b)&&active(f)&&b.sector===6&&f.sector===7&&b.city!==f.city&&b.contract===sourceId;
}
export function offerFormalBatchFreight(s,id,sourceId,buyerId,lotId,request,{spot,atWork,cancel=false}={}){
 if(!permitted(s,id,sourceId,spot,atWork)||!key(lotId)||!key(request)||!int(s.now))return fail('actual-existing-release-authority-required');
 const f=s.firms[sourceId],p=s.people[id],l=lot(f,lotId);
 if(!l)return fail('lot-unavailable');
 if(cancel){
  if(!offerActive(l))return fail('offer-unavailable');
  l.freightOffer=null;return {ok:true,message:'已撤销该批次跨城指定，无扣费'};
 }
 if(!inspected(l)||offerActive(l)||!contract(s,buyerId,sourceId))return fail('existing-cross-city-contract-required');
 l.freightOffer={schema,active:true,buyerFirmId:buyerId,offeredAt:s.now,request,
  authority:{cid:p.cid,generation:gen(p),role:p.role},units:1};
 return {ok:true,message:'已向现有跨城合同指定已检批次一份；待原货运调度'};
}
// Same selection in canonical freight when existing contract already exists.
// No selection for an unapproved batch, missing contract or changed buyer.
export function chooseFormalBatchFreight(s,buyerId){
 const b=s?.firms?.[buyerId],sourceId=b?.contract;
 if(!contract(s,buyerId,sourceId))return null;
 const f=s.firms[sourceId],candidates=lots(f).filter(l=>inspected(l)&&offerActive(l)&&l.freightOffer.buyerFirmId===buyerId&&l.freightOffer.units===1);
 candidates.sort((a,b)=>a.freightOffer.offeredAt-b.freightOffer.offeredAt||a.id.localeCompare(b.id));
 return candidates[0]?{sourceId,buyerId,lotId:candidates[0].id}:null;
}
// Canonical transfer callback must execute only the existing exact
// transfer(b,source,30);transfer(b,truck,3);source.stock--;source.orders++;
 // b.freight={carrier,source,due,delayed:false}. No second financial posting.
export function dispatchFormalBatchFreight(s,choice,carrierId,canonical){
 if(!choice||!contract(s,choice.buyerId,choice.sourceId)||!int(carrierId)||!int(s.tick)||typeof canonical!=='function')return fail('dispatch-unavailable');
 const b=s.firms[choice.buyerId],f=s.firms[choice.sourceId],truck=s.firms[carrierId],l=lot(f,choice.lotId);
 if(!active(truck)||truck.sector!==8||carrierId!==f.city*12+8||!inspected(l)||!offerActive(l)||
  l.freightOffer.buyerFirmId!==choice.buyerId||b.freight||b.cash<80||!int(b.material??0,0,1)||
  f.stock>=Number.MAX_SAFE_INTEGER||f.cash>Number.MAX_SAFE_INTEGER-30||truck.cash>Number.MAX_SAFE_INTEGER-3||!int(f.orders??0))return fail('original-freight-preconditions');
 const receivedHistory=Array.isArray(b.formalReceivedBatches)?b.formalReceivedBatches:b.formalReceivedBatches===undefined?[]:null;
 if(!receivedHistory||receivedHistory.length>=512)return fail('destination-label-capacity');
 const previous=Array.isArray(l.freightTransfers)?l.freightTransfers:l.freightTransfers===undefined?[]:null;
 if(!previous)return fail('transfer-history-unavailable');
 const transferId='freight:'+choice.buyerId+':'+s.tick+':'+l.id;
 if(previous.some(t=>t.id===transferId))return fail('transfer-replay');
 // Only the exact canonical transfer callback may mutate these fields.
 const before={buyerCash:b.cash,sourceCash:f.cash,sourceStock:f.stock,sourceOrders:f.orders,carrierCash:truck.cash,oldFreight:b.freight};
 const rollback=()=>{b.cash=before.buyerCash;f.cash=before.sourceCash;f.stock=before.sourceStock;
  if(before.sourceOrders===undefined)delete f.orders;else f.orders=before.sourceOrders;truck.cash=before.carrierCash;
  if(before.oldFreight===undefined)delete b.freight;else b.freight=before.oldFreight};
 try{f.stock++;canonical()}catch{rollback();return fail('canonical-freight-failed')}
 const order=b.freight;
 if(b.cash!==before.buyerCash-33||f.cash!==before.sourceCash+30||truck.cash!==before.carrierCash+3||
  f.stock!==before.sourceStock||f.orders!==(before.sourceOrders??0)+1||
  order?.carrier!==carrierId||order?.source!==choice.sourceId||order?.due!==s.tick+1||order?.delayed!==false){rollback();return fail('canonical-freight-delta-mismatch')}
 const transfer={schema,id:transferId,lotId:l.id,sourceFirmId:choice.sourceId,buyerFirmId:choice.buyerId,
  initialCarrierId:carrierId,quantity:1,status:'in-transit',dispatchedTick:s.tick,sourcePayment:30,carrierFee:3,
  vehicleRouteVerified:false,transportTaskId:null,transportEvidence:'existing-timed-freight'};
 l.held--;l.shipped++;l.freightOffer=null;l.freightTransfers=[transfer,...previous];
 if(l.held===0)l.status=l.released?'mixed':'shipped';
 order.formalBatch={schema,transferId,lotId:l.id,sourceFirmId:choice.sourceId,buyerFirmId:choice.buyerId,quantity:1};
 return {ok:true};
}
function locateTransfer(s,buyerId,tag){
 if(tag?.schema!==schema||tag.buyerFirmId!==buyerId||tag.quantity!==1)return null;
 const f=s.firms?.[tag.sourceFirmId],l=lot(f,tag.lotId);
 const t=Array.isArray(l?.freightTransfers)&&l.freightTransfers.find(x=>x.schema===schema&&x.id===tag.transferId&&x.buyerFirmId===buyerId&&x.sourceFirmId===tag.sourceFirmId&&x.quantity===1);
 return t?{l,t}:null;
}
// Call AFTER the existing actual arrival increments material and received.
// Never transfer money here; malformed optional labels do not block paid goods.
export function markFormalBatchArrival(s,buyerId,order,beforeMaterial,beforeReceived){
 const b=s?.firms?.[buyerId],tag=order?.formalBatch,found=locateTransfer(s,buyerId,tag);
 if(!b||!found||found.t.status!=='in-transit'||!int(beforeMaterial)||!int(beforeReceived)||
  b.material!==beforeMaterial+1||b.received!==beforeReceived+1||!int(s.tick)||!int(order.due)||s.tick<order.due||order.source!==tag.sourceFirmId||!int(order.carrier))return false;
 const a=Array.isArray(b.formalReceivedBatches)?b.formalReceivedBatches:b.formalReceivedBatches===undefined?[]:null;
 if(!a||a.length>=512||a.some(x=>x.transferId===tag.transferId)||a.filter(x=>x.status==='received').length>beforeMaterial)return false;
 found.t.status='arrived';found.t.arrivedTick=s.tick;found.t.arrivedCarrierId=order.carrier;
 b.formalReceivedBatches=[...a,{...tag,status:'received',arrivedTick:s.tick,vehicleRouteVerified:false}];
 return true;
}
// Existing produce uses one stored paid material per output event. Assign
// FIFO among received tagged units; no other movement or payment is added.
export function markFormalBatchMaterialConsumed(s,buyerId,beforeMaterial){
 const b=s?.firms?.[buyerId],a=b?.formalReceivedBatches;
 if(!b||!int(beforeMaterial,1)||b.material!==beforeMaterial-1||!Array.isArray(a))return false;
 const waiting=a.filter(x=>x.status==='received');
 if(!waiting.length||waiting.length>beforeMaterial)return false;
 const r=waiting[0],found=locateTransfer(s,buyerId,r);
 if(!found||found.t.status!=='arrived')return false;
 r.status='consumed';r.consumedTick=s.tick;found.t.status='consumed';found.t.consumedTick=s.tick;
 return true;
}
export function viewFormalBatchFreight(f){
 const supplied=lots(f).flatMap(l=>(Array.isArray(l.freightTransfers)?l.freightTransfers:[]).map(t=>({lotId:l.id,buyerFirmId:t.buyerFirmId,status:t.status,quantity:t.quantity,vehicleRouteVerified:false,dispatchTick:t.dispatchedTick,arrivalTick:t.arrivedTick??null})));
 const offers=lots(f).filter(offerActive).map(l=>({lotId:l.id,buyerFirmId:l.freightOffer.buyerFirmId,quantity:1}));
 const received=(Array.isArray(f?.formalReceivedBatches)?f.formalReceivedBatches:[]).map(({lotId,sourceFirmId,status,arrivedTick})=>({lotId,sourceFirmId,status,arrivedTick,vehicleRouteVerified:false}));
 return {formal:true,transportEvidence:'existing-timed-freight',vehicleRouteVerified:false,supplied:supplied.slice(0,32),offers,received:received.slice(-32)};
}
