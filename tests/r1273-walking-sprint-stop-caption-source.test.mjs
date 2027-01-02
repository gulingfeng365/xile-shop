// Pure exact-source caption and transport contracts; no game/system calls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {stageWalkingSprintStopCaption,before,after} from '../tools/stage-r1273-walking-sprint-stop-caption.mjs';
const [cityPath,stridePath]=process.argv.slice(2),raw=readFileSync(cityPath,'utf8'),candidate=stageWalkingSprintStopCaption(raw),stride=readFileSync(stridePath,'utf8');
assert.equal(createHash('sha256').update(stride).digest('hex'),"817c8c83e976067b59f355ec0253dae4be62b546295da5c5e64f990596342dd9");
assert.throws(()=>stageWalkingSprintStopCaption(raw+' '));assert.throws(()=>stageWalkingSprintStopCaption(candidate));
const make=s=>new Function('q',`const {stride,sprintCaption,level,world63OwnerPlay,wasMoving,sprintedThisFrame,footPaceThisFrame,car,cab,cycleRide,passage,bridgeRide,trainRide,silverRide,coastRide,streetTramRide}=q,indoor=()=>q.indoor;
${s}
return label;`),old=make(before),next=make(after),base={stride:{ownerReadPending:false,stopPending:true,winded:false,canRun:false},sprintCaption:false,level:72.7,world63OwnerPlay:true,wasMoving:true,sprintedThisFrame:false,footPaceThisFrame:80,indoor:false};
const cases=[["actual ordinary foot",{},true],
["no movement",{"wasMoving":false},false],
["pace zero",{"footPaceThisFrame":0},false],
["pace invalid",{"footPaceThisFrame":null},false],
["sprint step",{"sprintedThisFrame":true},false],
["noncurrent owner",{"world63OwnerPlay":false},false],
["indoors",{"indoor":true},false],
["owner read",{"stride":{"ownerReadPending":true,"stopPending":true,"winded":false,"canRun":false}},false],
["recovered",{"stride":{"ownerReadPending":false,"stopPending":false,"winded":false,"canRun":true}},false],
["needs rest",{"stride":{"ownerReadPending":false,"stopPending":false,"winded":false,"canRun":false}},false],
["actual running",{"stride":{"ownerReadPending":false,"stopPending":false,"winded":false,"canRun":true},"sprintCaption":true,"sprintedThisFrame":true},false],
["car",{"car":{}},false],
["cab",{"cab":{}},false],
["cycleRide",{"cycleRide":{}},false],
["passage",{"passage":{}},false],
["bridgeRide",{"bridgeRide":{}},false],
["trainRide",{"trainRide":{}},false],
["silverRide",{"silverRide":{}},false],
["coastRide",{"coastRide":{}},false],
["streetTramRide",{"streetTramRide":{}},false]];
cases.find(x=>x[0]==='pace invalid')[1].footPaceThisFrame=NaN;
for(const [name,patch,change] of cases){const q={...base,...patch},x=old(q),y=next(q);assert.equal(x!==y,change,name);if(change)assert.equal(y,'步行（跑步结束待确认） · 耐力 72.7%')}
const makeStride=new Function(stride.replace(/^export /gm,'')+'\nreturn createStrideSync;')();let t=0,ready=true,issued=[],pending=[],uid=0;const sync=makeStride({now:()=>t,uuid:()=>String(++uid),send:op=>{issued.push(op);return new Promise(res=>pending.push(res))},ready:()=>ready,hidden:()=>false,schedule:()=>{}});
sync.input(true,100,false);assert(sync.pump()&&issued[0].run);pending.shift()({me:{effort:{running:true}}});await Promise.resolve();
t=50;sync.input(false,125,true);assert(sync.stopping()&&!sync.confirming());
t=171;ready=false;assert(sync.confirming()&&!sync.pump());
t=300171;assert(sync.confirming()&&!sync.pump());
ready=true;assert(sync.pump()&&issued.at(-1).run===false);const stop=issued.at(-1);
pending.shift()({me:{effort:{running:true}}});await Promise.resolve();assert(sync.confirming()&&sync.acknowledged()===0);
t+=401;assert(sync.pump()&&issued.at(-1)===stop);pending.shift()({me:{effort:{running:false}}});await Promise.resolve();assert(!sync.stopping()&&!sync.confirming()&&sync.acknowledged()===1);
console.log('20 caption cases, one actual ordinary local walking label change, other 19 identical; exact original transport pending and original-id receipt recovery PASS');
