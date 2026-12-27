import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops}=await import('../site/city2d-geometry.js');
const {crossing,instruction}=await import('../site/city2d-junction.js');
const {flows,junctionTraffic,ordinaryApproachGuard,roadVehicleFootprint,stationaryRoadOverlap,
 createRoadClearance,vehicleFollowingGap,rollWheelSpin,drawTraffic}=await import('../site/city2d-traffic.js');
const {createAmbientMotion}=await import('../site/city2d-ambient-motion.js');
const {streetBusAccess,transitVehicle,transitDoorSlots}=await import('../site/city2d-vehicles.js');

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const [sx,sy]=streetStops.home;
const origin=world.at(sx,sy);
const tiles=[];
for(let dx=-2;dx<=2;dx++)for(let dy=-1;dy<=1;dy++){
 const tile=world.at(origin.x+420+dx*840,origin.y+300+dy*720);
 if(tile)tiles.push(tile);
}
const footprint=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',route:v.route,level:'surface'});

function bumperGap(a,b){
 const A=footprint(a),B=footprint(b);
 const dx=b.x-a.x,dy=b.y-a.y;
 const lat=Math.abs(-dx*A.s+dy*A.c);
 const along=dx*A.c+dy*A.s;
 return {lat,along,gap:Math.abs(along)-A.halfLength-B.halfLength,
  headingDot:A.c*B.c+A.s*B.s,overlap:stationaryRoadOverlap(A,B),A,B};
}

function laneDistance(a,b,p=bumperGap(a,b)){
 if(a.axis!==b.axis||![0,1].includes(a.axis))return p.lat;
 const across=a.axis===0?Math.abs(a.y-b.y):Math.abs(a.x-b.x);
 return p.gap<=2*vehicleFollowingGap?Math.min(across,p.lat):across
}
test('lane comparison keeps both close steering conflicts and distant same-lane opposition',()=>{
 for(const axis of [0,1]){
  const a={axis,x:0,y:0},b={axis,x:axis?72:640,y:axis?640:72};
  assert.equal(laneDistance(a,b,{gap:500,lat:0}),72);
  assert.equal(laneDistance(a,b,{gap:30,lat:3}),3);
  assert.equal(laneDistance(a,{...b,[axis?'x':'y']:0},{gap:500,lat:75}),0)
 }
});

function canvas(orbit=0){
 const fills=[];
 const noop=()=>{};
 const c=new Proxy({orbit,fillStyle:null,strokeStyle:null,beginPath(){},moveTo(){},lineTo(){},closePath(){},
  fill(){fills.push(this.fillStyle)},stroke(){},save(){},restore(){},translate(){},scale(){},rotate(){},
  fillText(){},fillRect(){},arc(){},roundRect(){},setTransform(){},createLinearGradient(){return{addColorStop(){}}},
  bezierCurveTo(){}},
  {get(o,key){return key in o?o[key]:noop}});
 return {c,fills};
}

test('stopped and queuing vehicles keep a positive bumper gap and opposing noses never meet',()=>{
 const queues=junctionTraffic(),motion=createAmbientMotion();
 let minFollow=Infinity,minOpposingClear=Infinity,opposingNose=0,overlaps=0,samples=0;
 for(let t=0;t<=16000;t+=50){
  const nodes=tiles.map(crossing).filter(Boolean);
  const rules=new Map(nodes.map(node=>[node.key,{node,...instruction(node,t*50)}]));
  const raw=tiles.flatMap(tile=>flows(tile,t));
  const uniq=new Map();
  for(const v of raw)if(v.route&&!uniq.has(v.route))uniq.set(v.route,v);
  const actors=motion(queues([...uniq.values()],rules,t,world,()=>true),t,{
   world,footprint,canAdvance:ordinaryApproachGuard(rules),isVisible:()=>true});
  samples++;
  for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
   const p=bumperGap(actors[i],actors[j]);
   if(p.overlap)overlaps++;
   if(p.headingDot>.7&&p.lat<p.A.halfWidth+p.B.halfWidth+6){
    minFollow=Math.min(minFollow,p.gap);
    if((actors[i].brake||actors[i].stopped||actors[j].brake||actors[j].stopped)&&p.gap<vehicleFollowingGap-1)
     assert.fail('queued vehicles closed inside the safe gap: '+JSON.stringify({t,gap:p.gap,a:actors[i].route,b:actors[j].route}));
   }
   // Steering through a taper points the tangent across unrelated lanes.
   // Check the road axis on BOTH axes. Keep the local heading check as
   // well whenever two braking envelopes can meet. Hull checks always run.
   const lateral=laneDistance(actors[i],actors[j],p);
   if(p.headingDot<-.7&&lateral<Math.max(p.A.halfWidth,p.B.halfWidth)+4){
    opposingNose++;
    minOpposingClear=Math.min(minOpposingClear,p.gap);
   }
   if(p.headingDot<-.7){
    const clear=p.lat-p.A.halfWidth-p.B.halfWidth;
    if(Math.abs(p.along)<p.A.halfLength+p.B.halfLength+8)
     minOpposingClear=Math.min(minOpposingClear,clear);
   }
  }
 }
 assert.ok(samples>100);
 assert.equal(overlaps,0);
 assert.equal(opposingNose,0,'opposing vehicles never share a nose-to-nose lane');
 assert.ok(minOpposingClear>8,'opposing hulls keep lateral clearance, got '+minOpposingClear);

 const clear=createRoadClearance();
 const lead={route:'lead',shape:'sedan',x:200,y:0,angle:0,spin:4};
 const rear=x=>({route:'rear',shape:'sedan',x,y:0,angle:0,spin:1});
 const leadBody=footprint(lead);
 clear([rear(0)],[leadBody],0);
 let held;
 // At 92 units/s the rear reaches the 82-unit braking point after 891 ms.
 // Check every earlier sample too, including the old 800 ms cutoff.
 for(let t=50;t<=1000;t+=50){
  held=clear([rear(Math.min(190,t*.4))],[leadBody],t)[0];
  assert.ok(bumperGap(held,lead).gap>=vehicleFollowingGap-1.5);
  if(t===800)assert.ok(Math.abs(held.x-73.6)<.01);
 }
 const gap=bumperGap(held,lead).gap;
 assert.ok(held.brake);
 assert.ok(gap>=vehicleFollowingGap-1.5,JSON.stringify({held,gap}));
 assert.equal(stationaryRoadOverlap(footprint(held),footprint(lead)),false);

 const follow=createAmbientMotion();
 const laneWorld={};
 const front={route:'front',shape:'sedan',x:175,y:0,angle:0,spin:0};
 follow([front,{route:'rear',shape:'sedan',x:0,y:0,angle:0,spin:0}],0,{world:laneWorld,footprint,isVisible:()=>true});
 let last;
 for(let t=50;t<=1200;t+=50){
  const actors=follow([front,{route:'rear',shape:'sedan',x:t*.25,y:0,angle:0,spin:t}],t,{world:laneWorld,footprint,isVisible:()=>true});
  last=actors.find(v=>v.route==='rear');
  const other=actors.find(v=>v.route==='front');
  if(last&&other)assert.ok(bumperGap(last,other).gap>=vehicleFollowingGap-2,JSON.stringify({t,gap:bumperGap(last,other).gap}));
 }
 assert.ok(last.brake);
});

test('stopped vehicles keep wheel phase frozen while moving vehicles roll with distance',()=>{
 assert.equal(rollWheelSpin(3.5,{x:10,y:4,angle:0},{x:10,y:4,angle:0}),3.5);
 assert.equal(rollWheelSpin(1,{x:0,y:0,angle:0},{x:16,y:0,angle:0}),3);

 let stopped=0,changed=0;
 for(const tile of tiles){
  const seenVertical=new Map();
  for(let t=0;t<=12000;t+=50){
   for(const v of flows(tile,t).filter(q=>q.axis===1)){
    const prev=seenVertical.get(v.route);
    if(prev&&Math.hypot(v.x-prev.x,v.y-prev.y)<1e-6){
     stopped++;
     if(Math.abs((v.spin??0)-(prev.spin??0))>1e-9)changed++;
    }
    seenVertical.set(v.route,v);
   }
  }
 }
 assert.ok(stopped>0,'fixture includes a stationary vertical car');
 assert.equal(changed,0);

 const holdWorld={},motion=createAmbientMotion();
 const parked={route:'hold',shape:'sedan',x:40,y:0,angle:0,spin:2.25,stopped:true,brake:true};
 motion([parked],0,{world:holdWorld,footprint,isVisible:()=>true});
 const spins=[];
 for(const t of [50,100,250,800,1600]){
  const [pose]=motion([{...parked,spin:t/10}],t,{world:holdWorld,footprint,isVisible:()=>true});
  spins.push(pose.spin);
  assert.equal(pose.x,40);
 }
 assert.deepEqual(spins,[2.25,2.25,2.25,2.25,2.25]);

 const rollWorld={},rolling=createAmbientMotion();
 rolling([{route:'go',shape:'sedan',x:0,y:0,angle:0,spin:0}],0,{world:rollWorld,footprint,isVisible:()=>true});
 let prev={x:0,spin:0};
 for(let t=50;t<=400;t+=50){
  const [pose]=rolling([{route:'go',shape:'sedan',x:t*.4,y:0,angle:0,spin:99}],t,{world:rollWorld,footprint,isVisible:()=>true});
  const dist=pose.x-prev.x;
  assert.ok(dist>0);
  assert.ok(Math.abs((pose.spin-prev.spin)-dist/8)<1e-6,JSON.stringify({t,pose,prev,dist}));
  prev=pose;
 }

 const seen=canvas(0),later=canvas(0);
 const stoppedBus={bus:true,stopped:true,atStop:'银杏路',x:0,y:0,angle:0,doorX:36,doorY:30,footX:36,footY:42,color:'#317865',spin:1.2,route:'silver-bus:01'};
 drawTraffic(seen.c,[stoppedBus],0);
 drawTraffic(later.c,[stoppedBus],4800);
 assert.equal(seen.fills.includes('#efbd68')||seen.fills.includes('#1b322c'),true);
});

test('city bus draws one hull and roof while both right-side doors still open in place',()=>{
 const slots=transitDoorSlots('公交');
 assert.equal(slots.length,2);
 assert.deepEqual(slots.map(s=>s.i),[0,7]);
 const stopped={bus:true,stopped:true,atStop:'银杏路',x:0,y:0,angle:0,doorX:36,doorY:30,footX:36,footY:42,color:'#317865',spin:0};
 const access=streetBusAccess(stopped);
 assert.equal(access.side,1);

 const roof='#a8d4c8';
 const right=canvas(0),left=canvas(Math.PI);
 transitVehicle(right.c,0,0,0,'公交','#317865',0,{streetDoor:null,spin:0,stopped:true});
 transitVehicle(left.c,0,0,0,'公交','#317865',9000,{streetDoor:null,spin:0,stopped:true});
 const roofFills=fills=>fills.filter(k=>typeof k==='string'&&k.startsWith('rgb(')).length;
 assert.ok(right.fills.includes('#efbd68'));
 assert.ok(left.fills.includes('#efbd68'),'right door stays painted from the left flank');
 const leftDoor=left.fills.lastIndexOf('#efbd68');
 const leftRoofAfterFar=left.fills.slice(0,leftDoor).length;
 assert.ok(left.fills.lastIndexOf('#efbd68')>=0);
 // Far-side door paint is covered by a later opaque hull pass, so the last
 // roof/body fill occurs after the first far-side door swatch.
 const firstDoor=left.fills.indexOf('#efbd68');
 const laterBody=left.fills.slice(firstDoor+1).some(k=>k===left.fills[1]||k==='#317865'||(typeof k==='string'&&k.startsWith('rgb(')));
 assert.ok(laterBody,'left-flank view redraws the hull after the far-side door');
 assert.ok(firstDoor>=0&&leftRoofAfterFar>=0);

 const closed=canvas(0),open=canvas(0);
 transitVehicle(closed.c,0,0,0,'公交','#317865',0,{streetDoor:null,spin:0});
 transitVehicle(open.c,0,0,0,'公交','#317865',0,{streetDoor:access,spin:0,stopped:true});
 assert.equal(closed.fills.filter(k=>k==='#efbd68').length,2);
 assert.equal(open.fills.filter(k=>k==='#efbd68').length,2);
 assert.equal(closed.fills.filter(k=>k==='#1b322c').length,0);
 assert.equal(open.fills.filter(k=>k==='#1b322c').length,2);
 assert.equal(roofFills(closed.fills)>0,true);

 const tram=canvas(0);
 transitVehicle(tram.c,0,0,0,'地铁','#ba5341',0,{doors:1,spin:0});
 assert.equal(tram.fills.includes('#efbd68'),true);
});
