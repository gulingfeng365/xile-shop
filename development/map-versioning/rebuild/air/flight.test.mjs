import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {rotorAnchor,rotorMotion,rotorAt,parkedRotor,touchedDown,stillRotor,validAnchor,rotorOperation} from '../../../../site/city2d-rebuild-air-flight.js';
import {airGap,padRadiusM,rotorcraft} from '../../../../site/city2d-rebuild-air-geometry.js';
import {speedAt,speedProfile,motionDuration,motionSeconds} from '../../../../site/city2d-rebuild-air-kinematics.js';
import {wrapHeading,offsetM,padDriftM,rayMetres,padBelow,flightClear,crossTrackM,terrainCell,
  reachableSites,rotorPlan,terrainEnvelope} from '../../../../site/city2d-rebuild-air-space.js';
import {helicopterSites as sites} from '../../../../site/city2d-rebuild-air-sites.js';

const json=o=>JSON.parse(JSON.stringify(o));
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const start=sites[0],target=reachableSites(start.id)[0].site;
const route=rotorPlan(start.id,target.id),local=rotorPlan(start.id,start.id);

function fly(plan,p,command){
  const motion=rotorMotion(plan,p,command);
  assert.ok(motion,'unavailable '+command+' at '+p.point+' '+p.elevationM);
  return rotorAt(motion,motion.durationMs);
}
function same(p,q){
  near(airGap(p.point,q.point),0);
  near(p.elevationM,q.elevationM);
  near(wrapHeading(p.heading-q.heading),0);
  near(p.verticalMps,q.verticalMps);near(p.speedMps,q.speedMps);near(p.yawRps,q.yawRps);
}
function safe(plan,p){
  assert.ok(validAnchor(plan,p));
  if(p.elevationM<plan.levelM-1e-7){
    const pad=padBelow(plan,p.point);
    assert.ok(pad&&airGap(pad.center,p.point)+rotorcraft.tailM<padRadiusM);
    assert.ok(p.elevationM>=pad.topM-1e-7);
    if(pad.reserve)assert.ok(airGap(pad.reserve,p.point)>padRadiusM+rotorcraft.tailM);
  }else{
    assert.ok(crossTrackM(plan,p.point)<plan.radiusM+1e-6);
    assert.ok(p.elevationM>=terrainCell(p.point)+199.99999);
  }
}

test('terrain quantisation only rounds up, maximum includes a ridge between samples',()=>{
  const terrain=JSON.parse(readFileSync(new URL('../../../../design/world/terrain.json',import.meta.url)));
  for(const {x,y,elevationM} of terrain){
    const ceiling=terrainCell([x*24000,y*24000]);
    assert.ok(ceiling>=elevationM&&ceiling<elevationM+16);
  }
  const ridge=terrain.reduce((a,b)=>a.elevationM>b.elevationM?a:b);
  const a=[(ridge.x-8)*24000,ridge.y*24000],b=[(ridge.x+8)*24000,a[1]];
  const top=terrainEnvelope(a,b,0);
  assert.ok(top>=ridge.elevationM&&top>Math.max(terrainCell(a),terrainCell(b)));
  assert.throws(()=>terrainEnvelope([-1,22],b,0));
  assert.throws(()=>terrainEnvelope(a,b,-1));
});

test('short, long and nonzero entry/exit velocities integrate exactly across the entire leg',()=>{
  for(const [d,v0,limit,accel,brake,v1] of [[1,0,20,.5,.7,0],[340,6,21,2,3,12],[45000,40,200,2,1,36],[9,6,6,2,2,0]]){
    const f=speedProfile(d,v0,limit,accel,brake,v1);
    near(speedAt(f,0).distance,0);near(speedAt(f,0).speed,v0);
    near(speedAt(f,f.duration).speed,v1);near(speedAt(f,f.duration).distance,d);
    const sections=[0,f.up,f.duration-f.down,f.duration].map(t=>[t,speedAt(f,t)]);
    for(let i=1;i<sections.length;i++){
      const [lo,a]=sections[i-1],[hi,b]=sections[i];
      near(b.distance-a.distance,(hi-lo)*(a.speed+b.speed)/2);
      assert.ok(b.speed<=limit+1e-8);
    }
  }
  assert.throws(()=>speedProfile(2,30,50,1,1));
  assert.throws(()=>speedProfile(NaN,0,1,1,1));
});

test('all 296 training sites support lift, hover, yaw, fine translation and precision touchdown',()=>{
  for(const site of sites){
    const plan=rotorPlan(site.id,site.id),start=parkedRotor(site);
    assert.equal(touchedDown(plan,start),site);
    let p=start;
    for(const cmd of ['left','forward','navigate','depart','land','hover'])assert.equal(rotorMotion(plan,p,cmd),null);
    for(const cmd of ['lift','hover','rise','left','forward','lower','align','land']){
      p=fly(plan,p,cmd);safe(plan,p);
      if(cmd==='forward'){
        near(airGap(p.point,site.center),.45);
        assert.equal(rotorMotion(plan,p,'land'),null);
        assert.equal(rotorMotion(plan,p,'fast'),null);
      }
    }
    same(p,start);assert.equal(touchedDown(plan,p),site);
  }
  const p=fly(local,parkedRotor(start),'lift');
  let drifting=p;
  for(let j=0;j<4;j++)drifting=fly(local,drifting,'back');
  assert.ok(airGap(drifting.point,start.center)<=padDriftM);
  assert.equal(rotorMotion(local,drifting,'back'),null);
  assert.equal(rotorMotion(local,drifting,'land'),null);
  assert.equal(rotorMotion(local,{...p,point:[0,0]},'align'),null);
  assert.equal(rotorMotion(local,{...p,elevationM:NaN},'hover'),null);
  assert.equal(rotorMotion(local,{...p,speedMps:200},'hover'),null);
  assert.equal(rotorMotion(local,p,'jump'),null);
});

test('all eligible directed pairs fly along the verified corridor, finish over the destination and can touch down',()=>{
  let pairs=0;
  const visited=new Set([start]);
  for(const site of visited){
    const exits=reachableSites(site.id);
    assert.ok(exits.length>=4);
    for(const {site:end,distanceM} of exits){
      visited.add(end);pairs++;
      const plan=rotorPlan(site.id,end.id),a=fly(plan,parkedRotor(site),'lift');
      near(plan.lengthM,distanceM);
      assert.equal(plan.levelM,rotorPlan(end.id,site.id).levelM);
      const op=rotorMotion(plan,a,'navigate');
      assert.ok(op.durationMs>motionDuration(distanceM/(235/3.6)));
      assert.ok(op.durationMs>0&&op.durationMs<1800000);
      near(op.distanceM,distanceM);
      for(const leg of op.legs){
        const ms=motionDuration((leg.at+leg.profile.duration/2));
        safe(plan,rotorAt(op,ms));
        for(const endpoint of [leg.a,leg.b])safe(plan,endpoint);
      }
      const over=rotorAt(op,op.durationMs);
      assert.equal(padBelow(plan,over.point),end);
      near(over.elevationM,end.topM+6);
      const ground=fly(plan,over,'land');
      assert.equal(touchedDown(plan,ground),end);
      same(ground,parkedRotor(end));
    }
  }
  assert.equal(visited.size,296);assert.equal(pairs,5292);
  assert.equal(rotorPlan(start.door,start.id),null);
  assert.equal(rotorPlan(start.id,sites.find(q=>airGap(q.center,start.center)>85000).id),null);
});

test('disconnect checkpoints, time jumps and control takeovers preserve position, heading and velocity',()=>{
  let p=parkedRotor(start);
  for(const command of ['lift','left','forward','navigate','land']){
    const op=rotorMotion(route,p,command);
    assert.ok(op);
    const saved=json(rotorOperation(op,307));
    const recovered=rotorMotion(route,saved.origin,saved.command);
    assert.deepEqual(recovered,op);
    for(let n=0;n<59;n++){
      const t=Math.floor((n+.01)/59*op.durationMs);
      const a=rotorAt(op,t);
      same(a,rotorAt(recovered,307+t-saved.at));safe(route,a);
      if(stillRotor(a))continue;
      const hold=rotorMotion(route,json(rotorAnchor(a)),'hover');
      assert.ok(hold);
      same(a,rotorAt(hold,0));
      const b=rotorAt(hold,hold.durationMs);
      assert.ok(stillRotor(b));safe(route,b);
      const stuck=rotorAt(hold,hold.durationMs+1e8);same(b,stuck);
      if(!touchedDown(route,b)){
        const toHome=padBelow(route,b.point)===start&&rotorMotion(route,b,'land')?b:fly(route,b,'return');
        assert.equal(padBelow(route,toHome.point),start);
      }
    }
    p=rotorAt(op,op.durationMs);
    assert.equal(p.complete,true);
    same(p,rotorAt(op,86400000));
    assert.throws(()=>rotorAt(op,-1));assert.throws(()=>rotorAt(op,NaN));
  }
  assert.equal(touchedDown(route,p),target);
});

test('manual route, off-axis safety boundary and rejoin without moving the actor through the roof',()=>{
  let p=parkedRotor(start);
  for(const cmd of ['lift','depart','course','fast','approach','land'])p=fly(route,p,cmd);
  assert.equal(touchedDown(route,p),target);
  p=fly(route,fly(route,parkedRotor(start),'lift'),'depart');
  for(let i=0;i<32;i++){
    const h=i*Math.PI/16,d=rayMetres(route,p.point,h);
    assert.ok(flightClear(route,offsetM(p.point,h,d),p.elevationM));
    assert.equal(flightClear(route,offsetM(p.point,h,d+.1),p.elevationM),false);
  }
  p=fly(route,p,'slow');
  const stop=rotorMotion(route,p,'lower');
  assert.equal(stop,null);
  const {durationMs}=rotorMotion(route,p,'return');
  assert.ok(motionSeconds(durationMs)>10);
  p=fly(route,p,'return');p=fly(route,p,'land');
  assert.equal(touchedDown(route,p),start);
});

test('seeded interruptions never hop between pads or cross the climb envelope',()=>{
  const controls=['hover','left','right','rise','lower','forward','back','depart',
    'align','course','fast','slow','approach','navigate','return','land'];
  let seed=7453;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  let movements=0,interrupts=0;
  for(let i=0;i<64;i++){
    const source=sites[Math.floor(random()*sites.length)],peers=reachableSites(source.id);
    const target=peers[Math.floor(random()*peers.length)].site;
    const plan=rotorPlan(source.id,target.id);
    let p=parkedRotor(source);
    for(let j=0;j<180;j++){
      const control=touchedDown(plan,p)?'lift':controls[Math.floor(random()*controls.length)];
      const op=rotorMotion(plan,p,control);
      if(!op)continue;
      movements++;
      same(p,rotorAt(op,0));
      const cut=random()<.4;
      const t=cut?Math.floor(op.durationMs*random()):op.durationMs;
      const q=rotorAt(op,t);
      safe(plan,q);
      assert.ok(airGap(q.point,p.point)<=motionSeconds(t)*(235/3.6)+1e-5);
      if(cut)interrupts++;
      p=json(q);
    }
  }
  assert.ok(movements>5000&&interrupts>1000);
});
