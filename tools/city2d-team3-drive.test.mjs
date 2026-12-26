import test from 'node:test';
import assert from 'node:assert/strict';
import {models,transitSize} from '../site/city2d-vehicles.js';
import {clearDriveHull,driveSurface,easingDriveHull,approachDriveFixture,streetDriveBoxes,clearDriveStep,clearLakeTunnel,
 pickupDoorPoint,vehicleDoor} from '../site/city2d-drive-ground.js';
import {roadCenter,localFootwaySpan,parkingBays,roadTreeClear,onLocalFootway,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {rail} from '../site/city2d-corridors.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const makeTile=props=>({key:123,x:0,y:0,dy:160,boxes:[],...props});
const scene=tile=>({top:0,w:840,h:720,at:(x,y)=>x>=0&&y>=0&&x<840&&y<720?tile:null});
const pose=(x,y,heading=0)=>({x,y,heading});

test('each world edge checks the full rotated body and allows only a separating recovery',()=>{
 const w=scene(makeTile()),model=models.sedan;
 for(let a=0;a<360;a+=5){
  const h=a*Math.PI/180,c=Math.abs(Math.cos(h)),s=Math.abs(Math.sin(h));
  const rx=model[0]*c+model[1]*s,ry=model[1]*c+model[0]*s;
  for(const [x,y,dx,dy] of [[20+rx,200,-1,0],[820-rx,200,1,0],[190,20+ry,0,-1],[190,700-ry,0,1]]){
   assert.ok(clearDriveHull(w,model,x,y,h),[a,x,y]);
   const at=k=>pose(x+k*dx,y+k*dy,h);
   assert.equal(clearDriveHull(w,model,x+dx,y+dy,h),false);
   assert.equal(easingDriveHull(w,model,at(3),at(2)),true);
   assert.equal(easingDriveHull(w,model,at(2),at(3)),false);
   assert.equal(approachDriveFixture(w,model,at(-1),at(1),()=>true),null);
  }
 }
});

test('a narrow exposed ellipse clips the long edge between probes at every heading',()=>{
 const model=[50,20];
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
  const world=scene(makeTile({water:[200+24*c+21.5*s,160+24*s-21.5*c,2,2]}));
  const at=k=>pose(200-s*k,160+c*k,a);
  assert.equal(clearDriveHull(world,model,200,160,a),false,'shore '+i);
  assert.equal(clearDriveHull(world,model,at(1).x,at(1).y,a),true);
  assert.equal(easingDriveHull(world,model,at(0),at(.25)),true);
  assert.equal(easingDriveHull(world,model,at(.25),at(0)),false);
 }
 const lake=scene(makeTile({lake:true}));
 for(let v=100;v<=600;v+=2)assert.ok(clearDriveHull(lake,models.sedan,420+36,v,Math.PI/2));
 for(let u=100;u<=740;u+=2)assert.ok(clearDriveHull(lake,models.sedan,u,440-36,0));
 assert.equal(clearDriveHull(lake,models.sedan,310,383,0),false);
 assert.equal(clearDriveHull(lake,models.sedan,310,388,0),true);
});

test('a raised tram reservation and median block the hull while crossing, inner lanes and taper remain usable',()=>{
 for(const tram of [true,false]){
  const t=makeTile({avenue:{tram,station:tram}}),w=scene(t),margin=tram?74:8;
  for(const side of [1,-1]){
   assert.equal(driveSurface(t,185,rail.mid+side*(margin-2)),null);
   assert.equal(clearDriveHull(w,models.sedan,185,rail.mid+side*(margin+17),0),false);
   assert.equal(clearDriveHull(w,models.sedan,185,rail.mid+side*(tram?rail.inner:44),0),true);
   assert.ok(clearDriveHull(w,models.sedan,420+side*36,rail.mid,Math.PI/2));
  }
  const edge=makeTile({avenue:{tram,edge:-1}});
  assert.ok(clearDriveHull(scene(edge),models.sedan,105,360,0));
  assert.equal(clearDriveHull(w,models.sedan,640,rail.mid+rail.platform+10,0),!tram);
 }
});

test('manual steering sweeps the front corner through a small post between clear poses',()=>{
 const tile=makeTile({boxes:[[242,157,2,2]]}),world=scene(tile);
 const start=pose(200,140,-.16),end=pose(200,140,.16);
 for(const p of [start,end])assert.ok(clearDriveHull(world,models.sedan,p.x,p.y,p.heading));
 assert.equal(clearDriveStep(world,models.sedan,start,end),false);
 assert.equal(clearDriveStep(world,models.sedan,end,start),false);
 tile.boxes.length=0;
 assert.equal(clearDriveStep(world,models.sedan,start,end),true);
});

test('the northbound 杏花 route clears the accessible platform end at 朱雀台, including under its footbridge',()=>{
 const t=makeTile({avenue:{tram:true,station:{name:'朱雀台'},bridge:true}});
 const bus=transitSize['公交'].slice(0,2).map(v=>v/2);
 // Actual first approach that was lost when the median was extended up to
 // the lane line instead of the ramp. The entire vehicle remains full size.
 assert.deepEqual(bus,[120,30]);
 assert.ok(clearDriveHull(scene(t),bus,462.7353923143819,574.0658193370327,-1.5246146586729845));
 assert.equal(clearDriveHull(scene(t),bus,518,574.0658193370327,-1.5246146586729845),false);
 assert.equal(pedestrianRoadPlace(t,506,rail.mid),null);
 const spine=makeTile({avenue:{tram:true},network:{spine:true}});
 for(const d of [-1,1]){
  assert.equal(pedestrianRoadPlace(spine,420+d*158,rail.mid),'zebra');
  assert.notEqual(pedestrianRoadPlace(spine,420+d*86,rail.mid),'zebra');
 }
});

test('the lake tunnels allow opposing full trips but reject wall clips and turns into the other bore',()=>{
 const tile=makeTile({lake:true,boxes:[[340,386,164,74]]});
 for(const vertical of [false,true])for(const sign of [-1,1]){
  const angle=(vertical?Math.PI/2:0)+(sign<0?Math.PI:0);
  const at=(n,offset=36,turn=0)=>vertical?pose(420+offset,n,angle+turn):pose(n,440+offset,angle+turn);
  const clear=(a,b,step=true)=>clearLakeTunnel(tile,models.sedan,a,b,step);
  for(let n=0;n<=(vertical?720:840);n+=4)assert.ok(clear(at(n-4*sign),at(n)));
  assert.ok(clear(at(300,54),at(304,54)));
  assert.equal(clear(at(300,54),at(300,54,.04)),false);
  assert.equal(clear(at(300,54),at(300,55)),false);
  assert.equal(clear(at(300,56),at(300,57)),false);
  assert.ok(clear(at(300,56),at(300,55)));
  assert.ok(clear(at(300,56),at(304,56)));
  assert.equal(clear(at(300,56),at(300,55),false),false);
  assert.equal(clear(at(-2,56),at(1,56)),false);
  assert.equal(clear(at(420),at(420,0,Math.PI/2),false),false);
 }
});

test('same-count lamp and fixture replacements retire their old collision plate immediately',()=>{
 const tile=makeTile({boxes:[[220,140,4,4]],streetLights:[{base:[110,100,6,8]}]});
 const world=scene(tile),free=(x,y)=>clearDriveHull(world,models.compact,x,y,0);
 assert.equal(free(110,100),false);
 assert.equal(free(220,140),false);
 assert.equal(free(620,140),true);
 const initial=streetDriveBoxes(tile);
 tile.streetLights[0].base=[745,100,6,8];
 tile.boxes[0]=[620,140,4,4];
 const next=streetDriveBoxes(tile);
 assert.notEqual(initial,next);
 assert.equal(next,streetDriveBoxes(tile));
 assert.ok(free(110,100)&&free(220,140)&&!free(745,100)&&!free(620,140));
 tile.boxes[0]=[200,160,48,43,'bus-sign'];
 assert.deepEqual(streetDriveBoxes(tile)[0],[220,200,6,4]);
 tile.boxes[0][0]=250;
 assert.deepEqual(streetDriveBoxes(tile)[0],[270,200,6,4]);
});

test('door reach sweeps the entire short approach including narrow obstructions',()=>{
 const p=pose(200,140),opts={halfWidth:20,clear:()=>true,walkable:()=>true};
 assert.deepEqual(vehicleDoor(p,228,180,opts),p);
 assert.equal(vehicleDoor(p,228,180,{...opts,walkable:x=>x<223||x>226}),null);
 assert.equal(vehicleDoor(p,228,180),null);
 assert.equal(pickupDoorPoint(p,200,210,{...opts,halfWidth:0}),null);
 const other=pickupDoorPoint(p,200,210,{...opts,walkable:(x,y)=>y<140});
 assert.ok(other.y<140&&vehicleDoor(p,other.x,other.y,opts));
});

test('bend, parking bypass and four-lane taper use their actual painted ground and keep roots out',()=>{
 const bend=makeTile({place:{bend:-9,city:2}}),width=36;
 for(const side of [-1,1]){
  const vertical=localFootwaySpan(bend,'vertical',160,side);
  assert.equal(vertical[1]-vertical[0],width);
  const x=roadCenter(bend,160)+109*side;
  assert.ok(onLocalFootway(bend,x,160));
  assert.equal(driveSurface(bend,x,160),'sidewalk');
  assert.equal(driveSurface(bend,x+side*8,160),'green');
 }
 const flat=makeTile({});
 for(const {x,dir} of parkingBays(flat)){
  const y=440+dir*139;
  assert.ok(onLocalFootway(flat,x,y));
  assert.equal(driveSurface(flat,x,y),'sidewalk');
 }
 const wide=makeTile({fourLane:true,streetSection:(axis,pos)=>({half:pos<200?96:144})});
 assert.equal(roadTreeClear(wide,251,565),false);
 assert.equal(roadTreeClear(wide,220,562),false);
 assert.equal(roadTreeClear(wide,80,160),true);
});
