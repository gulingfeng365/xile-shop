// Private deterministic single-owner disbursement and food-pool reducer.
// Candidate lanes are immutable, no lane may debit funds or own a stock pool.
// Input stream contract is a verified bounded cursor per 65536-person lane;
// only the district owner's combined CAS can subsequently publish this staged
// result. No formal wallet, inventory, title, employment or food claims.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const economicDistrictReducerAuthority=Symbol('single shared anonymous district economic owner');
const DAY=86400000,MIN=60000,SHIFT=4*3600000,MAX=4*3600000,LANE=65536;
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength),dig=x=>fingerprint(enc.encode(JSON.stringify(x)));
const sum=a=>{let n=0;for(const x of a){check(N(x),'integer model account');n+=x;check(N(n),'model total overflow')}return n};
const groups=['paidModelRetailWageEvents','fundedRetailWorkMs','retailServicePacksEarned','queuedShoppingEntries','sales','modelSpent','newServingsConsumed','unservedByNewPool','expiredQueueEntries','clearingDistributed'];
const cmp=(a,b)=>a[0]-b[0]||a[1]-b[1];
const consumed=new WeakSet();
async function mergeEach(lanes,kind,fn){
 const width=kind==='wage'?28:8,cursors=await Promise.all(lanes.map(async l=>{const iterator=(await l.openPages(kind))[Symbol.asyncIterator](),c={iterator,lane:l.meta,view:null,n:0,pos:0,lastTime:-1,lastActor:-1};async function load(){const p=await iterator.next();if(p.done){c.view=null;return}const b=p.value;check(b instanceof Uint8Array&&b.length>0&&b.length<=1024*width&&b.length%width===0,'bounded lane page');c.view=new DataView(b.buffer,b.byteOffset,b.byteLength);c.n=b.length/width;c.pos=0}c.load=load;await load();return c}));
 try{for(;;){
  let chosen=null,bestTime=Infinity,bestActor=Infinity;
  for(const c of cursors)if(c.view){const p=c.pos*width,t=c.lane.from+c.view.getUint32(p,true),a=c.view.getUint32(p+4,true);if(t<bestTime||t===bestTime&&a<bestActor){chosen=c;bestTime=t;bestActor=a}}
  if(!chosen)break;const c=chosen,p=c.pos*width,d=c.view;
  check(bestTime>c.lastTime||bestTime===c.lastTime&&bestActor>=c.lastActor,'lane page row order');c.lastTime=bestTime;c.lastActor=bestActor;
  let r;if(kind==='wage'){const rs=d.getUint32(p+24,true);r=[bestTime,bestActor,d.getFloat64(p+8,true),d.getUint32(p+16,true),d.getUint32(p+20,true),Math.floor(rs/16),rs%16]}else r=[bestTime,bestActor];
  const v=fn(r,c.lane);if(v&&typeof v.then==='function')await v;
  if(++c.pos===c.n)await c.load();
 }}finally{await Promise.all(cursors.map(c=>c.iterator.return?.()))}
}
export async function reduceEconomicDistrictCandidates({scope,lanes,verifyLane,opening,previous=null,verifyPrevious,quote,closePayroll,onExperience=()=>{},enabled,exclusiveBufferProof=null}={},authority){
 check(authority===economicDistrictReducerAuthority&&scope?.modelOnly===true&&scope.formalWrites===0&&H(scope.openingSha)&&H(scope.phaseDigest)&&N(scope.population)&&scope.population>0&&N(scope.households)&&scope.households>0&&N(scope.units)&&scope.units>0&&N(scope.sequence)&&scope.sequence>0&&N(scope.from)&&N(scope.through)&&scope.through>scope.from&&scope.through-scope.from<=MAX&&N(scope.epoch)&&N(scope.opening)&&scope.from>=scope.opening&&N(scope.segmentIndex??0)&&[1,2].includes(scope.segmentCount??1)&&(scope.segmentIndex??0)<(scope.segmentCount??1)&&typeof verifyLane==='function'&&typeof quote==='function'&&typeof closePayroll==='function'&&typeof enabled==='function'&&enabled(),'private reducer scope');
 const {population:pop,households:homes,units,from,through,epoch}=scope,dayEnd=epoch+(Math.floor((from-epoch)/DAY)+1)*DAY;
 check(through<=dayEnd&&Array.isArray(lanes)&&lanes.length===Math.ceil(pop/LANE)&&opening?.modelOnly===true&&opening.formalWrites===0&&opening.openingSha===scope.openingSha&&(previous&&exclusiveBufferProof?N(opening.accountTotal):opening.householdCash instanceof Float64Array&&opening.householdCash.length===homes&&opening.businessFunds instanceof Float64Array&&opening.businessFunds.length===units)&&opening.need instanceof Uint8Array&&opening.need.length===homes&&opening.need.every(n=>n>0&&n<=8)&&N(opening.stock)&&sum(opening.need)===opening.stock,'opening district columns');
 const total=previous&&exclusiveBufferProof?opening.accountTotal:sum(opening.householdCash)+sum(opening.businessFunds),initialStock=opening.stock;
 const counts=new Array(12).fill(0);let workedPersonMs=0,wageCount=0,shopCount=0;
 for(let i=0;i<lanes.length;i++){
  const l=lanes[i],m=l.meta,first=i*LANE,count=Math.min(LANE,pop-first);
  check(m.kind==='anonymous-economic-lane-candidate-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.district===scope.district&&m.openingSha===scope.openingSha&&m.phaseDigest===scope.phaseDigest&&m.phaseParentDigest===scope.phaseParentDigest&&m.phaseSequence===scope.sequence&&(m.segmentIndex??0)===(scope.segmentIndex??0)&&(m.segmentCount??1)===(scope.segmentCount??1)&&m.from===from&&m.through===through&&m.first===first&&m.count===count&&Array.isArray(m.counts)&&m.counts.length===12&&m.counts.every(N)&&sum(m.counts)===count&&N(m.workedPersonMs)&&N(m.wageEvents)&&m.wageEvents<=2*count&&N(m.shoppingEvents)&&m.shoppingEvents<=2*count&&H(l.digest)&&typeof l.openPages==='function'&&await verifyLane(l)===true,'canonical sealed lane proof');
  for(let j=0;j<12;j++)counts[j]+=m.counts[j];workedPersonMs+=m.workedPersonMs;wageCount+=m.wageEvents;shopCount+=m.shoppingEvents;
 }
 check(N(workedPersonMs)&&N(wageCount)&&N(shopCount)&&JSON.stringify(counts)===JSON.stringify(scope.phaseCounts),'district sealed phase counts');
 let state=null;
 const lease=previous?.state??opening;
 if(exclusiveBufferProof){check(typeof exclusiveBufferProof==='function'&&!consumed.has(lease)&&await exclusiveBufferProof({lease,scope})===true,'exclusive private buffers required');consumed.add(lease)}
 if(previous){check(typeof verifyPrevious==='function'&&await verifyPrevious(previous)===true&&previous.through===from&&(((scope.segmentIndex??0)>0)?previous.sequence===scope.sequence&&previous.segmentIndex===scope.segmentIndex-1:previous.sequence===scope.sequence-1)&&previous.state?.cash instanceof Float64Array&&previous.state.cash.length===homes&&previous.state.funds instanceof Float64Array&&previous.state.funds.length===units&&previous.state.pantry instanceof Uint16Array&&previous.state.pantry.length===homes&&(previous.state.served instanceof Uint16Array||previous.state.served instanceof Uint32Array)&&previous.state.served.length===homes&&previous.state.payroll instanceof Uint32Array&&previous.state.payroll.length===units&&previous.state.queue instanceof Uint16Array&&previous.state.queue.length===homes,'previous economic district state');state=exclusiveBufferProof?{...previous.state}:{...previous.state,cash:previous.state.cash.slice(),funds:previous.state.funds.slice(),pantry:previous.state.pantry.slice(),served:previous.state.served.slice(),payroll:previous.state.payroll.slice(),queue:previous.state.queue.slice()}}
 else {check(scope.sequence===1&&from===scope.opening&&(scope.segmentIndex??0)===0,'start from exact opening');state={cash:exclusiveBufferProof?opening.householdCash:opening.householdCash.slice(),funds:exclusiveBufferProof?opening.businessFunds:opening.businessFunds.slice(),pantry:new Uint16Array(homes),served:new (Math.floor((through-scope.opening)*8/DAY)<=0xffff?Uint16Array:Uint32Array)(homes),payroll:new Uint32Array(units),queue:new Uint16Array(homes),stock:initialStock,sold:0,capacityNumerator:0,clearing:0}}
 const s=state,dayStart=dayEnd-DAY;if(s.served instanceof Uint16Array&&Math.floor((through-scope.opening)*8/DAY)>0xffff)s.served=Uint32Array.from(s.served);check(sum(s.cash)+sum(s.funds)+s.clearing===total&&s.stock+s.sold===initialStock&&sum(s.pantry)+sum(s.served)===2*s.sold&&N(s.capacityNumerator),'prior shared conservation');
 const wage={workedPersonMs,eligibleWageEvents:0,wagePaidEvents:0,wageModelPaid:0,wageUnfundedEvents:0,wageModelUnfunded:0},food=Object.fromEntries(groups.map(k=>[k,0]));
 let chunk=[],hashes=[],last=null;
 await mergeEach(lanes,'wage',(r,l)=>{let experienceWrite=null;
  const [at,i,num,home,unit,rate,sector]=r;
  check(enabled()&&r.length===7&&at>from&&at<=through&&i>=l.first&&i<l.first+l.count&&N(num)&&num>0&&N(home)&&home<homes&&N(unit)&&unit<units&&N(rate)&&rate>0&&rate<=100000&&N(sector)&&sector<12&&(!last||cmp(r,last)>0),'canonical wage event');
  last=r;const amount=Math.floor(num/SHIFT);let paid=0;wage.eligibleWageEvents++;
  if(amount){if(s.funds[unit]>=amount){s.funds[unit]-=amount;s.cash[home]+=amount;check(N(s.cash[home])&&s.payroll[unit]+amount<=0xffffffff,'model account overflow');s.payroll[unit]+=amount;paid=amount;wage.wagePaidEvents++;wage.wageModelPaid+=amount;
    const xp=Math.floor(num/(SHIFT*rate));if(xp)experienceWrite=onExperience({actor:i,increment:xp,modelOnly:true,formalWrites:0});
    if(sector===6){food.paidModelRetailWageEvents++;food.fundedRetailWorkMs+=Math.floor(amount*SHIFT/rate)}
   }else{wage.wageUnfundedEvents++;wage.wageModelUnfunded+=amount}}
  chunk.push([at,0,i,num,num%SHIFT,amount,paid]);if(chunk.length===1024){const block=chunk;chunk=[];return Promise.resolve(experienceWrite).then(()=>dig(block)).then(x=>{hashes.push(x)})}return experienceWrite;
 });
 if(chunk.length)hashes.push(await dig(chunk));const eventDigest=await dig(hashes);
 check(wage.eligibleWageEvents===wageCount&&Object.values(wage).every(N)&&N(food.fundedRetailWorkMs*12),'complete wage lane coverage');
 const priorCapacity=Math.floor(s.capacityNumerator/SHIFT);s.capacityNumerator+=food.fundedRetailWorkMs*12;check(N(s.capacityNumerator),'retail capacity');food.retailServicePacksEarned=Math.floor(s.capacityNumerator/SHIFT)-priorCapacity;
 let lastShop=null;
 await mergeEach(lanes,'shop',r=>{
  const [at,home]=r;check(enabled()&&r.length===2&&at>from&&at<=through&&home<homes&&(at-epoch)%MIN===0&&(!lastShop||cmp(r,lastShop)>=0),'canonical minute shopping event');lastShop=r;food.queuedShoppingEntries++;const slot=(at-dayStart)/MIN+1;check(N(slot)&&slot>0&&slot<=1441,'shopping queue slot');if(!s.queue[home])s.queue[home]=slot;
 });
 check(food.queuedShoppingEntries===shopCount,'complete shopping lane coverage');
 const demand=i=>Math.floor((through-scope.opening)*opening.need[i]/DAY)-s.served[i],consume=i=>{const due=demand(i);check(N(due),'demand cursor');const x=Math.min(due,s.pantry[i]);s.pantry[i]-=x;check(s.served[i]+x<=(s.served instanceof Uint16Array?0xffff:0xffffffff),'serving cursor bound');s.served[i]+=x;food.newServingsConsumed+=x;return due-x};
 // Exact phase-shopping transition time is an original elapsed minute, and
 // queue is cleared once at each original midnight. Counting order avoids a
 // JS comparison sort's transient heap and keeps equal-time household order.
 const bins=new Uint32Array(1441);let pendingCount=0;
 for(let i=0;i<homes;i++)if(s.queue[i]){const b=s.queue[i]-1,t=dayStart+b*MIN;check(N(t)&&t>=scope.opening&&t<=through&&N(b)&&b<=1440,'model shopping minute queue');if(consume(i)===0){s.queue[i]=0;continue}bins[b]++;pendingCount++}
 function *orderedPending(){
  // Medium queues use a bounded counting-order vector. Large queues use a
  // minute×household-block bitmap (no whole-home sort/index allocation).
  if(pendingCount<=262144){const pending=new Uint32Array(pendingCount);let acc=0;for(let b=0;b<bins.length;b++){const n=bins[b];bins[b]=acc;acc+=n}for(let i=0;i<homes;i++)if(s.queue[i]){const b=s.queue[i]-1;pending[bins[b]++]=i}yield*pending;return}
  const blockSize=256,blocks=Math.ceil(homes/blockSize),words=Math.ceil(blocks/32),marked=new Uint32Array(words*1441);
  for(let i=0;i<homes;i++)if(s.queue[i]){const b=s.queue[i]-1,block=Math.floor(i/blockSize);marked[b*words+(block>>>5)]|=1<<(block&31)}
  for(let b=0;b<1441;b++)if(bins[b])for(let w=0;w<words;w++){let mask=marked[b*words+w];while(mask){const bit=31-Math.clz32(mask&-mask),block=(w*32+bit)*blockSize;mask=(mask&(mask-1))>>>0;for(let i=block;i<Math.min(homes,block+blockSize);i++)if(s.queue[i]===b+1)yield i}}
 }
 let businessTotal=sum(s.funds)+s.clearing,saleChunk=[],saleHashes=[];
 for(const i of orderedPending()){
  check(enabled(),'reduction paused');let due=consume(i);
  while(due>0&&s.stock>0&&s.capacityNumerator>=SHIFT){
   const price=quote({stock:s.stock,cash:businessTotal}),expected=18+(s.stock<3?6:s.stock>=14&&businessTotal>6200?-3:0);check(price===expected,'original quote mismatch');if(s.cash[i]<price)break;
   s.cash[i]-=price;s.clearing+=price;businessTotal+=price;s.stock--;s.sold++;s.capacityNumerator-=SHIFT;s.pantry[i]+=2;food.sales++;food.modelSpent+=price;saleChunk.push([through,i,dayStart+(s.queue[i]-1)*MIN,price,1]);if(saleChunk.length===1024){saleHashes.push(await dig(saleChunk));saleChunk=[]}due=consume(i)
  }
  if(due===0)s.queue[i]=0;
 }
 for(let i=0;i<homes;i++){consume(i);food.unservedByNewPool+=demand(i)}
 if(through===dayEnd){if(s.clearing){const amount=s.clearing,before=sum(s.funds),c={funds:s.funds,payroll:s.payroll,revenue:new Uint32Array(units)};check(await closePayroll(c,amount)===sum(s.funds)&&sum(c.revenue)===amount&&sum(s.funds)===before+amount,'original payroll clearing');s.clearing=0;food.clearingDistributed=amount}
  s.payroll.fill(0);for(let i=0;i<homes;i++)if(s.queue[i])food.expiredQueueEntries++;s.queue.fill(0);s.capacityNumerator=0;
 }
 if(saleChunk.length)saleHashes.push(await dig(saleChunk));const foodSaleDigest=await dig(saleHashes);
 check(sum(s.cash)+sum(s.funds)+s.clearing===total&&s.stock+s.sold===initialStock&&sum(s.pantry)+sum(s.served)===2*s.sold&&Object.values(food).every(N),'shared account and food conservation');
 const stateDigest=await dig([scope.sequence,through,scope.phaseDigest,...((scope.segmentCount??1)>1?[scope.segmentIndex,scope.segmentCount]:[]),eventDigest,foodSaleDigest,s.stock,s.sold,s.clearing,s.capacityNumerator,await Promise.all([s.cash,s.funds,s.pantry,s.served,s.payroll,s.queue].map(a=>fingerprint(bytes(a))))]);
 return{modelOnly:true,formalWrites:0,authorizesPay:false,authorizesAssets:false,actualWages:null,actualSales:null,actualConsumption:null,actualHunger:null,stageOnly:true,sequence:scope.sequence,...((scope.segmentCount??1)>1?{segmentIndex:scope.segmentIndex,segmentCount:scope.segmentCount}:{}),through,phaseDigest:scope.phaseDigest,counts,wage,food,eventDigest,foodSaleDigest,stateDigest,closingModelHouseholdCash:sum(s.cash),closingModelBusinessFunds:sum(s.funds),modelFoodClearing:s.clearing,stockPacks:s.stock,newPoolPurchasedPacks:s.sold,newPoolConsumedServings:sum(s.served),newPoolPantryServings:sum(s.pantry),state:s};
}
// Isolated native adapter. For R2, use content-addressed verified bounded pages
// (at most 1024 rows per cursor); no raw rows are exposed to clients.
export function openLaneCandidate(c){
 return{meta:c.meta,digest:c.digest,async *openPages(kind){const b=kind==='wage'?c.wageBytes:kind==='shop'?c.shopBytes:null,width=kind==='wage'?28:8;check(b instanceof Uint8Array,'unknown cursor');for(let i=0;i<b.length;i+=1024*width)yield b.subarray(i,Math.min(b.length,i+1024*width))}};
}
