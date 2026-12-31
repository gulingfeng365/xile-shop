import assert from 'node:assert/strict';
import {region,simulate,width,originY} from './site/city2d-region.js';
import {expand} from './site/city2d-roam.js';
import {pedestrianRoadPlace} from './site/city2d-streets.js';
import {blocker} from './site/city2d-geometry.js';
import {address,resident,industries} from './site/city2d-jobs.js';
import {outsideCrowd,rosterPeople} from './site/city2d-crowd.js';
import {fillScene} from './site/city2d-routine.js';
import {roadVehicleContact} from './site/city2d-traffic.js';
import {createStreetImpactContinuity,streetImpactIdentity,impactCaption,applyImpactVitals,vehiclePersonOverlap} from './site/city2d-vehicle-impact.js';
const world=region(simulate(0));expand(world,0,()=>{},false);
const a=address(0,7),tile=world.at(a.i*width+420,originY(a.j)+220);
const placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const atPlace=kind=>{
 for(let y=70;y<650+tile.dy;y+=5)for(let x=120;x<720;x+=5){
  const u=tile.x+x,v=tile.y+y;
  if(placeAt(u,v)===kind&&!blocker('street',u,v,world,true))return [u,v]
 }throw Error('no real map '+kind);
};
const [x,y]=atPlace('road'),[sx,sy]=atPlace(null),[zx,zy]=atPlace('zebra');
const car=(centerX=x-37,centerY=y,extra={})=>({route:'fixture-runtime-vehicle',x:centerX,y:centerY,c:1,s:0,halfLength:20,halfWidth:10,level:'surface',kind:'car',ordinary:true,...extra});
const pedestrian=(u=x,v=y,extra={})=>({id:'player',identity:'player:fixture',x:u,y:v,player:true,...extra});
const run=(first,second,{p1=pedestrian(),p2=pedestrian(),dt=100,scope2=world,topology2='map-1',enabled=true}={})=>{
 const c=createStreetImpactContinuity(),maybe=c.sample({scope:world,topology:'map-1',now:1000,bodies:first,people:p1?[p1]:[],placeAt});
 assert.equal(maybe.length,0);
 return c.sample({scope:scope2,topology:topology2,now:1000+dt,bodies:second,people:p2?[p2]:[],placeAt,enabled});
};
const actual=run([car()],[car(x-23)]);
assert.equal(actual.length,1);assert.ok(actual[0].speed>=90&&actual[0].speed<=180);assert.equal(impactCaption(applyImpactVitals({health:100,vitals:{natural:30}},actual[0].speed,1100).hit),'车辆撞击 · 重伤');
const zero=[];
const deny=(label,result)=>{assert.equal(result.length,0,label);zero.push(label)};
deny('unseen vehicle appears overlapping',run([],[car(x-23)]));
deny('same route jumps into view',run([car(x-400)],[car(x-23)],{dt:16}));
deny('new teleporting person overlap',run([car()],[car(x-23)],{p1:pedestrian(x+900,y)}));
deny('stationary already overlapping',run([car(x-23)],[car(x-23)]));
deny('old already overlapping then separates',run([car(x-20)],[car(x-30)]));
deny('underpass lower level',run([car(x-37,y,{level:'underpass'})],[car(x-23,y,{level:'underpass'})]));
deny('portal level changes',run([car(x-37,y,{level:'underpass'})],[car(x-23)]));
deny('body dimensions change',run([car()],[car(x-23,y,{halfLength:35})]));
deny('instant heading correction',run([car()],[car(x-23,y,{c:-1,s:0})]));
deny('background gap',run([car()],[car(x-23)],{dt:1000}));
deny('hidden document',run([car()],[car(x-23)],{enabled:false}));
deny('same location new life',run([car()],[car(x-23)],{p2:pedestrian(x,y,{identity:'player:new-life'})}));
deny('world changed',run([car()],[car(x-23)],{scope2:{}}));
deny('map topology changed',run([car()],[car(x-23)],{topology2:'map-2'}));
deny('sidewalk protected',run([car(sx-37,sy)],[car(sx-23,sy)],{p1:pedestrian(sx,sy),p2:pedestrian(sx,sy)}));
deny('marked crossing existing protection',run([car(zx-37,zy)],[car(zx-23,zy)],{p1:pedestrian(zx,zy),p2:pedestrian(zx,zy)}));
deny('duplicate vehicle key',run([car(),car(x-39)],[car(x-23)]));
deny('duplicate current vehicle key',run([car()],[car(x-23),car(x-25)]));
deny('model-only subject excluded',run([car()],[car(x-23)],{p1:pedestrian(x,y,{modelOnly:true}),p2:pedestrian(x,y,{modelOnly:true})}));
deny('parked vehicle begins in body',run([car(x-37,y,{parked:true})],[car(x-23)]));
deny('stopped vehicle current',run([car()],[car(x-23,y,{stopped:true})]));
deny('no prior pedestrian in viewport',run([car()],[car(x-23)],{p1:null}));
deny('pedestrian walking into rear of slowly moving away body',run([car(x-30)],[car(x-40)],{p1:pedestrian(x,y),p2:pedestrian(x-17,y)}));
const sweep=run([car(x-35)],[car(x+35)],{dt:220});assert.equal(sweep.length,1);assert.ok(!vehiclePersonOverlap(car(x+35),pedestrian(),8));
const c=createStreetImpactContinuity();c.sample({scope:world,now:1000,bodies:[car()],people:[pedestrian()],placeAt});assert.equal(c.sample({scope:world,now:1100,bodies:[car(x-23)],people:[pedestrian()],placeAt}).length,1);assert.equal(c.sample({scope:world,now:1200,bodies:[car(x-19)],people:[pedestrian()],placeAt}).length,0);
const simultaneous=run([car(),car(x-38,y,{route:'fixture-two'})],[car(x-23),car(x-24,y,{route:'fixture-two'})]);assert.equal(simultaneous.length,1);
const roster=resident(7,0),companies=Array(756);companies[7]={city:0,sector:7,open:true,sealed:0,name:industries[7].place,crew:[{...roster,index:35,activity:'出门通勤'}]};
assert.equal(streetImpactIdentity({id:roster.id,name:roster.name,firm:7,index:35,worker:true},companies).kind,'legacy-roster');
for(const p of [{id:'walk-0-9337-11591-1',visitor:true},{id:'local-9337-11591-1'},{id:roster.id,name:roster.name,firm:7,index:35,worker:true,formalPresence:false},{id:roster.id,name:roster.name,firm:7,index:35,worker:true,modelOnly:true},{id:roster.id,name:'wrong',firm:7,index:35,worker:true}])assert.equal(streetImpactIdentity(p,companies),null);
assert.equal(streetImpactIdentity({player:true,scopeKey:'fixture'}).kind,'player');
// The traffic solver retains the model's physical body and blocks the
// player's actual continuous approach even though it has no injury identity.
const visual={id:'visual-model',kind:'pedestrian',x,y,c:1,s:0,halfLength:7,halfWidth:7,level:'surface',modelOnly:true};
assert.equal(roadVehicleContact([visual],car(x-35),car(x-20))?.id,'visual-model');
// Current actual factory geometry, 22h ordinary map scene, synthetic roster
// uses existing deterministic identities only. No persisted health/asset.
const tiles=[-1,0,1].flatMap(dj=>[-1,0,1].map(di=>world.at((a.i+di)*width+420,originY(a.j+dj)+220))).filter(Boolean);
for(let f=0;f<12;f++)companies[f]={city:0,sector:f,open:true,sealed:0,name:industries[f].place,sites:[],crew:Array.from({length:5},(_,slot)=>({...resident(f,slot),index:f*5+slot,activity:['出门通勤','购买晚餐','在岗','在岗','回家探亲'][slot]}))};
const day=1804717896082-((1804717896082+28800000)%86400000),now=day+22*3600000;
const ambient=tiles.flatMap(t=>outsideCrowd(t,now/50,22,false,true,now/50,.03).filter(p=>!p.id.startsWith('civic-')).concat(rosterPeople(t,null,companies,now/50)));
const scene=fillScene(world,tiles,'street',companies,now,{},ambient,1.5),visualOnly=scene.filter(p=>!streetImpactIdentity(p,companies)),eligible=scene.filter(p=>streetImpactIdentity(p,companies));
assert.ok(scene.length>0&&visualOnly.length>0);assert.equal(scene.filter(p=>p.modelOnly||p.formalPresence===false).some(p=>streetImpactIdentity(p,companies)),false);
console.log(JSON.stringify({actualFactory:{tile:[a.i,a.j],streetActors:scene.length,visualOnly:visualOnly.length,locallyEligibleRoster:eligible.length},realMapRoad:true,realSidewalk:true,realZebra:true,positiveContinuousImpact:actual[0].speed,positiveSweptImpact:sweep[0].speed,repeatedContactSuppressed:true,onePerSubject:true,denied:zero,oldModelNoInjury:true,physicalModelStillBlocks:true,zeroProductionWrites:true}));
