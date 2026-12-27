// Isolated pre-existing parked-car scenario, approved test foot anchors only.
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {national,coreX,coreY} from '../../site/city2d-grid.js';
import {quoteCar,fleetPlate} from '../../site/city2d-fleet.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {localFamily,testMembers,localFoot,familyWorldMs as now} from './world63-family-mobility-fixture.mjs';
import {familyLookupSchema} from './world63-family-mobility-lookup.mjs';
import {familyDriveSchema} from './world63-family-mobility-driving-schema.mjs';
import {familyDriveAuthority as auth,familyDriveCommand,recordFamilyMotion,resumeFamilyDrive} from './world63-family-mobility-driving.mjs';
import {requirements} from '../../site/city2d-schools.js';
import {address,jobAt} from '../../site/city2d-jobs.js';
import {answerFor} from './test-applicant.mjs';
import {readState,writeState} from './storage.mjs';
import {act,advance} from './model.mjs';
import {presence} from './presence.mjs';

export const world=expand(region(simulate(0)),0,()=>{});
export const start={x:50343+coreX,y:3246+coreY,angle:0},end={x:52337+coreX,y:2768+coreY,angle:0};
export async function drivingScene(env){
 const vehicleId=crypto.randomUUID();
 const {db,XILE_DB:store}=env;
 const fixture=await localFamily(env,{initialize(s,ids){
  const car={vehicleInstanceId:vehicleId,city:0,plate:fleetPlate(0,1),invoice:quoteCar(1),model:1,
   purchased:now-10000,insuredUntil:now+30*86400000,condition:100,deliveries:0,income:0};
  car.vehicleParking={status:'parked',revision:3,pose:start,at:now-1,...legalRegisteredPark(world,car,start)};
  assert.equal(car.vehicleParking.kind,'marked-street');
  s.people[ids[0]].caravan=car;
  s.districts[0].licenses=1;
  for(const [index,role] of [[1,0],[2,1]]){
   const m=s.people[ids[index]];
   delete s.people[ids[index]];
   if(national&&requirements(s.firms[8],role,m).pass){
    const exam=op=>act(s,ids[index],{type:'exam',firm:8,role,...op});
    exam({op:'begin'});
    while(s.people[ids[index]].exam)exam({op:'answer',...answerFor(s.people[ids[index]].exam.question,jobAt(s.firms[8],role).duty)});
   }
   act(s,ids[index],{type:'apply',firm:8,role});
   Object.assign(s.people[ids[index]],m);
  }
 }});
 for(const statement of [...familyLookupSchema,...familyDriveSchema])db.exec(statement);
 const {ids,head}=fixture;
 let stamp=Date.now(),worldMs=now;
 async function tick(elapsed){
  const {state,previous,version}=await readState(store);
  const next=state.now+elapsed*50;
  advance(state,next,new Map());
  await store.batch([store.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('',crypto.randomUUID(),'clock',0,version+1,next),...writeState(store,state,version+1,previous)]);
  worldMs=next;
 }
 const door=[start.x,start.y+35];
 async function anchor(i,other=env){
  const f=await localFoot(other,ids[i],world,0,door);
  stamp=Math.max(f.nowMs,stamp+1);
  await presence(other.XILE_DB,ids[i],{room:'street',x:door[0],y:door[1]},stamp,now);
 }
 async function drive(pose,i=1,elapsed=175,other=env){
  stamp+=elapsed;
  await presence(other.XILE_DB,ids[i],{room:'street',vehicle:true,driving:true,style:'compact',...pose},stamp,worldMs,()=>null);
 }
 async function onFoot(point,i=1,elapsed=100,other=env){
  stamp+=elapsed;
  await presence(other.XILE_DB,ids[i],{room:'street',x:point[0],y:point[1]},stamp,worldMs);
 }
 function elapse(ms){stamp+=ms}
 function frame(i=1,actor=i){
  const scope=head(),grant='one-use-'+i;
  return {...scope,worldMs,uid:ids[actor],map:world,topologyHash:'a'.repeat(64),clockRunning:true,processedMs:worldMs,nowMs:stamp,
   ownerOrdinal:1,driverOrdinal:i+1,grant,expires:now+3600000,tenure:'private',consent:true,resolveCity:()=>0,
   intent:{purpose:'work',pose:end},licence:{...testMembers[i],worldVersion:scope.worldVersion,valid:true,until:now+7200000}};
 }
 const command=(op,i=1,request,other=env,overrides={})=>{
  const q={...frame(i,op==='grant'||op==='renew'||op==='revoke'?0:i),...overrides};
  return familyDriveCommand(other.XILE_DB,q,{op,request:request??(op==='grant'?q.grant:crypto.randomUUID())},auth);
 };
 const resume=(i=1,other=env)=>resumeFamilyDrive(other.XILE_DB,frame(i),auth);
 const step=(seq,i=1,other=env)=>recordFamilyMotion(other.XILE_DB,frame(i),seq,auth);
 return {...fixture,vehicleId,frame,anchor,drive,command,resume,step,tick,onFoot,elapse};
}

// Round corners before sampling. Every point must still pass the original
// street hull, water, turn, continuity and speed checks. Never a teleport.
const angle=v=>Math.round(v*100)/100;

const controls=[[50343,3246],[50385,3246],[50500,3104],[50770,3104],[50849,3025],[50849,2788],[50894,2737],[50964,2736],[52044,2736],[52190,2768],[52280,2768],[52337,2768]];
export function commuteSamples(){
 let tour=controls;
 for(let i=0;i<4;i++){
  const n=[tour[0]];
  for(let j=1;j<tour.length;j++){
   const [x,y]=tour[j-1],[u,v]=tour[j];n.push([(3*x+u)/4,(3*y+v)/4],[(x+3*u)/4,(y+3*v)/4]);
  }
  n.push(tour.at(-1));tour=n;
 }
 let d=0;
 const path=[];
 for(let j=1;j<tour.length;j++){
  const [x,y]=tour[j-1],[u,v]=tour[j],len=Math.hypot(u-x,v-y),a=angle(Math.atan2(v-y,u-x));
  for(let n=16-d;n<=len;n+=16){
   const p={x:Math.round(x+(u-x)*n/len)+coreX,y:Math.round(y+(v-y)*n/len)+coreY,angle:a};path.push(p)
  }
  d=(d+len)%16;
 }
 path.push(end);return path;
}

// Alternate forward/reverse on three circular arcs. Reach the other
// heading through a real multi-point turn without rotating in place.
function turnCar(at,direction,initial,radius){
 const out=[];
 let {x,y}=at;
 let theta=initial;
 for(const directionOfTravel of [1,-1,1]){
  const r=radius*directionOfTravel*direction;
  const turn=directionOfTravel*r/radius*Math.PI/3;
  const steps=Math.ceil(radius*Math.PI/3/13);
  for(let i=0;i<steps;i++){
   const t=theta+turn/steps;
   x+=r*(Math.sin(t)-Math.sin(theta));
   y-=r*(Math.cos(t)-Math.cos(theta));
   theta=t;
   out.push({x:Math.round(x),y:Math.round(y),angle:angle(Math.atan2(Math.sin(t),Math.cos(t)))});
  }
 }
 return out;
}

// Back out of the loading bay, turn in the first clear area, head west,
// then manoeuvre into the original east-facing marked street bay.
export function returnSamples(){
 const route=[start,...commuteSamples()],corner=route[125];
 const reverse=route.slice(125,-1).reverse();
 const west=route.slice(0,125).reverse().map(p=>({...p,angle:angle(Math.PI+p.angle)}));
 const final=[start,...turnCar(start,1,0,52)].reverse().slice(1);
 return [...reverse,...turnCar(corner,1,corner.angle,52),...west,...final];
}

export function schoolStop(q){
 const {i,j,id}=address(0,5);
 return {purpose:'school',pose:start,siteId:id,activity:{purpose:'school',siteId:id,city:0,sector:5,i,j,
  uid:q.uid,cid:testMembers[1].cid,generation:1,worldVersion:q.worldVersion,householdId:q.householdId,
  start:q.worldMs-100,end:q.worldMs+7200000,receipt:'isolated-school-appointment'}};
}
