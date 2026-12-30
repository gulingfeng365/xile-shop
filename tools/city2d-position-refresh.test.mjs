import test from 'node:test';
import assert from 'node:assert/strict';
import {saveWalkIntent,takeWalkIntent,visualReturnMemory,preferLocalPose,originPose} from '../site/city2d-visual-return.js';

const scope='a'.repeat(64);
const store=()=>{
 const m=new Map();
 return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),map:m};
};

test('page refresh restores walking, auto-nav, driving, and indoor poses',()=>{
 const storage=store();
 const walkable=(x,y)=>x>=0&&y>=0;
 const boot=()=>visualReturnMemory({storage:()=>storage,walkable,now:()=>1});
 let mem=boot();
 assert.equal(mem.observe(scope),null);
 assert.equal(mem.rememberPose({scene:'street',x:420,y:880},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:420,y:880});
 assert.equal(mem.pose().scene,'street');

 mem=boot();mem.observe(scope);
 assert.equal(mem.rememberPose({scene:'auto',x:910,y:1204},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:910,y:1204});
 assert.equal(mem.pose().scene,'auto');

 mem=boot();mem.observe(scope);
 assert.equal(mem.rememberPose({scene:'drive',x:1500,y:1660,heading:1.2},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:1500,y:1660});
 assert.equal(mem.pose().scene,'drive');
 assert.equal(mem.pose().heading,1.2);

 mem=boot();mem.observe(scope);
 assert.equal(mem.rememberPose({scene:'indoor',x:420,y:490,locationId:'shop',floor:1,streetX:300,streetY:410},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:420,y:490});
 assert.equal(mem.pose().scene,'indoor');
 assert.equal(mem.pose().locationId,'shop');
});

test('async origin or stale hydration cannot overwrite a freshly restored local pose',()=>{
 const origin=originPose(100,200);
 const local={x:1880,y:2440,at:50,scene:'drive'};
 const staleServer={x:origin.x,y:origin.y,at:10};
 const older={x:1700,y:2100,at:20};
 assert.deepEqual(preferLocalPose(local,staleServer,origin),local);
 assert.deepEqual(preferLocalPose(local,older,origin),local);
 assert.deepEqual(preferLocalPose(local,null,origin),local);
 const storage=store();
 const first=visualReturnMemory({storage:()=>storage,walkable:()=>true,now:()=>1});
 first.observe(scope);
 first.rememberPose(local,true);
 const reload=visualReturnMemory({storage:()=>storage,walkable:()=>true,now:()=>1});
 const restored=reload.observe(scope);
 const kept=preferLocalPose({...reload.pose(),...restored},staleServer,origin);
 assert.equal(kept.x,1880);assert.equal(kept.y,2440);
});

test('legacy street records still restore after refresh',()=>{
 const storage=store();
 storage.setItem('xile.world63.visual-return.v1:'+scope,JSON.stringify({version:1,mode:'national-63',scene:'street',x:12,y:34}));
 const mem=visualReturnMemory({storage:()=>storage,walkable:(x,y)=>x===12&&y===34});
 assert.deepEqual(mem.observe(scope),{x:12,y:34});
});

test('one plain walk, same tab, authenticated scope and checkpoint only',()=>{
 const storage=store(),tab=()=>storage;
 const pose={scene:'auto',x:5,y:6,at:7},dest={name:'喜乐西站',x:120,y:360};
 const marker={...dest,station:{point:{personalWalk:true}},mode:'步行',transit:true};
 const save=()=>saveWalkIntent(tab,scope,pose,marker);
 save();
 assert.deepEqual(takeWalkIntent(tab,scope,pose),dest);
 assert.equal(takeWalkIntent(tab,scope,pose),null);
 for(const changed of [{scene:'drive'},{at:8},{x:6},{y:7}]){
  save();assert.equal(takeWalkIntent(tab,scope,{...pose,...changed}),null);
 }
 save();assert.equal(takeWalkIntent(tab,'f'.repeat(64),pose),null);
 for(const change of [{mode:'公交'},{station:{}},{transit:false},{x:-1},{name:''}]){
  saveWalkIntent(tab,scope,pose,{...marker,...change});
  assert.equal(takeWalkIntent(tab,scope,pose),null);
 }
 save();saveWalkIntent(tab,scope,pose,null);
 assert.equal(takeWalkIntent(tab,scope,pose),null);
 assert.equal(takeWalkIntent(()=>{throw Error('blocked')},scope,pose),null);
});

test('a missing hall or expired cabin must never turn a room point into a national street pose',async()=>{
 const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf('function resumeWorkplace('),end=source.indexOf('\nlet reviewedDriveBoot=',start);
 assert.ok(start>=0&&end>start,'legacy indoor restore ends before reviewed vehicle initialization');
 const restore=source.slice(start,end);
 const check=(locationId,extra={})=>{
  const saved={scene:'indoor',locationId,floor:1,x:420,y:220,...extra};
  const state={saved,national:true,world63OwnerPlay:true,schools:[],workplacePost:null,
   width:840,originY:j=>j*560,blocker:()=>true,byDoor:new Map(),builds:[],development:{},
   pedestrianRoadPlace:()=>null,workplaceDoorApproach:()=>null,x:7843240,y:8347160,world:{at:()=>({}),venues:new Map()},blockCoords:()=>null,
   walkable:x=>x>10000,destinations(){},refresh(){}};
  const restored=runInNewContext(restore+'\nconst workplaceContinuity={restore:resumeWorkplace};applySavedPose(saved)',state);
  return {restored,point:[state.x,state.y]};
 };
 for(const id of ['metro-999999999999','train-old','missing-room']){
  assert.deepEqual(check(id),{restored:false,point:[7843240,8347160]});
  assert.deepEqual(check(id,{streetX:420,streetY:220}),{restored:false,point:[7843240,8347160]});
  assert.deepEqual(check(id,{streetX:7893290,streetY:8346600}),{restored:true,point:[7893290,8346600]});
 }
});

test('a confirmed pending rail arrival restores the destination hall before old cabin or origin',async()=>{
 const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const {checkpointRailArrival,confirmedPendingRailArrival,clearPendingRailArrival,railMotionProtocol}=await import('../site/city2d-rail-resume.js');
 const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const stop=source.split('\n').find(line=>line.startsWith('function routeStop(name)'));
 const code=stop+'\n'+source.slice(source.indexOf('function resumeStreetView('),source.indexOf('// Capture the latest physics position'));
 const first={scene:'indoor',locationId:'metro-1',floor:1,x:420,y:245};
 const arrivalPose={scene:'indoor',locationId:'metro-2',floor:1,x:420,y:470};
 const sessionStorage=store(),tab=()=>sessionStorage;
 const line={name:'G102',mode:'高铁',path:['west','east'],seconds:100};
 const journey={id:'ride',generation:1,line:'G102',from:'west',to:'east',departedAt:1000,departMotion:10,arriveMotion:100010,motionProtocol:railMotionProtocol};
 const me={cid:'role',generation:1,railHistory:[{id:'ride',generation:1,line:'G102',from:'west',to:'east',departedAt:1000,arrivedAt:150000}]};
 checkpointRailArrival(tab,scope,journey,me,line);
 let saved=first;
 const state={rebuilt:null,ruralTerrain:null,mapEntryPainted:false,visualScope:scope,lastSafeStreet:null,society:{visualReturnScope:()=>scope,tradeSnapshot:()=>({me})},
  visualReturn:{observe:()=>first,pose:()=>saved,locked:()=>false},sessionStorage,
  world:{at:()=>({key:2,terminal:{name:'east'},stops:{'metro-2':[2000,3000]}})},
  transportStops:new Map([['east',{i:1,j:2}]]),transportLines:[line],width:1000,originY:j=>j*1000,
  readBoardedRide:()=>null,stableStreetView:()=>true,confirmedPendingRailArrival,clearPendingRailArrival,
  applySavedPose:pose=>{saved=pose;return true},savedRailArrivalPose:id=>saved.locationId===id};
 assert.equal(runInNewContext(code+'\nresumeStreetView()',state),true);
 assert.deepEqual(JSON.parse(JSON.stringify(saved)),arrivalPose);
 assert.equal(confirmedPendingRailArrival(tab,scope,me,[line]),null);
});
