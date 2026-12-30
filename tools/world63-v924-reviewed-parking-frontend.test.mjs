import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const patches=JSON.parse(readFileSync(new URL('./fixtures/world63-v924-reviewed-parking-frontend-patches.json',import.meta.url),'utf8'));
const ref='fd2149198b2da9c2b6d6c1ec0187794608c0a991';
const files={'city2d.js':'a3b39d643c6781f1a1eb8ff3a78f9a633078b9c7','city2d-rebuild-session.js':'86ae25a4f5a4bb464385862c076c93b54af08442'};
const original={},candidate={};
for(const [file,blob] of Object.entries(files)){
 const bytes=process.env.V924_SITE_DIR?readFileSync(resolve(process.env.V924_SITE_DIR,file)):execFileSync('git',['show',ref+':site/'+file],{maxBuffer:16*1024*1024});
 assert.equal(createHash('sha1').update(Buffer.from('blob '+bytes.length+'\x00')).update(bytes).digest('hex'),blob);
 original[file]=bytes.toString('utf8');let text=original[file];
 for(const [name,[before,after]] of Object.entries(patches).filter(([name])=>name.startsWith('session-')===file.includes('session'))){
  assert.equal(text.split(before).length,2,name);text=text.replace(before,after);
 }
 candidate[file]=text;
}
function snippet(file,start,end) {const s=candidate[file],a=s.indexOf(start),b=s.indexOf(end,a);assert.ok(a>=0&&b>a);return s.slice(a,b)}
const owner=snippet('city2d-rebuild-session.js','async function confirmRegisteredPark(','  if(initial.parkArrivalPending===true');
const native=snippet('city2d.js','async function saveRegisteredParking(){','function projectRegisteredParking(record){');
test('all exact anchors reverse to exact v924 git source',()=>{
 for(const f of ['city2d.js','city2d-rebuild-session.js']){
  let s=candidate[f];
  for(const [before,after] of Object.values(patches).reverse())if(s.includes(after)){assert.equal(s.split(after).length,2);s=s.replace(after,before)}
  assert.equal(s,original[f]);
 }
});
function createOwner({lost=false,wrong=false,stale=false,noMarker=false,different=false}={}){
 let posts=0,gets=0;
 const old=[1,2],door=[36,52],scope='s',pin={revision:'test'};
 const make=(point,seq,pending=false)=>({ok:true,scope,pose:{scene:'street',point,seq,pin},journey:{ok:true},...(pending?{parkArrivalPending:true}:{})});
 const before=make(different?[8,8]:old,stale?3:4,!noMarker),after=make(wrong?[7,9]:door,5);
 let remote=before;
 const exchange=async (path,r)=>{assert.equal(path,'pose');if(r){
  posts++;assert.deepEqual(r,{action:'handoff',pin,seq:4,points:[]});remote=after;
  if(lost)throw Object.assign(Error('lost'),{status:503});return after
 }gets++;return remote};
 const verified=r=>{assert.equal(r.scope,scope);return r.pose};
 const wrapper=new Function('exchange','verified','pin',`let saved={scene:'street',point:[1,2],seq:4},locked=false,fault=null;const riding=()=>null,metro={pose:()=>null,pending:()=>null},flush=()=>true,inTransit=r=>!!(r?.pose||r?.held),same=(a,b)=>a[0]===b[0]&&a[1]===b[1];async function restore(r){saved=r.pose} ${owner};return {confirmRegisteredPark,saved:()=>saved,locked:()=>locked}`);
 return {session:wrapper(exchange,verified,pin),counts:()=>({gets,posts}),door,before}
}
test('park handoff uses only owner marker and exact door; retries read same checkpoint without POST',async()=>{
 const q=createOwner();assert.equal(await q.session.confirmRegisteredPark(q.door),true);assert.deepEqual(q.session.saved().point,q.door);
 assert.equal(await q.session.confirmRegisteredPark(q.door),true);assert.deepEqual(q.counts(),{gets:2,posts:1});
});
test('lost handoff response restored by one read with one POST; cold startup consumes one marker',async()=>{
 const q=createOwner({lost:true});assert.equal(await q.session.confirmRegisteredPark(q.door),true);assert.deepEqual(q.counts(),{gets:2,posts:1});
 const c=createOwner();assert.equal(await c.session.confirmRegisteredPark(null,c.before),true);assert.deepEqual(c.counts(),{gets:0,posts:1});
});
test('wrong side, competing pose, absent marker cannot move character; no repeated write',async()=>{
 for(const opts of [{wrong:true},{different:true},{noMarker:true}]){
  const q=createOwner(opts);assert.equal(await q.session.confirmRegisteredPark(q.door),false);assert.deepEqual(q.session.saved().point,[1,2]);
  assert.equal(q.session.locked(),false);assert.equal(q.counts().posts,opts.wrong?1:0)
 }
});
test('native park must not be repeated if map confirmation failed; remain in car until exact owner side door',async()=>{
 const scope='test-scope',key='car-key',title={plate:'test-plate',purchased:3};
 const saved={status:'parked',pose:{x:120,y:150,angle:0},footHead:{position:[120,185]}};
 let posts=0,reads=0,checks=0,exits=[];
 const society={visualReturnScope:()=>scope,compete:async a=>{posts++;assert.equal(a.op,'park');return {me:{caravan:{...title,vehicleParking:saved}}}},refreshResidents:async()=>{reads++;return {visualReturnScope:scope,me:{caravan:{...title,vehicleParking:saved}}}}};
 const rebuilt={session:{scope,confirmRegisteredPark:async p=>{checks++;assert.deepEqual(p,saved.footHead.position);return checks>1}}};
 const factory=new Function('society','rebuilt','scope','key','title','exits', `let drivingRegistered=key,registeredParkingReady=key,registeredParkingPending=false,registeredParkAwaiting=null,throttle=0,autoTrip=null,car=true,x=120,y=150,bodyYaw=0,heading=0;const parkingTitle=()=>title,clearInput=()=>{},stop=()=>{},setWaypoint=()=>{},cancelAutoTrip=()=>{},tell=()=>{},online={refresh:async()=>true};function setCar(on,a,b,c,exit){car=on;exits.push(exit)};${native};return {saveRegisteredParking,car:()=>car,awaiting:()=>registeredParkAwaiting}`);
 const flow=factory(society,rebuilt,scope,key,title,exits);
 await flow.saveRegisteredParking();assert.equal(flow.car(),true);assert.equal(posts,1);assert.ok(flow.awaiting());
 await flow.saveRegisteredParking();assert.equal(flow.car(),false);assert.equal(posts,1);assert.equal(reads,1);assert.deepEqual(exits,[{x:120,y:185}]);
});

test('park-confirmation guard is before native road/normal car movement, map planning, and auto-trip branches',()=>{
 const source=candidate['city2d.js'];
 const update=source.indexOf('function update(dt){'),plan=source.indexOf('function plan(k,tx,ty){'),auto=source.indexOf('function updateAutoTrip(){');
 assert.ok(source.indexOf('if(registeredParkAwaitingCurrent()){throttle=0;return}',update)<source.indexOf('if(roadTrip&&car)',update));
 assert.ok(source.indexOf('if(registeredParkAwaitingCurrent())',plan)-plan<100);
 assert.ok(source.indexOf('if(registeredParkAwaitingCurrent()||!autoTrip)return;',auto)-auto<100);
 const cur=snippet('city2d.js','function registeredParkAwaitingCurrent(){','function parkingArrivalOffered(){');
 const guard=new Function('car','registeredParkAwaiting','drivingRegistered','society',cur+';return registeredParkAwaitingCurrent()');
 const society={visualReturnScope:()=> 'g'};
 assert.equal(guard(true,{scope:'g',key:'car'},'car',society),true);
 assert.equal(guard(true,{scope:'old',key:'car'},'car',society),false);
 assert.equal(guard(true,null,null,society),false);
});
