// Isolated evidence bridge into the existing staffing planner. A registered
// enterprise's actual closed postings are evidence, not a budget grant or a
// measurement of all latent demand. No DB read, writes, hiring or price API.
import {licences} from '../../site/city2d-enterprise.js';
import {mapCities} from '../../site/city2d-cities.js';
import {byDoor} from '../../site/city2d-development.js';
import {industries,jobAt} from '../../site/city2d-jobs.js';
import {staffingInputScope,proposeOccupationStaffing} from './world63-occupation-economy-planning.mjs';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';

export const enterpriseReviewScope='isolated-world63-enterprise-staffing-review-v1';
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=k=>typeof k==='string'&&/^[a-zA-Z0-9._:-]{1,100}$/.test(k);
const failure=reason=>({ok:false,reason,readOnly:true,proposalOnly:true,formal:false,formalChange:false});
const currentValid=b=>b&&int(b.revenue)&&int(b.wages)&&int(b.costs)&&int(b.wages+b.costs)&&
 Number.isSafeInteger(b.netProfit)&&b.netProfit===b.revenue-b.wages-b.costs;
const frozenNumbers=b=>Object.freeze({revenue:b.revenue,wages:b.wages,costs:b.costs,netProfit:b.netProfit});
const cleanCurrent=x=>x.revenue===0&&x.wages===0&&x.costs===0&&x.netProfit===0;
function registeredUnit(state,door){
 const site=byDoor.get(door),activated=state?.development?.[door],q=state?.enterprises?.[door],lic=licences[q?.kind],
  city=site&&mapCities[site.city];
 return q&&site&&city&&activated?.phase==='open'&&activated.kind===q.kind&&lic&&
  q.number===city.id+'/'+lic.office+'/'+door&&q.baselinePrice===lic.price?{q,site,lic}:null;
}

// Internal isolated caller selects an existing unit and provides the version
// of the actually-read world model. The registered number must match the
// built door and native operating license. Sites or generated employers do
// not yield balances or job offers. Never send raw book snapshots to UI.
export function observeEnterpriseLabour(state,{scope,door,epoch,version}={}){
 if(scope!==enterpriseReviewScope||!key(epoch)||!epoch.startsWith('synthetic.')||!int(version,1)||!key(door))
  return failure('independent-simulation-needed');
 const unit=registeredUnit(state,door);
 if(!unit)return failure('unit-not-actually-registered');
 const {site,q,lic}=unit,b=q.pnl;
 if(!int(state.tick)||b?.period!==state.tick||b?.migrated!==false||!Array.isArray(b.periods)||!currentValid(b)||
    !currentValid(b.current)||!int(q.sales)||!int(q.cash)||!int(q.price,1,200)||typeof q.open!=='boolean'||
    !Array.isArray(q.priceHistory)||!int(q.priceHistory.at(-1)?.seq,1)||q.priceHistory.at(-1).to!==q.price)
  return failure('books-open-unreconciled-or-legacy');
 const previous=b.periods.at(-1);
 if(previous&&(!currentValid(previous)||!int(previous.period,0,b.period-1)))return failure('invalid-last-closed-book');
 return Object.freeze({ok:true,scope,epoch,version,door,city:site.city,unit:q.number,license:q.kind,window:b.period,
  open:q.open,cash:q.cash,sales:q.sales,price:q.price,priceBaseline:lic.price,priceRevision:q.priceHistory.at(-1).seq,
  lifetime:frozenNumbers(b),part:frozenNumbers(b.current),
  closed:previous?Object.freeze({window:previous.period,...frozenNumbers(previous)}):null,formal:false,readOnly:true});
}

// Unit-specific budget and staffing roles are independent approved inputs,
// not inferred from an upstream supplier, current cash, price or customer mix.
export function reviewEnterpriseLabour({opening,closing,positions,funding}={}){
 const a=opening,b=closing,c=b?.closed;
 if(!a?.ok||!b?.ok||a.scope!==enterpriseReviewScope||b.scope!==enterpriseReviewScope||a.formal!==false||b.formal!==false||
    !['epoch','door','city','unit','license','priceBaseline'].every(k=>a[k]===b[k])||
    !int(a.version,1)||!int(b.version,a.version+1)||!int(a.window)||b.window!==a.window+1||c?.window!==a.window||
    !currentValid(a.part)||!currentValid(b.part)||!cleanCurrent(a.part)||!cleanCurrent(b.part)||
    !currentValid(a.lifetime)||!currentValid(b.lifetime)||!currentValid(c)||
    !int(a.cash)||!int(b.cash)||!int(a.sales)||!int(b.sales,a.sales))
  return failure('exact-consecutive-closed-window-needed');
 const sold=b.sales-a.sales;
 if(!['revenue','wages','costs','netProfit'].every(k=>b.lifetime[k]-a.lifetime[k]===c[k])||
    b.cash-a.cash!==c.netProfit||!int(200*sold)||c.revenue<sold||c.revenue>200*sold||
    a.priceRevision===b.priceRevision&&c.revenue!==sold*a.price)
  return failure('book-cash-and-completed-sales-do-not-reconcile');
 const evidence={observedWindow:a.window,revenue:c.revenue,recordedWages:c.wages,otherCosts:c.costs,netProfit:c.netProfit,
  openingPrice:a.price,closingPrice:b.price,unitsCompleted:sold,unfulfilledDemand:null,
  demandCoverage:'observed-sales-floor-only',cashReconciled:true,currency:occupationCurrency};
 const p=positions,f=funding,j=p&&industries[p.sector]&&int(p.role,0,4)?jobAt({sector:p.sector},p.role):null;
 if(!p||p.scope!==enterpriseReviewScope||p.epoch!==b.epoch||p.unit!==b.unit||p.version!==b.version||
    p.existingEmployer!==true||p.verifiedAppointments!==true||!j||!int(p.capacity,1,4096)||
    !int(p.staff,0,p.capacity)||!int(p.unitsPerPost,1,4096)||typeof p.hiring!=='boolean')
  return {...failure('verified-unit-positions-unavailable'),evidence};
 if(!f||f.scope!==enterpriseReviewScope||f.epoch!==b.epoch||f.unit!==b.unit||f.version!==b.version||
    f.approved!==true||f.kind!=='operating-payroll-budget'||f.currency!==occupationCurrency||
    !int(f.availableForWages,0,b.cash)||!int(f.nextShiftCommitments))
  return {...failure('unit-specific-payroll-budget-unavailable'),evidence};
 const result=proposeOccupationStaffing({
  employer:{window:a.window,kind:'enterprise',staff:p.staff,capacity:p.capacity,wagePerShift:j.pay,open:b.open,hiring:p.hiring},
  finance:{scope:staffingInputScope,window:a.window,kind:'available-operating-payroll',currency:occupationCurrency,verified:true,
   availableForWages:f.availableForWages,nextShiftCommitments:f.nextShiftCommitments},
  // The bookkeeping window is complete. Only *fulfilled* demand is
  // observable on the legacy books, so zero here is a conservative lower
  // bound, not a claim that no one queued, left, or couldn't pay.
  market:{scope:staffingInputScope,window:a.window,verified:true,completeRecordedWindow:true,
   revenue:c.revenue,wages:c.wages,otherCosts:c.costs,unitsSold:sold,unfulfilledDemand:0,
   unitsPerPost:p.unitsPerPost,unitPrice:b.price,priceReference:b.priceBaseline}
 });
 return {ok:true,formal:false,formalChange:false,proposalOnly:true,readOnly:true,evidence,
  role:{title:j.title,wagePerShift:j.pay,currency:occupationCurrency},recommendedHires:result.hire,
  fundedPosts:result.funded,evidencedPostsFloor:result.desiredByDemand,reason:result.reason,
  // Do not call unknown demand a reduction signal; this is a review
  // on actual inability to fund the current scheduled posts only.
  payrollCapacityReview:Math.max(0,p.staff-result.funded),actualAppointmentsChanged:0};
}


// Existing owner-only read path, not an authenticated command or employment
// authority. Legacy firms have closed P&L rows but often no period-level
// sales, demand, approved slots or earmarked payroll. Do not invent them
// or promote the isolated reviewer to an official hiring engine.
const referenceJobs=Object.freeze([[11,4],[6,0],[4,0],[5,0]]);
const ownerSource='owner-recorded-enterprise-books-v1';
export function ownerEnterpriseStaffingReview(state,{door,actor}={}){
 const q=state?.enterprises?.[door];
 if(typeof actor!=='string'||!actor||typeof q?.owner!=='string'||q.owner!==actor)return null;
 const basis={source:ownerSource,readOnly:true,proposalOnly:true,formalChange:false,
  approvedPositions:null,verifiedStaff:null,approvedWageBudget:null,recommendedHires:null,
  unfulfilledDemand:null,currency:occupationCurrency};
 const unit=registeredUnit(state,door);
 if(!unit)return {...basis,status:'unit-registration-unverified'};
 const b=q.pnl;
 // Inspect raw input before the legacy getter can normalize missing book
 // fields. Missing history is not an empty/completed period.
 if(!b||!Array.isArray(b.periods)||!b.periods.length)
  return {...basis,status:'no-recorded-closed-period'};
 if(!int(state.tick)||!int(b.period,0,state.tick)||!currentValid(b)||!currentValid(b.current))
  return {...basis,status:'closed-book-unverified'};
 const c=b.periods.at(-1),prior=b.periods.at(-2);
 if(!currentValid(c)||!int(c.period,0,b.period-1)||prior&&!int(prior.period,0,c.period-1)||
    !['revenue','wages','costs'].every(k=>int(c[k]+b.current[k])&&b[k]>=c[k]+b.current[k]))
  return {...basis,status:'closed-book-unverified'};
 const registeredHistory=b.migrated===false&&q.priceHistory?.[0]?.source==='register';
 // Every actual native completed sale has a strictly positive price and
 // posts revenue. A zero-revenue record is zero recorded positive-price
 // sales, not zero people wanting service. Positive revenue normally does
 // not contain an attributable sale count in the old schema.
 let recordedSales=c.revenue===0?0:null;
 // For precisely the first registered closed period and no new revenue, the
 // cumulative native sale counter is attributable. Never subtract an
 // unknown opening count for later periods or partially migrated ledgers.
 if(recordedSales===null&&registeredHistory&&b.periods.length===1&&b.current.revenue===0&&
    b.revenue===c.revenue&&int(q.sales,1)&&int(200*q.sales)&&
    c.revenue>=q.sales&&c.revenue<=200*q.sales)recordedSales=q.sales;
 const profile=referenceJobs[q.kind],job=profile&&jobAt({sector:profile[0]},profile[1]);
 const roleReference=job?{title:job.title,wagePerShift:job.pay,currency:occupationCurrency,referenceOnly:true}:null;
 const shiftEquivalent=registeredHistory&&roleReference?Math.floor(Math.max(0,c.netProfit)/roleReference.wagePerShift):null;
 return {...basis,status:'recorded-closed-period',observedWindow:c.period,
  coverage:registeredHistory?'recorded-since-registration':'legacy-postings-only',
  revenue:c.revenue,recordedWages:c.wages,otherCosts:c.costs,recordedNetProfit:c.netProfit,
  recordedSales, salesCoverage:recordedSales===null?'period-count-unavailable':'recorded-count-only',
  roleReference,profitReferenceShifts:shiftEquivalent,
  recommendation:c.netProfit<0?'review-loss-before-adding-staff':c.netProfit===0?
   'review-with-no-recorded-surplus':'review-capacity-after-budget-confirmation'};
}
