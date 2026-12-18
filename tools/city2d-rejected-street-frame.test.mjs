import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const {streetReentryStatus,visualReturnMemory}=await import('../site/city2d-visual-return.js');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function revealStreetView(){'),end=source.indexOf(' const manual=streetMovementInput',start);
assert.ok(start>=0&&end>start);
const gate=source.slice(start,end)+` // Only reached when the real frame's gate allows painting.
   samples.push(nightLighting(society.sceneLightHour(t)));revealStreetView();
 }`;
const make=Function('createWorldSceneClock','nightLighting','streetReentryStatus','visualReturnMemory',`
 const a='a'.repeat(64),b='b'.repeat(64),clock=createWorldSceneClock();
 const night={protocol:'world63-dual-phase-v1',worldMs:17*3600000,motionMs:500,revision:1,paused:false,rate:1.5};
 const samples=[], attrs={};
 let accepted=false,scope=a,reading=false,clearCount=0,lockedCue=false,last=0,nav='same-route',path=[[2,3]];
 let mapEntryPainted=false,mapEntryStarted=0,passage=null,trainRide=null,cab=null,inside=false,world63OwnerPlay=true;
 const world63Phone=null,officialHomeBuild=null,officialHomeRead=null,libraryReaderPage=null;
 const document={body:{
  setAttribute:k=>{attrs[k]=true;},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>Boolean(attrs[k])
 }};
 const canvas={dataset:{},parentElement:document.body};
 const note={dataset:{},textContent:''};
 const overlay={setAttribute:k=>{attrs.overlay=false},removeAttribute:k=>{attrs.overlay=true}};
 const $=k=>k==='world63Loading'?overlay:k==='world63LoadingText'?note:null;
 const clearInput=()=>clearCount++,queueMainFrame=()=>{},benchPosture={stand(){}};
 const indoor=()=>inside;
 const visualReturn=visualReturnMemory({walkable:()=>true,storage:()=>({getItem:()=>null}),now:()=>0});
 const resumeStreetView=()=>{visualReturn.observe(scope);lockedCue=visualReturn.locked();return !lockedCue};
 const society={sessionRejected:()=>!accepted,sceneClockReady:()=>clock.ready(),visualReturnPending:()=>reading,
  visualReturnScope:()=>scope,sceneLightHour:t=>clock.preciseHour(t)};
 ${gate}
 function admit(key,packet=night){if(packet)clock.observe(packet,null,last+5);accepted=true;scope=key;reading=false;}
 admit(a);frame(10);
 return {a,b,night,frame,admit,mangle:(p,t)=>clock.observe(p,null,t),
  lose(){clock.clear();accepted=false;scope=null;},
  model:()=>({ready:mapEntryPainted,samples:samples.slice(),overlay:!!attrs.overlay,clock:clock.ready(),
   phase:note.dataset.waiting,notice:note.textContent,last,nav,steps:path.length,clearCount,lockedCue})}
`);
const fixture=()=>make(createWorldSceneClock,nightLighting,streetReentryStatus,visualReturnMemory);
test('normal weak or paused clock packets do not insert a neutral-day frame after night',()=>{
 const w=fixture();assert.deepEqual(w.model().samples,[1]);
 assert.equal(w.mangle({...w.night,rate:400},15),false);w.frame(20);
 assert.equal(w.mangle({...w.night,paused:true,rate:0,revision:2,worldMs:w.night.worldMs+10000,motionMs:510},22),true);
 w.frame(30);assert.deepEqual(w.model().samples,[1,1,1]);
 assert.equal(w.model().overlay,false);
});
test('after a 401 the old street is concealed and no daylight frame paints without a fresh clock',()=>{
 const w=fixture();w.lose();w.frame(30);w.frame(55);
 assert.equal(w.model().overlay,true);
 assert.deepEqual(w.model().samples,[1]);assert.equal(w.model().clock,false);
 assert.equal(w.model().phase,'session-rejected');assert.equal(w.model().clearCount,1);
 w.admit(w.a,null);w.frame(60);
 assert.equal(w.model().overlay,true);assert.deepEqual(w.model().samples,[1]);
 w.admit(w.a);w.frame(75);
 assert.equal(w.model().overlay,false);assert.deepEqual(w.model().samples,[1,1]);
 assert.deepEqual([w.model().nav,w.model().steps],['same-route',1]);
});
test('a fully valid new account cannot expose the old street position after rejection',()=>{
 const w=fixture();w.lose();w.frame(30);
 w.admit(w.b);w.frame(50);
 assert.equal(w.model().lockedCue,true);assert.equal(w.model().overlay,true);
 assert.equal(w.model().phase,'identity-change');
 assert.deepEqual(w.model().samples,[1]);
});
