// Bounded compact alternative feasibility; the original source studio minimum
// 94×120 units, 20 m², wall=8 and circulation=36 are not relaxed.
// Try optimistic room orientation to avoid prematurely rejecting a shape;
// a mathematical fit is NOT a validated door/fixture/vertical layout.
import {metre} from '../../site/city2d-grid.js';
const WALL=8,HALL=36,MIN_SHORT=94,MIN_LONG=120,MIN_AREA=20*metre*metre;
const minAlong=d=>{
 if(d<MIN_SHORT)return Infinity;
 return Math.max(d>=MIN_LONG?MIN_SHORT:MIN_LONG,Math.ceil(MIN_AREA/d));
};
const bankSpan=(n,depth)=>n*minAlong(depth)+(n-1)*WALL;
export function assessCompactEnvelope(w,d,oldKeys){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(d)||w<1||d<1||!Array.isArray(oldKeys)||!oldKeys.length||oldKeys.length>4||new Set(oldKeys).size!==oldKeys.length)throw Error('invalid compact envelope');
 const n=oldKeys.length,possibilities=[],checks=[];
 for(const rotated of [false,true]){
  const a=rotated?d:w,b=rotated?w:d,along=a-2*WALL,singleDepth=b-3*WALL-HALL;
  const oneRequired=bankSpan(n,singleDepth);
  const one=Number.isFinite(oneRequired)&&oneRequired<=along;
  checks.push({rotated,kind:'one-bank',alongAvailable:along,bankDepthAvailable:singleDepth,requiredAlong: Number.isFinite(oneRequired)?oneRequired:null,fit:one});
  if(one)possibilities.push({rotated,kind:'one-bank',bankCounts:[n],depths:[singleDepth],minimumAlong:[oneRequired],roomKeys:oldKeys.slice(),mayActivate:false});
  // 2 external walls, 2 portal walls, 1 existing-width hallway. Enumerate
  // every integer bank split and 1+3,2+2,3+1 for four numbered units.
  const available=b-4*WALL-HALL;let feasible=0,bestSlack=null;
  for(let first=1;first<n;first++)for(let u=MIN_SHORT;u<=available-MIN_SHORT;u++){
   const v=available-u,requirements=[bankSpan(first,u),bankSpan(n-first,v)],slack=along-Math.max(...requirements);
   if(Number.isFinite(slack))bestSlack=bestSlack===null?slack:Math.max(bestSlack,slack);
   if(slack<0||!Number.isFinite(slack))continue;
   feasible++;
   // retain one deterministic witness for each bank-count/axis combination,
   // no massive set of equivalent hypothetical partitions.
   if(!possibilities.some(p=>p.kind==='two-bank'&&p.rotated===rotated&&p.bankCounts[0]===first))
    possibilities.push({kind:'two-bank',rotated,bankCounts:[first,n-first],depths:[u,v],minimumAlong:requirements,roomKeys:oldKeys.slice(),mayActivate:false});
  }
  checks.push({rotated,kind:'two-bank',alongAvailable:along,combinedBankDepthAvailable:available,feasibleSplits:feasible,bestSlack,fit:feasible>0});
 }
 return {scope:'optimistic-rectangular-bank-search-only',oldKeys:oldKeys.slice(),possibilities,checks,
  status:possibilities.length?'dimension-budget-only-requires-original-plan-validation':'no-fit-under-supported-bank-geometry',actualUsableM2:null,geometryValidated:false,mayActivate:false};
}
