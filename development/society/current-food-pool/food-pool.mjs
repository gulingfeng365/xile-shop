// Original anonymous district food pool continuation. Source-only independent
// candidate; this is a private transaction adapter to the same economic owner,
// not a second live wallet/firm ledger or external formal sale.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const currentFoodPoolAuthority=Symbol('same anonymous economic model food owner');
const DAY=86400000,MIN=60000,SHIFT=4*3600000,LANE=16384,MAX=4*3600000;
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength),hash=async x=>fingerprint(enc.encode(JSON.stringify(x)));
const date=(t,e)=>Math.floor((t-e)/DAY)+1,minute=(t,e)=>Math.floor(((t-e)%DAY)/MIN);
const sum=a=>{let n=0;for(const x of a){check(N(x),'model integer account');n+=x;check(N(n),'model account overflow')}return n};
const groups=['paidModelRetailWageEvents','fundedRetailWorkMs','retailServicePacksEarned','queuedShoppingEntries','sales','modelSpent','newServingsConsumed','unservedByNewPool','expiredQueueEntries','clearingDistributed'];
const metrics=()=>Object.fromEntries(groups.map(k=>[k,0]));
function add(a,i,n){check(N(a[i]+n),'model account overflow');a[i]+=n}
function elapsedDemand(need,through,opening){check(N((through-opening)*need),'model demand overflow');return Math.floor((through-opening)*need/DAY)}

// Exact private proof is opt-in from the same economic engine. It contains
// anonymous model ordinal slots only and is never attached to a public route.
export async function verifyPaidModelRows({proof,openingSha,district,from,through,book,wage}){
 const r=proof?.receipt,rows=proof?.rows;
 check(r?.ok===true&&r.modelOnly===true&&r.formalWrites===0&&r.authorizesPay===false&&r.actualWages===null&&r.actualPurchases===null&&r.actualRent===null&&r.marketSourceHash===null&&r.events.shoppingModelSpent===0&&r.events.rentModelPaid===0&&r.wageNumeratorDenominator===SHIFT&&r.openingSha===openingSha&&r.district===district&&r.from===from&&r.through===through&&H(r.digest)&&H(r.eventDigest)&&Array.isArray(rows)&&rows.length<=book.assignment.length*2,'economic proof scope');
 const hashes=[];let paid=0,paidEvents=0,unpaid=0,unpaidEvents=0,priorTime=from,priorIndex=-1;const payroll=new Uint32Array(book.units),retail=[];
 for(let k=0;k<rows.length;k+=1024)hashes.push(await hash(rows.slice(k,k+1024)));
 check(await hash(hashes)===r.eventDigest,'private wage proof digest');
 for(const row of rows){
  check(Array.isArray(row)&&row.length===7,'private model event shape');
  const [at,kind,i,numerator,remainder,amount,issued]=row;
  check(kind===0&&N(at)&&at>from&&at<=through&&N(i)&&i<book.assignment.length&&N(numerator)&&numerator>0&&remainder===numerator%SHIFT&&amount===Math.floor(numerator/SHIFT)&&(issued===0||issued===amount)&&at>=priorTime&&(at!==priorTime||i>priorIndex),'model wage order or amount');
  priorIndex=i;priorTime=at;
  const rank=book.assignment[i],unit=book.unit[rank],p=wage(book,rank);check(N(rank)&&N(unit)&&unit<book.units&&N(p)&&p>0,'model paid post');
  if(issued){paid+=issued;paidEvents++;check(payroll[unit]+issued<=0xffffffff,'model payroll overflow');payroll[unit]+=issued;
   if(book.sector[rank]===6){const fundedMs=Math.floor(issued*SHIFT/p);check(N(fundedMs)&&fundedMs>0,'funded service elapsed');retail.push({at,i,fundedMs})}
  }else if(amount){unpaid+=amount;unpaidEvents++}
 }
 check(rows.length===r.events.eligibleWageEvents&&paid===r.events.wageModelPaid&&paidEvents===r.events.wagePaidEvents&&unpaid===r.events.wageModelUnfunded&&unpaidEvents===r.events.wageUnfundedEvents,'economic receipt totals');
 return {receipt:r,payroll,retail};
}
async function phaseShopping(v,book,from,through,epoch){
 const shops=[],family=new Uint32Array(book.assignment.length);
 for(let h=0;h<book.families.length-1;h++)for(let i=book.families[h];i<book.families[h+1];i++)family[i]=h;
 for(let first=0;first<book.assignment.length;first+=LANE){
  const count=Math.min(LANE,book.assignment.length-first),p=v.range(first,count),seen=new Uint8Array(count);
  check(p.verified===true&&p.openingSha===v.openingSha&&p.plan?.policy==='current-phase-v3-staggered-planned-activities'&&p.plan.first===first&&p.plan.population===count,'current phase scope');
  p.plan.forEach((local,phase,bounds,activation)=>{
   check(N(local)&&local<count&&seen[local]===0,'phase coverage');seen[local]=1;
   const i=first+local;if(book.flags[i]&1)return; // adult model buyer only, no child-only fabricated shopping
   let cursor=from,prior=phase(date(from,epoch),minute(from,epoch),from);
   while(cursor<through){
    const day=date(cursor,epoch),start=epoch+(day-1)*DAY;let bound=Math.min(through,start+DAY);
    if(activation>cursor&&activation<bound)bound=activation;
    for(const b of bounds){if(typeof b!=='number'||!Number.isFinite(b))continue;const t=start+Math.ceil(b)*MIN;if(t>cursor&&t<bound&&t<=start+DAY)bound=t}
    const after=phase(date(bound,epoch),minute(bound,epoch),bound);check(N(after)&&after<12,'phase value');
    if(bound!==activation&&prior!==10&&after===10)shops.push({at:bound,household:family[i]});
    prior=after;cursor=bound;
   }
  });
  check(seen.every(x=>x===1),'missing phase lanes');
 }
 return shops.sort((a,b)=>a.at-b.at||a.household-b.household);
}
async function stateHash(s){
 return hash([s.through,s.sequence,s.stock,s.sold,s.capacityNumerator,s.unallocatedModelRevenue,s.accountTotal,s.accountHead,
  await Promise.all([s.pantry,s.served,s.payroll].map(a=>fingerprint(bytes(a)))),[...s.queue]]);
}
export async function createOpeningFoodPool({verifiedOpening:v,book,wage,quote,closePayroll,verifyAccountStage,verifyCombinedCommit,checkpoint=null}={},authority){
 check(authority===currentFoodPoolAuthority&&v?.verified===true&&H(v.openingSha)&&typeof v.range==='function'&&typeof quote==='function'&&typeof closePayroll==='function'&&typeof wage==='function'&&typeof verifyAccountStage==='function'&&typeof verifyCombinedCommit==='function','private model food authority');
 const h=v.header,[epochId,epoch,,opening]=h.anchor,pop=h.population,homes=h.households;
 check(h.kind==='national-current-model-opening-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.executedEvents===0&&h.priorHistoryReplayed===false&&h.actualAssets===null&&N(epoch)&&N(opening)&&opening>=epoch&&N(pop)&&N(homes)&&book.families.length===homes+1&&book.families[0]===0&&book.families[homes]===pop&&book.flags.length===pop&&N(book.units)&&book.seats.length===book.units,'opening model household');
 check(await hash(await Promise.all([book.flags,book.assignment,book.families,book.sites].map(a=>fingerprint(bytes(a)))))===h.staticProof,'opening roster digest');
 const need=new Uint8Array(homes);let minor=0,totalNeed=0;
 for(let k=0;k<homes;k++){const first=book.families[k],last=book.families[k+1];check(last>first&&last-first<=4,'household membership');for(let i=first;i<last;i++){const child=!!(book.flags[i]&1);need[k]+=child?1:2;if(child)minor++}totalNeed+=need[k]}
 check(h.openingModelInventory===2*pop-minor&&totalNeed===h.openingModelInventory&&h.minor===minor,'original finite two-day pack pool');
 const initialStock=h.openingModelInventory,accountTotal=h.openingModelCash+h.openingModelBusinessFunds;
 let state={through:opening,sequence:0,stock:initialStock,sold:0,capacityNumerator:0,unallocatedModelRevenue:0,accountTotal,accountHead:null,pantry:new Uint16Array(homes),served:new Float64Array(homes),payroll:new Uint32Array(book.units),queue:new Map()};
 let head=await stateHash(state),last=null,pendingStage=null,combinedModelHead=null;
 function copyState(s){return {...s,pantry:s.pantry.slice(),served:s.served.slice(),payroll:s.payroll.slice(),queue:new Map(s.queue)}}
 if(checkpoint){const s=checkpoint.state,r=checkpoint.receipt;check(checkpoint.modelOnly===true&&checkpoint.formalWrites===0&&checkpoint.openingSha===v.openingSha&&H(checkpoint.foodDigest)&&H(checkpoint.combinedModelHead)&&s?.pantry instanceof Uint16Array&&s.served instanceof Float64Array&&s.payroll instanceof Uint32Array&&s.queue instanceof Map&&s.pantry.length===homes&&s.served.length===homes&&s.payroll.length===book.units&&N(s.sequence)&&s.sequence>0&&N(s.through)&&s.through>opening&&N(s.stock)&&N(s.sold)&&N(s.capacityNumerator)&&N(s.unallocatedModelRevenue)&&s.accountTotal===accountTotal&&s.stock+s.sold===initialStock&&sum(s.pantry)+sum(s.served)===2*s.sold&&r?.modelOnly===true&&r.formalWrites===0&&r.sequence===s.sequence&&r.through===s.through&&r.digest===checkpoint.foodDigest&&await stateHash(s)===checkpoint.foodDigest&&await verifyCombinedCommit({foodDigest:checkpoint.foodDigest,economicCombinedHead:checkpoint.combinedModelHead,receipt:r,restore:true})===true,'food checkpoint proof');
 for(const [i,t] of s.queue)check(N(i)&&i<homes&&N(t)&&t<=s.through&&t>=opening,'food queue proof');
 state=copyState(s);head=checkpoint.foodDigest;last=structuredClone(r);combinedModelHead=checkpoint.combinedModelHead}
 const inspect=()=>({modelOnly:true,formalWrites:0,sequence:state.sequence,through:state.through,digest:head,openingSha:v.openingSha,stockPacks:state.stock,newPoolPurchasedPacks:state.sold,newPoolConsumedServings:sum(state.served),newPoolPantryServings:sum(state.pantry),unallocatedModelRevenue:state.unallocatedModelRevenue,openingHouseholdPantry:null,actualConsumption:null,actualSales:null,authorizesAssets:false});
 let busy=false;
 async function apply({expectedSequence,through,proof,accounts}={}){
  if(busy||pendingStage)return {ok:false,code:'busy-or-pending-combined-commit',modelOnly:true,formalWrites:0};
  busy=true;
  try{
   check(N(expectedSequence)&&N(through)&&through>=state.through&&through-state.through<=MAX,'invalid food window');
   if(expectedSequence!==state.sequence){if(last&&expectedSequence===last.sequence-1&&through===last.through)return {...structuredClone(last),replayed:true};return {ok:false,code:'head-conflict',sequence:state.sequence,through:state.through,modelOnly:true,formalWrites:0}}
   if(through===state.through)return {ok:true,zeroDelta:true,sequence:state.sequence,through,digest:head,modelOnly:true,formalWrites:0,actualSales:null,actualConsumption:null};
   const from=state.through,dayEnd=epoch+date(from,epoch)*DAY;
   check(through<=dayEnd,'split at original elapsed day boundary');
   const verified=await verifyPaidModelRows({proof,openingSha:v.openingSha,district:h.district,from,through,book,wage}),r=verified.receipt;
   check(accounts?.cash instanceof Float64Array&&accounts.funds instanceof Float64Array&&accounts.cash.length===homes&&accounts.funds.length===book.units&&accounts.parentFoodDigest===head&&accounts.economicStateDigest===r.digest&&sum(accounts.cash)===r.closingModelHouseholdCash&&sum(accounts.funds)===r.closingModelBusinessFunds&&await verifyAccountStage({accounts,receipt:r,foodHead:head,openingSha:v.openingSha})===true,'unverified shared economic stage');
   const cash=accounts.cash.slice(),funds=accounts.funds.slice(),s={...state,through,sequence:state.sequence+1,accountHead:r.digest,pantry:state.pantry.slice(),served:state.served.slice(),payroll:state.payroll.slice(),queue:new Map(state.queue)};
   check(sum(cash)+sum(funds)+s.unallocatedModelRevenue===accountTotal,'cross-stage model cash conservation');
   const a=metrics();
   for(let u=0;u<s.payroll.length;u++){check(s.payroll[u]+verified.payroll[u]<=0xffffffff,'model daily payroll overflow');s.payroll[u]+=verified.payroll[u]}
   const curr=a.fundedRetailWorkMs=verified.retail.reduce((n,e)=>n+e.fundedMs,0);check(N(curr)&&N(curr*12),'retail funded capacity overflow');
   a.paidModelRetailWageEvents=verified.retail.length;
   const previous=Math.floor(s.capacityNumerator/SHIFT);s.capacityNumerator+=curr*12;check(N(s.capacityNumerator),'service capacity overflow');a.retailServicePacksEarned=Math.floor(s.capacityNumerator/SHIFT)-previous;
   for(const x of await phaseShopping(v,book,from,through,epoch)){a.queuedShoppingEntries++;if(!s.queue.has(x.household))s.queue.set(x.household,x.at)}
   const consume=(i)=>{const due=elapsedDemand(need[i],through,opening)-s.served[i];check(N(due),'demand cursor');
    const portion=Math.min(due,s.pantry[i]);s.pantry[i]-=portion;add(s.served,i,portion);a.newServingsConsumed+=portion;return due-portion};
   const pending=[...s.queue].sort((a,b)=>a[1]-b[1]||a[0]-b[0]),saleHashes=[];let saleChunk=[];
   // No sale before this verified elapsed interval closes. Borrowed economic
   // stage includes only model wages settled no later than 'through'; a
   // queued request is not a purchase, and a purchase is not actual eating.
   let businessTotal=sum(funds)+s.unallocatedModelRevenue;check(N(businessTotal),'business model cash');
   for(const [i,at] of pending){
    let due=consume(i);
    while(due>0&&s.stock>0&&s.capacityNumerator>=SHIFT){
     const p=quote({stock:s.stock,cash:businessTotal}),expected=18+(s.stock<3?6:s.stock>=14&&businessTotal>6200?-3:0);
     check(p===expected,'original local model quote mismatch');
     if(cash[i]<p)break;
     cash[i]-=p;s.unallocatedModelRevenue+=p;businessTotal+=p;s.stock--;s.sold++;s.capacityNumerator-=SHIFT;s.pantry[i]+=2;a.sales++;a.modelSpent+=p;
     saleChunk.push([through,i,at,p,1]);if(saleChunk.length===1024){saleHashes.push(await hash(saleChunk));saleChunk=[]}due=consume(i);
    }
    if(due===0)s.queue.delete(i);
   }
   for(let i=0;i<homes;i++){consume(i);a.unservedByNewPool+=elapsedDemand(need[i],through,opening)-s.served[i]}
   if(through===dayEnd){
    // The original national kernel distributes district sale proceeds ONCE
    // according to paid-work payroll weights (confirmed zero → existing seats).
    // Every stage is contiguous and receipt-complete, so no unknown past
    // payroll is substituted for the approved opening fragment.
    const proceeds=s.unallocatedModelRevenue,before=sum(funds);
    if(proceeds){const c={funds,payroll:s.payroll,revenue:new Uint32Array(book.units)};
     const result=closePayroll(c,book,proceeds);
     check(result===sum(funds)&&sum(c.revenue)===proceeds&&sum(funds)===before+proceeds,'original model revenue distribution conservation');
     s.unallocatedModelRevenue=0;a.clearingDistributed=proceeds}
    s.payroll.fill(0);a.expiredQueueEntries=s.queue.size;s.queue.clear();s.capacityNumerator=0;
   }
   check(sum(cash)+sum(funds)+s.unallocatedModelRevenue===accountTotal&&s.stock+s.sold===initialStock&&sum(s.pantry)+sum(s.served)===2*s.sold&&Object.values(a).every(N),'food and model money conservation');
   if(saleChunk.length)saleHashes.push(await hash(saleChunk));
   const next=await stateHash(s);
   const result={ok:true,replayed:false,modelOnly:true,formalWrites:0,openingSha:v.openingSha,district:h.district,sequence:s.sequence,from,through,parent:head,digest:next,economicModelStateDigest:r.digest,foodSaleDigest:await hash(saleHashes),events:a,
    closingModelHouseholdCash:sum(cash),closingModelBusinessFunds:sum(funds),unallocatedModelRevenue:s.unallocatedModelRevenue,stockPacks:s.stock,newPoolPurchasedPacks:s.sold,newPoolConsumedServings:sum(s.served),newPoolPantryServings:sum(s.pantry),
    openingHouseholdPantry:null,actualConsumption:null,actualSales:null,actualHunger:null,authorizesAssets:false,
    // These copies are returned only to the SAME uncommitted economic owner.
    // Do not commit a separate food head against already committed wage accounts.
    stageOnly:true};
   const accountStageDigest=await hash(await Promise.all([cash,funds].map(x=>fingerprint(bytes(x)))));
   pendingStage={candidate:s,digest:next,result,accountStageDigest};
   return {...structuredClone(result),privateStage:{cash,funds,foodDigest:next,accountStageDigest}};
  }finally{busy=false}
 }
 async function commit({foodDigest,accountStageDigest,economicCombinedHead}={}){
  check(!busy&&pendingStage&&foodDigest===pendingStage.digest&&accountStageDigest===pendingStage.accountStageDigest&&H(economicCombinedHead),'combined model stage mismatch');
  check(await verifyCombinedCommit({foodDigest,accountStageDigest,economicCombinedHead,receipt:pendingStage.result})===true,'combined model commit not verified');
  state=pendingStage.candidate;head=pendingStage.digest;last=pendingStage.result;combinedModelHead=economicCombinedHead;pendingStage=null;return {...structuredClone(last),combinedModelCommitVerified:true};
 }
 // Safe before authoritative combined CAS only; cannot undo a committed stage.
 function discardUncommitted(foodDigest){check(!busy&&pendingStage?.digest===foodDigest,'pending stage mismatch');pendingStage=null}
 const exportPreparedState=()=>{check(!busy&&pendingStage,'no staged food checkpoint');return {modelOnly:true,formalWrites:0,openingSha:v.openingSha,foodDigest:pendingStage.digest,state:copyState(pendingStage.candidate),receipt:structuredClone(pendingStage.result),accountStageDigest:pendingStage.accountStageDigest}};
 const exportCommittedState=()=>{check(!busy&&state.sequence>0&&combinedModelHead,'no committed food checkpoint');return {modelOnly:true,formalWrites:0,openingSha:v.openingSha,foodDigest:head,combinedModelHead,state:copyState(state),receipt:structuredClone(last)}};
 return Object.freeze({inspect,apply,commit,discardUncommitted,exportPreparedState,exportCommittedState});
}

// Prepare exact private account columns from the verified v3 economic stage,
// not from aggregate numbers or a request body. This is an uncommitted
// checkpoint proof; the shared economic owner must combine before CAS.
export async function createFoodAccountStage({checkpoint,receipt,verifiedOpening:v,parentFoodDigest}={},authority){
 check(authority===currentFoodPoolAuthority&&checkpoint?.bytes instanceof Uint8Array&&H(checkpoint.sha)&&await fingerprint(checkpoint.bytes)===checkpoint.sha&&receipt?.modelOnly===true&&receipt.formalWrites===0&&receipt.openingSha===v?.openingSha&&receipt.wageNumeratorDenominator===SHIFT&&H(parentFoodDigest),'private economic checkpoint proof');
 const raw=checkpoint.bytes,d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),n=d.getUint32(0,true),base=Math.ceil((4+n)/8)*8,meta=JSON.parse(dec.decode(raw.subarray(4,4+n))),[p,h,j,e,u]=v.header.fields;
 check(n>0&&meta.kind==='anonymous-current-economic-checkpoint-v3'&&meta.wageNumeratorDenominator===SHIFT&&meta.openingSha===v.openingSha&&meta.stateDigest===receipt.digest&&meta.sequence===receipt.sequence&&meta.through===receipt.through&&meta.last?.eventDigest===receipt.eventDigest&&meta.last?.formalWrites===0&&meta.last?.modelOnly===true&&base+h[3]+u[3]+10*p[3]===raw.length,'model account frame scope');
 const cash=new Float64Array(h[2]),funds=new Float64Array(u[2]);let at=base;
 for(let i=0;i<cash.length;i++,at+=8)cash[i]=d.getFloat64(at,true);for(let i=0;i<funds.length;i++,at+=8)funds[i]=d.getFloat64(at,true);
 check(sum(cash)===receipt.closingModelHouseholdCash&&sum(funds)===receipt.closingModelBusinessFunds,'account frame aggregate');
 const exact=await hash(await Promise.all([cash,funds].map(a=>fingerprint(bytes(a))))),accounts={cash,funds,parentFoodDigest,economicStateDigest:receipt.digest};
 return {accounts,verifyAccountStage:async({accounts:a,receipt:r,foodHead,openingSha})=>a===accounts&&r?.digest===receipt.digest&&foodHead===parentFoodDigest&&openingSha===v.openingSha&&a.economicStateDigest===receipt.digest&&a.parentFoodDigest===parentFoodDigest&&await hash(await Promise.all([a.cash,a.funds].map(x=>fingerprint(bytes(x)))))===exact};
}
