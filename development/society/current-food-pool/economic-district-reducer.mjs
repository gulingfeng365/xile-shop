// Private deterministic single-owner disbursement and food-pool reducer.
// Candidate lanes are immutable, no lane may debit funds or own a stock pool.
// Input stream contract is a verified bounded cursor per 65536-person lane;
// only the district owner's combined CAS can subsequently publish this staged
// result. No formal wallet, inventory, title, employment or food claims.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const economicDistrictReducerAuthority=Symbol('single shared anonymous district economic owner');
const DAY=86400000,SHIFT=4*3600000,MAX=4*3600000,LANE=65536;
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength),dig=x=>fingerprint(enc.encode(JSON.stringify(x)));
const sum=a=>{let n=0;for(const x of a){check(N(x),'integer model account');n+=x;check(N(n),'model total overflow')}return n};
const groups=['paidModelRetailWageEvents','fundedRetailWorkMs','retailServicePacksEarned','queuedShoppingEntries','sales','modelSpent','newServingsConsumed','unservedByNewPool','expiredQueueEntries','clearingDistributed'];
const cmp=(a,b)=>a[0]-b[0]||a[1]-b[1];
async function *merge(lanes,kind){
 const cursors=await Promise.all(lanes.map(async l=>{const iterator=(await l.open(kind))[Symbol.asyncIterator]();return{iterator,next:await iterator.next(),last:null,lane:l.meta}}));
 try{for(;;){let chosen=null;for(const c of cursors)if(!c.next.done&&(!chosen||cmp(c.next.value,chosen.next.value)<0))chosen=c;if(!chosen)break;
   const row=chosen.next.value;check(Array.isArray(row)&&N(row[0])&&N(row[1])&&(!chosen.last||cmp(row,chosen.last)>=0),'lane cursor order');
   chosen.last=row;yield {row,lane:chosen.lane};chosen.next=await chosen.iterator.next();
 }}finally{await Promise.all(cursors.map(c=>c.iterator.return?.()))}
}
export async function reduceEconomicDistrictCandidates({scope,lanes,verifyLane,opening,previous=null,verifyPrevious,quote,closePayroll,onExperience=()=>{},enabled}={},authority){
 check(authority===economicDistrictReducerAuthority&&scope?.modelOnly===true&&scope.formalWrites===0&&H(scope.openingSha)&&H(scope.phaseDigest)&&N(scope.population)&&scope.population>0&&N(scope.households)&&scope.households>0&&N(scope.units)&&scope.units>0&&N(scope.sequence)&&scope.sequence>0&&N(scope.from)&&N(scope.through)&&scope.through>scope.from&&scope.through-scope.from<=MAX&&N(scope.epoch)&&N(scope.opening)&&scope.from>=scope.opening&&typeof verifyLane==='function'&&typeof quote==='function'&&typeof closePayroll==='function'&&typeof enabled==='function'&&enabled(),'private reducer scope');
 const {population:pop,households:homes,units,from,through,epoch}=scope,dayEnd=epoch+(Math.floor((from-epoch)/DAY)+1)*DAY;
 check(through<=dayEnd&&Array.isArray(lanes)&&lanes.length===Math.ceil(pop/LANE)&&opening?.modelOnly===true&&opening.formalWrites===0&&opening.openingSha===scope.openingSha&&opening.householdCash instanceof Float64Array&&opening.householdCash.length===homes&&opening.businessFunds instanceof Float64Array&&opening.businessFunds.length===units&&opening.need instanceof Uint8Array&&opening.need.length===homes&&opening.need.every(n=>n>0&&n<=8)&&N(opening.stock)&&sum(opening.need)===opening.stock,'opening district columns');
 const total=sum(opening.householdCash)+sum(opening.businessFunds),initialStock=opening.stock;
 const counts=new Array(12).fill(0);let workedPersonMs=0,wageCount=0,shopCount=0;
 for(let i=0;i<lanes.length;i++){
  const l=lanes[i],m=l.meta,first=i*LANE,count=Math.min(LANE,pop-first);
  check(m.kind==='anonymous-economic-lane-candidate-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.district===scope.district&&m.openingSha===scope.openingSha&&m.phaseDigest===scope.phaseDigest&&m.phaseParentDigest===scope.phaseParentDigest&&m.phaseSequence===scope.sequence&&m.from===from&&m.through===through&&m.first===first&&m.count===count&&Array.isArray(m.counts)&&m.counts.length===12&&m.counts.every(N)&&sum(m.counts)===count&&N(m.workedPersonMs)&&N(m.wageEvents)&&m.wageEvents<=2*count&&N(m.shoppingEvents)&&m.shoppingEvents<=2*count&&H(l.digest)&&typeof l.open==='function'&&await verifyLane(l)===true,'canonical sealed lane proof');
  for(let j=0;j<12;j++)counts[j]+=m.counts[j];workedPersonMs+=m.workedPersonMs;wageCount+=m.wageEvents;shopCount+=m.shoppingEvents;
 }
 check(N(workedPersonMs)&&N(wageCount)&&N(shopCount)&&JSON.stringify(counts)===JSON.stringify(scope.phaseCounts),'district sealed phase counts');
 let state={cash:opening.householdCash.slice(),funds:opening.businessFunds.slice(),pantry:new Uint16Array(homes),served:new Float64Array(homes),payroll:new Uint32Array(units),queue:new Float64Array(homes),stock:initialStock,sold:0,capacityNumerator:0,clearing:0};
 if(previous){check(typeof verifyPrevious==='function'&&await verifyPrevious(previous)===true&&previous.through===from&&previous.sequence===scope.sequence-1&&previous.state?.cash instanceof Float64Array&&previous.state.cash.length===homes&&previous.state.funds instanceof Float64Array&&previous.state.funds.length===units&&previous.state.pantry instanceof Uint16Array&&previous.state.pantry.length===homes&&previous.state.served instanceof Float64Array&&previous.state.served.length===homes&&previous.state.payroll instanceof Uint32Array&&previous.state.payroll.length===units&&previous.state.queue instanceof Float64Array&&previous.state.queue.length===homes,'previous economic district state');state={...previous.state,cash:previous.state.cash.slice(),funds:previous.state.funds.slice(),pantry:previous.state.pantry.slice(),served:previous.state.served.slice(),payroll:previous.state.payroll.slice(),queue:previous.state.queue.slice()}}
 else check(scope.sequence===1&&from===scope.opening,'start from exact opening');
 const s=state;check(sum(s.cash)+sum(s.funds)+s.clearing===total&&s.stock+s.sold===initialStock&&sum(s.pantry)+sum(s.served)===2*s.sold&&N(s.capacityNumerator),'prior shared conservation');
 const wage={workedPersonMs,eligibleWageEvents:0,wagePaidEvents:0,wageModelPaid:0,wageUnfundedEvents:0,wageModelUnfunded:0},food=Object.fromEntries(groups.map(k=>[k,0]));
 let chunk=[],hashes=[],last=null;
 for await(const {row:r,lane:l} of merge(lanes,'wage')){
  const [at,i,num,home,unit,rate,sector]=r;
  check(enabled()&&r.length===7&&at>from&&at<=through&&i>=l.first&&i<l.first+l.count&&N(num)&&num>0&&N(home)&&home<homes&&N(unit)&&unit<units&&N(rate)&&rate>0&&rate<=100000&&N(sector)&&sector<12&&(!last||cmp(r,last)>0),'canonical wage event');
  last=r;const amount=Math.floor(num/SHIFT);let paid=0;wage.eligibleWageEvents++;
  if(amount){if(s.funds[unit]>=amount){s.funds[unit]-=amount;s.cash[home]+=amount;check(N(s.cash[home])&&s.payroll[unit]+amount<=0xffffffff,'model account overflow');s.payroll[unit]+=amount;paid=amount;wage.wagePaidEvents++;wage.wageModelPaid+=amount;
    const xp=Math.floor(num/(SHIFT*rate));if(xp)await onExperience({actor:i,increment:xp,modelOnly:true,formalWrites:0});
    if(sector===6){food.paidModelRetailWageEvents++;food.fundedRetailWorkMs+=Math.floor(amount*SHIFT/rate)}
   }else{wage.wageUnfundedEvents++;wage.wageModelUnfunded+=amount}}
  chunk.push([at,0,i,num,num%SHIFT,amount,paid]);if(chunk.length===1024){hashes.push(await dig(chunk));chunk=[]}
 }
 if(chunk.length)hashes.push(await dig(chunk));const eventDigest=await dig(hashes);
 check(wage.eligibleWageEvents===wageCount&&Object.values(wage).every(N)&&N(food.fundedRetailWorkMs*12),'complete wage lane coverage');
 const priorCapacity=Math.floor(s.capacityNumerator/SHIFT);s.capacityNumerator+=food.fundedRetailWorkMs*12;check(N(s.capacityNumerator),'retail capacity');food.retailServicePacksEarned=Math.floor(s.capacityNumerator/SHIFT)-priorCapacity;
 let lastShop=null;
 for await(const {row:r} of merge(lanes,'shop')){
  const [at,home]=r;check(enabled()&&r.length===2&&at>from&&at<=through&&home<homes&&(!lastShop||cmp(r,lastShop)>=0),'canonical shopping event');lastShop=r;food.queuedShoppingEntries++;if(!s.queue[home])s.queue[home]=at;
 }
 check(food.queuedShoppingEntries===shopCount,'complete shopping lane coverage');
 let pendingCount=0;for(let i=0;i<homes;i++)if(s.queue[i]){check(N(s.queue[i])&&s.queue[i]>=scope.opening&&s.queue[i]<=through,'model shopping queue');pendingCount++}
 const pending=new Uint32Array(pendingCount);for(let i=0,k=0;i<homes;i++)if(s.queue[i])pending[k++]=i;pending.sort((a,b)=>s.queue[a]-s.queue[b]||a-b);
 const demand=i=>Math.floor((through-scope.opening)*opening.need[i]/DAY)-s.served[i],consume=i=>{const due=demand(i);check(N(due),'demand cursor');const x=Math.min(due,s.pantry[i]);s.pantry[i]-=x;s.served[i]+=x;food.newServingsConsumed+=x;return due-x};
 let businessTotal=sum(s.funds)+s.clearing,saleChunk=[],saleHashes=[];
 for(const i of pending){
  check(enabled(),'reduction paused');let due=consume(i);
  while(due>0&&s.stock>0&&s.capacityNumerator>=SHIFT){
   const price=quote({stock:s.stock,cash:businessTotal}),expected=18+(s.stock<3?6:s.stock>=14&&businessTotal>6200?-3:0);check(price===expected,'original quote mismatch');if(s.cash[i]<price)break;
   s.cash[i]-=price;s.clearing+=price;businessTotal+=price;s.stock--;s.sold++;s.capacityNumerator-=SHIFT;s.pantry[i]+=2;food.sales++;food.modelSpent+=price;saleChunk.push([through,i,s.queue[i],price,1]);if(saleChunk.length===1024){saleHashes.push(await dig(saleChunk));saleChunk=[]}due=consume(i)
  }
  if(due===0)s.queue[i]=0;
 }
 for(let i=0;i<homes;i++){consume(i);food.unservedByNewPool+=demand(i)}
 if(through===dayEnd){if(s.clearing){const amount=s.clearing,before=sum(s.funds),c={funds:s.funds,payroll:s.payroll,revenue:new Uint32Array(units)};check(await closePayroll(c,amount)===sum(s.funds)&&sum(c.revenue)===amount&&sum(s.funds)===before+amount,'original payroll clearing');s.clearing=0;food.clearingDistributed=amount}
  s.payroll.fill(0);for(let i=0;i<homes;i++)if(s.queue[i])food.expiredQueueEntries++;s.queue.fill(0);s.capacityNumerator=0;
 }
 if(saleChunk.length)saleHashes.push(await dig(saleChunk));const foodSaleDigest=await dig(saleHashes);
 check(sum(s.cash)+sum(s.funds)+s.clearing===total&&s.stock+s.sold===initialStock&&sum(s.pantry)+sum(s.served)===2*s.sold&&Object.values(food).every(N),'shared account and food conservation');
 const stateDigest=await dig([scope.sequence,through,scope.phaseDigest,eventDigest,foodSaleDigest,s.stock,s.sold,s.clearing,s.capacityNumerator,await Promise.all([s.cash,s.funds,s.pantry,s.served,s.payroll,s.queue].map(a=>fingerprint(bytes(a))))]);
 return{modelOnly:true,formalWrites:0,authorizesPay:false,authorizesAssets:false,actualWages:null,actualSales:null,actualConsumption:null,actualHunger:null,stageOnly:true,sequence:scope.sequence,through,phaseDigest:scope.phaseDigest,counts,wage,food,eventDigest,foodSaleDigest,stateDigest,closingModelHouseholdCash:sum(s.cash),closingModelBusinessFunds:sum(s.funds),modelFoodClearing:s.clearing,stockPacks:s.stock,newPoolPurchasedPacks:s.sold,newPoolConsumedServings:sum(s.served),newPoolPantryServings:sum(s.pantry),state:s};
}
// Isolated native adapter. For R2, use content-addressed verified bounded pages
// (at most 1024 rows per cursor); no raw rows are exposed to clients.
export function openLaneCandidate(c){
 const m=c.meta,wd=new DataView(c.wageBytes.buffer,c.wageBytes.byteOffset,c.wageBytes.length),sd=new DataView(c.shopBytes.buffer,c.shopBytes.byteOffset,c.shopBytes.length);
 return{meta:m,digest:c.digest,async *open(kind){if(kind==='wage'){for(let k=0;k<m.wageEvents;k++){const p=k*28,rs=wd.getUint32(p+24,true);yield [m.from+wd.getUint32(p,true),wd.getUint32(p+4,true),wd.getFloat64(p+8,true),wd.getUint32(p+16,true),wd.getUint32(p+20,true),Math.floor(rs/16),rs%16]}}else if(kind==='shop'){for(let k=0;k<m.shoppingEvents;k++)yield [m.from+sd.getUint32(k*8,true),sd.getUint32(k*8+4,true)]}else throw Error('unknown cursor')}};
}
