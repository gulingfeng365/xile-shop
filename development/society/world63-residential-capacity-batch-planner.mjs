import {generate,validate,walk,rect} from '../../site/city2d-build-model.js';
// All proposed plans remain unregistered until geometry, distinct public
// furnishing rights, the production renderer and actual persistence agree.
const sizeOK=n=>Number.isInteger(n)&&n>=1&&n<=4;
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
function reachable(plan){const seen=new Set([42+49*84]),q=[[42,49]];if(!walk(plan,420,490))return null;
 for(let i=0;i<q.length;i++)for(const [a,b]of [[1,0],[-1,0],[0,1],[0,-1]]){const u=q[i][0]+a,v=q[i][1]+b,k=u+84*v;if(u<3||u>81||v<9||v>52||seen.has(k)||!walk(plan,u*10,v*10))continue;seen.add(k);q.push([u,v])}
 return seen;
}
export function independentlyAccessibleBeds(plan){if(validate(plan))return 0;const seen=reachable(plan);if(!seen)return 0;
 const beds=plan.items.filter(i=>i.kind==='bed'&&!i.stored),used=new Set();
 // Assign independent reachable bedside cells by maximum matching.
 const matches=beds.map(b=>{const [x,y,w,h]=rect(b);return [...seen].filter(k=>{const u=k%84*10,v=Math.floor(k/84)*10,d=Math.hypot(Math.max(x-u,0,u-x-w),Math.max(y-v,0,v-y-h));return d>=8&&d<=35})});
 const cellToBed=new Map();
 function assign(i,look){for(const k of matches[i]){if(look.has(k))continue;look.add(k);if(!cellToBed.has(k)||assign(cellToBed.get(k),look)){cellToBed.set(k,i);return true}}return false}
 for(let i=0;i<beds.length;i++)if(assign(i,new Set()))used.add(i);return used.size;
}
export async function proposePublicFamilyFurnishing({floorKey,householdSize,currentlyVacantVerified,publicFurnishingApproved}={}){
 if(!/^road-\d+:[1-9]\d{0,2}$/.test(floorKey??'')||!sizeOK(householdSize)||currentlyVacantVerified!==true||publicFurnishingApproved!==true)return null;
 const baseline=generate(floorKey),baseBeds=independentlyAccessibleBeds(baseline);if(baseBeds!==1)return null;
 let plan=baseline;
 // Deterministic empty placements, preserving existing walls and all furniture.
 // Neither sofa nor shared bed is treated as another independent place.
 const candidates=[[620,115],[700,115],[710,360],[580,360],[500,110],[700,440],[470,380],[100,350],[170,350],[70,350],[145,210]];
 for(let n=2;n<=householdSize;n++){let next=null;
  for(const [x,y]of candidates){const p={...plan,items:[...plan.items,{id:'public-bed-'+n,kind:'bed',x,y,r:0,stored:false}]};if(!validate(p)&&independentlyAccessibleBeds(p)===n){next=p;break}}
  if(!next)return null;plan=next;
 }
 return {floorKey,householdSize,baselineLayoutSha:await sha(baseline),proposalLayoutSha:await sha(plan),proposal:plan,proposedIndependentBeds:independentlyAccessibleBeds(plan),actualIndependentBeds:baseBeds,additionalBeds:householdSize-1,publicFurnishingCost:null,currentOccupancyApproved:false,actualLayoutPersisted:false,canAssignCurrentLayout:baseBeds>=householdSize,scope:'physical-layout-proposal-only'};
}
const K=['main','satellite','town','village','hamlet','dispersed'],N=x=>Number.isSafeInteger(x)&&x>=0,H=/^[a-f0-9]{64}$/;
const key=x=>typeof x==='string'&&x.length>0&&x.trim()===x;
const allowed=x=>x&&typeof x==='object'&&key(x.householdId)&&typeof x.sourceDigest==='string'&&H.test(x.sourceDigest)&&sizeOK(x.memberCount)&&x.sourceClosed===true&&x.noCurrentHousingConflict===true&&x.currentLifecycleVerified===true&&key(x.district)&&['first','append'].includes(x.cohort)&&K.includes(x.settlementClass);
// The original evidence format has no catalogue fields. If newer evidence
// is supplied, an unknown, occupied or proposal-only unit is not inventory.
const consistent=(x,k,expected)=>!(k in x)||x[k]===expected;
const homeOK=x=>x&&typeof x==='object'&&key(x.homeId)&&key(x.floorKey)&&typeof x.geometrySha==='string'&&H.test(x.geometrySha)&&K.includes(x.settlementClass)&&key(x.district)&&
 x.liveGeometryVerified===true&&x.noExistingRightsVerified===true&&x.publicUseEligibleVerified===true&&sizeOK(x.actualIndependentBeds)&&x.currentLayoutPersisted===true&&
 x.scope!=='physical-layout-proposal-only'&&consistent(x,'geometryOnly',false)&&consistent(x,'registeredPhysicalUnit',true)&&
 consistent(x,'actualLayoutPersisted',true)&&consistent(x,'currentOccupancyApproved',true)&&consistent(x,'mayAllocate',true)&&
 consistent(x,'currentlyVacantVerified',true)&&consistent(x,'actualVacancy',true)&&consistent(x,'actualOccupants',0)&&
 consistent(x,'actualOwnership',false)&&consistent(x,'actualTenancy',false)&&consistent(x,'exclusiveGroup',x.floorKey)&&
 consistent(x,'verifiedIndependentBeds',x.actualIndependentBeds);
// Quota reads and digest calculation yield control. Rank only the scalar
// inputs captured at the start and discard a changed batch before returning.
function snapshot(list,check,fields){
 const rows=Array.from(list,x=>({verified:!!check(x),...Object.fromEntries(fields.map(k=>[k,x?.[k]]))}));
 const current=()=>list.length===rows.length&&rows.every((r,i)=>r.verified===!!check(list[i])&&fields.every(k=>Object.is(list[i]?.[k],r[k])));
 return {rows,current}
}
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export async function planVerifiedInitialHouseholdBatch({households,homes,quotaFor,limit=1000}={}){
 if(!Array.isArray(households)||!Array.isArray(homes)||typeof quotaFor!=='function'||!N(limit)||limit<1||limit>1000||households.length>10000||homes.length>10000)return null;
 if(new Set(households.map(v=>v?.householdId)).size!==households.length||new Set(homes.map(v=>v?.homeId)).size!==homes.length||new Set(homes.map(v=>v?.floorKey)).size!==homes.length)return null;
 const groups=snapshot(households,allowed,['householdId','sourceDigest','memberCount','district','settlementClass','cohort','modelIncomeGroup']);
 const stock=snapshot(homes,homeOK,['homeId','floorKey','geometrySha','district','settlementClass','actualIndependentBeds','verifiedAreaM2']);
 const candidates=stock.rows.filter(x=>x.verified).sort((a,b)=>a.homeId.localeCompare(b.homeId)),selected=[],blocked=[],used=new Set(),charges=new Map();
 const sorted=groups.rows.slice().sort((a,b)=>(b?.memberCount??0)-(a?.memberCount??0)||String(a?.householdId).localeCompare(String(b?.householdId)));
 // Larger households get their viable capacity first; within equal household
 // size the poorest verified income groups may rank cheaper actual quotes.
 for(const h of sorted){if(!h.verified){blocked.push({householdId:h?.householdId??null,reason:'actual-source-or-current-lifecycle-unverified'});continue}
  if(selected.length>=limit){blocked.push({householdId:h.householdId,reason:'batch-limit'});continue}
  const scopeKey=[h.district,h.settlementClass,h.cohort,h.memberCount].join('|'),q=await quotaFor(h.district,h.settlementClass,h.cohort,h.memberCount);
  if(!q||!N(q.limit)||!N(q.used)||q.used+(charges.get(scopeKey)||0)>=q.limit){blocked.push({householdId:h.householdId,reason:'district-class-quota'});continue}
  const viable=candidates.filter(v=>!used.has(v.homeId)&&v.district===h.district&&v.settlementClass===h.settlementClass&&v.actualIndependentBeds>=h.memberCount);
  if(!viable.length){blocked.push({householdId:h.householdId,reason:'no-verified-capacity-in-assigned-geography'});continue}
  // Public initial occupancy has no actual payment; modeled earnings and
  // observed earnings cannot turn it into a forced commercial lease.
  // Income-linked ranking is only a non-binding public planning preference,
  // using verified real m² (unknown is not filled in) and no invented rent.
  const group=N(h.modelIncomeGroup)&&h.modelIncomeGroup<=5?h.modelIncomeGroup:null;
  viable.sort((a,b)=>(a.actualIndependentBeds-b.actualIndependentBeds)||((group===null||!positive(a.verifiedAreaM2)||!positive(b.verifiedAreaM2))?0:(group<3?a.verifiedAreaM2-b.verifiedAreaM2:b.verifiedAreaM2-a.verifiedAreaM2))||a.homeId.localeCompare(b.homeId));
  const v=viable[0];used.add(v.homeId);charges.set(scopeKey,(charges.get(scopeKey)||0)+1);
  selected.push({homeId:v.homeId,geometrySha:v.geometrySha,householdId:h.householdId,sourceDigest:h.sourceDigest,district:h.district,settlementClass:h.settlementClass,cohort:h.cohort,memberCount:h.memberCount,verifiedIndependentBeds:v.actualIndependentBeds,verifiedAreaM2:positive(v.verifiedAreaM2)?v.verifiedAreaM2:null,modelIncomeGroup:group,actualIncomeUsedForCharge:false,publicInitialCharge:0,legalTitle:null});
 }
 const people=selected.reduce((a,x)=>a+x.memberCount,0),scopeDigest=await sha(selected);
 if(!groups.current()||!stock.current())return null;
 return {definition:'world63-new-initial-housing-batch-plan-not-authority-v1',selected,blocked,households:selected.length,people,singlePersonHouseholds:selected.filter(x=>x.memberCount===1).length,multiPersonHouseholds:selected.filter(x=>x.memberCount>1).length,scopeDigest,formalAssignments:0,authorizesWrite:false};
}
