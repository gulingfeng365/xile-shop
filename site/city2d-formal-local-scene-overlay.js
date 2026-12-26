import {sampleFormalVisualPlan} from './city2d-formal-local-scene-render.js?v=formal-scene-v3';
const path='/api/world/world63/society?feed=formal-local-scene';
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export function createFormalLocalSceneOverlay({fetcher=(...args)=>fetch(...args),now=()=>performance.now()}={}){
 let current=null,pending=false,nextAt=0,snapshot=null,serial=0,lastState='idle';
 const identityBudget=p=>[12,24,48].includes(p?.identityBudget)?p.identityBudget:12;
 const valid=c=>c?.active&&S(c.actorScope)&&S(c.cid)&&N(c.generation)&&c.generation>0&&N(c.worldVersion)&&Number.isFinite(c.worldMs)&&c.worldMs>=0&&Number.isFinite(c.x)&&Number.isFinite(c.y);
 const same=(a,b)=>valid(a)&&valid(b)&&a.actorScope===b.actorScope&&a.cid===b.cid&&a.generation===b.generation&&a.worldVersion===b.worldVersion&&a.topology===b.topology&&Math.hypot(a.x-b.x,a.y-b.y)<=1000;
 function clear(){if(current){serial++;snapshot=null;current=null;nextAt=0;lastState='inactive'}}
 function accepted(p,c){return p?.ok===true&&p.available===true&&p.source==='formal-npc-visual-viewport-v1'&&p.formalPresence===false&&p.writes===0&&p.actualAttendanceAdded===0&&p.viewerScope===c.actorScope&&p.viewerCid===c.cid&&p.viewerGeneration===c.generation&&N(p.scope?.worldVersion)&&p.scope.worldVersion>=c.worldVersion&&S(p.scope.epochId)&&N(p.scope.epochAt)&&N(p.scope.sceneRevision)&&N(p.scope.topologyRevision)&&Number.isFinite(p.viewport?.x)&&Number.isFinite(p.viewport?.y)&&Math.hypot(p.viewport.x-c.x,p.viewport.y-c.y)<=1000&&Array.isArray(p.modelPlans)&&p.modelPlans.length<=identityBudget(p)}
 return {update(c){
  const stamp=now();if(!valid(c)){clear();return []}
  if(!same(current,c)){serial++;snapshot=null;nextAt=0}
  current={...c};
  if(!pending&&stamp>=nextAt&&c.presenceReady===true){
   pending=true;lastState='requesting';nextAt=stamp+8000;const request={...c},ticket=serial;
   Promise.resolve().then(()=>fetcher(path,{method:'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}})).then(r=>r.ok?r.json():null).then(p=>{
    if(ticket===serial&&same(request,current)&&accepted(p,current)){snapshot={payload:p,context:request,until:now()+16000};lastState='available'}else if(ticket===serial){lastState=p?.reason?'server-'+String(p.reason).slice(0,80):'response-not-current'}
   }).catch(()=>{if(ticket===serial)lastState='request-failed'}).finally(()=>{pending=false});
  }
  if(!snapshot||stamp>=snapshot.until||!same(snapshot.context,c)){snapshot=null;return []}
  const p=snapshot.payload;if(!accepted(p,c))return [];
  const clock={...p.scope,worldMs:Math.floor(c.worldMs),worldVersion:p.scope.worldVersion},seen=new Set(),result=[];
  for(const plan of p.modelPlans){
   const q=sampleFormalVisualPlan(plan,clock);
   if(q&&!seen.has(q.registeredCid)&&Math.hypot(q.x-c.x,q.y-c.y)<=1500){seen.add(q.registeredCid);result.push(q)}
  }return result;
 },clear,status:()=>({pending,state:lastState,budget:snapshot?identityBudget(snapshot.payload):0,plans:snapshot?.payload?.modelPlans.length??0})};
}

// A purely visual spatial reservation. It does not move, hide, replace or
// collide with existing people; it only suppresses the optional model body
// when an actual person or another optional model already occupies the spot.
export function createFormalSceneVisualSpacing({crowd=[],players=[],x,y,cell=24,maxVisible=24}={}){
 const grid=new Map(),ids=new Set(),radius=24;let count=0;
 const key=(i,j)=>i+':'+j;
 const put=(p,recordId=true)=>{
  if(recordId)for(const id of [p.id,p.cid,p.registeredCid])if(S(id))ids.add(id);
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.hypot(p.x-x,p.y-y)>1700)return;
  const i=Math.floor(p.x/cell),j=Math.floor(p.y/cell),k=key(i,j);
  if(!grid.has(k))grid.set(k,[]);grid.get(k).push([p.x,p.y])
 };
 for(const p of [...crowd,...players])if(p)put(p);
 return q=>{
  if(count>=maxVisible||!S(q?.registeredCid)||ids.has(q.registeredCid)||!Number.isFinite(q.x)||!Number.isFinite(q.y)||Math.hypot(q.x-x,q.y-y)<25)return false;
  const i=Math.floor(q.x/cell),j=Math.floor(q.y/cell),reach=Math.ceil(radius/cell);
  for(let a=i-reach;a<=i+reach;a++)for(let b=j-reach;b<=j+reach;b++)for(const p of grid.get(key(a,b))??[])if(Math.hypot(q.x-p[0],q.y-p[1])<radius)return false;
  put(q);count++;return true
 }
}
