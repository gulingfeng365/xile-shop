// Existing original Apricot lines + original physical survey/timing verifier.
// Compile once before player search, not a new route engine or service.
// Exact same authored stop IDs/platforms; static single-leg only.
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {surveyLine} from '../../site/city2d-apricot-network.js';
import {metre} from '../../site/city2d-grid.js';
export const apricotPairSourceAuthority=Symbol('original Apricot map survey owner');
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const samePoint=(a,b)=>point(a)&&point(b)&&Math.hypot(a.x-b.x,a.y-b.y)<1e-6;
const stopId=s=>s&&[s.city,s.n,s.i,s.j,s.name].join(':');
const ground=w=>w.busGroundRevision?.()??0;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
function sourceSpec(route){
 for(const line of apricotLines)for(const spec of line.runs){
  if(spec.key===route)return {line,spec,from:spec.stops[0],to:spec.stops[1]};
  if(spec.reverseKey===route)return {line,spec,from:spec.stops[1],to:spec.stops[0]};
 }
 return null;
}
function originalPairSpecs(from,to){
 const a=stopId(from),b=stopId(to),out=[];
 for(const l of apricotLines)for(const r of l.runs){
  if(stopId(r.stops[0])===a&&stopId(r.stops[1])===b)out.push({line:l,route:r.key});
  if(stopId(r.stops[1])===a&&stopId(r.stops[0])===b)out.push({line:l,route:r.reverseKey});
 }
 return out;
}
function validRun(table,route,from,to){
 const run=table?.index?.get(route)?.get(from.name);
 if(!run||!apricotLines.includes(table.line)||table.policy!==apricotTiming[table.line.number-1]||run.r?.key!==route||run.from!==from.name||run.to!==to.name||!Number.isFinite(run.leg?.length)||run.leg.length<=0||!point(table.points.get(from.name))||!point(table.points.get(to.name)))return null;
 return run;
}
export async function compileOriginalApricotPairSource({world,referenceRoute,referenceTable,signal}={},authority){
 if(authority!==apricotPairSourceAuthority||!world||signal?.aborted)return null;
 const reference=sourceSpec(referenceRoute);if(!reference||referenceTable?.line!==reference.line)return null;
 const ref=validRun(referenceTable,referenceRoute,reference.from,reference.to);if(!ref)return null;
 const startGround=ground(world),fromPoint=referenceTable.points.get(ref.from),toPoint=referenceTable.points.get(ref.to),specs=originalPairSpecs(reference.from,reference.to),cache=new Map(),tables=new Map([[reference.line.key,referenceTable]]),rows=[];
 for(const spec of specs){
  if(signal?.aborted||ground(world)!==startGround)return null;
  let table=tables.get(spec.line.key);
  if(table===undefined){
   try{const work=surveyLine(world,spec.line,cache);let step;do {if(signal?.aborted)return null;step=work.next()}while(!step.done);table=step.value??null}catch{table=null}
   tables.set(spec.line.key,table);
  }
  const run=validRun(table,spec.route,reference.from,reference.to);
  const poses=run?.leg?.poses;const pathKnown=Array.isArray(poses)&&poses.length>1&&poses.length<=100000&&poses.every(p=>point(p)&&Number.isFinite(p.angle));
  const exact=!!run&&pathKnown&&samePoint(table.points.get(run.from),fromPoint)&&samePoint(table.points.get(run.to),toPoint);
  rows.push({route:spec.route,lineKey:spec.line.key,lineName:spec.line.name,from:ref.from,to:ref.to,staticLegMetres:exact?run.leg.length/metre:null,
   verifiedSamePlatformPair:exact,pathDigest:exact?await hash(poses.map(p=>[p.x,p.y,p.angle])):null,sourceOnly:true});
 }
 if(signal?.aborted||ground(world)!==startGround)return null;
 const sourceDigest=await hash([startGround,referenceRoute,stopId(reference.from),stopId(reference.to),fromPoint,toPoint,rows]);
 // The original actual full survey tables stay in private host memory. The
 // proof carries no timetable, dynamic capacity or actual travel promises.
 return Object.freeze({
  read({route,from,to,x,y},auth){
   if(auth!==authority||ground(world)!==startGround||!rows.some(r=>r.route===route&&r.verifiedSamePlatformPair)||from!==ref.from||to!==ref.to||!samePoint({x,y},fromPoint))return null;
   return {sourceDigest,sourceComplete:rows.every(r=>r.verifiedSamePlatformPair),rows:rows.map(r=>({...r})),sourceOnly:true,authorizesNavigation:false,authorizesTickets:false};
  },
  tableFor(route,auth){if(auth!==authority||ground(world)!==startGround)return null;const r=rows.find(x=>x.route===route&&x.verifiedSamePlatformPair);return r?tables.get(r.lineKey):null},
  summary(auth){return auth===authority?{sourceDigest,sourceComplete:rows.every(r=>r.verifiedSamePlatformPair),rows:rows.map(r=>({...r})),sourceOnly:true}:null}
 });
}
