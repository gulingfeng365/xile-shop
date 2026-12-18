// Standalone, local reconciliation prototype. Never imported by a product Worker.
// A source pointer is required, but only the caller can verify that it is authentic.
const exact = (v,keys) => v && typeof v==='object' && !Array.isArray(v) &&
 Object.keys(v).length===keys.length && keys.every(k=>Object.hasOwn(v,k));
const name = v => typeof v==='string' && v.length>0 && v.length<=128 && v.trim()===v;
const integer = v => Number.isSafeInteger(v) && v>=0;
function insist(ok,message){if(!ok)throw new Error(message)}
function whole(v){
 insist(v>=-BigInt(Number.MAX_SAFE_INTEGER)&&v<=BigInt(Number.MAX_SAFE_INTEGER),'integer total overflow');
 return Number(v);
}

export function reconcileFifo(scope,events){
 insist(exact(scope,['enterprise','item'])&&name(scope.enterprise)&&name(scope.item)&&Array.isArray(events),'scope required');
 const seen=new Map(),lots=[],sales=[];
 let prevVersion=-1,unresolved=false,knownMargin=0n,head=0;
 for(const e of events){
  const {kind,receipt,quantity}=e??{};
  const money=kind==='receipt'?['costMinor']:kind==='sale'?['grossMinor','taxMinor']:[];
  insist(['opening-unknown','receipt','sale'].includes(kind)&&
   exact(e,['kind','receipt','enterprise','item','quantity',...money])&&
   e.enterprise===scope.enterprise&&e.item===scope.item&&integer(quantity)&&quantity>0,'invalid scoped event');
  insist(exact(receipt,['source','actor','requestId','version'])&&
   receipt.source===(kind==='opening-unknown'?'inventory-snapshot':'society_receipts')&&
   name(receipt.actor)&&name(receipt.requestId)&&integer(receipt.version),'auditable source required');
  insist(money.every(k=>integer(e[k]))&&(kind!=='sale'||e.taxMinor<=e.grossMinor),'invalid monetary event');

  const id=JSON.stringify([receipt.source,receipt.actor,receipt.requestId]);
  const fingerprint=JSON.stringify([kind,quantity,receipt.version,...money.map(k=>e[k])]);
  if(seen.has(id)){
   insist(seen.get(id)===fingerprint,'conflicting replay');
   continue;
  }
  insist(receipt.version>=prevVersion,'events must be in receipt order');
  insist(kind!=='opening-unknown'||!seen.size,'unknown opening stock must precede new events');
  seen.set(id,fingerprint);
  prevVersion=receipt.version;
  if(kind!=='sale'){
   lots.push({receipt,quantity,used:0,costMinor:kind==='receipt'?e.costMinor:null});
   continue;
  }
  let left=quantity,cost=0n,unknown=0;
  const allocations=[];
  while(left&&head<lots.length){
   const lot=lots[head];
   const used=Math.min(left,lot.quantity-lot.used);
   if(!used){head++;continue}
   let part=null;
   if(lot.costMinor===null)unknown+=used;
   else{
    // Consecutive cumulative floors allocate every minor unit exactly.
    const wholeCost=BigInt(lot.costMinor), count=BigInt(lot.quantity);
    part=wholeCost*BigInt(lot.used+used)/count-wholeCost*BigInt(lot.used)/count;
    cost+=part;
   }
   allocations.push({lot:lot.receipt,quantity:used,costMinor:part===null?null:whole(part)});
   lot.used+=used;
   left-=used;
   if(lot.used===lot.quantity)head++;
  }
  insist(left===0,'sale exceeds receipted inventory');
  const margin=BigInt(e.grossMinor)-BigInt(e.taxMinor)-cost;
  if(unknown)unresolved=true;
  else knownMargin+=margin;
  sales.push({receipt,allocations,knownCostMinor:whole(cost),unknownCostUnits:unknown,
   grossMarginAfterSalesTaxMinor:unknown?null:whole(margin)});
 }
 return {sales,grossMarginAfterSalesTaxMinor:unresolved?null:whole(knownMargin)};
}
