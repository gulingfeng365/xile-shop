// G10 #853: read-only rental affordability planning from the existing
// authenticated initial-income feed. No new endpoint, authority, tenancy,
// quote, household asset, employer record, ledger or authorization.
export function createRentalAffordabilityView(){
 const TARGET={median:528},GROUPS=['低收入','中低收入','中等收入','中高收入','高收入','极高收入'];
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const breakpoints=[0,.6,.8,1.2,1.6,2.5,Infinity];
const fail=reason=>({ok:false,reason,writes:0,actualTenure:null,authorizesRent:false,authorizesOwnership:false,authorizesPay:false});
function modeledRentRange(group,size){if(!N(group,0,5)||!N(size,1,4))return null;const lo=TARGET.median*breakpoints[group],hi=TARGET.median*breakpoints[group+1],minScale=1+.3*(size-1),maxScale=1+.5*(size-1);return {group,householdSize:size,minimum:Math.floor(lo*minScale*.3),maximum:Number.isFinite(hi)?Math.floor(hi*maxScale*.3):null,currency:'联邦币',period:'game-month',source:'group-threshold-and-equivalence-scale-bound',upperMayBeConservative:true,actualQuote:null}}
function affordabilityBounds(row,group,price){
 const H=row.households,S=row.singleHouseholds,M=row.multiHouseholds,B=row.rentBudgetTotal;
 if(![H,S,M,B].every(x=>N(x))||S+M!==H||!N(price,1))return null;
 const one=modeledRentRange(group,1),two=modeledRentRange(group,2),four=modeledRentRange(group,4);
 const kinds=[{count:S,min:one.minimum,max:one.maximum??B},{count:M,min:two.minimum,max:four.maximum??B}].filter(x=>x.count>0);
 let minimumTotal=0,maximumTotal=0,guaranteed=0,baseMax=0,more=[],costs=[];
 for(const x of kinds){if(x.max<x.min)return null;minimumTotal+=x.count*x.min;maximumTotal+=x.count*x.max;
  if(x.min>=price){guaranteed+=x.count;baseMax+=x.count*x.max}
  else if(x.max<price)baseMax+=x.count*x.max;
  else{baseMax+=x.count*(price-1);more.push({count:x.count,increment:x.max-price+1});costs.push({count:x.count,cost:price-x.min})}
 }
 if(B<minimumTotal||B>maximumTotal)return null;
 let extra=Math.max(0,B-baseMax),lower=guaranteed;for(const x of more.sort((a,b)=>b.increment-a.increment)){const n=Math.min(x.count,Math.ceil(extra/x.increment));lower+=n;extra=Math.max(0,extra-n*x.increment)}
 let slack=B-minimumTotal,upper=guaranteed;for(const x of costs.sort((a,b)=>a.cost-b.cost)){const n=Math.min(x.count,Math.floor(slack/x.cost));upper+=n;slack-=n*x.cost}
 if(extra>0||lower>upper||upper>H)return null;
 return {minimumHouseholds:lower,maximumHouseholds:upper,exact:lower===upper,price,source:'distribution-free-bounds-from-group-rent-budget-sum-and-household-size-ranges'}
}

 function sameQuery(a,b){
  if(!a||!b||!['all','urban','rural'].includes(b.area)||a.area!==b.area||a.city!==b.city||a.district!==b.district)return false;
  if(a.city!==undefined&&(!N(a.city,0,62)||a.district!==undefined))return false;
  if(a.district!==undefined&&(typeof a.district!=='string'||!/^[-A-Z0-9]{3,40}$/.test(a.district)))return false;
  return Object.keys(a).every(k=>['area','city','district'].includes(k));
 }
 function verifiedAggregate(a){
  const fields=['people','households','singleHouseholds','multiHouseholds','rentBudgetTotal'];
  if(!a||a.writes!==0||a.actualIncomeCoverage!==null||a.actualEmployment!==null||a.actualWealth!==null||a.actualUnemployment!==null||
   !fields.every(k=>N(a[k]))||a.people>25000000||a.households>13227834||a.households!==a.singleHouseholds+a.multiHouseholds||
   !Array.isArray(a.groups)||a.groups.length!==6||!fields.every(k=>a.groups.every(g=>N(g?.[k]))&&a.groups.reduce((n,g)=>n+g[k],0)===a[k]))return false;
  return a.groups.every((g,i)=>g.name===GROUPS[i]&&g.singleHouseholds+g.multiHouseholds===g.households&&
   g.people>=g.singleHouseholds+2*g.multiHouseholds&&g.people<=g.singleHouseholds+4*g.multiHouseholds&&
   (g.households!==0||g.rentBudgetTotal===0)&&Number.isSafeInteger(g.households*g.rentBudgetTotal));
 }
function projectAggregate(v,query,scenario){
 if(!verifiedAggregate(v))return fail('unverified-income-aggregate');
 if(scenario!==null&&(!N(scenario.monthlyRent,1,1000000)||!Array.isArray(scenario.renterShareBps)||scenario.renterShareBps.length!==6||scenario.renterShareBps.some(x=>!N(x,0,10000))))return fail('invalid-scenario');
 const groups=[];let demand=0,affMin=0,affMax=0,renterAffMin=0,renterAffMax=0,carry=0;
 for(let i=0;i<6;i++){const x=v.groups[i];if(!x||![x.households,x.singleHouseholds,x.multiHouseholds,x.rentBudgetTotal].every(q=>N(q))||x.singleHouseholds+x.multiHouseholds!==x.households)return fail('income-group-counts');const ranges=Array.from({length:4},(_,j)=>modeledRentRange(i,j+1));let test=null;
  if(scenario){const b=affordabilityBounds(x,i,scenario.monthlyRent);if(!b)return fail('inconsistent-model-budget');const p=x.households*scenario.renterShareBps[i]+carry,n=Math.floor(p/10000);carry=p%10000;if(n>x.households)return fail('renter-scenario-overflow');const min=Math.max(0,n-(x.households-b.minimumHouseholds)),max=Math.min(n,b.maximumHouseholds);demand+=n;affMin+=b.minimumHouseholds;affMax+=b.maximumHouseholds;renterAffMin+=min;renterAffMax+=max;test={modeledRenterHouseholds:n,allHouseholdsAffordabilityBounds:b,renterAffordabilityBounds:{minimumHouseholds:min,maximumHouseholds:max},modeledRenterDemandNotActualLease:true}}
  groups.push({group:i,name:GROUPS[i],modelHouseholds:x.households,singleHouseholds:x.singleHouseholds,multiHouseholds:x.multiHouseholds,modelMeanHouseholdRentBudget:x.households?x.rentBudgetTotal/x.households:null,modelRangesByHouseholdSize:ranges,realTenureBreakdown:null,actualRentQuote:null,actualIncome:null,scenario:test});
 }
 return {ok:true,source:'existing-C38-initial-income-aggregate-model',query,modelHouseholds:v.households,modelPopulation:v.people,modelRentBudgetMonthlyMean:v.households?v.rentBudgetTotal/v.households:null,groups,scenario:scenario?{monthlyRent:scenario.monthlyRent,renterShareBps:scenario.renterShareBps.slice(),modeledRenterHouseholds:demand,modeledAllHouseholdAffordabilityBounds:{minimumHouseholds:affMin,maximumHouseholds:affMax},modeledRenterAffordabilityBounds:{minimumHouseholds:renterAffMin,maximumHouseholds:renterAffMax},notACommitment:true}:null,actualTenure:null,actualRentPrice:null,actualRentalSupply:null,publicInitialOccupancyIsNotRentOrOwnership:true,modelDoesNotAuthorizePayment:true,currency:'联邦币',period:'game-month',writes:0,authorizesRent:false,authorizesOwnership:false,authorizesPay:false};
}

 function project(payload,expectedQuery,scenario=null){
  if(payload?.ok!==true||payload.domain!=='world63-c38-initial-income-v1'||payload.model!==true||payload.initialSnapshot!==true||
   payload.writes!==0||payload.productionLedgerChanged!==false||payload.currency!=='联邦币'||payload.reference?.currency!=='联邦币'||
   payload.reference?.median!==528||payload.reference?.monthShifts!==44||payload.coverage?.population!==25000000||
   payload.coverage?.households!==13227834||payload.coverage?.formalIncome!==null||payload.coverage?.actualEmployment!==null||
   payload.coverage?.actualUnemployment!==null||payload.coverage?.wealth!==null||!sameQuery(payload.query,expectedQuery))return fail('unverified-income-response');
  return projectAggregate(payload.aggregate,{...expectedQuery},scenario);
 }
 function parsePercentage(value){
  const s=String(value).trim();if(!/^(?:0|[1-9][0-9]?|100)(?:\.[0-9]{1,2})?$/.test(s))return null;
  const [whole,part='']=s.split('.'),n=Number(whole)*100+Number(part.padEnd(2,'0'));
  return N(n,0,10000)?n:null;
 }
 function append(report,payload,expectedQuery,valid){
  if(!report?.ownerDocument||typeof valid!=='function'||!valid())return null;
  const doc=report.ownerDocument,make=(p,t,v)=>{const n=doc.createElement(t);if(v!==undefined)n.textContent=v;p.append(n);return n},fmt=n=>n===null?'无上界':Number.isSafeInteger(n)?n.toLocaleString('zh-CN'):'未知';
  const baseline=project(payload,expectedQuery);if(!baseline.ok){make(report,'p','租住承受力情景：模型口径暂不可核实。');return null}
  const panel=make(report,'details');panel.dataset.rentalAffordability='model-only-v1';panel.style.cssText='max-width:100%;min-width:0;overflow-wrap:anywhere';
  make(panel,'summary','租住承受力：六档收入与家庭规模（模型）');
  make(panel,'p','以下按家庭等价收入和30%月租预算推算，不是实际租金、住户、资产或租赁资格。实际租住供给与租户占比仍未知。');
  const ranges=make(panel,'ul');ranges.style.cssText='padding-inline-start:1.2rem;max-width:100%;overflow-wrap:anywhere';
  for(const g of baseline.groups){
   const labels=g.modelRangesByHouseholdSize.map(x=>x.householdSize+'人户 '+fmt(x.minimum)+'–'+fmt(x.maximum));
   make(ranges,'li',g.name+'：'+labels.join('；')+' 联邦币/游戏月');
  }
  make(panel,'p','想判断某个假设租价时，先填写各收入档假设租户比例（0–100%，默认不填写）。结果是保守户数区间，不能当作实际出租或付款。');
  const label=make(panel,'label','假设月租（联邦币） '),rent=make(label,'input');rent.type='number';rent.min='1';rent.max='1000000';rent.step='1';rent.inputMode='numeric';rent.setAttribute('aria-label','假设月租');rent.placeholder='填写金额';rent.style.cssText='max-width:9em';
  const inputs=[];for(const g of baseline.groups){
   const row=make(panel,'p'),lab=make(row,'label',g.name+'假设租户比例（%） '),input=make(lab,'input');
   input.type='number';input.min='0';input.max='100';input.step='.01';input.inputMode='decimal';input.placeholder='未设';input.style.cssText='max-width:7em';input.setAttribute('aria-label',g.name+'假设租户比例');inputs.push(input);
  }
  const button=make(panel,'button','计算租住情景');button.type='button';
  const out=make(panel,'div');out.setAttribute('role','status');
  const live=()=>valid()&&panel.isConnected&&panel.open;
  const clear=()=>out.replaceChildren();for(const node of [rent,...inputs])node.addEventListener('input',clear);
  button.addEventListener('click',()=>{
   clear();if(!live())return;
   const raw=String(rent.value).trim(),monthlyRent=/^[1-9][0-9]{0,6}$/.test(raw)?Number(raw):null,renterShareBps=inputs.map(x=>parsePercentage(x.value));
   if(!N(monthlyRent,1,1000000)||renterShareBps.some(v=>v===null)){make(out,'p','请填写有效整数月租和全部六档租户比例（0–100%）。');return}
   const result=project(payload,expectedQuery,{monthlyRent,renterShareBps});
   if(!result.ok){make(out,'p','该情景与现有模型口径不一致，暂不可核实。');return}
   const q=result.scenario,f=q.modeledAllHouseholdAffordabilityBounds,h=q.modeledRenterAffordabilityBounds;
   make(out,'p','假设有租住需求 '+fmt(q.modeledRenterHouseholds)+' 户；全体家庭预算可承担区间 '+fmt(f.minimumHouseholds)+'–'+fmt(f.maximumHouseholds)+' 户；假设租户预算可承担区间 '+fmt(h.minimumHouseholds)+'–'+fmt(h.maximumHouseholds)+' 户。以上仅为情景。');
   const list=make(out,'ul');for(const g of result.groups){const a=g.scenario.renterAffordabilityBounds;make(list,'li',g.name+'：假设租户 '+fmt(g.scenario.modeledRenterHouseholds)+' 户，可承担 '+fmt(a.minimumHouseholds)+'–'+fmt(a.maximumHouseholds)+' 户')}
  });
  panel.addEventListener('toggle',()=>{if(!panel.open)clear()});
  return panel;
 }
 return Object.freeze({project,parsePercentage,append});
}
