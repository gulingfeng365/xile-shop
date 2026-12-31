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
import {flows,replayRoadLevel,roadVehicleFootprint,junctionTraffic,createRoadClearance,ordinaryApproachGuard,roadVehicleContact,createRoadContactEpisodes} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround,driveSurface,driveSurfaceSpeed} from '../site/city2d-drive-ground.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {models} from '../site/city2d-vehicles.js';
import {fleet} from '../site/city2d-fleet.js';
import {streetInput,streetMotion,laneStepWithinDistance} from '../site/city2d-steering.js';
import {followLane} from '../site/city2d-streets.js';
import {createDrivingLook} from '../site/city2d-projection.js';
import {isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';
const raw=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(raw)assert.equal(createHash('sha256').update(raw).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const area=raw?combineRebuildDistricts([openDistrict(JSON.parse(raw))]):null,ground=area?streetGround(area,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}});
const body=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),route:v.route,kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});
const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const sample=source.slice(source.indexOf('  const [driveLookX,driveLookY]'),source.indexOf('  const ox=clamp',source.indexOf('  const [driveLookX,driveLookY]')));
const contactCode=source.slice(source.indexOf('function stopOnVehicleContact('),source.indexOf('function manualLakeFooting()'));
assert.ok(sample.includes('drivingLook.sample')&&contactCode.includes('driveCameraContactUntil'));
function host(heading,{world63OwnerPlay=true,drivingRegistered=null,active=true}={}){
 const car=active,roadTrip=null,scene=null,drawingLandscape=false,yaw=0,perspective=null,indoor=()=>false,drivenStreetStyle=()=>'sedan';
 const drivingLook=createDrivingLook(),roadContactEpisodes=createRoadContactEpisodes();
 let reverse=false,throttle=0,yawRate=0,brakeUntil=0,driveCameraContactUntil=0,contactUntil=0,contactSequence=0,trafficContact=null,now=0,events=0,scale=1.5,t=0;
 const performance={now:()=>now},canvas={dispatchEvent:()=>events++},tell=()=>{},CustomEvent=class{};
 return eval(contactCode+`\n({paint(time,speed,reversing){t=now=time;throttle=speed;reverse=reversing;\n`+sample+`
 return [driveLookX,driveLookY]},impact(time,speed,b){now=time;throttle=speed;yawRate=1;stopOnVehicleContact(b);return {throttle,yawRate,driveCameraContactUntil,brakeUntil,events}},contact(t){return t<driveCameraContactUntil}})`);
}
const routes=['h11561/9405/-1','h11561/9405/1','h11562/9405/1','h11562/9406/-1','v9405/11563/1','v9406/11562/-1','v9407/11561/-1','v9407/11563/1'];
let actual;
function scene(){
 if(actual)return actual;
 const i=9406,j=11562,x=streetX(i),y=streetY(j),tiles=[];
 for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const t=0,nodes=tiles.map(q=>[q,crossing(q)]).filter(([,n])=>n),rules=new Map(nodes.map(([q,n])=>[q,{node:n,...instruction(n,t*50)}]));
 const viewport={left:x-950,right:x+950,top:y-850,bottom:y+850},vis=v=>v.x>=viewport.left&&v.x<=viewport.right&&v.y>=viewport.top&&v.y<=viewport.bottom;
 const nominal=tiles.flatMap(q=>flows(q,t,null,null,world)),queued=junctionTraffic()(nominal,rules,t,world,vis);
 actual=createAmbientMotion()(createRoadClearance()(queued,[],t,body,null,world),t,{world,viewport,footprint:body,solid:[],canAdvance:ordinaryApproachGuard(rules),resumeGround,isVisible:vis});
 return actual;
}
const model=models.sedan,accel=fleet[0][2],gas=streetInput(new Set(['KeyW']),0,0);
for(const route of routes)test('actual collision and reversing camera follows travel not the hood '+route,{skip:!raw},t=>{
 const v=scene().find(q=>q.route===route);assert.ok(v&&!v.bus&&!v.special,route);
 const b=body(v),heading=v.angle,c=Math.cos(heading),s=Math.sin(heading),gap=model[0]+b.halfLength+1;
 const from={x:b.x-c*gap,y:b.y-s*gap,heading},to={x:from.x+4*c,y:from.y+4*s,heading};
 const player=p=>({...roadVehicleFootprint({...p,angle:heading,style:'sedan'}),level:b.level,kind:'car'});
 assert.ok(clearDriveHull(world,model,from.x,from.y,heading));assert.ok(clearDriveHull(world,model,to.x,to.y,heading));
 assert.equal(roadVehicleContact([b],player(from),player(to)),b);
 const h=host(heading),offset=2000;let priorLook;
 // A steady original forward lead had approached the accepted bumper.
 for(let time=-1000;time<=0;time+=16)priorLook=h.paint(time+offset,220,false);
 const impact=h.impact(16+offset,220,b);
 assert.deepEqual(impact,{throttle:0,yawRate:0,driveCameraContactUntil:566+offset,brakeUntil:436+offset,events:1});
 const lookAtImpact=h.paint(16+offset,0,false);assert.deepEqual(lookAtImpact,priorLook);
 let x=from.x,y=from.y,speed=0,last=lookAtImpact,peak=0,peakContact=0,reverseDistance=0,reverseFrames=0;
 for(let time=32;time<=3008;time+=16){
  const reversing=time>=448;
  if(reversing){
   const tile=world.at(x,y),ground=driveSurface(tile,x,y);assert.ok(driveSurfaceSpeed(ground)>0);
   const m=streetMotion(speed,.016,gas,false,156*driveSurfaceSpeed(ground),accel,heading);speed=m.speed;
   for(let left=m.distance;left>0;left-=4){
    const len=Math.min(left,4),t=world.at(x,y);
    const [dx,dy]=driveSurface(t,x,y)==='paved'?laneStepWithinDistance(-c*len,-s*len,(a,b)=>followLane(t,x-t.x,y-t.y,a,b)):[-c*len,-s*len];
    const p={x:x+dx,y:y+dy,heading};assert.ok(clearDriveHull(world,model,p.x,p.y,heading));
    assert.equal(roadVehicleContact([b],player({x,y,heading}),player(p)),null);
    reverseDistance+=Math.hypot(dx,dy);x=p.x;y=p.y;
   }
   reverseFrames++;
  }
  const next=h.paint(time+offset,speed,reversing),change=Math.hypot(next[0]-last[0],next[1]-last[1])*1.5;
  if(time<136)assert.deepEqual(next,lookAtImpact);
  if(h.contact(time+offset))peakContact=Math.max(peakContact,change);
  peak=Math.max(peak,change);last=next;
 }
 assert.ok(reverseDistance>200&&reverseFrames>100);
 assert.ok((x-from.x)*c+(y-from.y)*s<-200);
 assert.ok(peak<=12.000001&&peakContact<=3.000001);
 const ahead=-last[0]*c-last[1]*s; // signed along actual reversing movement
 assert.ok(ahead>10,JSON.stringify({route,reverseDistance,reverseFrames,ahead,peak,peakContact,last}));
 t.diagnostic(JSON.stringify({route,reverseDistance,reverseFrames,ahead,peak,peakContact,cameraCssAhead:ahead*1.5}));
});
test('ordinary forward lead unchanged; inactive, legacy and excluded source keep the old view',()=>{
 const heading=.7,steady=(h,reverse)=>{let q;for(let t=0;t<=1800;t+=16)q=h.paint(t,130,reverse);return q};
 const forward=steady(host(heading),false),standalone=createDrivingLook();let old;
 for(let t=0;t<=1800;t+=16)old=standalone.sample(t,{active:true,heading,speed:130,scale:1.5});
 assert.deepEqual(forward,old);
 assert.deepEqual(steady(host(heading,{world63OwnerPlay:false}),true),old);
 assert.deepEqual(steady(host(heading,{drivingRegistered:'combat:excluded-fixture'}),true),old);
 assert.deepEqual(steady(host(heading,{active:false}),true),[0,0]);
});
