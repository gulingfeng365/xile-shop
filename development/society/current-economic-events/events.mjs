// Private, independent economic continuation of the exact anonymous current
// model opening. No production D1/ledger writes, route, binding or rights.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
const DAY=86400000,MIN=60000,SHIFT=240*MIN,MAX=4*3600000,LANE=16384;
export const currentEconomicEventAuthority=Symbol('private elapsed anonymous economic events');
export const privateEconomicReceiptAuthority=Symbol('same private model economic owner receipt proof');
export const combinedFoodStageAuthority=Symbol('same model-only economic checkpoint food stage');
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const check=(x,s)=>{if(!x)throw Error(s)};
const enc=new TextEncoder();const bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const digest=x=>fingerprint(enc.encode(JSON.stringify(x)));
const date=(t,e)=>Math.floor((t-e)/DAY)+1,minute=(t,e)=>Math.floor(((t-e)%DAY)/MIN);
const sum=a=>{let s=0;for(const x of a){check(N(x),'noninteger account');s+=x;check(N(s),'account overflow')}return s};
function add(a,i,n){check(N(a[i]+n),'account overflow');a[i]+=n}
const totals={workedPersonMs:0,eligibleWageEvents:0,wagePaidEvents:0,wageModelPaid:0,wageUnfundedEvents:0,wageModelUnfunded:0,
 shoppingDueEvents:0,shoppingPaidEvents:0,shoppingModelSpent:0,shoppingUnfundedEvents:0,shoppingUnmetNeedEvents:0,
 rentDueEvents:0,rentPaidEvents:0,rentModelPaid:0,rentUnfundedEvents:0};
const empty=()=>({...totals});
const cmp=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
// A policy may supply true anonymous model offers/leases only. No such
// district inventory/tenure columns exist in the sealed opening; null is
// epistemically unknown, not zero inventory or zero renters. All supplied
// data must be from the same independently verified model authority.
function marketInputs(m,h,u,opening){
 if(m==null)return null;
 check(m.modelOnly===true&&m.authorizesAssets===false&&H(m.sourceHash)&&Array.isArray(m.offers)&&Array.isArray(m.demands)&&Array.isArray(m.leases),'unverified model market rules');
 const stock=new Map(),offers=new Map(),needed=new Map(),leases=new Map();
 for(const x of m.offers){check(N(x.offer)&&!offers.has(x.offer)&&N(x.unit)&&x.unit<u&&N(x.stock)&&N(x.price)&&x.price>0,'offer');offers.set(x.offer,{unit:x.unit,price:x.price});stock.set(x.offer,x.stock)}
 for(const x of m.demands){check(N(x.household)&&x.household<h&&!needed.has(x.household)&&N(x.offer)&&offers.has(x.offer)&&N(x.units)&&x.units>0,'demand');needed.set(x.household,{offer:x.offer,units:x.units})}
 for(const x of m.leases){check(N(x.household)&&x.household<h&&!leases.has(x.household)&&x.tenant===true&&N(x.unit)&&x.unit<u&&N(x.amount)&&x.amount>0&&N(x.firstDue)&&x.firstDue>opening&&x.periodMs===30*DAY,'model rental terms');leases.set(x.household,{unit:x.unit,amount:x.amount,firstDue:x.firstDue,periodMs:x.periodMs})}
 return {sourceHash:m.sourceHash,stock,offers,needed,leases};
}
function headerColumns(v){
 const raw=v.openingColumns,head=v.header;
 const base=Math.ceil((4+new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true))/8)*8;
 check(raw instanceof Uint8Array&&head?.kind==='national-current-model-opening-v1'&&head.modelOnly===true&&head.formalWrites===0&&head.executedEvents===0&&head.priorHistoryReplayed===false&&head.actualAssets===null&&head.actualWages===null&&head.actualAttendance===null,'wrong opening');
 const [p,h,j,e,u]=head.fields??[];
 const field=(x,k,type,n,width)=>x?.[0]===k&&x[1]===type&&N(x[2])&&x[2]>0&&x[3]===x[2]*width&&(n===undefined||x[2]===n);
 check(field(p,'phase','Uint8Array',head.population,1)&&field(h,'householdOpeningCash','Float64Array',head.households,8)&&field(j,'postHolders','Uint32Array',undefined,4)&&field(e,'experience','Uint8Array',head.population,1)&&field(u,'businessOpeningFunds','Float64Array',undefined,8)&&base+p[3]+h[3]+j[3]+e[3]+u[3]===raw.byteLength,'opening fields');
 const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),cash=new Float64Array(h[2]),holders=new Uint32Array(j[2]),funds=new Float64Array(u[2]),phase=raw.slice(base,base+p[3]);
 let offset=base+p[3];for(let k=0;k<cash.length;k++,offset+=8)cash[k]=d.getFloat64(offset,true);
 for(let k=0;k<holders.length;k++,offset+=4)holders[k]=d.getUint32(offset,true);
 const experience=raw.slice(offset,offset+e[3]);offset+=e[3];for(let k=0;k<funds.length;k++,offset+=8)funds[k]=d.getFloat64(offset,true);
 check(sum(cash)===head.openingModelCash&&sum(funds)===head.openingModelBusinessFunds&&phase.every(x=>x<10),'opening balances');
 return {cash,holders,funds,phase,experience};
}
function validClock(c,epoch,opening,through,epochId){return c?.ok===true&&c.source==='authoritative-anonymous-model-elapsed-v1'&&c.epochAt===epoch&&c.epochId===epochId&&N(c.elapsedWorldMs)&&c.elapsedWorldMs>=opening-epoch&&through-epoch<=c.elapsedWorldMs&&N(c.clockRevision)&&N(c.motionMs)&&typeof c.paused==='boolean'&&(c.paused?c.rate===0:[1.5,50].includes(c.rate))&&c.authorizesPay===false&&c.clockWrites===0&&c.formalWrites===0}
function sameClock(a,b){return b.clockRevision===a.clockRevision&&b.rate===a.rate&&b.paused===a.paused&&b.elapsedWorldMs>=a.elapsedWorldMs&&b.motionMs>=a.motionMs}
async function stateHash(state,market){
 const entries=[state.through,state.sequence,await Promise.all([state.cash,state.funds,state.phase,state.accrued,state.experience].map(x=>fingerprint(bytes(x)))),market?.sourceHash??null,market?[...state.stock]:null,market?[...state.remaining]:null,state.unpaidModel];
 if(state.foodDigest!==null&&state.foodDigest!==undefined)entries.push(state.foodDigest,state.foodClearing);return digest(entries);
}
function packCheckpoint(s,last,head,v,market){
 const meta={kind:'anonymous-current-economic-checkpoint-v3',wageNumeratorDenominator:SHIFT,openingSha:v.openingSha,district:v.header.district,anchor:v.header.anchor,sequence:s.sequence,through:s.through,stateDigest:head,marketSourceHash:market?.sourceHash??null,stock:market?[...s.stock]:null,remaining:market?[...s.remaining]:null,unpaidModel:s.unpaidModel,...(s.foodDigest?{foodDigest:s.foodDigest,foodClearing:s.foodClearing}:{}),last};
 const h=enc.encode(JSON.stringify(meta)),base=Math.ceil((4+h.length)/8)*8,cols=[s.cash,s.funds,s.phase,s.experience,s.accrued];
 const out=new Uint8Array(base+cols.reduce((n,a)=>n+a.byteLength,0));new DataView(out.buffer).setUint32(0,h.length,true);out.set(h,4);let offset=base;
 for(const a of cols){out.set(bytes(a),offset);offset+=a.byteLength}
 return out;
}
async function restoreCheckpoint({checkpoint,market,state,v,opening,openingTotal}){
 check(checkpoint?.bytes instanceof Uint8Array&&H(checkpoint.sha)&&await fingerprint(checkpoint.bytes)===checkpoint.sha,'checkpoint seal');
 const raw=checkpoint.bytes,d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),n=d.getUint32(0,true),base=Math.ceil((4+n)/8)*8,meta=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n)));
 const fields=[state.cash,state.funds,state.phase,state.experience,state.accrued];check(n>0&&n<=raw.length&&base+fields.reduce((sum,x)=>sum+x.byteLength,0)===raw.length,'checkpoint shape');
 check(meta.kind==='anonymous-current-economic-checkpoint-v3'&&meta.wageNumeratorDenominator===SHIFT&&meta.openingSha===v.openingSha&&meta.district===v.header.district&&JSON.stringify(meta.anchor)===JSON.stringify(v.header.anchor)&&N(meta.sequence)&&meta.sequence>0&&N(meta.through)&&meta.through>opening&&N(meta.unpaidModel)&&H(meta.stateDigest)&&meta.marketSourceHash===(market?.sourceHash??null),'checkpoint metadata');
 const last=meta.last;check(last?.ok===true&&last.openingSha===v.openingSha&&last.district===v.header.district&&last.sequence===meta.sequence&&last.through===meta.through&&last.digest===meta.stateDigest&&last.modelOnly===true&&last.formalWrites===0&&last.authorizesPay===false&&last.actualWages===null&&last.actualPurchases===null&&last.actualRent===null,'checkpoint receipt');
 const s={through:meta.through,sequence:meta.sequence,cash:new Float64Array(state.cash.length),funds:new Float64Array(state.funds.length),phase:new Uint8Array(state.phase.length),experience:new Uint8Array(state.experience.length),accrued:new Float64Array(state.accrued.length),stock:market?new Map(meta.stock):null,remaining:market?new Map(meta.remaining):null,unpaidModel:meta.unpaidModel,foodDigest:meta.foodDigest??null,foodClearing:meta.foodClearing??0};
 let offset=base;for(const a of [s.cash,s.funds,s.phase,s.experience,s.accrued]){bytes(a).set(raw.subarray(offset,offset+a.byteLength));offset+=a.byteLength}
 check(N(s.foodClearing)&&(s.foodDigest===null?s.foodClearing===0:H(s.foodDigest)&&last.foodModelDigest===s.foodDigest&&last.modelFoodClearing===s.foodClearing)&&sum(s.cash)+sum(s.funds)+s.foodClearing===openingTotal&&s.phase.every(x=>x<12)&&s.accrued.every(x=>N(x)&&x<=(s.through-opening)*100000),'checkpoint conservation');
 if(market){check(s.stock.size===market.stock.size&&s.remaining.size===market.needed.size,'checkpoint model inventory');for(const [i,n] of s.stock)check(market.stock.has(i)&&N(n)&&n<=market.stock.get(i),'checkpoint stock');for(const [i,n] of s.remaining)check(market.needed.has(i)&&N(n)&&n<=market.needed.get(i).units,'checkpoint demand')}
 check(await stateHash(s,market)===meta.stateDigest,'checkpoint state hash');return {state:s,head:meta.stateDigest,last};
}
export async function createCurrentDistrictEconomy({verifiedOpening:v,book,wage,readModelClock,marketRules=null,marketRulesVerifier,checkpoint=null,retainPrivateRows=false}={},authority){
 check(authority===currentEconomicEventAuthority&&v?.verified===true&&H(v.openingSha)&&typeof v.range==='function'&&typeof wage==='function'&&typeof readModelClock==='function','trusted district economic owner');
 check(typeof retainPrivateRows==='boolean','private receipt option');
 const hd=v.header,epoch=hd.anchor?.[1],opening=hd.anchor?.[3];check(N(epoch)&&N(opening)&&opening>=epoch&&H(hd.staticProof)&&typeof hd.district==='string','opening anchor');
 const c=headerColumns(v),pop=c.phase.length,homes=c.cash.length,units=c.funds.length;
 check(book.flags instanceof Uint8Array&&book.assignment instanceof Int32Array&&book.families instanceof Uint32Array&&(book.sites instanceof Uint16Array||book.sites instanceof Uint32Array)&&book.unit.length===c.holders.length&&book.assignment.length===pop&&book.flags.length===pop&&book.families.length===homes+1&&book.families[0]===0&&book.families[homes]===pop,'book columns');
 check(await digest(await Promise.all([book.flags,book.assignment,book.families,book.sites].map(x=>fingerprint(bytes(x)))))===hd.staticProof,'book proof');
 for(let h=0;h<homes;h++)check(book.families[h]<book.families[h+1]&&book.families[h+1]-book.families[h]<=4,'household membership');
 const family=new Uint32Array(pop),rate=new Uint32Array(pop),payUnit=new Uint32Array(pop);
 for(let h=0;h<homes;h++)for(let i=book.families[h];i<book.families[h+1];i++){family[i]=h;const rank=book.assignment[i];if(rank<0)continue;check(rank<c.holders.length&&c.holders[rank]===i+1&&N(book.unit[rank])&&book.unit[rank]<units,'post holder');const p=wage(book,rank);check(N(p)&&p>0&&p<=100000,'model wage');rate[i]=p;payUnit[i]=book.unit[rank]}
 for(let rank=0;rank<c.holders.length;rank++){const i=c.holders[rank];check(i===0||i<=pop&&book.assignment[i-1]===rank,'duplicate post holder')}
 if(marketRules!==null)check(typeof marketRulesVerifier==='function'&&await marketRulesVerifier(marketRules,v)===true,'unverified model market source');
 const market=marketInputs(marketRules,homes,units,opening);
 let state={through:opening,sequence:0,cash:c.cash,funds:c.funds,phase:c.phase,experience:c.experience,accrued:new Float64Array(pop),stock:market?new Map(market.stock):null,remaining:market?new Map([...market.needed].map(([h,d])=>[h,d.units])):null,unpaidModel:0,foodDigest:null,foodClearing:0};
 const openingTotal=sum(state.cash)+sum(state.funds);check(N(openingTotal),'opening total');
 let head=await stateHash(state,market),last=null,inFlight=false,privateLastProof=null;
 if(checkpoint){const saved=await restoreCheckpoint({checkpoint,market,state,v,opening,openingTotal});state=saved.state;head=saved.head;last=saved.last;for(let i=0;i<pop;i++)check(rate[i]>0?state.accrued[i]<SHIFT*rate[i]:state.accrued[i]===0,'checkpoint accrued policy')}
 const inspect=()=>({district:hd.district,openingSha:v.openingSha,sequence:state.sequence,through:state.through,digest:head,modelOnly:true,
 householdCash:sum(state.cash),businessFunds:sum(state.funds),unpaidModel:state.unpaidModel,...(state.foodDigest?{foodModelDigest:state.foodDigest,modelFoodClearing:state.foodClearing}:{}),
 unissuedModelWageNumerator:sum(state.accrued),wageNumeratorDenominator:SHIFT,actualWages:null,actualPurchases:null,actualRent:null,formalWrites:0,authorizesPay:false});
 async function advance({expectedSequence,through}={}){
  if(inFlight)return {ok:false,code:'busy',formalWrites:0};
  inFlight=true;
  try{
   check(N(expectedSequence)&&N(through)&&through>=opening,'bad request');
   if(expectedSequence!==state.sequence){if(last&&expectedSequence===last.sequence-1&&through===last.through)return {...structuredClone(last),replayed:true};return {ok:false,code:'head-conflict',sequence:state.sequence,through:state.through,formalWrites:0}}
   check(through>=state.through&&through-state.through<=MAX,'invalid elapsed range');
   const clock=await readModelClock();check(validClock(clock,epoch,opening,through,hd.anchor[0]),'unverified elapsed clock');
   if(through===state.through||clock.paused)return {ok:true,frozen:clock.paused,zeroDelta:true,sequence:state.sequence,through:state.through,digest:head,events:empty(),formalWrites:0,actualWages:null,actualPurchases:null,actualRent:null};
   const from=state.through,s={through,sequence:state.sequence+1,cash:state.cash.slice(),funds:state.funds.slice(),phase:state.phase.slice(),experience:state.experience.slice(),accrued:state.accrued.slice(),stock:market?new Map(state.stock):null,remaining:market?new Map(state.remaining):null,unpaidModel:state.unpaidModel,foodDigest:state.foodDigest,foodClearing:state.foodClearing};
   const metrics=empty(),buckets=new Map();
   const emit=(at,kind,i,elapsed=0)=>{const b=buckets.get(at)??[];if(!buckets.has(at))buckets.set(at,b);b.push([at,kind,i,elapsed])};
   // Traverse exact v3 model plan partition order. Each resident visited once.
   for(let first=0;first<pop;first+=LANE){
    const count=Math.min(LANE,pop-first),p=v.range(first,count),seen=new Uint8Array(count);
    check(p?.verified===true&&p.openingSha===v.openingSha&&p.plan?.policy==='current-phase-v3-staggered-planned-activities'&&p.plan.population===count&&p.plan.first===first,'verified phase range');
    p.plan.forEach((local,phase,bounds,activation)=>{
     check(N(local)&&local<count&&seen[local]===0&&typeof phase==='function'&&Array.isArray(bounds)&&N(activation),'phase range coverage');seen[local]=1;
     const i=first+local;let cursor=from,prior=phase(date(from,epoch),minute(from,epoch),from);
     check(prior===s.phase[i]&&N(prior)&&prior<12,'phase mismatch');
     while(cursor<through){
      const day=date(cursor,epoch),start=epoch+(day-1)*DAY;
      let bound=Math.min(through,start+DAY);
      if(activation>cursor&&activation<bound)bound=activation;
      for(const b of bounds){if(typeof b!=='number'||!Number.isFinite(b))continue;const t=start+Math.ceil(b)*MIN;if(t>cursor&&t<bound&&t<=start+DAY)bound=t}
      let fullDue=false;
      if(prior===2){check(rate[i]>0,'work without model post');const threshold=SHIFT*rate[i],pending=s.accrued[i];check(N(pending)&&pending<threshold,'invalid accrued shift');
       const dueAt=cursor+Math.ceil((threshold-pending)/rate[i]);if(dueAt<=bound){bound=dueAt;fullDue=true}
       check(N((bound-cursor)*rate[i]),'work numerator overflow');add(s.accrued,i,(bound-cursor)*rate[i]);metrics.workedPersonMs+=bound-cursor;check(N(metrics.workedPersonMs),'work duration overflow')}
      const after=phase(date(bound,epoch),minute(bound,epoch),bound);check(N(after)&&after<12,'phase value');
      // Activation is a policy transition, not an activity arrival or due event.
      if(fullDue||(bound!==activation&&prior===2&&after!==prior&&s.accrued[i]>0)){emit(bound,0,i,s.accrued[i]);s.accrued[i]%=SHIFT}
      if(bound!==activation&&after!==prior&&after===10&&market&&market.needed.has(family[i]))emit(bound,2,i)
      prior=after;cursor=bound;
     }
     s.phase[i]=prior;
    });
    check(seen.every(x=>x===1),'missing phase ranges');
   }
   if(market)for(const [h,lease] of market.leases){const n=Math.max(0,Math.floor((from-lease.firstDue)/lease.periodMs)+1),due=lease.firstDue+n*lease.periodMs;if(due>from&&due<=through)emit(due,1,h)}
   const chunkHashes=[];let chunk=[];const allPrivateRows=retainPrivateRows?[]:null;
   async function receipt(row){if(allPrivateRows)allPrivateRows.push(row.slice());chunk.push(row);if(chunk.length===1024){chunkHashes.push(await digest(chunk));chunk=[]}}
   // Canonical order: time, pay then rent then shopping, index. Account
   // competition crosses partitions; no parallel debit for shared household/unit.
   for(const time of [...buckets.keys()].sort((a,b)=>a-b)){
    const b=buckets.get(time);b.sort(cmp);
    for(const [at,kind,i,elapsed] of b){
     if(kind===0){
      const h=family[i],u=payUnit[i],p=rate[i];
      // Accrued stores the exact integer numerator (actual elapsed ms * original
      // wage rate), carrying sub-unit remainder into the next model work exit.
      // No fabricated cash; only complete original currency units can transfer.
      check(N(elapsed)&&elapsed>0,'wage accrued overflow');
      const amount=Math.floor(elapsed/SHIFT);metrics.eligibleWageEvents++;
      let paid=0;
      if(amount>0){if(s.funds[u]>=amount){s.funds[u]-=amount;add(s.cash,h,amount);paid=amount;metrics.wagePaidEvents++;metrics.wageModelPaid+=paid;s.experience[i]=Math.min(255,s.experience[i]+Math.floor(elapsed/(SHIFT*p)))}
      else{metrics.wageUnfundedEvents++;metrics.wageModelUnfunded+=amount;s.unpaidModel+=amount;check(N(s.unpaidModel),'unpaid overflow')}}
      await receipt([at,kind,i,elapsed,elapsed%SHIFT,amount,paid]);
     }else if(kind===1){
      const l=market.leases.get(i);metrics.rentDueEvents++;
      const paid=s.cash[i]>=l.amount?l.amount:0;
      if(paid){s.cash[i]-=paid;add(s.funds,l.unit,paid);metrics.rentPaidEvents++;metrics.rentModelPaid+=paid}else metrics.rentUnfundedEvents++;
      await receipt([at,kind,i,paid,l.amount]);
     }else{
      const h=family[i],remaining=s.remaining.get(h);if(!remaining)continue;metrics.shoppingDueEvents++;
      // A shared household demand is consumed only once; remaining units
      // persist across windows. No fabricated replenishment or daily restart.
      const d=market.needed.get(h),o=market.offers.get(d.offer),stock=s.stock.get(d.offer);
      const available=Math.min(stock,remaining);
      if(!available){metrics.shoppingUnmetNeedEvents++;await receipt([at,kind,h,0,0]);continue}
      const bought=Math.min(available,Math.floor(s.cash[h]/o.price)),cost=bought*o.price;
      if(cost){s.cash[h]-=cost;add(s.funds,o.unit,cost);s.stock.set(d.offer,stock-bought);s.remaining.set(h,remaining-bought);metrics.shoppingPaidEvents++;metrics.shoppingModelSpent+=cost}else metrics.shoppingUnfundedEvents++;
      await receipt([at,kind,h,cost,bought]);
     }
    }
   }
   if(chunk.length)chunkHashes.push(await digest(chunk));
   check(sum(s.cash)+sum(s.funds)+s.foodClearing===openingTotal,'model cash conservation');
   const fresh=await readModelClock();check(validClock(fresh,epoch,opening,through,hd.anchor[0])&&sameClock(clock,fresh)&&!fresh.paused,'clock changed');
   check(Object.values(metrics).every(N),'metric overflow');
   const next=await stateHash(s,market),eventDigest=await digest(chunkHashes);
   last={ok:true,replayed:false,district:hd.district,openingSha:v.openingSha,sequence:s.sequence,from,through,parent:head,digest:next,eventDigest,events:metrics,closingModelHouseholdCash:sum(s.cash),closingModelBusinessFunds:sum(s.funds),cumulativeUnfundedModelWage:s.unpaidModel,...(s.foodDigest?{foodModelDigest:s.foodDigest,modelFoodClearing:s.foodClearing}:{}),unissuedModelWageNumerator:sum(s.accrued),wageNumeratorDenominator:SHIFT,marketSourceHash:market?.sourceHash??null,actualWages:null,actualPurchases:null,actualRent:null,formalWrites:0,authorizesPay:false,modelOnly:true};
   state=s;head=next;privateLastProof=allPrivateRows?{receipt:structuredClone(last),rows:allPrivateRows}:null;return structuredClone(last);
  }finally{inFlight=false}
 }
 const exportPrivateCheckpoint=async()=>{check(!inFlight&&state.sequence>0,'no committed frame');const raw=packCheckpoint(state,last,head,v,market);return {bytes:raw,sha:await fingerprint(raw),stateDigest:head,sequence:state.sequence,through:state.through,modelOnly:true,formalWrites:0}};
 function privateReceiptProof(authority){check(authority===privateEconomicReceiptAuthority&&retainPrivateRows&&privateLastProof&&privateLastProof.receipt.digest===head&&!inFlight,'private model receipt proof unavailable');return structuredClone(privateLastProof)}
 async function combineFoodStage({foodReceipt,privateStage}={},authority){
  check(authority===combinedFoodStageAuthority&&retainPrivateRows&&!inFlight&&last&&privateLastProof?.receipt?.digest===head&&last.digest===head&&!last.foodStageCombined&&foodReceipt?.ok===true&&foodReceipt.stageOnly===true&&foodReceipt.modelOnly===true&&foodReceipt.formalWrites===0&&foodReceipt.authorizesAssets===false&&foodReceipt.actualConsumption===null&&foodReceipt.actualSales===null&&foodReceipt.actualHunger===null&&foodReceipt.openingHouseholdPantry===null&&foodReceipt.openingSha===v.openingSha&&foodReceipt.district===hd.district&&foodReceipt.sequence===state.sequence&&foodReceipt.from===last.from&&foodReceipt.through===state.through&&foodReceipt.economicModelStateDigest===head&&H(foodReceipt.digest)&&H(foodReceipt.foodSaleDigest),'private uncommitted food stage mismatch');
  const a=privateStage;check(a?.cash instanceof Float64Array&&a.funds instanceof Float64Array&&a.cash.length===state.cash.length&&a.funds.length===state.funds.length&&a.foodDigest===foodReceipt.digest&&H(a.accountStageDigest)&&await digest(await Promise.all([a.cash,a.funds].map(x=>fingerprint(bytes(x)))) )===a.accountStageDigest,'food account proof');
  const clearing=foodReceipt.unallocatedModelRevenue;check(N(clearing)&&sum(a.cash)===foodReceipt.closingModelHouseholdCash&&sum(a.funds)===foodReceipt.closingModelBusinessFunds&&sum(a.cash)+sum(a.funds)+clearing===openingTotal&&Object.values(foodReceipt.events??{}).every(N),'combined food money conservation');
  const next={...state,cash:a.cash.slice(),funds:a.funds.slice(),foodDigest:foodReceipt.digest,foodClearing:clearing},combined=await stateHash(next,market);
  last={...last,wageStageDigest:head,digest:combined,foodStageCombined:true,foodModelDigest:foodReceipt.digest,modelFoodClearing:clearing,foodModelReceipt:{modelOnly:true,formalWrites:0,actualSales:null,actualConsumption:null,actualHunger:null,openingHouseholdPantry:null,stockPacks:foodReceipt.stockPacks,newPoolPurchasedPacks:foodReceipt.newPoolPurchasedPacks,newPoolConsumedServings:foodReceipt.newPoolConsumedServings,newPoolPantryServings:foodReceipt.newPoolPantryServings,events:foodReceipt.events,foodSaleDigest:foodReceipt.foodSaleDigest},closingModelHouseholdCash:sum(a.cash),closingModelBusinessFunds:sum(a.funds)};
  state=next;head=combined;return structuredClone(last);
 }
 return Object.freeze({inspect,advance,exportPrivateCheckpoint,privateReceiptProof,combineFoodStage});
}

// Full-day/elapsed window national summary: no incomplete district subset,
// duplicate IDs, wrong opening SHA or different interval may be called national.
export async function summarizeCurrentDistrictEconomicReceipts({manifest,receipts,from,through}={},authority){
 check(authority===currentEconomicEventAuthority&&manifest?.complete===true&&manifest.modelOnly===true&&manifest.formalWrites===0&&manifest.executedEvents===0&&manifest.priorHistoryReplayed===false&&Array.isArray(manifest.entries)&&manifest.entries.length===296&&Array.isArray(receipts)&&receipts.length===296&&N(from)&&N(through)&&through>from,'incomplete national model window');
 const {manifestHash,...body}=manifest;check(H(manifestHash)&&await digest(body)===manifestHash&&from>=manifest.anchor[3],'manifest seal');
 const by=new Map(manifest.entries.map(e=>[e.district,e]));check(by.size===296,'duplicate opening district');
 const aggregate=empty(),heads=[],seen=new Set();let households=0,business=0,unfunded=0,unissued=0,marketDistricts=0,modelFoodClearing=0,foodCombinedDistricts=0;
 for(const r of [...receipts].sort((a,b)=>a.district.localeCompare(b.district))){
  const e=by.get(r.district);check(e&&!seen.has(r.district)&&r.ok===true&&r.modelOnly===true&&r.formalWrites===0&&r.authorizesPay===false&&r.actualWages===null&&r.actualPurchases===null&&r.actualRent===null&&r.openingSha===e.sha&&r.from===from&&r.through===through&&H(r.digest)&&H(r.eventDigest)&&H(r.parent)&&N(r.sequence)&&r.sequence>0&&N(r.closingModelHouseholdCash)&&N(r.closingModelBusinessFunds)&&N(r.cumulativeUnfundedModelWage)&&N(r.unissuedModelWageNumerator)&&r.wageNumeratorDenominator===SHIFT&&Object.keys(r.events??{}).length===Object.keys(aggregate).length,'mixed district window');
  seen.add(r.district);heads.push([r.district,r.digest,r.eventDigest]);households+=r.closingModelHouseholdCash;business+=r.closingModelBusinessFunds;unfunded+=r.cumulativeUnfundedModelWage;unissued+=r.unissuedModelWageNumerator;if(r.foodModelDigest!==undefined){check(H(r.foodModelDigest)&&N(r.modelFoodClearing),'food model clearing');modelFoodClearing+=r.modelFoodClearing;if(r.foodStageCombined)foodCombinedDistricts++}
  if(r.marketSourceHash!==null){check(H(r.marketSourceHash),'market source');marketDistricts++}
  for(const k of Object.keys(aggregate)){check(N(r.events[k]),'metric');aggregate[k]+=r.events[k]}
 }
 check(seen.size===296&&N(households)&&N(business)&&N(unfunded)&&N(unissued)&&N(modelFoodClearing)&&Object.values(aggregate).every(N),'national conservation');
 return {modelOnly:true,formalWrites:0,authorizesPay:false,manifestHash,from,through,districts:296,headDigest:await digest(heads),events:aggregate,closingModelHouseholdCash:households,closingModelBusinessFunds:business,cumulativeUnfundedModelWage:unfunded,unissuedModelWageNumerator:unissued,wageNumeratorDenominator:SHIFT,modelFoodClearing,foodCombinedDistricts,marketSourceDistricts:marketDistricts,actualWages:null,actualPurchases:null,actualRent:null};
}
