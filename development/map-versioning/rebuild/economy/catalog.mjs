// Unified inputs for cost-of-living comparisons. A catalogue entry alone
// never creates a job, an entitlement, an offer or a payment.
import {industries,shiftMs} from '../../../../site/city2d-jobs.js';
import {additionalOccupationCatalog} from '../../../../site/city2d-occupation-catalog.js';

export const baseRoles=Object.freeze(industries.flatMap(({jobs,name},sector)=>jobs.map((job,i)=>
 Object.freeze({sector,industry:name,key:'base:'+i,title:job.title,duty:job.duty,
   baseRate:job.pay,referenceMs:shiftMs,original:true}))));
export const occupationList=Object.freeze([...baseRoles,...additionalOccupationCatalog.map(r=>Object.freeze({
 sector:r.sector,industry:industries[r.sector].name,key:r.key,title:r.title,duty:r.duty,
 baseRate:null,referenceMs:null,original:false}))]);
const byKey=new Map(occupationList.map(q=>[q.sector+'@'+q.key,q]));
if(byKey.size!==occupationList.length)throw Error('duplicate occupation key');
export function roleRecord(sector,key){
 if(!Number.isInteger(sector)||typeof key!=='string')return null;
 return byKey.get(sector+'@'+key)??null;
}
