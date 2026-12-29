// Exhaustive offline scene replay with synthetic pedestrians. Resolve the
// published addresses through the same read-only owner view as the game.
// No airline seats, dispatch service, identity store or wages exist here.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {metre as m,national} from '../../../../site/city2d-grid.js';
import {createPoseHost} from '../pose-host.mjs';
import {helicopterSites as sites,airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {airOperatorSite} from '../../../../site/city2d-rebuild-air-airport.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {toFloor,fromFloor,contains} from '../../../../site/city2d-rebuild-block.js';
import {serviceFloor} from '../../../../site/city2d-rebuild-services.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {airStep} from './host.mjs';
import {passengerContext} from './airport-fixture.mjs';
import {fakeClock,clone} from './fixture.mjs';

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function near(a,b){close(gap(a,b),0)}
const edge=(p,[x,y,w,h])=>Math.hypot(Math.max(0,x-p[0],p[0]-x-w),Math.max(0,y-p[1],p[1]-y-h))/m;
const steps=(points,fn)=>points.slice(1).forEach((b,i)=>fn(points[i],b));
function doors(origin){
  return sites.filter(s=>s!==origin&&gap(s.center,origin.center)<=85000)
    .sort((a,b)=>gap(origin.center,a.center)-gap(origin.center,b.center));
}

// Test every site in both directions without inventing a transport route
// or paying for a pooled aircraft. The matching is a test selection only.
function fixtures(){
  const links=new Map(sites.map(s=>[s,doors(s)])),incoming=new Map();
  function pair(origin,seen){
    for(const end of links.get(origin)){
      if(seen.has(end))continue;
      seen.add(end);
      if(!incoming.has(end)||pair(incoming.get(end),seen)){
        incoming.set(end,origin);return true;
      }
    }
    return false;
  }
  const rows=[...sites].sort((a,b)=>links.get(a).length-links.get(b).length);
  for(const s of rows)assert.ok(pair(s,new Set()),s.id);
  const examples=new Map([...incoming].map(([to,from])=>[from,to]));
  assert.equal(examples.size,sites.length);
  return {examples,links};
}
function noSolids(solids,points){
  steps(points,(a,b)=>{
    const blocked=solids.find(r=>clip(r,a,b,8));
    assert.equal(blocked,undefined,JSON.stringify({a,b,blocked}));
  });
}

// Recompute the permitted route from the lot exterior, the service-room
// walls, the actual lift cabin and a pedestrian radius on the roof.
function inspectBuilding(site,lot,block,street,stats){
  const {spec}=lot,clinic=spec.type==='hospital-outpatient-and-ward';
  assert.equal(lot.district,site.district);
  assert.ok(!lot.source&&lot.id.startsWith('xlb-')&&spec.kind==='service');
  assert.ok(clinic?spec.use==='healthcare':spec.use==='civic'&&spec.type==='culture');
  assert.equal(clinic,!!site.reserve);
  assert.deepEqual(site.point,lot.point);
  assert.deepEqual(site.threshold,lot.threshold);
  const other=block.lots.filter(b=>b.id!==lot.id).map(b=>b.rect);
  const parking=block.lots.flatMap(b=>b.bays),roads=block.roads;
  const pavements=[...block.walks,lot.approach];
  const obstacles=[...other,...parking,...roads,...(block.stations??[]).map(q=>q.rect)];
  const nearest=rs=>Math.min(...rs.map(r=>edge(site.point,r)));
  stats.minRoadM=Math.min(stats.minRoadM,nearest(roads));
  stats.minParkingM=Math.min(stats.minParkingM,nearest(parking));
  // Even the most distant 1.5 m entry gesture must stay off the carriageway.
  assert.ok(nearest([...roads,...parking])>1.5+8/m);
  assert.ok(pavements.some(r=>contains(r,...lot.sidewalk,8)));
  noSolids(obstacles,[lot.sidewalk,lot.point,lot.threshold]);
  for(const [a,b] of [[lot.corner,lot.point],[lot.point,lot.corner]]){
    const route=street.walk(a,b,{limit:600});
    assert.ok(route?.points.length,site.id+' no public walk');
    near(route.points[0],a);near(route.points.at(-1),b);
    steps(route.points,(x,y)=>assert.ok(street.clear(x,y,8)));
    noSolids(obstacles,route.points);
    stats.maxCornerM=Math.max(stats.maxCornerM,route.distanceM);
  }
  const [u,v]=toFloor(lot,site.cabin);
  for(let i=1;i<=spec.levels;i++){
    const plan=serviceFloor(spec,i);
    const lift=plan.fixtures.find(q=>q.kind==='lift');
    const [x,y,w,h]=lift.rect;
    assert.ok(w>16&&h>16);
    close(u,x+w/2);close(v,y+h/2);
    if(i===1){
      const path=site.approach.slice(1).map(p=>toFloor(lot,p));
      near(path[1],plan.entry);near(path.at(-1),[x+w/2,y+h+16]);
      // Include the threshold and the step inside the moving cabin.
      noSolids([...plan.walls,...plan.rooms.map(r=>r.rect),...plan.fixtures.filter(q=>q!==lift).map(q=>q.rect)],
        [...path,[u,v]]);
    }
    stats.verifiedFloors++;
  }
  const a=toFloor(lot,site.center),p=toFloor(lot,site.holding);
  close(a[1],spec.depth/2);
  near(fromFloor(lot,[u,p[1]]),site.holding);
  assert.ok(contains(lot.rect,...site.center,9*m));
  const safeWalk=[site.cabin,...site.ramp];
  steps(safeWalk,(a,b)=>assert.ok([a,b].every(q=>gap(q,site.center)>9+8/m)));
  for(const q of [...safeWalk,...site.boarding])assert.ok(contains(lot.rect,...q,8));
  // The cabin-to-hold route is perpendicular to the public boarding
  // line. Neither the waiting area nor the latter approaches the rescue axis.
  const publicRoute=[...safeWalk,...site.boarding,site.center];
  if(clinic){
    assert.ok(contains(lot.rect,...site.reserve,9*m));
    const [x,y]=toFloor(lot,site.reserve);
    close(y,a[1]);
    for(const q of publicRoute)assert.ok(x-toFloor(lot,q)[0]>9*m+8);
    assert.ok(gap(site.reserve,site.center)>20);
    stats.medical++;
  }
  stats.faces[site.facing]++;
}

async function inspectFlight(site,end,eligible,stats){
  const ctx=await passengerContext(site),{view,pin,original,scope}=ctx;
  const d=await view.district(site.district,pin),lot=d.locate(site.door);
  inspectBuilding(site,lot,d.at(...site.point),streetGround(d,original),stats);
  const host=createPoseHost({pin,view,initial:lot,original,clock:()=>ctx.clock});
  const advance=ms=>{ctx.nowMs+=ms;ctx.clock=fakeClock(ctx.nowMs);ctx.tick++};
  ctx.ground=host.read(scope);
  async function sidewalk(target){
    advance(2000);
    const result=await host.move(scope,{action:'move',pin,seq:ctx.ground.seq,points:[target.sidewalk]});
    assert.ok(result.ok,result.reason);
    ctx.ground=result.pose;
    near(ctx.ground.point,target.sidewalk);
  }
  await sidewalk(lot);
  assert.equal(ctx.ground.scene,'street');
  assert.equal(airOperatorSite(null,ctx.ground),null);
  const fail=()=>{stats.marketCalls++;throw Error('unexpected sale')};
  ctx.tickets={quote:fail,authorize:fail};
  ctx.airServices={confirm:fail,reserve:fail,reserveDuty:fail};
  let q=null;
  const issued=(id,fields={})=>({id,seq:ctx.record?.seq??0,...fields});
  async function deny(intent,delta={}){
    const step=await airStep({...ctx,body:intent,...delta});
    assert.equal(step.ok,false,intent.id+' unexpectedly allowed');
    assert.strictEqual(step.state,ctx.record);assert.equal(step.land,undefined);
    stats.denied++;
  }
  async function use(id=null,match=()=>true){
    const prior=q?.pose;
    let body=null;
    if(id){
      const action=q.actions.find(a=>a.id===id&&match(a.fields));
      assert.ok(action,id+' at '+q.pose?.stage+' '+q.actions.map(a=>a.id));
      body=issued(id,action.fields);
    }
    const step=await airStep({...ctx,body});
    assert.ok(step.ok,step.reason??id);
    q=step.reply;
    if(body){
      ctx.record=clone(step.state);
      if(prior&&q.pose){
        near(prior.point,q.pose.point);close(prior.elevationM,q.pose.elevationM);
      }
    }
    assert.equal(step.dutyResult,undefined);assert.equal(step.jobChange,undefined);
    assert.ok(!q.quote&&!q.receipt&&!q.checkin);
    return step;
  }
  async function complete(id){
    await use(id);
    if(q.pose?.remainingMs){
      advance(q.pose.remainingMs);
      await use();
    }
  }
  const enter=issued('enter',{siteId:site.id});
  for(const road of d.at(...site.point).roads){
    const p=[road[0]+road[2]/2,road[1]+road[3]/2];
    await deny(enter,{ground:{...ctx.ground,point:p}});
  }
  for(const branch of [1,2]){
    await deny(enter,{rights:{...ctx.rights,branch,assigned:true}});
    await deny({...enter,model:branch});
  }
  await deny(enter,{rights:{...ctx.rights,vehicle:true}});
  await deny(enter,{journeyBusy:true});
  await deny(enter,{ground:{...ctx.ground,scene:'indoor'}});
  await deny(issued('lift'));
  if(site.reserve)await deny(enter,{ground:{...ctx.ground,point:site.reserve}});
  await use();
  assert.deepEqual(q.actions.map(a=>a.id),['enter']);
  await use('enter');
  near(q.pose.point,lot.sidewalk);
  assert.equal(q.pose.phase,'door');
  const accessMs=q.pose.remainingMs;
  advance(accessMs-1);
  await deny(issued('lesson'));
  advance(1);await use();
  near(q.pose.point,site.holding);
  assert.equal(q.pose.stage,'desk');
  const checks=['yield','inspect','board','secure','start','lift'];
  await use('lesson');await deny(issued('unsafe'));
  for(const id of [...checks,'hover','left','forward','align','land','stop','alight','finish'])await complete(id);
  assert.equal(q.training.lessons,1);stats.lessons++;
  const offered=q.actions.filter(a=>a.id==='practice').map(a=>a.fields.siteId);
  assert.deepEqual(offered,eligible.map(s=>s.id));
  stats.verifiedConnections+=offered.length;
  await use('practice',fields=>fields.siteId===end.id);
  for(const id of [...checks,'depart'])await complete(id);
  if(q.actions.some(a=>a.id==='course'))await complete('course');
  await use('fast');
  const remaining=q.pose.remainingMs,half=Math.floor(remaining/2);
  advance(half);await use();
  assert.ok(q.pose.speedMps>0&&q.pose.aboard);
  const snapshot=clone(q.pose);
  ctx.record=clone(ctx.record);await use();
  assert.deepEqual(q.pose,snapshot);
  near(host.read(scope).point,lot.sidewalk);
  await deny(issued('ack'));
  advance(remaining-half);await use();
  near(q.pose.point,end.center);
  for(const id of ['approach','land','stop','alight','finish','exit'])await complete(id);
  const step=await use('ack');
  assert.equal(step.state.trip,null);assert.equal(q.training.journeys,1);
  near(step.land,end.point);
  const landing=await host.handoff(scope,ctx.ground.seq,step.land);
  assert.ok(landing.ok,landing.reason);
  assert.equal(landing.pose.district,end.district);
  ctx.ground=landing.pose;near(ctx.ground.point,end.point);
  await sidewalk(await view.locate(end.door,pin));
  stats.handoffs++;
  stats.longestKm=Math.max(stats.longestKm,gap(site.center,end.center)/1000);
}

export async function auditHelicopters(){
  assert.ok(national&&m===24&&sites.length===296,'CITY_NATIONAL=1 on the 296-district candidate required');
  const stats={pin:airPin,faces:{N:0,E:0,S:0,W:0},verifiedFloors:0,verifiedConnections:0,
    medical:0,minRoadM:Infinity,minParkingM:Infinity,maxCornerM:0,lessons:0,handoffs:0,
    longestKm:0,denied:0,marketCalls:0};
  const {examples,links}=fixtures();
  for(const s of sites){
    try{await inspectFlight(s,examples.get(s),links.get(s),stats)}
    catch(error){throw new Error(s.id+' to '+examples.get(s).id,{cause:error})}
  }
  for(const key of ['maxCornerM','minRoadM','minParkingM','longestKm']){
    assert.ok(Number.isFinite(stats[key])&&stats[key]>0);
    stats[key]=Number(stats[key].toFixed(3));
  }
  assert.equal(stats.marketCalls,0);
  return stats;
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await auditHelicopters(),null,2));
}
