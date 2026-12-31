// Read original dealer world and immutable checkout receipts. No balance writes.
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(s);
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const decode=v=>{try{return JSON.parse(v)}catch{return null}};
export async function readDealerFrame(db,q,city){
 if(!db||typeof q?.epochId!=='string'||!ref(q.epochId.replaceAll('.','-'))||!nat(q.epochAt)||!nat(q.worldVersion)||!nat(q.worldMs)||!nat(city)||city>=63)return null;
 const r=await read(db,`SELECT json_extract(w.body,'$.districts['||?||']') district,
  (SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?) firm
  FROM society_world w JOIN (SELECT request_id,world_ms FROM society_receipts
   WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
   ORDER BY version DESC LIMIT 1) e ON e.request_id=? AND e.world_ms=?
  WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2`,String(city),String(city*12+8),q.epochId,q.epochAt,q.worldVersion,q.worldMs);
 const firm=decode(r?.firm),district=decode(r?.district);
 if(!firm||!district||firm.city!==city||firm.sector!==8||firm.open!==true||firm.sealed)return null;
 return {city,dealerFunds:nat(district.dealer)?district.dealer:null,preowned:Array.isArray(district.preowned)?district.preowned:[]};
}
export async function readDealerStock(db,q,offer,helpers){
 const {approval,city,model,listing,world}=offer??{};
 if(!ref(approval)||!helpers.privatePassenger(model)||!world)return null;
 const frame=await readDealerFrame(db,q,city);
 if(!frame)return null;
 let price, stockRef,kind,unitId;
 const bay=helpers.chooseRegisteredDepotBay(world,{city,model})?.pickup;
 if(!bay?.key||![bay.x,bay.y,bay.heading].every(Number.isFinite))return null;
 const delivery=pose=>{
  if(!Number.isSafeInteger(pose?.x)||!Number.isSafeInteger(pose.y)||!Number.isFinite(pose.angle))return false;
  const spot=helpers.legalRegisteredPark(world,{city,model},pose);
  return spot?.kind==='depot'&&spot.key===bay.key;
 };
 if(listing===undefined||listing===null){
  if(!delivery({x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading}))return null;
  price=helpers.quoteCar(model)?.total;
  stockRef='fc-order-'+await hash([q.epochId,q.epochAt,q.householdId,q.ordinal,q.cid,q.generation,approval,city,model]);
  kind='catalog-order';unitId=null;
 }else{
  if(!nat(listing)||listing===0||frame.preowned.some(x=>!x||typeof x!=='object'))return null;
  const lots=frame.preowned.filter(x=>x.listing===listing),row=lots[0];
  if(lots.length!==1||row.model!==model||!helpers.vehicleInstanceId(row.vehicleInstanceId)||helpers.registeredOwner(row,city)?.role!=='stock'||
   frame.preowned.some(x=>x!==row&&x.vehicleInstanceId===row.vehicleInstanceId)||
   !nat(row.condition)||row.condition===0||row.condition>100||
   !nat(row.purchased)||row.purchased>q.worldMs||!nat(row.insuredUntil)||!row.insuredUntil||
   !nat(row.invoice?.retail)||!row.invoice.retail||!nat(row.invoice.insurance)||
   !nat(row.deliveries)||!nat(row.priorTrips??0)||!nat(row.basis??0)||
   row.loan||row.lease||row.lien||row.impounded||row.stolen||row.vehicleParking?.status!=='parked'||
   row.vehicleParking.key!==bay.key||!delivery(row.vehicleParking.pose))return null;
  price=helpers.secondHand(row,q.worldMs)?.total;unitId=row.vehicleInstanceId;kind='used-stock';
  stockRef='fc-used-'+await hash([q.epochId,q.epochAt,city,listing,unitId]);
 }
 if(!nat(price)||price===0||await read(db,'SELECT 1 used FROM world63_family_stock_sales_v1 WHERE stock_ref=? OR approval=?',stockRef,approval))return null;
 if(!await readDealerFrame(db,q,city))return null;
 return Object.freeze({city,model,listing:listing??undefined,stockRef,price,kind,unitId,stockVerified:true});
}
export async function verifyDealerReserve(db,q,proof){
 if(!proof||!nat(proof.principal)||proof.principal===0||!nat(proof.floor)||!nat(proof.floor+proof.principal))return false;
 const frame=await readDealerFrame(db,q,proof.city);
 return frame?.dealerFunds!=null&&frame.dealerFunds>=proof.floor+proof.principal;
}
// Existing player bank owner links the exact checkout to a single native loan.
// The original batch loans+deposits first, then debits the full vehicle price.
// Cash must prove absence of that link; an unreadable bank source is not cash.
async function readPostedPlayerFunding(db,q,s,terms){
 try{
  const loan=await read(db,`SELECT c.loan_id,c.vehicle_id,c.cid,c.generation,b.user_id,b.principal,b.weeks,b.apr_bps,b.start_at,
   e.kind funding_kind,e.amount funding_amount,e.created_at funding_at
   FROM world63_family_bank_cars_v1 c LEFT JOIN bank_loans b ON b.id=c.loan_id
   LEFT JOIN bank_events e ON e.user_id=b.user_id AND e.request_id=b.request_id
   WHERE c.actor=? AND c.request_id=?`,s.actor,s.request_id);
  const f=terms.finance;
  if(f==null)return loan?null:{financed:0,paidAtSale:s.price,paymentSource:'cash'};
  if(f.kind!=='bank'||f.consent!==true||f.holdTitle!==true||!nat(f.maximumInterest)||!nat(f.principal)||
   f.principal<20||f.principal>1000||f.principal>=s.price||![4,8,12].includes(f.weeks)||
   !loan||!ref(loan.loan_id)||loan.vehicle_id!==s.vehicle_id||loan.cid!==q.cid||loan.generation!==q.generation||
   loan.user_id!==q.uid||loan.principal!==f.principal||loan.weeks!==f.weeks||loan.apr_bps!==1200||
   loan.funding_kind!=='deposit'||loan.funding_amount!==loan.principal||typeof loan.start_at!=='string'||loan.start_at!==loan.funding_at)return null;
  return {financed:loan.principal,paidAtSale:s.price-loan.principal,paymentSource:'bank'};
 }catch{return null}
}
export async function readPostedDealerSale(db,q,approval){
 if(!ref(approval))return null;
 const s=await read(db,`SELECT c.actor,c.request_id,c.price,c.vehicle_id,c.model,r.command,r.delta,r.version,r.world_ms,
  a.source_kind,a.terms,s.stock_ref,g.principal,n.contract,n.schedule,n.opened_ms
  FROM world63_family_stock_sales_v1 s JOIN world63_family_market_v1 a USING(approval)
  JOIN world63_family_vehicle_checkout_v1 c USING(actor,request_id)
  JOIN society_receipts r USING(actor,request_id)
  LEFT JOIN world63_family_dealer_grants_v1 g ON g.approval=s.approval
  LEFT JOIN world63_family_dealer_notes_v1 n ON n.contract=g.contract AND n.actor=c.actor AND n.request_id=c.request_id
   AND n.vehicle_id=c.vehicle_id AND n.epoch_id=c.epoch_id AND n.epoch_at=c.epoch_at
  WHERE s.approval=? AND c.epoch_id=? AND c.epoch_at=? AND c.household_id=? AND c.cid=? AND c.generation=?
   AND a.ordinal=? AND a.cid=c.cid AND a.generation=c.generation AND a.household_id=c.household_id
   AND a.epoch_id=c.epoch_id AND a.epoch_at=c.epoch_at AND r.version<=? AND r.world_ms<=?`,
  approval,q.epochId,q.epochAt,q.householdId,q.cid,q.generation,q.ordinal,q.worldVersion,q.worldMs);
 if(!s||!nat(s.price)||!Number.isSafeInteger(s.delta)||s.delta>=0||s.price<=0||
  (q.sourceKind!=null&&q.sourceKind!==s.source_kind))return null;
 const command=decode(s.command),terms=decode(s.terms);
 if(!terms||terms.model!==s.model||terms.stockRef!==s.stock_ref||!nat(terms.city)||terms.city>=63||
  !nat(terms.maxPrice)||s.price>terms.maxPrice)return null;
 let funding={financed:s.principal??0,paidAtSale:-s.delta,paymentSource:s.principal!=null?'dealer':'cash'};
 if(s.source_kind==='generated-npc'){
  if(s.command!=='npc-vehicle-buy'||-s.delta+(s.principal??0)!==s.price)return null;
  const f=terms.finance;
  if(s.principal==null){
   if(f!=null)return null;
  }else if(!nat(s.principal)||!s.principal||!ref(s.contract)||s.opened_ms!==s.world_ms||
   f?.kind!=='dealer'||f.grantRef!==s.contract||f.principal!==s.principal||f.periodDays!==30||
   f.autoDebit!==true||f.consent!==true||f.holdTitle!==true)return null;
  const order=await read(db,`SELECT 1 ok FROM world63_family_npc_orders_v1 WHERE principal_key=? AND request_id=? AND approval=? AND world_version=? AND world_ms=? AND charge=? AND json_extract(car_json,'$.vehicleInstanceId')=?`,s.actor,s.request_id,approval,s.version-1,s.world_ms,-s.delta,s.vehicle_id);
  if(!order)return null;
 }else if(s.source_kind==='player'){
  // Original prepareFamilyTrade and familyCheckoutEvidence persist this exact
  // versioned household command envelope, never a raw registerCar/buyUsed.
  const exactKeys=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  if(q.uid!==s.actor||s.principal!=null||s.contract!=null||
   !exactKeys(command,['type','epochId','epochAt','owner','order'])||command.type!=='familyTrade'||
   command.epochId!==q.epochId||command.epochAt!==q.epochAt||
   !exactKeys(command.owner,['cid','generation'])||command.owner.cid!==q.cid||command.owner.generation!==q.generation||
   -s.delta!==s.price)return null;
  const order=command.order;
  if(terms.listing===undefined){
   if(!exactKeys(order,['type','city','model','price'])||order.type!=='registerCar'||order.model!==s.model)return null;
  }else if(!nat(terms.listing)||!exactKeys(order,['type','city','listing','price'])||order.type!=='buyUsed'||order.listing!==terms.listing)return null;
  if(order.city!==terms.city||order.price!==s.price)return null;
  funding=await readPostedPlayerFunding(db,q,s,terms);if(!funding)return null;
 }else return null;
 return Object.freeze({approval,vehicleId:s.vehicle_id,price:s.price,checkoutDebit:-s.delta,...funding,postedVersion:s.version,postedWorldMs:s.world_ms,contract:s.contract??null});
}
export async function readPostedDealerInstalment(db,q,contract,period){
 if((q?.sourceKind!=null&&q.sourceKind!=='generated-npc')||!ref(contract)||!nat(period)||period<1||period>60)return null;
 const s=await read(db,`SELECT g.approval,r.delta,r.version,r.world_ms,n.schedule,n.periods_paid,n.opened_ms
 FROM world63_family_dealer_notes_v1 n JOIN world63_family_vehicle_checkout_v1 c ON c.actor=n.actor AND c.request_id=n.request_id
 JOIN world63_family_dealer_grants_v1 g ON g.contract=n.contract
 JOIN world63_family_stock_sales_v1 sale ON sale.approval=g.approval AND sale.actor=n.actor AND sale.request_id=n.request_id
 JOIN world63_family_market_v1 a ON a.approval=g.approval AND a.source_kind='generated-npc'
  AND a.epoch_id=c.epoch_id AND a.epoch_at=c.epoch_at AND a.household_id=c.household_id
  AND a.cid=c.cid AND a.generation=c.generation AND a.ordinal=?
 JOIN society_receipts r ON r.actor=n.actor AND r.request_id='vehicle-pay-'||n.contract||'-'||CAST(? AS INTEGER)
 WHERE n.contract=? AND n.vehicle_id=c.vehicle_id AND n.epoch_id=c.epoch_id AND n.epoch_at=c.epoch_at
 AND c.epoch_id=? AND c.epoch_at=? AND c.household_id=? AND c.cid=? AND c.generation=?
 AND r.command='npc-vehicle-pay' AND n.periods_paid>=? AND r.version<=? AND r.world_ms<=?`,
 q.ordinal,period,contract,q.epochId,q.epochAt,q.householdId,q.cid,q.generation,period,q.worldVersion,q.worldMs);
 const due=s?.opened_ms+period*2592000000,amount=decode(s?.schedule)?.[period-1];
 if(!s||!nat(due)||!nat(amount)||amount===0||s.world_ms<due||s.delta!==-amount)return null;
 const sale=await readPostedDealerSale(db,q,s.approval);
 if(sale?.contract!==contract||sale.postedVersion>=s.version)return null;
 return Object.freeze({contract,period,amount,dueWorldMs:due,postedWorldMs:s.world_ms,postedVersion:s.version,contractPeriodDays:30});
}
