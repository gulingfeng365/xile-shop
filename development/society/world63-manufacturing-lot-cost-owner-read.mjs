// Original formal manufacturing batch and tagged freight closure. No new
// transaction, no ownership, no paid payroll or gross/net profit inference.
export const manufacturingLotCostAuthority=Symbol('formal economy owner');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=s=>typeof s==='string'&&s.length>0&&s.length<=160;
const scope=h=>['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(h?.epochId)&&[h.epochAt,h.worldVersion,h.worldMs].every(nat)&&h.worldVersion>0&&h.worldMs>=h.epochAt;
const lotSchema='world63-formal-manufacturing-lot-v1',receiptSchema='world63-formal-manufacturing-receipt-v1',freightSchema='world63-formal-batch-freight-v1';
const MAX_FIRMS=2048,MAX_RECEIPTS=16384,MAX_LOTS=4096,tickMs=14400000;
export function manufacturingLotCostQuery(h){
 if(!scope(h))return null;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs) AS (VALUES(?,?,?,?)),
 firms AS MATERIALIZED (SELECT entity_id,revision,body FROM society_entities WHERE kind='firms' LIMIT ${MAX_FIRMS+1}),
 receipts AS MATERIALIZED (SELECT actor,request_id,version,world_ms,delta,command FROM society_receipts LIMIT ${MAX_RECEIPTS+1}),
 cap AS (SELECT (SELECT count(*) FROM firms) firmsScanned,(SELECT count(*) FROM receipts) receiptsScanned,
 (SELECT count(*) FROM firms)<=${MAX_FIRMS} AND (SELECT count(*) FROM receipts)<=${MAX_RECEIPTS} AND EXISTS(SELECT 1 FROM society_world w
 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) e ON e.request_id=s.epochId AND e.world_ms=s.epochAt
 WHERE w.singleton=1 AND w.version=s.worldVersion AND json_extract(w.body,'$.now')=s.worldMs AND json_extract(w.body,'$.format')=2) ready FROM s),
 actions AS MATERIALIZED (SELECT r.*,CASE WHEN json_valid(command) THEN command ELSE '{}' END obj FROM receipts r CROSS JOIN s CROSS JOIN cap
 WHERE cap.ready AND r.actor<>'' AND r.delta=0 AND r.world_ms BETWEEN s.epochAt AND s.worldMs
 AND r.version>CASE WHEN s.epochId='national-initial-world.formal.v2' THEN 2 ELSE 1 END AND r.version<=s.worldVersion AND
 CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='duty' AND json_extract(command,'$.op') IN ('manufacturing-batch','manufacturing-inspect') ELSE 0 END),
 lotRows AS MATERIALIZED (SELECT f.entity_id firmId,json_extract(f.body,'$.city') city,f.body,j.value lot
 FROM firms f CROSS JOIN s CROSS JOIN cap JOIN json_each(f.body,'$.formalManufacturingLots') j
 WHERE cap.ready AND f.revision BETWEEN 1 AND s.worldVersion AND json_type(f.body,'$.sector')='integer' AND json_extract(f.body,'$.sector')=7
 AND json_type(f.body,'$.city')='integer' AND json_extract(f.body,'$.city') BETWEEN 0 AND 62
 AND json_type(f.body,'$.formalManufacturingLots')='array' AND json_array_length(f.body,'$.formalManufacturingLots')<=128 AND j.type='object' LIMIT ${MAX_LOTS+1}),
 lots AS MATERIALIZED (SELECT l.firmId,l.city,l.lot,json_extract(l.lot,'$.id') lotId,json_extract(l.lot,'$.sourceOperation') op,
 (SELECT json_group_array(json(j.value)) FROM json_each(l.body,'$.manufacturingEvidence') j
 WHERE json_type(l.body,'$.manufacturingEvidence')='array' AND json_array_length(l.body,'$.manufacturingEvidence')<=32 AND j.type='object'
 AND json_extract(j.value,'$.operationId')=json_extract(l.lot,'$.sourceOperation')) production
 FROM lotRows l WHERE (SELECT count(*) FROM lotRows)<=${MAX_LOTS}),
 proof AS MATERIALIZED (SELECT l.*,
 (SELECT count(*) FROM actions a WHERE a.actor=json_extract(l.production,'$[0].actor.sourceId') AND a.request_id=l.op
 AND a.world_ms=json_extract(l.lot,'$.createdAt') AND json_extract(a.obj,'$.op')='manufacturing-batch' AND json_extract(a.obj,'$.request')=a.request_id) productionCommand,
 (SELECT count(*) FROM actions a JOIN society_entities p ON p.kind='people' AND p.entity_id=a.actor
 WHERE a.actor<>json_extract(l.production,'$[0].actor.sourceId') AND a.world_ms=json_extract(l.lot,'$.inspection.at')
 AND json_extract(a.obj,'$.op')='manufacturing-inspect' AND json_extract(a.obj,'$.request')=a.request_id AND json_extract(a.obj,'$.lotId')=l.lotId
 AND json_extract(p.body,'$.cid')=json_extract(l.lot,'$.inspection.cid') AND coalesce(json_extract(p.body,'$.generation'),1)=json_extract(l.lot,'$.inspection.generation')
 AND p.revision BETWEEN 1 AND (SELECT worldVersion FROM s)) inspectionCommand
 FROM lots l),
 transferRows AS MATERIALIZED (SELECT l.firmId,l.lotId,j.value transfer,
 json_extract(j.value,'$.buyerFirmId') buyerId,json_extract(j.value,'$.initialCarrierId') carrierId,json_extract(j.value,'$.id') transferId
 FROM lots l JOIN json_each(l.lot,'$.freightTransfers') j WHERE json_type(l.lot,'$.freightTransfers')='array' AND json_array_length(l.lot,'$.freightTransfers')<=3 AND j.type='object'),
 transferProof AS MATERIALIZED (SELECT t.firmId,t.lotId,t.transfer,json_extract(b.body,'$.city') buyerCity,json_extract(b.body,'$.sector') buyerSector,
 json_extract(b.body,'$.contract') currentContract,json_extract(c.body,'$.city') carrierCity,json_extract(c.body,'$.sector') carrierSector,
 (SELECT json_group_array(json(j.value)) FROM json_each(b.body,'$.formalReceivedBatches') j WHERE json_type(b.body,'$.formalReceivedBatches')='array'
 AND json_array_length(b.body,'$.formalReceivedBatches')<=512 AND j.type='object' AND json_extract(j.value,'$.transferId')=t.transferId) buyerTags,
 json_extract(b.body,'$.freight.formalBatch') activeTag
 FROM transferRows t LEFT JOIN firms b ON b.entity_id=CAST(t.buyerId AS TEXT) LEFT JOIN firms c ON c.entity_id=CAST(t.carrierId AS TEXT))
 SELECT firmsScanned,receiptsScanned,ready,(SELECT count(*) FROM lotRows) observed,
 (SELECT json_group_array(json_object('firmId',firmId,'city',city,'lot',json(lot),'production',json(production),'productionCommand',productionCommand,'inspectionCommand',inspectionCommand)) FROM proof) lots,
 (SELECT json_group_array(json_object('firmId',firmId,'lotId',lotId,'transfer',json(transfer),'buyerCity',buyerCity,'buyerSector',buyerSector,'currentContract',currentContract,'carrierCity',carrierCity,'carrierSector',carrierSector,'buyerTags',json(buyerTags),'activeTag',json(activeTag))) FROM transferProof) transfers FROM cap`;
 return {sql,params:[h.epochId,h.epochAt,h.worldVersion,h.worldMs]};
}
const validCity=n=>nat(n)&&n<63;
const exactRole=(a,b)=>key(a?.cid)&&a.cid===b?.cid&&nat(a.generation)&&a.generation>0&&a.generation===b.generation;
function costLot(row,h){
 const l=row?.lot,firm=l?.firmId,p=row?.production?.[0],i=l?.inspection,u=l?.units;
 if(!l||l.schema!==lotSchema||l.formal!==true||!nat(firm)||String(firm)!==row.firmId||!validCity(row.city)||!key(l.id)||!key(l.sourceOperation)||
 !nat(l.createdAt)||l.createdAt<h.epochAt||l.createdAt>h.worldMs||!l.id.startsWith('lot:'+firm+':'+l.createdAt+':')||
 !/^[1-9][0-9]{0,2}$/.test(l.id.slice(('lot:'+firm+':'+l.createdAt+':').length))||![2,3].includes(u)||![l.held,l.shipped,l.released].every(nat)||
 l.held+l.shipped+l.released!==u||!['pending','passed','shipped','released','mixed'].includes(l.status)||
 !Array.isArray(row.production)||row.production.length!==1||row.productionCommand!==1||!p||p.schema!==receiptSchema||p.formal!==true||p.kind!=='production'||
 p.operationId!==l.sourceOperation||p.firmId!==firm||p.city!==row.city||p.worldMs!==l.createdAt||p.actor?.sourceType!=='formal-society-player'||
 p.actor.identityVerified!==true||!key(p.actor.sourceId)||![0,1].includes(p.actor.role)||!exactRole(l.operator,p.actor)||p.output!==u||p.rawUsed!==1||
 ![0,30].includes(p.rawPurchase)||p.publicFee!==2||p.wagePosted!==0||p.payrollFinal!==false||!nat(p.wageEscrow)||p.wageEscrow<1||
 !nat(p.rawPurchase+p.publicFee+p.wageEscrow)||p.factoryCashDelta!==-(p.rawPurchase+p.publicFee+p.wageEscrow)||l.raw?.unitsUsed!==1||l.raw.purchase!==p.rawPurchase||
 l.raw.partnerFirmId!==p.partnerFirmId||l.raw.upstreamBatchId!==null||l.raw.upstreamBatchVerified!==false||
 l.processing?.publicFee!==p.publicFee||l.processing.operatorWageEscrow!==p.wageEscrow||l.processing.siteSample!==true||
 (l.raw.mode==='local-stock'?(p.rawPurchase!==30||!nat(p.partnerFirmId)||p.partnerFirmId===firm):
  l.raw.mode==='received-material'?(p.rawPurchase!==0||p.partnerFirmId!==null):true))return null;
 if(l.status==='pending'?(l.held!==u||l.shipped||l.released||i!==null):
 l.status==='passed'?(!l.held||l.released):
 l.status==='released'?(l.held||l.shipped||l.released!==u):
 l.status==='shipped'?(l.held||l.released||l.shipped!==u):
 (l.held||!l.released||!l.shipped))return null;
 let inspectionEscrow=null;
 if(l.status!=='pending'){
  if(!i||i.scope!=='formal-stock-source-consistency-v1'||!key(i.cid)||!nat(i.generation)||i.generation<1||i.role!==2||
   exactRole(l.operator,i)||!nat(i.at)||i.at<l.createdAt||i.at>h.worldMs||i.verifiedHeld!==u||i.siteSample!==true||
   i.upstreamBatchVerified!==false||!nat(i.actualWorkEscrow)||!i.actualWorkEscrow||row.inspectionCommand!==1)return null;
  inspectionEscrow=i.actualWorkEscrow;
 }else if(row.inspectionCommand!==0)return null;
 if(l.freightTransfers!==undefined&&(!Array.isArray(l.freightTransfers)||l.freightTransfers.length>l.shipped||l.freightTransfers.length>3))return null;
 return {firm,city:row.city,id:l.id,op:l.sourceOperation,operator:p.actor.sourceId,createdAt:l.createdAt,units:u,held:l.held,shipped:l.shipped,released:l.released,
  rawMode:l.raw.mode,rawPurchase:p.rawPurchase,fee:p.publicFee,operatorEscrow:p.wageEscrow,inspectionEscrow,expectedFreight:l.freightTransfers?.length??0,freightTransfers:l.freightTransfers??[]};
}
function tagged(t,tag,status){
 if(!tag||tag.schema!==freightSchema||tag.transferId!==t.id||tag.lotId!==t.lotId||tag.sourceFirmId!==t.sourceFirmId||tag.buyerFirmId!==t.buyerFirmId||tag.quantity!==1)return false;
 if(status==='in-transit')return true;
 if(tag.status!==(status==='arrived'?'received':'consumed')||tag.arrivedTick!==t.arrivedTick||tag.vehicleRouteVerified!==false)return false;
 return status==='arrived'||tag.consumedTick===t.consumedTick;
}
function costTransfer(r,l,h){
 const t=r?.transfer;
 if(!l||!l.freightTransfers.some(v=>v?.id===t?.id&&JSON.stringify(v)===JSON.stringify(t))||String(l.firm)!==r.firmId||r.lotId!==l.id||!t||t.schema!==freightSchema||t.sourceFirmId!==l.firm||t.lotId!==l.id||!nat(t.buyerFirmId)||t.buyerFirmId===l.firm||
 !nat(t.dispatchedTick)||t.dispatchedTick<Math.floor(l.createdAt/tickMs)||t.dispatchedTick>Math.floor(h.worldMs/tickMs)||
 t.id!=='freight:'+t.buyerFirmId+':'+t.dispatchedTick+':'+l.id||!nat(t.initialCarrierId)||t.initialCarrierId!==l.city*12+8||
 t.quantity!==1||t.sourcePayment!==30||t.carrierFee!==3||t.vehicleRouteVerified!==false||t.transportTaskId!==null||t.transportEvidence!=='existing-timed-freight'||
 !validCity(r.buyerCity)||r.buyerCity===l.city||r.buyerSector!==6||r.currentContract!==l.firm||r.carrierCity!==l.city||r.carrierSector!==8||
 !['in-transit','arrived','consumed'].includes(t.status)||!Array.isArray(r.buyerTags))return null;
 if(t.status==='in-transit'){
  if(r.buyerTags.length||!tagged(t,r.activeTag,t.status))return null;
 }else{
  if(r.buyerTags.length!==1||r.activeTag?.transferId===t.id||!nat(t.arrivedTick)||t.arrivedTick<t.dispatchedTick+1||t.arrivedTick>Math.floor(h.worldMs/tickMs)||
   !nat(t.arrivedCarrierId)||!tagged(t,r.buyerTags[0],t.status)||
   t.status==='consumed'&&(!nat(t.consumedTick)||t.consumedTick<t.arrivedTick||t.consumedTick>Math.floor(h.worldMs/tickMs)))return null;
 }
 return {id:t.id,sourceCity:l.city,buyerCity:r.buyerCity,status:t.status,sourcePayment:t.sourcePayment,carrierFee:t.carrierFee,buyerDispatchCost:t.sourcePayment+t.carrierFee};
}
export function reconcileManufacturingLotCosts(raw,h,authority){
 if(authority!==manufacturingLotCostAuthority||!scope(h)||raw?.ready!==1||![raw.firmsScanned,raw.receiptsScanned,raw.observed].every(nat)||
 raw.firmsScanned>MAX_FIRMS||raw.receiptsScanned>MAX_RECEIPTS||raw.observed>MAX_LOTS)return null;
 let ls,ts;try{ls=JSON.parse(raw.lots);ts=JSON.parse(raw.transfers)}catch{return null}
 if(!Array.isArray(ls)||ls.length!==raw.observed||!Array.isArray(ts)||ts.length>3*raw.observed)return null;
 const opKeys=new Map(),lotCounts=new Map(),tCounts=new Map(),lots=new Map();
 for(const r of ls){const id=r?.lot?.id,k=JSON.stringify([r?.production?.[0]?.actor?.sourceId,r?.lot?.sourceOperation]);lotCounts.set(id,(lotCounts.get(id)??0)+1);opKeys.set(k,(opKeys.get(k)??0)+1)}
 for(const r of ls){const l=costLot(r,h);if(!l||lotCounts.get(l.id)!==1||opKeys.get(JSON.stringify([l.operator,l.op]))!==1)continue;lots.set(l.id,l)}
 for(const r of ts){const id=r?.transfer?.id;tCounts.set(id,(tCounts.get(id)??0)+1)}
 const transfers=[],perLot=new Map();for(const r of ts){const l=lots.get(r.lotId),t=costTransfer(r,l,h);if(!t||tCounts.get(t.id)!==1)continue;const a=perLot.get(l.id)??[];a.push(t);perLot.set(l.id,a)}
 for(const [id,l] of lots){const a=perLot.get(id)??[];if(a.length>l.expectedFreight||a.length>l.shipped)continue;transfers.push(...a)}
 const byCity=new Map(),fleet=new Map();
 for(const l of lots.values()){
  const r=byCity.get(l.city)??{city:l.city,lots:0,units:0,held:0,shipped:0,released:0,localRawLots:0,receivedRawLots:0,rawPurchaseCash:0,processingFee:0,operatorWageEscrow:0,inspectionWageEscrow:0,inspectedLots:0,verifiedFreightUnits:0,knownBookedCashOut:0};
  const vals={lots:1,units:l.units,held:l.held,shipped:l.shipped,released:l.released,localRawLots:Number(l.rawMode==='local-stock'),receivedRawLots:Number(l.rawMode==='received-material'),
  rawPurchaseCash:l.rawPurchase,processingFee:l.fee,operatorWageEscrow:l.operatorEscrow,inspectionWageEscrow:l.inspectionEscrow??0,inspectedLots:Number(l.inspectionEscrow!==null),verifiedFreightUnits:0,
  knownBookedCashOut:l.rawPurchase+l.fee+l.operatorEscrow+(l.inspectionEscrow??0)};
  for(const [k,v] of Object.entries(vals)){r[k]+=v;if(!nat(r[k]))return null}byCity.set(l.city,r);
 }
 for(const t of transfers){const r=byCity.get(t.sourceCity);if(!r)return null;r.verifiedFreightUnits++;const k=[t.sourceCity,t.buyerCity,t.status].join('/'),v=fleet.get(k)??{sourceCity:t.sourceCity,buyerCity:t.buyerCity,status:t.status,entries:0,sourcePayment:0,carrierFee:0,buyerDispatchCost:0};
  v.entries++;v.sourcePayment+=t.sourcePayment;v.carrierFee+=t.carrierFee;v.buyerDispatchCost+=t.buyerDispatchCost;fleet.set(k,v)}
 const regions=[...byCity.values()].map(v=>({...v,inspectionWageEscrow:v.inspectedLots?v.inspectionWageEscrow:null,unresolvedShippedUnits:v.shipped-v.verifiedFreightUnits,paidOperatorWages:null,paidInspectorWages:null,totalProductionCost:null,netProfit:null}));
 if(regions.some(r=>r.unresolvedShippedUnits<0))return null;
 return {schema:'xl5-formal-manufacturing-lot-costs-v1',formal:true,readOnly:true,unit:'federation-coin',epochId:h.epochId,epochAt:h.epochAt,worldVersion:h.worldVersion,worldMs:h.worldMs,
 coverage:{firmsScanned:raw.firmsScanned,receiptsScanned:raw.receiptsScanned,observedLots:raw.observed,verifiedLots:lots.size,observedFreightTags:ts.length,verifiedFreightTags:transfers.length},
 regions,freight:[...fleet.values()],district:null,costOfGoodsSold:null,paidPayroll:null,totalProductionCost:null,netProfit:null,gdp:null,
 basis:'Verified original lot and cross-city dispatch/arrival/consumption tag. Original manufacturing receipt costs overlap the existing regional manufacturing report. Source payment and buyer dispatch cost represent one transfer, not GDP. Inspector/operator wage escrow is not paid wage; received input cost and subsequent cost of goods sold unknown.'};
}
export async function readManufacturingLotCosts(db,h,authority){
 if(authority!==manufacturingLotCostAuthority||!db?.batch)return null;const q=manufacturingLotCostQuery(h);if(!q)return null;
 const pin=db.prepare("SELECT 1 ok FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2").bind(h.worldVersion,h.worldMs);
 try{const r=await db.batch([pin,db.prepare(q.sql).bind(...q.params),pin]);if(r[0]?.results?.[0]?.ok!==1||r[2]?.results?.[0]?.ok!==1)return null;
 return reconcileManufacturingLotCosts(r[1]?.results?.[0],h,authority)}catch{return null}
}

// Explicit authenticated owner subpanel; current head and canonical territory
// catalogue are supplied by the original statistics host, never by browser.
function regionalLotCosts(raw,territories){
 if(!raw||raw.schema!=='xl5-formal-manufacturing-lot-costs-v1'||raw.formal!==true||raw.readOnly!==true||!Array.isArray(territories)||territories.length!==372||
  !Array.isArray(raw.regions)||!Array.isArray(raw.freight)||raw.freight.length>1024)return null;
 const all=new Map(territories.map(t=>[t.id,t])),cities=territories.filter(t=>t.tier==='city'),states=territories.filter(t=>t.tier==='state'),federal=territories.filter(t=>t.tier==='federal'),districts=territories.filter(t=>t.tier==='district');
 if(all.size!==372||cities.length!==63||states.length!==12||federal.length!==1||federal[0].id!=='YD'||districts.length!==296||
 !states.every(t=>t.parentId==='YD')||!cities.every(t=>all.get(t.parentId)?.tier==='state')||!districts.every(t=>all.get(t.parentId)?.tier==='city'))return null;
 const rows=new Map([...federal,...states,...cities].map(t=>[t.id,{id:t.id,tier:t.tier,name:t.name,cost:null,freight:[]}]));
 const fields=['lots','units','held','shipped','released','localRawLots','receivedRawLots','rawPurchaseCash','processingFee','operatorWageEscrow','inspectedLots','verifiedFreightUnits','knownBookedCashOut','unresolvedShippedUnits'];
 const seen=new Set(),allSources=new Map();
 const ancestry=city=>[city.id,city.parentId,'YD'];
 for(const v of raw.regions){
  const city=cities[v.city];if(!city||seen.has(city.id)||!fields.every(k=>nat(v[k]))||!v.lots||v.held+v.shipped+v.released!==v.units||v.localRawLots+v.receivedRawLots!==v.lots||v.inspectedLots>v.lots||v.verifiedFreightUnits+v.unresolvedShippedUnits!==v.shipped||
   (v.inspectedLots?(!nat(v.inspectionWageEscrow)||v.inspectionWageEscrow<v.inspectedLots):v.inspectionWageEscrow!==null)||
   v.knownBookedCashOut!==v.rawPurchaseCash+v.processingFee+v.operatorWageEscrow+(v.inspectionWageEscrow??0))return null;
  seen.add(city.id);allSources.set(v.city,v.verifiedFreightUnits);
  for(const id of ancestry(city)){
   const row=rows.get(id),a=row.cost??Object.fromEntries([...fields,'inspectionWageEscrow'].map(k=>[k,0]));
   for(const k of fields){a[k]+=v[k];if(!nat(a[k]))return null}
   a.inspectionWageEscrow+=v.inspectionWageEscrow??0;if(!nat(a.inspectionWageEscrow))return null;row.cost=a;
  }
 }
 const transfers=new Map(),keys=new Set();let count=0;
 for(const v of raw.freight){
  const from=cities[v.sourceCity],to=cities[v.buyerCity],k=[v.sourceCity,v.buyerCity,v.status].join('/');
  if(!from||!to||from.id===to.id||keys.has(k)||!allSources.has(v.sourceCity)||!['in-transit','arrived','consumed'].includes(v.status)||!nat(v.entries)||!v.entries||
   v.sourcePayment!==30*v.entries||v.carrierFee!==3*v.entries||v.buyerDispatchCost!==v.sourcePayment+v.carrierFee)return null;
  keys.add(k);count+=v.entries;transfers.set(v.sourceCity,(transfers.get(v.sourceCity)??0)+v.entries);
  const item={source:{id:from.id,name:from.name},buyer:{id:to.id,name:to.name},status:v.status,entries:v.entries,sourcePayment:v.sourcePayment,carrierFee:v.carrierFee,buyerDispatchCost:v.buyerDispatchCost};
  // Same transaction appears once per selected region, including within-state flows.
  for(const id of new Set([...ancestry(from),...ancestry(to)]))rows.get(id).freight.push(item);
 }
 if(count!==raw.coverage.verifiedFreightTags||(rows.get('YD').cost?.lots??0)!==raw.coverage.verifiedLots||
  [...allSources].some(([city,n])=>(transfers.get(city)??0)!==n))return null;
 const regions=[...rows.values()].map(r=>({id:r.id,tier:r.tier,name:r.name,status:r.cost||r.freight.length?'verified-recorded-sample':'unknown-no-matched-evidence',
  cost:r.cost?{...r.cost,inspectionWageEscrow:r.cost.inspectedLots?r.cost.inspectionWageEscrow:null,paidOperatorWages:null,paidInspectorWages:null,totalProductionCost:null,netProfit:null}:null,freight:r.freight}));
 return {ok:true,schema:'xl5-formal-manufacturing-lot-cost-regions-v1',formal:true,readOnly:true,modelOnly:false,unit:'federation-coin',epochId:raw.epochId,epochAt:raw.epochAt,worldVersion:raw.worldVersion,worldMs:raw.worldMs,coverage:raw.coverage,
  regions,district:null,costOfGoodsSold:null,paidPayroll:null,totalProductionCost:null,netProfit:null,gdp:null};
}
let pendingLotCosts=null;
export async function readOwnerManufacturingLotCosts(env,{readHead,validHead,territories}={}){
 const db=env?.XILE_DB,active=()=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.XILE_DB===db;
 if(!db?.batch||!active()||typeof readHead!=='function'||typeof validHead!=='function')return null;
 try{
  const h=await readHead();if(!active()||!validHead(h,h)||!scope(h)||h.tick!==Math.floor(h.worldMs/tickMs))return null;
  const k=JSON.stringify(h);let timer,raw;
  if(pendingLotCosts){if(pendingLotCosts.db!==db||pendingLotCosts.k!==k)return null;raw=await pendingLotCosts.promise}
  else{
   const promise=Promise.race([readManufacturingLotCosts(db,h,manufacturingLotCostAuthority),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),4500)})]).finally(()=>{if(timer!==undefined)clearTimeout(timer)});
   const pending={db,k,promise};pendingLotCosts=pending;
   try{raw=await promise}finally{if(pendingLotCosts===pending)pendingLotCosts=null}
  }
  if(!raw||!active()||!validHead(await readHead(),h)||raw.worldVersion!==h.worldVersion||raw.worldMs!==h.worldMs||raw.epochId!==h.epochId||raw.epochAt!==h.epochAt)return null;
  return regionalLotCosts(raw,territories);
 }catch{return null}
}
