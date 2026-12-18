// Offline contract only. No database and no production catalogue.
const word=x=>typeof x==='string'&&/^[a-zA-Z0-9._:-]{1,120}$/.test(x);
const id=(...parts)=>JSON.stringify(parts);
export function projectFurniture(rows,{uid,world,approved=new Set()}){
 if(![uid,world].every(word))throw Error('no trusted subject');
 if(!approved.size)return [];
 const orders=new Map(), lines=new Map(), out=[];
 for(const row of rows){
  if(row.uid!==uid || !approved.has(row.sku))continue;
  // Current orders do not prove a world binding. A future trusted entitlement
  // adapter must supply it; never infer it from the active room or login.
  if(row.orderWorld!==world)continue;
  if(![row.orderId,row.lineId,row.requestId,row.sku].every(word) ||
     !Number.isSafeInteger(row.quantity)||row.quantity<1||row.quantity>20)
   throw Error('invalid committed furniture order line');
  const request=id(uid,row.requestId);
  if(orders.has(request)&&orders.get(request)!==row.orderId)throw Error('duplicate request conflict');
  orders.set(request,row.orderId);
  const proof=id(row.orderId,row.requestId,row.sku,row.quantity);
  if(lines.has(row.lineId)){
   if(lines.get(row.lineId)!==proof)throw Error('conflicting order line');
   continue;
  }
  lines.set(row.lineId,proof);
  for(let i=0;i<row.quantity;i++)out.push({key:id(world,uid,row.orderId,row.lineId,i),sku:row.sku});
 }
 return out;
}
export function mayPlaceFurniture({key,layoutScope}, entitlement, placement){
 return Boolean(entitlement.some(x=>x.key===key) && word(layoutScope) && layoutScope===placement?.activeLeaseScope);
}
