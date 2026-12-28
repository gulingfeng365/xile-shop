// Read-only projection of existing, bounded public timed-freight receipts.
// Input is the same already authorized and freshness-checked world GET.
// No extra API request, raw internal lot, identity, wallet, or stock mutation.
const count=n=>Number.isSafeInteger(n)&&n>=0;
const key=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const receiptBook=q=>q?.formal===true&&q.transportEvidence==='existing-timed-freight'&&q.vehicleRouteVerified===false;
const validRows=a=>Array.isArray(a)&&a.length<=32;
const stock=n=>count(n)?n:null;
const primary=(firms,id,sector)=>{
 const f=firms?.[id];
 return count(id)&&count(f?.city)&&f.city<63&&id===f.city*12+sector&&f.sector===sector?f:null;
};
export function publicBakeryHandoffSummary(data,city,firm){
 if(!data||data.readOnly!==true||data.preview!==false||data.formal===false||data.synthetic||data.simulationOnly||
    data.paused!==false||data.trafficClock?.paused!==false||!count(data.worldVersion)||data.worldVersion===0||
    !count(data.tick)||!count(city)||city>=63||firm!==city*12+6||!Array.isArray(data.firms))return null;
 const buyer=primary(data.firms,firm,6);
 if(!buyer||buyer.city!==city||buyer.open!==true||buyer.sealed||!count(buyer.stock))return null;
 const material=stock(buyer.material),totalReceived=stock(buyer.received);
 const q=buyer.formalBatchFreight,booked=receiptBook(q)&&validRows(q.received),rows=booked?q.received:[];
 const rowKey=r=>count(r?.sourceFirmId)&&key(r?.lotId)&&count(r?.arrivedTick)?JSON.stringify([r.sourceFirmId,r.lotId,r.arrivedTick]):null;
 const multiplicities=new Map();
 for(const row of rows){const k=rowKey(row);if(k!==null)multiplicities.set(k,(multiplicities.get(k)??0)+1)}
 let rejected=0,waiting=0,used=0,cap=rows.length===32;
 const matchedIds=new Set();
 const sourceBook=id=>{
  const source=primary(data.firms,id,7),h=source?.formalBatchFreight;
  if(!source||source.city===city||!receiptBook(h)||!validRows(h.supplied))return null;
  if(h.supplied.length===32)cap=true;
  return h.supplied;
 };
 for(const row of rows){
  const k=rowKey(row),list=k!==null&&multiplicities.get(k)===1&&row?.vehicleRouteVerified===false?
   sourceBook(row.sourceFirmId):null;
  const matches=list?.filter(x=>x?.lotId===row.lotId&&x.buyerFirmId===firm&&x.arrivalTick===row.arrivedTick)??[];
  const p=matches.length===1?matches[0]:null;
  if(!p||p.quantity!==1||p.vehicleRouteVerified!==false||!count(p.dispatchTick)||row.arrivedTick<=p.dispatchTick||
     row.arrivedTick>data.tick||!(row.status==='received'&&p.status==='arrived'||row.status==='consumed'&&p.status==='consumed')){
   rejected++;continue;
  }
  const id='freight:'+firm+':'+p.dispatchTick+':'+row.lotId;
  if(matchedIds.has(id)){rejected++;continue}
  matchedIds.add(id);if(row.status==='received')waiting++;else used++;
 }
 // If two destination claims map onto one supplier dispatch, do not allow
 // either claim's stock attribution to be called verified.
 let inTransit=buyer.freight==null?'not-observed':'unverified';
 let crossConflict=false;
 if(buyer.freight!=null){
  const order=buyer.freight,tag=order?.formalBatch,source=primary(data.firms,order?.source,7),carrier=primary(data.firms,order?.carrier,8);
  if(tag&&source&&source.city!==city&&carrier&&[city,source.city].includes(carrier.city)&&
     count(order.due)&&order.due>data.tick&&typeof order.delayed==='boolean'&&tag.schema==='world63-formal-batch-freight-v1'&&
     tag.buyerFirmId===firm&&tag.sourceFirmId===order.source&&tag.quantity===1&&key(tag.lotId)&&key(tag.transferId)){
   const sourceRows=sourceBook(order.source);
   const matches=sourceRows?.filter(x=>x?.lotId===tag.lotId&&x.buyerFirmId===firm&&count(x.dispatchTick)&&
      'freight:'+firm+':'+x.dispatchTick+':'+tag.lotId===tag.transferId)??[];
   const p=matches.length===1?matches[0]:null;
   if(p&&p.quantity===1&&p.vehicleRouteVerified===false&&p.status==='in-transit'&&p.arrivalTick===null&&
      p.dispatchTick<=data.tick&&order.due>p.dispatchTick)inTransit='verified-timed-receipt';
   if(matchedIds.has(tag.transferId))crossConflict=true;
  }
 }
 const counterConflict=booked&&(material!==null&&waiting>material||totalReceived!==null&&waiting+used>totalReceived);
 const inconsistent=counterConflict||crossConflict;
 const canAttribute=booked&&!inconsistent&&!rejected&&material!==null&&totalReceived!==null;
 return {source:'existing-bounded-public-timed-freight-projection',coverage:'visible-records-up-to-32-not-complete-history',
  worldVersion:data.worldVersion,tick:data.tick,materialOnHand:material,finishedGoodsOnHand:buyer.stock,
  inTransit:crossConflict?'unverified':inTransit,visibleReceiptCount:booked?rows.length:null,
  confirmedWaiting:booked&&!inconsistent&&!rejected?waiting:null,confirmedConsumed:booked&&!inconsistent&&!rejected?used:null,
  unexplainedByVisibleMaterial:canAttribute?material-waiting:null,
  rejectedClaims:booked?rejected:null,possibleTruncation:cap,
  status:inconsistent?'inconsistent':!booked||rejected?'partial':'bounded-reconciled',
  vehicleRouteVerified:false,finishedSaleBatchAttribution:false,readOnly:true};
}
export function formatPublicBakeryHandoff(summary){
 if(!summary||summary.readOnly!==true)return null;
 const n=x=>count(x)?String(x):'待核实';
 const movement=summary.inTransit==='verified-timed-receipt'?'已核在途1份':summary.inTransit==='not-observed'?'未见在途订单':'在途待核实';
 let result='当前库存：面粉 '+n(summary.materialOnHand)+' · 营养餐 '+n(summary.finishedGoodsOnHand)+'。'+movement+'；可见回执（最多32条）待加工 '+n(summary.confirmedWaiting)+'、已耗用 '+n(summary.confirmedConsumed)+'。';
 if(summary.status==='inconsistent')result+='回执与库存计数不一致，来源归属待核实。';
 else if(summary.status==='partial')result+='部分回执不匹配或不可读，来源归属待核实。';
 else if(summary.unexplainedByVisibleMaterial!==null)result+='未被可见回执解释的面粉 '+summary.unexplainedByVisibleMaterial+'；不代表完整历史。';
 if(summary.possibleTruncation)result+='回执可能截断。';
 return result+' 计时货运不是实体车辆路线；不按批次归因成品销售。';
}
