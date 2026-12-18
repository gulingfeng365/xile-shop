// Read-only accounting for one isolated society-enterprise period. This
// tool is not an official ledger, route, UI entitlement or settlement job.
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const nonempty=x=>typeof x==='string'&&x.length>0;
const unique=(rows,key)=>new Set(rows.map(r=>r[key])).size===rows.length;
const missing=reason=>({complete:false,netProfit:null,reason});
export function isolatedEnterprisePeriod({id,opening,closing,receipts}){
 const a=opening?.state?.enterprises?.[id],b=closing?.state?.enterprises?.[id];
 const from=opening?.version,to=closing?.version;
 const start=opening?.state?.now,end=closing?.state?.now;
 if(!nonempty(id)||!a||!b||a.owner!==b.owner||!nonempty(a.owner)||
    a.number!==b.number||!nonempty(a.number)||!uint(from)||!uint(to)||to<=from||
    !uint(start)||!uint(end)||end<=start||!Array.isArray(receipts))
  return missing('unsettled-period');
 if(a.delivery||b.delivery||![a.cash,b.cash,a.sales,b.sales].every(uint))
  return missing('unsettled-period');
 let next=from+1,prior=start;
 const entries=[];
 for(const r of receipts){
  // Secondary private-resale credits do not prove a committed World version.
  if(r.command==='sale')continue;
  if(r.version!==next||!uint(r.world_ms)||r.world_ms<prior||r.world_ms>end||
     !Number.isSafeInteger(r.delta))return missing('incomplete-receipts');
  next++;prior=r.world_ms;
  if(r.command==='tick'){
   if(r.actor!==''||r.delta!==0)return missing('incomplete-receipts');
   continue;
  }
  let c;
  try{c=JSON.parse(r.command)}catch{return missing('incomplete-receipts')}
  if(!nonempty(c?.type)||!nonempty(r.actor)||!nonempty(r.request_id)||c.request!==r.request_id)
   return missing('incomplete-receipts');
  if(c.type==='enterprise'&&c.id===id)entries.push({...r,c});
 }
 if(next!==to+1)return missing('incomplete-receipts');
 const p=b.inventoryCostTrial;
 if(p?.inconsistent||!Array.isArray(p?.sales)||!Array.isArray(p?.batches)||
    !unique(p.batches,'id'))return missing('unknown-cost');
 const sales=p.sales.filter(s=>s.number>a.sales);
 if(b.sales-a.sales!==sales.length||
    sales.some((s,i)=>s.number!==a.sales+i+1)||
    !unique(sales,'request'))return missing('unmatched-sales');
 const paid=entries.filter(r=>r.c.op==='buy');
 if(paid.length!==sales.length||!unique(paid,'request_id'))return missing('unmatched-sales');
 const batches=new Map();
 for(const lot of p.batches){
  if(!nonempty(lot.id)||!uint(lot.units)||!lot.units||!uint(lot.usedUnits)||
     lot.usedUnits>lot.units||!uint(lot.procurement)||!uint(lot.freight)||
     !uint(lot.procurement+lot.freight))return missing('unknown-cost');
  batches.set(lot.id,lot);
 }
 let gross=0n,tax=0n,cogs=0n,inventorySpent=0n,capitalIn=0n,capitalOut=0n;
 const orders=new Set();
 for(const r of entries){
  const {op,price}=r.c;
  if(op==='buy'){
   const s=sales.find(x=>x.request===r.request_id);
   if(!s||s.channel!=='到店'||!uint(price)||s.gross!==price||r.delta!==-price||
      s.tax!==Math.floor(price/10))return missing('unmatched-sales');
   if(!batches.has(s.batch)||!uint(s.cost))return missing('unknown-cost');
   gross+=BigInt(price);tax+=BigInt(s.tax);cogs+=BigInt(s.cost);
  }else{
   if(r.actor!==a.owner)return missing('unclassified-entry');
   if(op==='deposit'&&r.delta<0)capitalIn-=BigInt(r.delta);
   else if(op==='withdraw'&&r.delta>0)capitalOut+=BigInt(r.delta);
   else if(op==='order'&&r.delta===0){
    const lot=batches.get(r.request_id);
    if(!lot||orders.has(lot.id))return missing('unsettled-period');
    orders.add(lot.id);inventorySpent+=BigInt(lot.procurement+lot.freight);
   }else if(!['open','close','price'].includes(op)||r.delta!==0)return missing('unclassified-entry');
  }
 }
 // Replay FIFO's exact integer allocation independently from the lot evidence.
 // A sale may consume a lot that was delivered before this period opened.
 const oldLots=new Map((a.inventoryCostTrial?.batches??[]).map(x=>[x.id,x]));
 const usage=new Map();
 for(const s of sales){
  const lot=batches.get(s.batch),old=oldLots.get(s.batch);
  if(old&& (old.units!==lot.units||old.procurement!==lot.procurement||old.freight!==lot.freight||
    !uint(old.usedUnits)||old.usedUnits>lot.usedUnits)||!old&&!orders.has(lot.id))
   return missing('unknown-cost');
  const n=usage.get(lot.id)??old?.usedUnits??0;
  const sum=BigInt(lot.procurement+lot.freight),size=BigInt(lot.units);
  if(n>=lot.units||BigInt(s.cost)!==(sum*BigInt(n+1)/size-sum*BigInt(n)/size))
   return missing('unknown-cost');
  usage.set(lot.id,n+1);
 }
 for(const lot of p.batches){
  const old=oldLots.get(lot.id);
  if(old&&(old.units!==lot.units||old.procurement!==lot.procurement||old.freight!==lot.freight)||
     !old&&!orders.has(lot.id)||(usage.get(lot.id)??old?.usedUnits??0)!==lot.usedUnits)
   return missing('unknown-cost');
 }
 for(const id of oldLots.keys())if(!batches.has(id))return missing('unknown-cost');
 if(BigInt(b.cash)-BigInt(a.cash)!==gross-tax-inventorySpent+capitalIn-capitalOut)
  return missing('unreconciled-cash');
 const totals=[gross,tax,cogs,inventorySpent,capitalIn,capitalOut,gross-tax-cogs];
 if(totals.some(x=>x>BigInt(Number.MAX_SAFE_INTEGER)||x<BigInt(Number.MIN_SAFE_INTEGER)))
  return missing('unreconciled-cash');
 const [grossSales,salesTax,costOfGoodsSold,inventoryPurchases,capitalContributions,capitalWithdrawals,netProfit]=totals.map(Number);
 return {complete:true,netProfit,grossSales,salesTax,costOfGoodsSold,inventoryPurchases,capitalContributions,capitalWithdrawals};
}
