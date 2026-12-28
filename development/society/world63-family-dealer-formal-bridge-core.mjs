// Read original dealer world and immutable checkout receipts. No balance writes.
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(s);
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const decode=v=>{try{return JSON.parse(v)}catch{return null}};
export async function readDealerFrame(db,q,city){
 if(!db||!ref(q?.epochId?.replaceAll('.','-'))||!nat(q.epochAt)||!nat(q.worldVersion)||!nat(q.worldMs)||!nat(city)||city>=63)return null;
 const r=await read(db,`SELECT json_extract(w.body,'$.districts['||?||']') district,
  (SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?) firm
  FROM society_world w JOIN (SELECT request_id,world_ms FROM society_receipts
   WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
   ORDER BY version DESC LIMIT 1) e ON e.request_id=? AND e.world_ms=?
  WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2`,String(city),String(city*12+8),q.epochId,q.epochAt,q.worldVersion,q.worldMs);
 const firm=decode(r?.firm),district=decode(r?.district);
 if(!firm||!district||firm.city!==city||firm.sector!==8||!firm.open||firm.sealed)return null;
 return {city,dealerFunds:nat(district.dealer)?district.dealer:null,preowned:Array.isArray(district.preowned)?district.preowned:[]};
}
export async function readDealerStock(db,q,offer,helpers){
 const {approval,city,model,listing,world}=offer??{};
 if(!ref(approval)||!helpers.privatePassenger(model)||!world)return null;
 const frame=await readDealerFrame(db,q,city);
 if(!frame)return null;
 let price, stockRef,kind,unitId;
 if(listing===undefined||listing===null){
  const bay=helpers.chooseRegisteredDepotBay(world,{city,model})?.pickup;
  if(!bay?.key||!Number.isFinite(bay.x)||!Number.isFinite(bay.y)||helpers.legalRegisteredPark(world,{city,model},{x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading})?.key!==bay.key)return null;
  price=helpers.quoteCar(model)?.total;
  stockRef='fc-order-'+await hash([q.epochId,q.epochAt,q.householdId,q.ordinal,q.cid,q.generation,approval,city,model]);
  kind='catalog-order';unitId=null;
 }else{
  if(!nat(listing))return null;
  const lots=frame.preowned.filter(x=>x.listing===listing),row=lots[0];
  if(lots.length!==1||row.model!==model||!helpers.vehicleInstanceId(row.vehicleInstanceId)||helpers.registeredOwner(row,city)?.role!=='stock'||
   row.condition<=0||row.loan||row.lease||row.lien||row.impounded||row.stolen||row.vehicleParking?.status!=='parked'||
   !row.vehicleParking.key||helpers.legalRegisteredPark(world,{...row,city},row.vehicleParking.pose)?.key!==row.vehicleParking.key)return null;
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
export async function readPostedDealerSale(db,q,approval){
 if(!ref(approval))return null;
 const s=await read(db,`SELECT c.actor,c.request_id,c.price,c.vehicle_id,c.model,r.command,r.delta,r.version,r.world_ms,
  a.source_kind,a.terms,s.stock_ref,g.principal,n.contract,n.schedule,n.opened_ms
  FROM world63_family_stock_sales_v1 s JOIN world63_family_market_v1 a USING(approval)
  JOIN world63_family_vehicle_checkout_v1 c USING(actor,request_id)
  JOIN society_receipts r USING(actor,request_id)
  LEFT JOIN world63_family_dealer_grants_v1 g ON g.approval=s.approval
  LEFT JOIN world63_family_dealer_notes_v1 n ON n.contract=g.contract AND n.actor=c.actor AND n.request_id=c.request_id
  WHERE s.approval=? AND c.epoch_id=? AND c.epoch_at=? AND c.household_id=? AND c.cid=? AND c.generation=?
   AND a.ordinal=? AND a.cid=c.cid AND a.generation=c.generation AND a.household_id=c.household_id
   AND a.epoch_id=c.epoch_id AND a.epoch_at=c.epoch_at AND r.version<=? AND r.world_ms<=?`,
  approval,q.epochId,q.epochAt,q.householdId,q.cid,q.generation,q.ordinal,q.worldVersion,q.worldMs);
 if(!s||!nat(s.price)||!nat(-s.delta)||s.price<=0)return null;
 const command=decode(s.command),terms=decode(s.terms);
 if(!terms||terms.model!==s.model||terms.stockRef!==s.stock_ref)return null;
 if(s.source_kind==='generated-npc'){
  if(s.command!=='npc-vehicle-buy'||(s.principal!=null&&(!s.contract||s.opened_ms!==s.world_ms))||-s.delta+(s.principal??0)!==s.price)return null;
  const order=await read(db,`SELECT 1 ok FROM world63_family_npc_orders_v1 WHERE principal_key=? AND request_id=? AND approval=? AND world_version=? AND world_ms=? AND charge=? AND json_extract(car_json,'$.vehicleInstanceId')=?`,s.actor,s.request_id,approval,s.version-1,s.world_ms,-s.delta,s.vehicle_id);
  if(!order)return null;
 }else if(s.source_kind==='player'){
  // Original prepareFamilyTrade and familyCheckoutEvidence persist this exact
  // versioned household command envelope, never a raw registerCar/buyUsed.
  const exactKeys=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  if(q.uid!==s.actor||(q.sourceKind!=null&&q.sourceKind!=='player')||s.principal!=null||s.contract!=null||
   !exactKeys(command,['type','epochId','epochAt','owner','order'])||command.type!=='familyTrade'||
   command.epochId!==q.epochId||command.epochAt!==q.epochAt||
   !exactKeys(command.owner,['cid','generation'])||command.owner.cid!==q.cid||command.owner.generation!==q.generation||
   !nat(terms.city)||terms.city>=63||!nat(terms.maxPrice)||s.price>terms.maxPrice||-s.delta!==s.price)return null;
  const order=command.order;
  if(terms.listing===undefined){
   if(!exactKeys(order,['type','city','model','price'])||order.type!=='registerCar'||order.model!==s.model)return null;
  }else if(!nat(terms.listing)||!exactKeys(order,['type','city','listing','price'])||order.type!=='buyUsed'||order.listing!==terms.listing)return null;
  if(order.city!==terms.city||order.price!==s.price)return null;
 }else return null;
 return Object.freeze({approval,vehicleId:s.vehicle_id,price:s.price,paidAtSale:-s.delta,financed:s.principal??0,postedVersion:s.version,postedWorldMs:s.world_ms,contract:s.contract??null});
}
export async function readPostedDealerInstalment(db,q,contract,period){
 if(!ref(contract)||!nat(period)||period<1||period>60)return null;
 const s=await read(db,`SELECT r.delta,r.version,r.world_ms,n.schedule,n.periods_paid,n.opened_ms
 FROM world63_family_dealer_notes_v1 n JOIN world63_family_vehicle_checkout_v1 c ON c.actor=n.actor AND c.request_id=n.request_id
 JOIN society_receipts r ON r.actor=n.actor AND r.request_id='vehicle-pay-'||n.contract||'-'||CAST(? AS INTEGER)
 WHERE n.contract=? AND c.epoch_id=? AND c.epoch_at=? AND c.household_id=? AND c.cid=? AND c.generation=?
 AND r.command='npc-vehicle-pay' AND n.periods_paid>=? AND r.version<=? AND r.world_ms<=?`,
 period,contract,q.epochId,q.epochAt,q.householdId,q.cid,q.generation,period,q.worldVersion,q.worldMs);
 const due=s?.opened_ms+period*2592000000,amount=decode(s?.schedule)?.[period-1];
 if(!s||!nat(due)||!nat(amount)||amount===0||s.world_ms<due||-s.delta!==amount)return null;
 return Object.freeze({contract,period,amount,dueWorldMs:due,postedWorldMs:s.world_ms,postedVersion:s.version,contractPeriodDays:30});
}
