import test from 'node:test';import assert from 'node:assert/strict';
import {nativeProjection} from '../site/city2d-rebuild-native.js';import {expand} from '../site/city2d-roam.js';import {region,simulate} from '../site/city2d-region.js';import {streetX,streetY} from '../site/city2d-rebuild-block.js';import {streetGround} from '../site/city2d-rebuild-ground.js';import {openDistrict} from '../site/city2d-rebuild-district.js';import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';import {streetRow} from '../site/city2d-grid.js';import {flows,replayRoadLevel,roadVehicleFootprint,junctionTraffic,createRoadClearance,ordinaryApproachGuard,stationaryRoadOverlap,roadVehicleContact} from '../site/city2d-traffic.js';import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';import {crossing,instruction} from '../site/city2d-junction.js';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes&&createHash('sha256').update(bytes).digest('hex')!=='8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4')throw Error('wrong map fixture');
const {createAmbientMotion,parkTurnStep}=await import('../site/city2d-ambient-motion.js');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),a=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):null,s=a?streetGround(a,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=s.lookup(i,j);cache.set(k,q.changed?measuredTile(s,a,i,j):q.tile)}return cache.get(k)}});
const fp=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),route:v.route,kind:v.bus?'bus':'car'}),resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
export function replay(i=9404,j=11559,limit=80000){
 const tiles=[];for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const nodes=tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n),move=createAmbientMotion(),q=junctionTraffic(),clear=createRoadClearance();
 const x=streetX(i),y=streetY(j),cam={left:x-1050,right:x+1050,top:y-850,bottom:y+850},vis=v=>v.x>=cam.left-120&&v.x<=cam.right+120&&v.y>=cam.top-120&&v.y<=cam.bottom+120;
 const fx=streetX(9405),fy=streetY(11560),prior=new Map(),seen=new Map(),stats={compare:0,contacts:0,jumps:0,reverse:0,vanishInside:0,longStop:0,firstContact:null},turnIds=new Set(),northIds=new Set(),upTurnIds=new Set(),upNorthIds=new Set(),waits=new Map(),trace=createHash('sha256');
 for(let t=0;t<=limit;t+=100){
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}])),out=move(clear(q(tiles.flatMap(q=>flows(q,t,null,null,world)),rules,t,world,vis),[],t,fp,null,world),t,{world,viewport:cam,footprint:fp,solid:[],canAdvance:ordinaryApproachGuard(rules),resumeGround,isVisible:vis});
  trace.update(JSON.stringify(out)+'\n');
  const list=out.filter(v=>v.route&&vis(v)),ids=new Set(list.map(v=>v.route)),bs=list.map(fp);
  for(const [key,p] of prior)if(p.t===t-100&&!ids.has(key)&&Math.abs(p.v.x-x)<900&&Math.abs(p.v.y-y)<700)stats.vanishInside++;
  for(let n=0;n<list.length;n++){
   const v=list[n],p=prior.get(v.route),b=bs[n];if(p&&p.t===t-100){stats.compare++;const dx=v.x-p.v.x,dy=v.y-p.v.y,dist=Math.hypot(dx,dy);if(dist>50)stats.jumps++;if(dx*Math.cos(v.angle)+dy*Math.sin(v.angle)<-1)stats.reverse++;
    if(dist<.01&&v.brake){const start=waits.get(v.route)??t;waits.set(v.route,start);if(t-start===20000)stats.longStop++}else waits.delete(v.route);}
   for(let k=n+1;k<list.length;k++)if(b.level===bs[k].level&&stationaryRoadOverlap(b,bs[k])){stats.contacts++;stats.firstContact??={t,a:v.route,b:list[k].route}}
   if(v.parkTurn?.measured&&v.parkTurn.x===fx&&v.parkTurn.y===fy&&v.axis===1&&v.d===1&&v.y>fy+150)turnIds.add(v.route);
   if(v.parkTurn?.measured&&v.parkTurn.x===fx&&v.parkTurn.y===fy-720&&v.axis===1&&v.d===1&&v.y>fy-570)upTurnIds.add(v.route);
   if(v.axis===1&&v.d===-1&&Math.abs(v.x-fx-36)<4&&v.y<fy-120&&v.y>fy-250)northIds.add(v.route);
   if(v.axis===1&&v.d===-1&&Math.abs(v.x-fx-36)<4&&v.y<fy-840&&v.y>fy-970)upNorthIds.add(v.route);
   if(['h11560/9402/1','v9405/11563/-1','h11559/9403/1','h11559/9397/1','v9405/11567/-1','h11551/9402/-1','h11551/9404/-1','v9399/11553/-1','v9399/11555/-1'].includes(v.route)){const z=seen.get(v.route)??{first:t,frames:0};z.frames++;z.last=t;z.lastPos=[v.x-fx,v.y-fy,v.angle];if(v.parkTurn?.measured&&v.axis===1&&v.d===1&&v.y>fy+150)z.turnDone??=t;if(v.d===-1&&v.y<fy-120)z.northDone??=t;if(v.parkTurn?.measured&&v.parkTurn.y===fy-720&&v.axis===1&&v.d===1&&v.y>fy-570)z.upTurnDone??=t;if(v.axis===1&&v.d===-1&&v.y<fy-840)z.upNorthDone??=t;if(v.axis===1&&v.d===-1&&v.y<streetY(11551)-300&&Math.abs(v.x-streetX(9399)-36)<4)z.westNorthDone??=t;seen.set(v.route,z)}
   prior.set(v.route,{v,t});
  }
 }
 return {i,j,limit,stats,trace:trace.digest('hex'),turnIds:[...turnIds],northIds:[...northIds],upTurnIds:[...upTurnIds],upNorthIds:[...upNorthIds],seen:Object.fromEntries(seen)};
}

test('actual preexisting west-to-south long-turn body is blocked by the opposite legal long road body, not a missing pavement',{skip:!bytes},()=>{
 const x=streetX(9405),y=streetY(11560),tile=world.at(x,y);
 assert.equal(s.lookup(9405,11560).changed,true);
 const arms=tile.rebuild.segments.filter(row=>row.points.some(p=>p[0]===x&&p[1]===y));
 assert.equal(arms.length,3);assert.ok(arms.every(row=>row.restrictions.length===0));
 assert.ok(arms.some(row=>row.points[0][0]<x&&row.points.at(-1)[0]===x&&row.turns.some(v=>v.turn==='right'&&v.direction==='forward')));
 // These two body positions and their shapes were actually reproduced
 // from the original official ordinary traffic pipeline at this signed
 // T, not generated as formal vehicles or synthetic road positions.
 const car={x:7900561.300768909,y:8323703.0594274895,angle:.8223437499890175,shape:'v-cool',route:'h11560/9402/1',axis:0,d:1};
 const mixer={x:7900656,y:8323807.765625,angle:-Math.PI/2,shape:'v-mixer',route:'v9405/11563/-1',axis:1,d:-1};
 const turn={axis:0,d:1,x,y,radius:84,measured:true},next={...car,...parkTurnStep(turn,car,.1)};
 assert.ok(resumeGround(car,next,fp(car)));
 assert.equal(roadVehicleContact([fp(mixer)],fp(car),fp(next)).route,mixer.route);
});
test('actual 80s measured T opposing long-turn blockade clears in both directions with the same original ids, not deletion',{skip:!bytes},t=>{
 const r=replay();
 assert.ok(r.turnIds.length>=12&&r.northIds.length>=6);
 assert.ok(r.upTurnIds.length>=5&&r.upNorthIds.length>=3);
 const a=r.seen['h11560/9402/1'],b=r.seen['v9405/11563/-1'],c=r.seen['h11559/9403/1'];
 assert.ok(a.turnDone<=20000&&b.northDone<=25000&&c.upTurnDone<=12000&&c.turnDone<=25000);
 assert.equal(r.stats.contacts,0);assert.equal(r.stats.jumps,0);assert.equal(r.stats.reverse,0);assert.equal(r.stats.vanishInside,0);
 assert.ok(r.stats.longStop<20);assert.ok(r.stats.compare>20000);
 // R1045 replays the same signed upper T: the full coach body cannot clear
 // when its shorter predecessor still occupies the receiving lane. The
 // coach and the intervening opposite car must both finish as themselves.
 const coach=r.seen['h11559/9397/1'],opposite=r.seen['v9405/11567/-1'];
 assert.ok(coach.upTurnDone<=60000&&coach.turnDone<=80000&&opposite.upNorthDone<=45000);
 assert.ok(r.stats.longStop<=2&&r.upTurnIds.length>=8&&r.upNorthIds.length>=9);
 t.diagnostic(JSON.stringify({original:{turns:2,north:1,upTurns:4,upNorth:2,longStop:33},r1045:{turns:14,north:7,upTurns:6,upNorth:4,longStop:16},candidate:r}));
});
for(const [i,j,compare] of [[9411,11564,8157],[9419,11564,8335],[9399,11550,7343]])test('adjacent actual signed ordinary route keeps prior movement/no collision '+i+'/'+j,{skip:!bytes},t=>{
 const r=replay(i,j,40000);
 assert.equal(r.stats.compare,compare);assert.equal(r.stats.contacts,0);assert.equal(r.stats.jumps,0);assert.equal(r.stats.reverse,0);assert.equal(r.stats.vanishInside,0);assert.equal(r.stats.longStop,0);
 if(i===9419)assert.equal(r.trace,'fa4c6c56ddf83c2639aa4816b3f363634e9253bed090e02af111b5d48b31b275','unaffected signed route retains every original field at every frame');
 t.diagnostic(JSON.stringify({i,j,compare,trace:r.trace}));
});

// Third previous adjacent control actually has the same receiving-lane
// conflict, at a different signed T and in the opposite turning direction.
// Keep the zero-contact, zero-vanish 40s checks above and prove both long
// bodies clear in the full 80s replay rather than enforcing stale timing.
test('actual signed west-to-north T clears its own blocked receiving lane before a subsequent long coach enters',{skip:!bytes},t=>{
 const r=replay(9399,11550,80000),x=streetX(9399),y=streetY(11551),tile=world.at(x,y);
 assert.equal(s.lookup(9399,11551).changed,true);
 const arms=tile.rebuild.segments.filter(row=>row.points.some(p=>p[0]===x&&p[1]===y));
 assert.equal(arms.length,3);assert.ok(arms.every(row=>row.restrictions.length===0));
 assert.equal(r.seen['h11551/9402/-1'].westNorthDone,18000);
 assert.equal(r.seen['v9399/11553/-1'].westNorthDone,13500);
 assert.equal(r.seen['v9399/11555/-1'].westNorthDone,36800);
 assert.ok(r.seen['h11551/9404/-1'].westNorthDone<=60000);
 assert.equal(r.stats.contacts,0);assert.equal(r.stats.jumps,0);assert.equal(r.stats.reverse,0);assert.equal(r.stats.vanishInside,0);assert.ok(r.stats.longStop<=5);
 t.diagnostic(JSON.stringify({r1045:{compare:20194,longStop:15,coachDone:null},candidate:r}));
});
