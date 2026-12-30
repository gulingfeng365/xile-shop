import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {flows,replayRoadLevel,roadVehicleFootprint,junctionTraffic,createRoadClearance,ordinaryApproachGuard,roadVehicleContact,createRoadContactEpisodes} from '../site/city2d-traffic.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes)assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):null,ground=area?streetGround(area,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}});
const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=host.indexOf('function portalRoadPeers('),stop=host.indexOf('function stopOnVehicleContact(',start);
assert.ok(start>=0&&stop>start,'exercise exact current host implementation');
const source=host.slice(start,stop),peerProject=Function('rail','express','arterialHalf',source+';return portalRoadPeers')(rail,express,arterialHalf);
const fp=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),kind:v.bus?'bus':'car',route:v.route,
 ordinary:!v.bus&&!v.special&&!v.npcOwned&&!isSpecialStreetShape(v.shape??v.style),parked:!!(v.parked||v.selfParked),selfParked:!!v.selfParked});
const driver=(x,y,angle)=>fp({x,y,angle,style:'sedan'});
function contact(from,to,roads,{walkers=[],registration=null,episodes=createRoadContactEpisodes()}={}){
 const old=(x,y,angle)=>driver(x,y,angle);
 const args=['rail','express','arterialHalf','world','world63OwnerPlay','roadBodies','roadWalkers','driverBody','x','y','bodyYaw','drivingRegistered','hijackedCar','isSpecialStreetShape','drivenStreetStyle','roadContactEpisodes','roadVehicleContact'];
 const f=Function(...args,source+';return carContactAt')(rail,express,arterialHalf,world,true,roads,walkers,old,from.x,from.y,Math.atan2(from.s,from.c),registration,null,isSpecialStreetShape,()=> 'sedan',episodes,roadVehicleContact);
 return f(to.x,to.y,Math.atan2(to.s,to.c));
}
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
function actual(i,t,route){
 const tile=world.at(streetX(i),streetY(11583));
 assert.equal(tile.avenue.road,'文昌快速路');assert.ok(tile.network.tunnel&&tile.network.spine&&!tile.rebuild);
 const actors=flows(tile,t,null,null,world);
 const wanted=actors.find(v=>v.route===route);assert.ok(wanted,'actual original civil vehicle route');
 const move=createAmbientMotion(),rules=new Map(),viewport={left:tile.x-1000,right:tile.x+1200,top:tile.y-1000,bottom:tile.y+1500};
 const out=move(createRoadClearance()(junctionTraffic()(actors,rules,t,world,()=>true),[],t,fp,null,world),t,{world,footprint:fp,viewport,isVisible:()=>true,canAdvance:ordinaryApproachGuard(rules),resumeGround});
 const v=out.find(q=>q.route===route);
 assert.ok(v,'original complete cold replay actually accepts this body');assert.equal(v.x,wanted.x);assert.equal(v.y,wanted.y);
 const body=fp(v);assert.ok(body.ordinary&&body.kind==='car');
 return {tile,v,body};
}
function legal(from,to){
 const model=[to.halfLength,to.halfWidth],h= Math.atan2(to.s,to.c);
 assert.ok(Math.hypot(to.x-from.x,to.y-from.y)<=4+.000001,'actual host movement substep');
 const pass=(x,y,a)=>clearDriveHull(world,model,x,y,a);
 assert.ok(pass(from.x,from.y,h)&&pass(to.x,to.y,h));
 assert.ok(sweptDriveGround({x:from.x,y:from.y,heading:h},{x:to.x,y:to.y,heading:h},pass),'complete original physical road sweep');
}
const same=[
 [9405,320,'v9405/11583/1'],[9405,9240,'v9405/11585/-1'],
 [9429,320,'v9429/11583/1'],[9429,1240,'v9429/11583/-1'],
 [9456,20320,'v9456/11578/1'],[9456,0,'v9456/11582/-1']
];
for(const [i,ms,route] of same)test('actual lower same-lane portal does not let the civilian driver pass through '+route,{skip:!bytes},()=>{
 const {v,body}=actual(i,ms,route),d=v.d,h=d*Math.PI/2,L=driver(v.x,v.y,h).halfLength+body.halfLength;
 const from=driver(v.x,v.y-d*(L+1),h),to=driver(v.x,v.y-d*(L-3),h);
 legal(from,to);assert.notEqual(to.level,body.level);
 assert.equal(roadVehicleContact([body],from,to),null,'R1049 centre-only incorrect');
 const full=roadVehicleContact([{...body,level:to.level}],from,to);assert.ok(full&&full.route===route,'actual projected body contact');
 const before=JSON.stringify(body),hit=contact(from,to,[body]);assert.equal(hit?.route,route);assert.equal(JSON.stringify(body),before);
 const far=driver(from.x,from.y-d*10,h);assert.equal(contact(far,driver(far.x,far.y+d*4,h),[body]),null,'no false contact when short of bumper');
 assert.equal(contact(from,to,[{...body,ordinary:false}]),null,'nonordinary bodies keep original semantics');
 assert.equal(contact(from,to,[body],{registration:'combat:isolated-excluded'}),null,'noncivil driver unchanged');
 const episodes=createRoadContactEpisodes();assert.equal(episodes.enter(body),true);
 contact(to,to,[body],{episodes});assert.equal(episodes.enter(body),false,'centre-layer transition must not re-arm existing true physical contact');
 contact(far,far,[body],{episodes});assert.equal(episodes.enter(body),true,'actual physical separation re-arms');
});
const vertical=[
 [9405,3800,'a11583/9/2/-1',1],[9405,0,'a11583/8/2/1',-1],
 [9429,3960,'a11583/33/2/-1',1],[9429,11880,'a11583/29/2/1',-1],
 [9456,3920,'a11583/60/2/-1',1],[9456,0,'a11583/59/2/1',-1]
];
for(const [i,ms,route,d] of vertical)test('actual lower approach does not hit the upper civil vehicle through the bridge '+i+'/'+d,{skip:!bytes},()=>{
 const {v,body,tile}=actual(i,ms,route),x=tile.x+420-d*36,y=tile.y+rail.mid-d*(express.half+2),h=d*Math.PI/2;
 const from=driver(x,y-d*4,h),to=driver(x,y,h);
 legal(from,to);assert.equal(to.level,'surface');assert.equal(body.level,'surface');
 assert.equal(roadVehicleContact([body],from,to)?.route,route,'R1049 false overhead collision');
 assert.equal(contact(from,to,[body]),null,'same actual different road decks');
 assert.equal(contact(from,to,[{...body,ordinary:false}])?.route,route,'nonordinary unchanged');
 const sameH= v.d>0?0:Math.PI,L=driver(v.x,v.y,sameH).halfLength+body.halfLength,up=driver(v.x-v.d*(L+1),v.y,sameH),upTo=driver(v.x-v.d*(L-3),v.y,sameH);
 legal(up,upTo);assert.equal(contact(up,upTo,[body])?.route,route,'same upper road retains true bumper collision');
});
const horizontal=[
 [9405,2800,'v9405/11583/1',1],[9405,160,'v9405/11583/1',-1],
 [9429,1120,'v9429/11583/-1',1],[9429,160,'v9429/11583/1',-1],
 [9456,5120,'v9456/11584/-1',1],[9456,7720,'v9456/11584/-1',-1]
];
for(const [i,ms,route,d] of horizontal)test('actual upper civil driver is not blocked by lower tail '+i+'/'+d,{skip:!bytes},()=>{
 const {v,body,tile}=actual(i,ms,route),y=tile.y+rail.mid+d*express.lanes.at(-1),h=d>0?0:Math.PI,L=driver(v.x,y,h).halfLength+body.halfWidth;
 const from=driver(v.x-d*(L+1),y,h),to=driver(v.x-d*(L-3),y,h);
 legal(from,to);assert.equal(to.level,body.level);assert.equal(to.level,'surface');
 assert.equal(roadVehicleContact([body],from,to)?.route,route,'R1049 false lower-tail collision');
 assert.equal(contact(from,to,[body]),null);
 assert.equal(contact(from,to,[{...body,ordinary:false}])?.route,route);
 const before=JSON.stringify(body),p=peerProject(world,from,to,[body]);assert.equal(p[0].level,'separate');assert.equal(JSON.stringify(body),before);
});
test('outside original road portal the helper retains original array and old contact semantics',{skip:!bytes},()=>{
 const x=streetX(9405),y=streetY(11582),f=driver(x-36,y,Math.PI/2),to=driver(x-36,y+4,Math.PI/2),q={...driver(x-36,y+86,Math.PI/2),route:'v9405/11583/1',ordinary:true},b=[q];
 assert.equal(peerProject(world,f,to,b),b);assert.equal(contact(f,to,b)?.route,roadVehicleContact(b,f,to)?.route);
});

test('warm actual portal flow preserves each real conflict across all three interchanges and both directions',{skip:!bytes},t=>{
 const aggregate={same:{1:0,'-1':0},upper:{1:0,'-1':0},lower:{1:0,'-1':0}};
 for(const i of [9405,9429,9456]){
 const tile=world.at(streetX(i),streetY(11583)),tiles=[i-1,i,i+1].flatMap(u=>[11581,11582,11583,11584,11585].map(j=>world.at(streetX(u),streetY(j)))),nodes=tiles.map(q=>[q,crossing(q)]).filter(([,n])=>n);
 const move=createAmbientMotion(),queue=junctionTraffic(),clear=createRoadClearance(),mid=tile.y+rail.mid,viewport={left:tile.x-840,right:tile.x+1680,top:tiles[0].y,bottom:tiles.at(-1).y+720},visible=v=>v.x>=viewport.left-120&&v.x<=viewport.right+120&&v.y>=viewport.top-120&&v.y<=viewport.bottom+120;
 const count={same:{1:0,'-1':0},upper:{1:0,'-1':0},lower:{1:0,'-1':0}};
 const valid=(f,q)=>{const model=[q.halfLength,q.halfWidth],h=Math.atan2(q.s,q.c);return clearDriveHull(world,model,f.x,f.y,h)&&clearDriveHull(world,model,q.x,q.y,h)&&sweptDriveGround({x:f.x,y:f.y,heading:h},{x:q.x,y:q.y,heading:h},(x,y,a)=>clearDriveHull(world,model,x,y,a))};
 for(let ms=0;ms<=40000;ms+=100){
  const rules=new Map(nodes.map(([q,n])=>[q,{node:n,...instruction(n,ms*50)}]));
  const actual=move(clear(queue(tiles.flatMap(q=>flows(q,ms,null,null,world)),rules,ms,world,visible),[],ms,fp,null,world),ms,{world,footprint:fp,isVisible:visible,viewport,resumeGround,canAdvance:ordinaryApproachGuard(rules)});
  for(const v of actual){const b=fp(v);if(!b.ordinary||world.at(v.x,v.y)!==tile)continue;
   if(v.axis===1){const d=v.d,h=d*Math.PI/2,L=driver(v.x,v.y,h).halfLength+b.halfLength,f=driver(v.x,v.y-d*(L+1),h),q=driver(v.x,v.y-d*(L-3),h);
    if(q.level!==b.level&&valid(f,q)&&!roadVehicleContact([b],f,q)&&roadVehicleContact([{...b,level:q.level}],f,q)){
     assert.equal(roadVehicleContact(peerProject(world,f,q,[b]),f,q)?.route,v.route);count.same[d]++;
    }
    if(b.level==='surface')for(const dir of [-1,1]){const y=mid+dir*express.lanes.at(-1),h=dir>0?0:Math.PI,L=driver(v.x,y,h).halfLength+b.halfWidth,f=driver(v.x-dir*(L+1),y,h),q=driver(v.x-dir*(L-3),y,h);
     if(valid(f,q)&&roadVehicleContact([b],f,q)){
      assert.equal(roadVehicleContact(peerProject(world,f,q,[b]),f,q),null);count.upper[dir]++
     }
    }
   }else if(v.axis===0&&/^a[0-9]/.test(v.route))for(const d of [-1,1])for(const lane of [36,108]){const x=tile.x+420-d*lane,y=mid-d*(express.half+2),h=d*Math.PI/2,f=driver(x,y-d*4,h),q=driver(x,y,h);
    if(valid(f,q)&&roadVehicleContact([b],f,q)){
     assert.equal(roadVehicleContact(peerProject(world,f,q,[b]),f,q),null);count.lower[d]++
    }
   }
  }
 }
 for(const kind of Object.keys(count)){
  assert.ok(count[kind][1]+count[kind][-1]>0,JSON.stringify({i,count}));
  for(const d of [1,-1])aggregate[kind][d]+=count[kind][d];
 }
 t.diagnostic(JSON.stringify({i,actualWarmQueries:count}));
 }
 // The cold cases above cover both directions individually at each portal.
 // A live warm crowd is not compelled to enter every cell of that matrix;
 // across the real accepted traffic we require both directions in all cases.
 for(const kind of Object.keys(aggregate))for(const d of [1,-1])assert.ok(aggregate[kind][d]>0,JSON.stringify(aggregate));
 t.diagnostic(JSON.stringify({warmAggregate:aggregate}));
});
