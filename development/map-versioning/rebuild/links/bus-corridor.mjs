// Offline repair of a blocked leg in an existing regional dispatcher. The
// authority still has to approve the original route AND the proposed turns.
// A route key, stop, berth or vehicle cannot be added here.
import {streetTop,streetRow,localLane} from '../../../../site/city2d-grid.js';
import {streetX,streetY} from '../../../../site/city2d-rebuild-block.js';
import {onRoad,roadCenter} from '../../../../site/city2d-streets.js';
import {transitSize} from '../../../../site/city2d-vehicles.js';
import {clearDriveHull} from '../../../../site/city2d-drive-ground.js';
import {busObstruction,compactBusRows} from './bus.mjs';
import {dispatchRegionalGroup,checkRegionalService,auditBusMotion} from './bus-survey.mjs';

const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const west=2,maxPace=.18,lane=localLane/2,model=transitSize['公交'].slice(0,2).map(v=>v/2);
const same=(a,b)=>a.length===b.length&&a.every((v,k)=>v===b[k]);
const check=(ok,why)=>{if(!ok)throw Error('bus corridor '+why)};
const coord=(i,j)=>i+j*65536;
const boundsFor=s=>s.runs?.[0].bounds??s.bounds;
const column=x=>Math.floor(x/840);
const shortest=(i,j,x,y)=>Math.abs(streetX(i)-streetX(x))+Math.abs(streetY(j)-streetY(y));
const legal=(dir,turn)=>(dir+2)%4!==turn;
const direction=p=>(Math.round(p.angle*2/Math.PI)+4)%4;
// Only an ordering heuristic. Final travel times are calculated by
// physicalBusWork, with its exact road tapers, turn radii and limits.
const turnPenalty=(d,n)=>n===d?0:n===(d+1)%4?-23:121;
function routeTurns(leg,source,index){
  if(leg.viaOriginal||!source.corridor)return source.turns[index];
  const turns=[];
  let prior=direction(leg.poses[0]);
  for(const p of leg.poses){
    const d=direction(p);
    if(d===prior)continue;
    if(!legal(prior,d))return source.turns[index];
    turns.push([column(p.x),streetRow(p.y),dirs[prior],dirs[d]]);
    prior=d;
  }
  return turns;
}

// The whole swept body has to stay inside the already separated envelope.
// In particular the finite tile test is not replaced by a synthetic buffer
// around a route that would extend into the next company's road allocation.
export async function corridorGrounds(spec,groundAt){
  const {west,east,north,south}=boundsFor(spec);
  const here=new Map();
  if(![west,east,north,south].every(Number.isSafeInteger)||east<=west||south<=north||
      east-west>250000||south-north>250000)return null;
  for(let i=column(west);i<=column(east-1);i++)for(let j=streetRow(north);j<=streetRow(south-1);j++){
    const coordinates=[[Math.max(west,i*840),Math.max(north,streetTop(j))],
      [Math.min(east-1,(i+1)*840-1),Math.min(south-1,streetTop(j+1)-1)],[streetX(i),streetY(j)]];
    for(const p of coordinates){
      const d=groundAt.districtAt(...p);
      if(!d)continue;
      if(!here.has(d)){
        const g=await groundAt(p);
        if(!g)return null;
        here.set(d,g);
      }
    }
  }
  return here.size?Array.from(here.values()):null;
}
export function blockedCalls(group,grounds){
  return group.calls.map(c=>busObstruction(c.rows,grounds));
}

// Fast rejection of blocked bends before asking the owner to survey two
// complete legs. Use the same tangent cubic and range of turning radii as
// physicalBusWork. This only ranks candidates and grants no boarding rights.
function bendRows(x,y,enter,exit,r){
  const [dx,dy]=enter,[u,v]=exit,n=Math.ceil(r*1.6/5),h=r*.55228475;
  const cx=x-(dy||v)*lane,cy=y+(dx||u)*lane;
  const a=[cx-r*dx,cy-r*dy],b=[cx+r*u,cy+r*v];
  const positions=Array.from({length:n+1},(_,k)=>{
    const f=k/n,g=1-f;
    return [0,1].map(p=>g*g*g*a[p]+3*f*g*g*(a[p]+h*enter[p])+3*f*f*g*(b[p]-h*exit[p])+f*f*f*b[p]);
  });
  return positions.map(([x,y],k)=>{
    const p=positions[k-1]??[x-dx*8,y-dy*8],q=positions[k+1]??[x+u*8,y+v*8];
    return [k,x,y,Math.atan2(q[1]-p[1],q[0]-p[0])];
  });
}
function grid(spec,grounds,original,extended=false){
  const b=boundsFor(spec),edges=new Map(),bends=new Map();
  const inside=(i,j)=>i*840>=b.west&&(i+1)*840<=b.east&&streetTop(j)>=b.north&&streetTop(j+1)<=b.south;
  const possible=(x,y,a)=>{
    const tile=original.at(x,y);
    return tile&&onRoad(tile,x,y)&&clearDriveHull(original,model,x,y,a);
  };
  // The original lane centre migrates continuously on bent retained
  // streets. An upright bus at the midpoint can fit while the real body
  // clips a lamp or a wall approaching a seam at its actual heading.
  function curveOpen(i,j,v){
    const u=streetY(j),w=streetY(v),d=Math.sign(w-u),left=i*840;
    const tile=y=>original.at(left+420,y);
    if(!tile(u)?.place?.bend&&!tile(w)?.place?.bend)return true;
    const x=y=>{const t=tile(y);return t?left+roadCenter(t,y-t.y)-d*lane:NaN};
    for(let s=124;s<=Math.abs(w-u)-124;s+=8){
      const y=u+d*s,a=x(y-4*d),b=x(y+4*d),m=x(y);
      if(![a,b,m].every(Number.isFinite)||!possible(m,y,Math.atan2(8*d,b-a)))return false;
    }
    return true;
  }
  function radius(i,j,d,e){
    if(d===e)return 0;
    const key=coord(i,j)*16+d*4+e;
    if(bends.has(key))return bends.get(key);
    const y=streetY(j),tile=original.at(streetX(i),y);
    if(!tile)return null;
    const x=i*840+roadCenter(tile,y-tile.y);
    for(const r of (extended?[75,100,120,150,180,80,85,90,95,110,130,140,160,170]:[75,100,120,150,180])){
      const rows=bendRows(x,y,dirs[d],dirs[e],r);
      if(busObstruction(rows,grounds))continue;
      if(!rows.every(([,x,y,a])=>possible(x,y,a)))continue;
      bends.set(key,r);
      return r;
    }
    bends.set(key,null);return null;
  }
  function open(i,j,u,v){
    if(!inside(u,v))return false;
    const axis=+(i===u),sign=Math.sign(u-i+v-j),key=coord(i,j)*4+axis+(sign<0?2:0);
    if(!edges.has(key)){
      const x=(streetX(i)+streetX(u))/2,y=(streetY(j)+streetY(v))/2;
      // A formerly continuous road inside a merged plot cannot be used.
      // Leave retained streets to their own road and curve compiler.
      const erased=grounds.some(g=>g.lookup(i,j).blocks.some(block=>{
        const [a,c,w,h]=block.envelope;
        return x>a&&x<a+w&&y>c&&y<c+h;
      }));
      const tile=original.at(x,y);
      const X=axis&&tile?i*840+roadCenter(tile,y-tile.y)-sign*lane:x;
      const Y=axis?y:y+sign*lane;
      edges.set(key,!erased&&possible(X,Y,Math.atan2(v-j,u-i))&&(!axis||!extended||curveOpen(i,j,v)));
    }
    return edges.get(key);
  }
  return {inside,open,radius};
}
function candidates(route,k,grid,limit,extended=false){
  const a=route.stations[k],b=route.stations[1-k],old=route.legs[k];
  // A court needs the full 285-unit throat and a pull-in needs 365.
  // In extended mode the original physicalBusWork compiler sweeps both,
  // including the tangent at the exact original accessible door.
  if(a.d!==-1||b.d!==-1||!extended&&(a.court||b.court||a.pullIn||b.pullIn))return [];
  const start=column(a.x),first=start-1,j=streetRow(a.y),u=column(b.x),v=streetRow(b.y);
  const last=u+1,prior=routeTurns(old,{corridor:true,turns:[[],[]]},k);
  if(!grid.inside(first,j)||!grid.inside(last,v)||!grid.open(start,j,first,j)||
    !grid.open(last,v,u,v))return [];
  const initial=a.x-streetX(first),final=streetX(last)-b.x;
  const state=(i,j,d)=>extended?coord(i,j)*4+d:coord(i,j);
  const pending=[{i:first,j,d:west,travel:initial,turns:[],seen:[state(first,j,west)],rank:0}];
  const scores=new Map(),out=[];
  let count=0;
  // The envelope contains a handful of blocks. Bound the search and try
  // several incoming streets per heading. A legal one-way detour can
  // traverse a junction twice in different directions. A U-turn or a
  // repeated heading at the same junction is never needed.
  while(pending.length&&count++<4096&&out.length<limit){
    pending.sort((p,q)=>q.rank-p.rank||q.turns.length-p.turns.length);
    const p=pending.pop(),{i,j:y,d,turns,travel}=p;
    const key=coord(i,y)*4+d;
    if((scores.get(key)??0)>=limit)continue;
    scores.set(key,(scores.get(key)??0)+1);
    if(i===last&&y===v&&legal(d,west)){
      const radius=grid.radius(i,y,d,west);
      if(radius===null)continue;
      const path=d===west?turns:[...turns,[i,y,dirs[d],dirs[west],...(radius>75?[radius]:[])]];
      if(!old.viaOriginal&&JSON.stringify(path)===JSON.stringify(prior))continue;
      out.push({turns:path,cost:travel+final+turnPenalty(d,west)});
      continue;
    }
    for(const e of [d,(d+1)%4,(d+3)%4]){
      const x=i+dirs[e][0],z=y+dirs[e][1],id=state(x,z,e);
      if(!grid.open(i,y,x,z)||p.seen.includes(id))continue;
      const radius=grid.radius(i,y,d,e);
      if(radius===null)continue;
      const path=e===d?turns:[...turns,[i,y,dirs[d],dirs[e],...(radius>75?[radius]:[])]];
      if(path.length>10)continue;
      const cost=travel+shortest(i,y,x,z)+turnPenalty(d,e)+Math.max(0,radius-75)*.66;
      if(cost>old.travel*maxPace*3+3000)continue;
      pending.push({i:x,j:z,d:e,travel:cost,turns:path,seen:[...p.seen,id],
        rank:cost+shortest(x,z,last,v)+final});
    }
  }
  return out;
}
function replay(work,world,spec){
  const steps=work(world,spec);
  for(;;){
    const item=steps.next();
    if(item.done)return item.value;
  }
}
function matchLeg(leg,old){
  const end=(l,i)=>[l.poses.at(i).x,l.poses.at(i).y,direction(l.poses.at(i))];
  return same(end(leg,0),end(old,0))&&same(end(leg,-1),end(old,-1));
}
// Retain the exact time at every stop. A shorter repaired section can slow
// down, but cannot add dwell, exceed any surveyed speed or change phase.
export function preserveBusWindow(leg,ms){
  if(!Number.isFinite(ms)||ms<=0||!(leg?.travel>0)||leg.travel>ms)return null;
  const duration=ms/leg.travel;
  const poses=leg.poses.map((p,i)=>({...p,travel:i===leg.poses.length-1?ms:p.travel*duration}));
  return {...leg,travel:ms,poses};
}
function adjustRoute(source,old,env,{grid,grounds,work,original,limit,measureRetime,trace,extended}){
  const blocked=old.legs.map(l=>busObstruction(compactBusRows(l.poses),grounds));
  if(!blocked.some(Boolean))return {route:old};
  if(!source.corridor||!source.surveyedEnvelope)return {reason:'unreserved',blocked};
  const paths=old.legs.map((l,k)=>blocked[k]?candidates(old,k,grid,limit,extended):
    [{turns:routeTurns(l,source,k),cost:l.travel*maxPace}]);
  if(paths.some(p=>!p.length))return {reason:'no-road',blocked};
  const pairs=paths[0].flatMap(a=>paths[1].map(b=>[a,b]));
  const cost=p=>Math.max(...p.map((q,i)=>q.cost-old.legs[i].travel*maxPace));
  pairs.sort((a,b)=>cost(a)-cost(b)||a[0].cost+a[1].cost-b[0].cost-b[1].cost);
  let fallback=null,examined=0;
  for(const pair of pairs){
    if(++examined>limit*2)break;
    if(fallback&&cost(pair)>100)break;
    const turns=pair.map(p=>p.turns);
    const verified=replay(work,original,{...source,corridor:false,bounds:env,surveyedEnvelope:true,turns});
    if(!verified){trace?.({turns,reason:'operator'});continue}
    if(!verified.legs.every((l,i)=>matchLeg(l,old.legs[i]))){trace?.({turns,reason:'stops'});continue}
    const measured=verified.legs.map((l,k)=>blocked[k]?l:old.legs[k]);
    const hit=measured.map((l,k)=>blocked[k]&&busObstruction(compactBusRows(l.poses),grounds)).find(Boolean);
    if(hit){trace?.({turns,reason:'geometry',hit});continue}
    const legs=measured.map((l,k)=>blocked[k]?preserveBusWindow(l,old.legs[k].travel):l);
    const changes=blocked.flatMap((b,k)=>b?[{service:old.key,index:k,turns:turns[k],
      from:old.stations[k].name,to:old.stations[1-k].name,
      oldM:old.legs[k].length/24,newM:measured[k].length/24,
      oldMs:old.legs[k].travel,measuredMs:measured[k].travel}]:[]);
    if(legs.every(Boolean))return {route:{...old,legs},changes};
    const proposal={reason:'retime',changes,blocked};
    if(measureRetime){
      // This is only a feasibility measurement. Callers must not publish
      // the result as an original-clock route or use it for old riders.
      const phases=measured.map((l,k)=>legs[k]??l);
      proposal.route={...old,legs:phases,cycleMs:18000+phases[0].travel+phases[1].travel};
    }
    // Keep the measured bends together with the exact clock they generated.
    if(!fallback||measureRetime&&proposal.route.cycleMs<fallback.route.cycleMs)fallback=proposal;
  }
  return fallback??{reason:'no-clear-route',blocked};
}
// Only after the full original dispatcher admits the complete duty may
// individual sections be measured or proposed for a shorter turnback.
export async function inspectCorridor(spec,options,{measureRetime=false,limit=6,trace,extended=false}={}){
  const {original,groundAt}=options;
  const initial=dispatchRegionalGroup(spec,original);
  if(initial.unavailable)return initial;
  const grounds=await corridorGrounds(spec,groundAt);
  if(!grounds)return {unavailable:'district',detail:[spec.key]};
  const {routes,work}=initial;
  const context={original,grounds,work,grid:grid(spec,grounds,original),limit,measureRetime,trace};
  const further=extended?{...context,grid:grid(spec,grounds,original,true),limit:Math.max(12,limit),extended:true}:null;
  const sources=spec.runs??[spec];
  function section(i){
    const r=routes[i];
    check(sources[i]?.key===r?.key,'unmatched source');
    const a=adjustRoute(sources[i],r,boundsFor(spec),context);
    return further&&!a.route&&a.reason!=='retime'?adjustRoute(sources[i],r,boundsFor(spec),further):a;
  }
  return {initial,section};
}
export async function rerouteRegionalGroup(spec,options,settings={}){
  const {original}=options,{measureRetime=false}=settings;
  const inspected=await inspectCorridor(spec,options,settings);
  if(inspected.unavailable)return inspected;
  const {initial,section}=inspected;
  const replayed=new Map(),changes=[];
  let changedClock=false;
  for(const [i,r] of initial.routes.entries()){
    const result=section(i);
    if(!result.route)return {unavailable:'clearance',detail:[r.key,result.reason,result.blocked?.find(Boolean)]};
    if(result.reason==='retime')changedClock=true;
    changes.push(...result.changes??[]);
    replayed.set(r.key,result.route);
  }
  const probe=changes.length?dispatchRegionalGroup(spec,original,replayed):initial;
  const checked=await checkRegionalService(spec,options,probe);
  if(!checked.group)return checked;
  const {group,dispatcher}=checked;
  auditBusMotion(group,dispatcher,original);
  const previous=[];
  for(const c of group.calls){
    const name=group.stations[c.from].name;
    const was=initial.dispatcher.nextArrival(original,0,c.service,name);
    const a=initial.dispatcher.at(original,was+1,c.service),b=dispatcher.at(original,c.offset+1,c.service);
    check(a&&b&&a.vehicleId===b.vehicleId&&a.atStop===b.atStop&&a.nextStop===b.nextStop&&
      a.x===b.x&&a.y===b.y&&a.doorX===b.doorX&&a.doorY===b.doorY,'changed stop');
    previous.push([a.route,a.atStop,a.nextStop,was,a.arrivalPhase]);
    if(!changedClock){
      check(was===c.offset&&a.arrivalPhase===b.arrivalPhase,'changed departure');
      check(initial.dispatcher.nextArrival(original,was+9001,c.service,a.atStop)===
        dispatcher.nextArrival(original,c.offset+9001,c.service,b.atStop),'changed period');
    }
  }
  if(changedClock){
    check(measureRetime&&previous.at(-1)[4]<group.period,'forbidden retiming');
    return {unavailable:'clearance',detail:[spec.key,'retime'],candidate:{changes,group,previous}};
  }
  return {group,changes};
}

// Permit a dedicated traffic conflict planner to exclude unsafe junctions
// without changing how the original operator surveys, prices or opens a road.
export function busDiversions(spec,grounds,original){
  const base=grid(spec,grounds,original,true);
  return {
    turns(route,k,allows,limit){
      const checked={...base,radius:(i,j,d,e)=>allows(i,j,d,e)?base.radius(i,j,d,e):null};
      return candidates(route,k,checked,limit,true);
    },
    measure(work,service,turns){
      return replay(work,original,{...service,corridor:false,bounds:boundsFor(spec),surveyedEnvelope:true,turns});
    },
    originalTurns(route,service,k){return routeTurns(route.legs[k],service,k)}
  };
}
