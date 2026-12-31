// Planning quotas only: no title, consent, assignment, lease, or payments.
export const TENURE_PLANNING_REFERENCE=Object.freeze({
  nationalTenantShare:.13, referenceYear:2021,
  source:'Eurostat, Owner-occupied housing and the harmonised index of consumer prices, Chart 15 (EU-SILC 2021).',
  sourceUrl:'https://ec.europa.eu/eurostat/documents/3888793/16999608/KS-TC-23-001-EN-N.pdf/40b68612-94fd-5b81-4a95-ddaae816d276#page=42',
  definition:'tenant includes market, reduced and rent-free tenure; paid-rental split is not measured here',
  designOnly:true
});
// Relative propensities are explicit game design assumptions, not measured
// Polish conditional rates: urban > rural, low income > high, single > multi.
// Calibrate to the national target without changing underlying households.
const WEIGHTS=Object.freeze({urban:2,rural:1,income:[1.7,1.4,1,.75,.5,.3],single:1.2,multi:1});
const nat=(n)=>Number.isSafeInteger(n)&&n>=0;
const fail=()=>{throw new TypeError('invalid-verified-income-projection')};
export function planResidentialTenure(projection,{tenantShare=TENURE_PLANNING_REFERENCE.nationalTenantShare}={}){
  if(!projection||projection.population!==25000000||projection.households!==13227834||!Array.isArray(projection.districts)||projection.districts.length!==296||!Number.isFinite(tenantShare)||tenantShare<0||tenantShare>1)fail();
  const cells=[],keys=new Set(),cities=new Set();let expected=0;
  for(const d of projection.districts){
    if(typeof d.district!=='string'||!d.district||keys.has(d.district)||!Number.isSafeInteger(d.city))fail();
    keys.add(d.district);cities.add(d.city);
    for(const locality of ['urban','rural']){
      const a=d[locality];
      if(!a||!nat(a.households)||!Array.isArray(a.groups)||a.groups.length!==6||!nat(a.singleHouseholds)||!nat(a.multiHouseholds)||a.singleHouseholds+a.multiHouseholds!==a.households)fail();
      let singles=0,multis=0;
      for(let income=0;income<6;income++){
        const g=a.groups[income];
        if(!g||!nat(g.households))fail();
        const single=g.singleHouseholds??(g.households===0?0:null),multi=g.multiHouseholds??(g.households===0?0:null);
        if(!nat(single)||!nat(multi)||single+multi!==g.households)fail();
        singles+=single;multis+=multi;
        for(const family of ['single','multi']){
          const households=family==='single'?single:multi,key=[d.district,locality,income,family].join('/');
          cells.push({key,district:d.district,city:d.city,locality,income,family,households,weight:WEIGHTS[locality]*WEIGHTS.income[income]*WEIGHTS[family]});
        }
      }
      if(singles!==a.singleHouseholds||multis!==a.multiHouseholds)fail();
      expected+=a.households;
    }
  }
  if(expected!==projection.households||cities.size!==63)fail();
  const target=Math.round(expected*tenantShare);
  let lo=0,hi=10;
  for(let i=0;i<64;i++){const k=(lo+hi)/2;const count=cells.reduce((sum,c)=>sum+c.households*Math.min(1,k*c.weight),0);if(count<target)lo=k;else hi=k}
  let floorSum=0;
  for(const c of cells){const ideal=target===expected?c.households:c.households*Math.min(1,hi*c.weight);c.tenantTarget=Math.floor(ideal);c.remainder=ideal-c.tenantTarget;floorSum+=c.tenantTarget}
  let remaining=target-floorSum;
  if(remaining<0||remaining>cells.length)fail();
  for(const c of cells.slice().sort((a,b)=>b.remainder-a.remainder||a.key.localeCompare(b.key))){if(remaining&&c.tenantTarget<c.households){c.tenantTarget++;remaining--}}
  if(remaining!==0)fail();
  const result=cells.map(({weight,remainder,...c})=>({...c,ownerTarget:c.households-c.tenantTarget,actualTenancy:null,actualTitle:null,actualMoveIn:null,paidRentalTarget:null}));
  return {kind:'modeled-initial-tenure-demand-only',sourceReference:TENURE_PLANNING_REFERENCE,designWeights:{...WEIGHTS,income:[...WEIGHTS.income]},actualRegisteredHouseholds:null,actualTenantHouseholds:null,actualOwnerHouseholds:null,actualPaidRent:null,authorizesWrite:false,households:expected,tenantOrRentFreeHouseholdTarget:target,ownerHouseholdTarget:expected-target,cells:result};
}
