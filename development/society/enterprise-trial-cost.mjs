// Trial-only costing. The world worker explicitly opts an isolated snapshot in.
// These evidence rows never move funds and are not exposed by enterpriseView.
const worlds=new WeakSet(),shadowWorlds=new WeakSet();
export const isolatedCashShadowEnabled=env=>env?.SOCIETY==='sandbox'&&env.SOCIETY_ENTERPRISE_COST==='isolated'&&env.SOCIETY_ENTERPRISE_SHADOW==='isolated';
export function cashShadowOwnerRole(entity){
 if(!entity)return null;
 const {cid=null,generation=1}=entity;
 if(cid!==null&&(typeof cid!=='string'||!cid||cid.length>160)||!Number.isSafeInteger(generation)||generation<1)return null;
 return JSON.stringify([cid,generation]);
}
export function enableIsolatedEnterpriseCost(s,env){
 if(env?.SOCIETY==='sandbox'&&env.SOCIETY_ENTERPRISE_COST==='isolated'){
  worlds.add(s);
  if(env.SOCIETY_ENTERPRISE_SHADOW==='isolated')shadowWorlds.add(s)
 }
}
export const allowCashShadowRead=s=>shadowWorlds.has(s);
const enabled=s=>worlds.has(s);
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const signature=d=>d&&JSON.stringify([d.source,d.carrier,d.due,d.km]);
function get(s,q){
 if(!enabled(s))return null;
 return q.inventoryCostTrial??={legacyUnits:q.stock,batches:[],sales:[]};
}
function aligned(b,q){
 return !b.inconsistent&&uint(b.legacyUnits)&&uint(q.stock)&&
  b.batches.every(x=>uint(x.usedUnits)&&x.usedUnits<=x.units)&&
  b.legacyUnits+b.batches.reduce((sum,x)=>sum+x.units-x.usedUnits,0)===q.stock;
}
export function prepareTrialBatch(s,q,request,procurement,freight){
 const b=get(s,q);if(!b)return;
 const sig=signature(q.delivery);
 if(typeof request!=='string'||!request||!sig||!uint(procurement)||!uint(freight)||!uint(procurement+freight)||
   b.batches.some(x=>x.id===request)) {delete b.pending;return}
 b.pending={id:request,signature:sig,procurement,freight};
}
export function receiveTrialBatch(s,q,units){
 const b=get(s,q);if(!b)return;
 const pending=b.pending;
 delete b.pending;
 if(!aligned(b,q)||!uint(units)||units===0){b.inconsistent=true;return}
 if(pending?.signature!==signature(q.delivery)||b.batches.some(x=>x.id===pending?.id)){
  b.legacyUnits+=units;
  return;
 }
 const {id,procurement,freight}=pending;
 b.batches.push({id,units,procurement,freight,usedUnits:0});
}
export function recordTrialSale(s,q,gross,tax,channel,request=null){
 const b=get(s,q);if(!b)return;
 let batch=null,cost=null;
 if(!aligned(b,q)||q.stock<1)b.inconsistent=true;
 else if(b.legacyUnits>0)b.legacyUnits--;
 else{
  const lot=b.batches.find(x=>x.usedUnits<x.units);
  if(lot){
   batch=lot.id;
   const n=BigInt(lot.units),amount=BigInt(lot.procurement)+BigInt(lot.freight);
   const through=BigInt(lot.usedUnits+1);
   cost=Number(amount*through/n-amount*(through-1n)/n);
   lot.usedUnits++;
  }else b.inconsistent=true;
 }
 b.sales.push({number:q.sales+1,request,channel,gross,tax,batch,cost});
}

export function recordTrialCashFlow(s,q,{site,actor,request,kind,gross,tax,credited,procurement,freight,debited,amount}){
 if(!shadowWorlds.has(s)||q.kind!==1||!uint(s.now)||
    ![site,actor,request,q.owner,q.number].every(x=>typeof x==='string'&&x.length>0&&x.length<=160))return;
 if(kind==='retail'&&(![gross,tax,credited].every(uint)||!gross||gross-tax!==credited))return;
 if(kind==='supply'&&(![procurement,freight,debited].every(uint)||!debited||!uint(procurement+freight)||procurement+freight!==debited||actor!==q.owner))return;
 const capital=kind==='capital-in'||kind==='capital-out';
 if(capital&&(!uint(amount)||amount===0||actor!==q.owner))return;
 if(!capital&&!['retail','supply'].includes(kind))return;
 const proof=get(s,q),book=proof.cashShadow??={site,owner:q.owner,licence:q.number,entries:[]};
 const role=cashShadowOwnerRole(s.people?.[q.owner]);
 // An existing, unbound book is not retroactively attributed to a successor.
 if(role&&book.ownerRole===undefined&&book.entries.length===0)book.ownerRole=role;
 if(book.ownerRole!==undefined&&book.ownerRole!==role){book.incomplete=true;return}
 if(book.site!==site||book.owner!==q.owner||book.licence!==q.number){book.incomplete=true;return}
 if(book.entries.some(x=>x.actor===actor&&x.request===request))return;
 if(book.entries.length>=64){book.incomplete=true;return}
 book.entries.push({actor,request,worldMs:s.now,kind,...(kind==='retail'?{gross,tax,credited}:capital?{amount}:{procurement,freight,debited})});
}

// Game-day bounds use the project's +08:00 day boundary. Nothing in this
// partial view turns lack of receipts into zero income or full cost coverage.
export function projectTrialCashDay(q,site,actor,person,now){
 const book=q?.inventoryCostTrial?.cashShadow,role=cashShadowOwnerRole(person);
 if(q?.kind!==1||!role||q.owner!==actor||!book||book.site!==site||
   book.owner!==actor||book.licence!==q.number||book.ownerRole!==role||
   !uint(now)||!Array.isArray(book.entries)||book.entries.length>64)return null;
 const end=(Math.floor((now+28800000)/86400000)+1)*86400000-28800000,start=end-86400000;
 if(!Number.isSafeInteger(end))return null;
 const entries=[];
 let incomplete=book.incomplete===true;
 for(const x of book.entries){
  if(!x||!uint(x.worldMs)||x.worldMs>now){incomplete=true;continue}
  if(x.worldMs<start||x.worldMs>=end)continue;
  const {worldMs,gross,tax,credited,procurement,freight,debited}=x;
  if(x.kind==='retail'&&[gross,tax,credited].every(uint)&&gross>0&&gross-tax===credited)entries.push({kind:'retail',worldMs,gross,tax,credited});
  else if(x.kind==='supply'&&[procurement,freight,debited].every(uint)&&debited>0&&procurement+freight===debited)entries.push({kind:'supply',worldMs,procurement,freight});
  else if((x.kind==='capital-in'||x.kind==='capital-out')&&x.actor===actor&&uint(x.amount)&&x.amount>0)
   entries.push({kind:x.kind,worldMs,amount:x.amount});
  else incomplete=true;
 }
 entries.sort((a,b)=>a.worldMs-b.worldMs);
 const sum=(kind,field)=>{
  const found=entries.filter(row=>row.kind===kind);
  if(!found.length)return null;
  const total=found.reduce((n,row)=>n+row[field],0);
  if(!uint(total)){incomplete=true;return null}
  return total;
 };
 const totals={grossSales:sum('retail','gross'),salesTax:sum('retail','tax'),salesCredited:sum('retail','credited'),
  procurement:sum('supply','procurement'),freight:sum('supply','freight'),capitalIn:sum('capital-in','amount'),
  capitalOut:sum('capital-out','amount')};
 // The journal does not hold two authoritative period balance anchors.
 return {site,licence:q.number,start,end,entries,totals,openingCash:null,closingCash:null,incomplete,coverage:'captured-only'};
}
