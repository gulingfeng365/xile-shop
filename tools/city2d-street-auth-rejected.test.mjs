import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const map=readFileSync(process.env.WORLD63_MAP_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const society=readFileSync(process.env.WORLD63_AUTH_SOURCE??new URL('../site/city2d-society.js',import.meta.url),'utf8');
const mem=readFileSync(new URL('../site/city2d-visual-return.js',import.meta.url),'utf8');
const slice=(src,a,b)=>{const left=src.indexOf(a),right=src.indexOf(b,left+a.length);assert(left>=0&&right>left,a);return src.slice(left,right)};
const memGate=slice(mem,'const validScope=', '// Scope').replace(/^export /gm,'');
const render=slice(map,' // The authenticated position must be resolved',' const manual=streetMovementInput(');
const declaration=slice(map,'let mapEntryPainted=', '\n');
const pause=slice(map,'const paused=', '\n');
const read401=slice(society,'   if(res.status===401){', '\n');
const foreground401=slice(society,'   if(code===401||code===403){','  }});');
assert.match(society,/streetSession401Revision:\(\)=>streetSession401/);
const fixture=new Function('painted','haveTypedPort',`
 const world63OwnerPlay=true;
 ${declaration}
 mapEntryPainted=painted;
 let path=['A'],nav='A',sessionRejected=false,streetSession401=0,scope='a'.repeat(64),ownerEquipSeen=true,clear=0,draw=0,last=0;
 let ownerEquipmentLastRead=0,boardingIssue='',admissionReceived=false,libraryReaderPage=null;
 let locked=false,ready=true,pending=false;
 const attrs=new Map(),body={hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
 const document={body};const canvas={dataset:{},parentElement:{setAttribute:(k,v)=>attrs.set(k,v)}};
 const note={dataset:{},textContent:''},load={removeAttribute(k){attrs.delete(k)}};
 const $=id=>id==='world63LoadingText'?note:id==='world63Loading'?load:{open:false,hidden:true};
 const ownerLease={revoke(){}},departureIssue=status=>String(status),showCommunications=()=>{};
 const growth={open:false},worksDialog=null,modal={open:false},talk=null,passage=null;
 const mapEntryStarted=0,clearInput=()=>{clear++},queueMainFrame=()=>{},benchPosture={stand(){}};
 const visualReturn={locked:()=>locked},resumeStreetView=()=>true;
 const society={visualReturnPending:()=>pending,sceneClockReady:()=>ready,visualReturnScope:()=>scope,
  tradeSnapshot:()=>null,streetSession401Revision:haveTypedPort?()=>streetSession401:undefined};
 ${memGate}
 ${pause}
 function get(status,command){
  const res={status};
  ${read401}
  if(status===401)scope=null;
 }
 function foreground(code){
  ${foreground401}
 }
 function frame(t){${render}
  draw++;
 }
 return {get,foreground,frame,paused,read:()=>({path:path.slice(),nav,clear,draw,attrs:[...attrs],note:note.textContent,streetSession401}),
  networkMiss(){scope=null;pending=true},
  reauth(){pending=false;scope='a'.repeat(64);sessionRejected=false},
  useAtoB(){if(!paused()){path=['B'];nav='B'}},
  initialPaint(){mapEntryPainted=true}};
`);
test('a confirmed 401 withdraws an already painted street and never reuses its walk after re-login',()=>{
 const f=fixture(true,true);f.frame(1);f.get(401);f.frame(2);
 let s=f.read();assert.equal(s.draw,1);assert.deepEqual(s.path,[]);assert.equal(s.nav,'');
 assert.equal(s.clear,1);assert.match(s.note,/正式会话已失效/);assert.equal(f.paused(),true);
 assert.ok(s.attrs.some(([key])=>key==='data-world63-map-loading'));
 f.reauth();f.useAtoB();f.frame(3);s=f.read();
 assert.equal(s.draw,1);assert.deepEqual(s.path,[]);assert.equal(s.clear,1);
 const fast=fixture(true,true);fast.frame(1);fast.get(401);fast.reauth();fast.frame(2);
 assert.equal(fast.read().draw,1);assert.deepEqual(fast.read().path,[]);
});
test('a network miss and the separately denied 403 do not become a 401; same player can still choose B',()=>{
 const f=fixture(true,true);f.frame(1);f.networkMiss();f.frame(2);
 f.foreground(403);f.foreground(401);f.get(401,{type:'pulse'});f.frame(3);f.reauth();f.useAtoB();f.frame(4);
 const s=f.read();assert.deepEqual(s.path,['B']);assert.equal(s.draw,4);assert.equal(s.clear,0);assert.equal(s.streetSession401,0);
});
test('a first unpainted login and a mixed old provider do not get a false app lock',()=>{
 const first=fixture(false,true);first.get(401);first.frame(1);first.reauth();first.frame(2);first.initialPaint();first.frame(3);
 assert.equal(first.read().clear,0);assert.equal(first.read().draw,2);
 const mixed=fixture(true,false);mixed.frame(1);assert.equal(mixed.read().draw,1);assert.equal(mixed.read().clear,0);
});
