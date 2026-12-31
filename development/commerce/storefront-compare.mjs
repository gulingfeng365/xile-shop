// A commercial-only comparison over #1678's authoritative directory.
// Existing XL-CHOICE-01 handles general shopping, jobs, housing and transport;
// this module adds the unlike-period commercial quote and map-context adapter.
// Never declare 'nationwide cheapest' from district pages or predict customer
// count from fitted floors, planned workstations or passing traffic.
import {directory} from './storefront-lease.mjs';
import {requirePin,sameRevision} from '../../site/city2d-map-contract.js';
import {businessAt} from '../../site/city2d-rebuild-place-centres.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=256;
const span=30n*86400000n;
const ascending=(a,b)=>a<b?-1:a>b?1:0;
const rentCmp=(a,b)=>ascending(BigInt(a.rent)*BigInt(b.periodMs),BigInt(b.rent)*BigInt(a.periodMs));
function rent30(rent,periodMs){
 // Rounded presentation ONLY, never used in sorting and not a payment quote.
 const hundredths=(BigInt(rent)*span*100n+BigInt(periodMs)/2n)/BigInt(periodMs);
 return (hundredths/100n).toString()+'.'+(hundredths%100n).toString().padStart(2,'0');
}
// Inputs are one same-head server snapshot. Not request-owned pricing,
// area, tenant eligibility, or owner proof. locate returns buildingSpace().
export function compareCommercial({page,scope,locate,filter={},sort='rent-rate'}){
 const fail=reason=>({ok:false,reason,rows:[],minimum:null,authorizesWrite:false});
 if(!scope||!text(scope.district)||!nat(scope.worldVersion)||!nat(scope.elapsedMs)||!page||
   page.district!==scope.district||page.worldVersion!==scope.worldVersion||page.elapsedMs!==scope.elapsedMs||
   typeof locate!=='function'||!Array.isArray(page.listings)||page.listings.length>128)return fail('missing-same-head-page');
 try{requirePin(scope.pin);if(!sameRevision(scope.pin,page.pin))return fail('map-changed');}catch{return fail('map-changed');}
 const {maxRent30=null,minArea=null,maxDeposit=null}=filter;
 if((maxRent30!==null&&!nat(maxRent30))||(maxDeposit!==null&&!nat(maxDeposit))||
   (minArea!==null&&(!Number.isFinite(minArea)||minArea<0))||
   !['rent-rate','area','deposit','self'].includes(sort))return fail('invalid-filter');
 let valid;
 try{valid=directory({district:scope.district,listings:page.listings,locate,now:scope.elapsedMs});}
 catch{return fail('unverified-property-directory');}
 const filtered=valid.filter(v=>(maxRent30===null||BigInt(v.rent)*span<=BigInt(maxRent30)*BigInt(v.periodMs))&&
   (minArea===null||v.letM2>=minArea)&&(maxDeposit===null||v.deposit<=maxDeposit));
 const byId=(a,b)=>ascending(a.id,b.id);
 // Old dormant/unverified pages cannot make a precise recommendation.
 const complete=page.complete===true&&page.cursor===null&&page.fromStart===true&&valid.length===page.listings.length;
 const order=sort==='rent-rate'?rentCmp:sort==='area'?(a,b)=>b.letM2-a.letM2:
    sort==='deposit'?(a,b)=>a.deposit-b.deposit:byId;
 filtered.sort((a,b)=>order(a,b)||byId(a,b));
 const rows=filtered.map(r=>{
   const centre=businessAt(scope.pin,r.door);
   const same=centre?.district===r.district?centre:null;
   return {...r,normalizedRent30:rent30(r.rent,r.periodMs),
      initialPayment:null,
      // Staff counts are actual evidence only when original businesses'
      // attendance owner is consulted. This adapter receives none.
      footfall:null,operatingIncome:null,actualStaff:null,
      businessArea:same?{label:same.label,radiusM:same.radiusM,
        plannedWorkstations:same.stats.workstations,plannedOfficeBuildings:same.stats.offices,
        mappedRetailBuildings:same.stats.retail}:null};
 });
 const ordered=[...filtered].sort((a,b)=>rentCmp(a,b)||byId(a,b));
 return {ok:true,scope:{district:scope.district,mapRevision:scope.pin.revision,
    worldVersion:scope.worldVersion,elapsedMs:scope.elapsedMs},rows,complete,
    minimum:complete&&ordered.length?{offerIds:ordered.filter(x=>rentCmp(x,ordered[0])===0).map(x=>x.id),
      normalizedRent30:rent30(ordered[0].rent,ordered[0].periodMs)}:null,
    unverifiedCount:page.listings.length-valid.length,authorizesWrite:false};
}
