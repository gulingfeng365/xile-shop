import { identity, locate, routinePhase, delayAt } from '../../site/city2d-routine.js';
import { findFootPath } from '../../site/city2d-journey-guide.js';
import { blocker } from '../../site/city2d-geometry.js';
import { pedestrianRoadPlace } from '../../site/city2d-streets.js';
export const scope='isolated-npc-duty-walk-v1';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function walkable(map,city,x,y){
 const t=map.at(x,y),mapped=t?.place?.area?.city??t?.place?.city??t?.urbanCity;
 return mapped===city&&!blocker('street',x,y,map,true)&&pedestrianRoadPlace(t,x,y)!=='road';
}
function samples(a,b){
 const n=Math.max(1,Math.ceil(dist(a,b)/2));return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);
}
export function planDuty(map,{officerId,companies,changes={},worldMs,scene}){
 const p=identity(officerId),f=p&&companies[p.firm],n=p&&f?.crew?.[p.slot];
 if(!p||p.firm%12!==1||![0,1].includes(p.slot)||f?.sector!==1||f.city!==p.city||!f.open||f.sealed||n?.id!==p.id||n.index!==p.index||n.detained||n.resting||n.coverStart!=null||changes[p.id]?.until>worldMs||routinePhase(p,worldMs,delayAt(changes[p.id],worldMs)).index!==1)return null;
 const at=locate(map,p,worldMs,companies,changes);
 if(!at||at.room==='street'||at.patrol||at.entrance!==at.room||!point(at.door)||scene?.city!==p.city||scene.room!=='street'||!point(scene.at)||dist(at.door,scene.at)>4500||dist(at.door,scene.at)<2)return null;
 const pass=(x,y)=>walkable(map,p.city,x,y),edge=(x,y,u,v)=>samples([x,y],[u,v]).every(q=>pass(...q));
 if(!pass(...at.door)||!pass(...scene.at))return null;
 const raw=findFootPath(at.door,scene.at,{width:map.w,cell:6,maxNodes:8000,passable:pass,edgePassable:edge});
 if(!raw?.length)return null;
 const route=[at.door,...raw,scene.at].filter((q,i,l)=>!i||dist(q,l[i-1])>0);
 if(route.slice(1).some((b,i)=>!edge(...route[i],...b)))return null;
 const lengths=[0];for(let i=1;i<route.length;i++)lengths.push(lengths.at(-1)+dist(route[i],route[i-1]));
 return {officerId,city:p.city,station:{room:at.room,at:[at.x,at.y],door:at.door},route,lengths,worldMs,estimatedTravelWorldMs:Math.ceil(lengths.at(-1)/32*1000),formalArrival:false};
}
function atDistance(plan,cursor){
 const {route,lengths}=plan,i=lengths.findIndex(x=>x>=cursor);
 if(i<=0)return route[0].slice();const f=(cursor-lengths[i-1])/(lengths[i]-lengths[i-1]);
 return route[i-1].map((x,k)=>x+(route[i][k]-x)*f);
}
function sweep(plan,a,b){
 const low=Math.min(a,b),high=Math.max(a,b),cuts=[low,...plan.lengths.filter(x=>x>low&&x<high),high];
 return cuts.slice(1).flatMap((d,i)=>samples(atDistance(plan,cuts[i]),atDistance(plan,d)));
}
export function initialDuty(plan,callId,epoch,sceneRevision){
 if(!plan||typeof callId!=='string'||!callId||typeof epoch!=='string'||!epoch||!Number.isSafeInteger(sceneRevision))return null;
 return {scope,callId,officerId:plan.officerId,plan,epoch,sceneRevision,seq:0,worldMs:plan.worldMs,status:'in_station',cursor:0,position:plan.station.at,room:plan.station.room,isolatedArrivalProven:false,formalArrival:false};
}
export function nextDuty(row,{command,clock,observe,stationEligible=false}){
 if(row?.scope!==scope||!clock||row.epoch!==clock.epoch||!Number.isSafeInteger(clock.worldMs)||clock.worldMs<=row.worldMs||clock.sceneRevision!==row.sceneRevision)return null;
 const d=clock.worldMs-row.worldMs;
 if(command==='reanchor'&&d>2000)return {...row,worldMs:clock.worldMs,seq:row.seq+1};
 if(d<100||d>2000)return null;
 const plan=row.plan,total=plan.lengths.at(-1);let cursor=row.cursor,status=row.status,room=row.room,pos=row.position,swept=[];
 if(command==='depart'&&status==='in_station'){if(!stationEligible)return null;status='outbound';room='street';pos=atDistance(plan,0);swept=[pos];}
 else if(command==='return'&&status==='on_scene'){status='returning';swept=[pos];}
 else if(command==='step'&&['outbound','returning'].includes(status)){
  const forward=status==='outbound';cursor=Math.max(0,Math.min(total,row.cursor+(forward?1:-1)*32*d/1000));swept=sweep(plan,row.cursor,cursor);pos=atDistance(plan,cursor);
  if(forward&&cursor===total)status='on_scene';
  if(!forward&&cursor===0)status='at_station_door';
 }
 else if(command==='release'&&status==='at_station_door'&&stationEligible){status='released';room=plan.station.room;pos=plan.station.at;swept=[plan.station.door];}
 else return null;
 const req={scope,callId:row.callId,officerId:row.officerId,seq:row.seq,epoch:row.epoch,sceneRevision:row.sceneRevision,worldMs:clock.worldMs,samples:swept};
 const q=observe?.(structuredClone(req));if(!q?.complete||!q.clear||JSON.stringify(q.request)!==JSON.stringify(req))return null;
 return {...row,cursor,status,room,position:pos,worldMs:clock.worldMs,seq:row.seq+1,isolatedArrivalProven:row.isolatedArrivalProven||status==='on_scene',formalArrival:false};
}
export function mergeDutyScene(ordinary,activeRows,room,visible=()=>true){
 const live=activeRows.filter(r=>r.scope===scope&&r.status!=='released'),ids=new Set(live.map(r=>r.officerId)),seen=new Set;
 return [...ordinary.filter(p=>!ids.has(p.id)),...live.filter(r=>{
 if(seen.has(r.officerId)||r.room!==room||!visible(...r.position))return false;seen.add(r.officerId);return true;
 }).map(r=>({...identity(r.officerId),x:r.position[0],y:r.position[1],room:r.room,activity:r.status,formalDispatch:false}))];
}
export function initializeIsolatedDuty(db,requestedScope){
 if(requestedScope!==scope)throw new Error("isolated scope required");
 const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
 if(tables.some(t=>t.name!=='isolated_npc_duty_walk'))throw new Error("not a dedicated isolated database");
 db.exec("CREATE TABLE IF NOT EXISTS isolated_npc_duty_walk(call_id TEXT PRIMARY KEY, officer_id TEXT NOT NULL,active INTEGER NOT NULL, seq INTEGER NOT NULL,body TEXT NOT NULL); CREATE UNIQUE INDEX IF NOT EXISTS isolated_npc_duty_one_officer ON isolated_npc_duty_walk(officer_id) WHERE active=1;");
 return {
  claim(row){if(row.scope!==scope||row.status!=='in_station'||row.seq!==0)return false;try{return db.prepare("INSERT INTO isolated_npc_duty_walk VALUES(?,?,1,0,?)").run(row.callId,row.officerId,JSON.stringify(row)).changes===1}catch(e){if(e.code?.startsWith('SQLITE_CONSTRAINT')||String(e.message).includes('UNIQUE constraint'))return false;throw e}},
  get(callId){const item=db.prepare("SELECT body FROM isolated_npc_duty_walk WHERE call_id=?").get(callId);return item?JSON.parse(item.body):null;},
  step(callId,input){const current=this.get(callId),next=nextDuty(current,input);if(!next)return null;return db.prepare("UPDATE isolated_npc_duty_walk SET active=?,seq=?,body=? WHERE call_id=? AND seq=? AND active=1").run(+ (next.status!=='released'),next.seq,JSON.stringify(next),callId,current.seq).changes===1?next:null;}
 }
}

