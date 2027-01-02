import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const H=s=>createHash('sha256').update(s).digest('hex'),entry=readFileSync(process.argv[2],'utf8');
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8'));if(H(entry)!==manifest.base.entry)throw Error('wrong exact R1267');
const leaves=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));
const originalGuide=leaves.get('city2d-rebuild-guide.js'),originalGame=leaves.get('city2d-rebuild-game.js');
const next=new Map();for(const q of manifest.candidate.leaves){const raw=leaves.get(q.name);if(H(raw)!==q.oldSHA)throw Error('old leaf');let out=raw;for(const[a,b]of manifest.spans[q.name]){if(out.split(a).length!==2)throw Error('anchor');out=out.replace(a,b)}let back=out;for(const[a,b]of [...manifest.spans[q.name]].reverse())back=back.replace(b,a);if(back!==raw||H(out)!==q.sha)throw Error('inverse or new digest');next.set(q.name,out)}
const candidateGuide=next.get('city2d-rebuild-guide.js'),candidateGame=next.get('city2d-rebuild-game.js');

const oldV2=new Map();for(const[name,edits]of Object.entries(manifest.supersededV2.spans)){let raw=leaves.get(name);for(const[a,b]of edits){if(raw.split(a).length!==2)throw Error('oldV2 anchor');raw=raw.replace(a,b)}if(H(raw)!==manifest.supersededV2.hashes[name])throw Error('wrong prior V2');oldV2.set(name,raw)}
const v2Guide=oldV2.get('city2d-rebuild-guide.js'),v2Game=oldV2.get('city2d-rebuild-game.js');

import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
const get=(s,a,b)=>{const i=s.indexOf(a),j=b?s.indexOf(b,i):s.length;assert(i>=0&&j>i);return s.slice(i,j).replace(/^export /gm,'')};
function createOwner(src,settings={}){
 const ownerSrc=get(src,'export function createDoorGuide',null),first=get(src,'export function firstLeg','// The directory stores public ids'),exact=get(src,'export function exactPlannedMetroStop','export function createDoorGuide');
 const scope='a'.repeat(64),life='b'.repeat(64),pin={revision:'fixture-revision',manifestDigest:'c'.repeat(64)};
 const line='fixture-line',from='fixture-origin',to='fixture-target',point=[100,200],end=[300,400];
 const gate={exitId:from,stationId:from,lineId:line,entry:{id:from,point}},targetGate={exitId:to,stationId:to,lineId:line,entry:{id:to,point:end}};
 let liveScope=scope,liveLife=life,door=null,scene='street',liveGate=gate,liveTarget=targetGate,confirm=true,fail=false,clearDelay=null;
 const route={legs:[{kind:'walk',points:[point,point]},{kind:'enter',exitId:from,lineId:line,stationId:from,points:[point]},{kind:'ride',lineId:line,from,to,toName:'target',lineName:'line'}],entry:{exitId:from},walkM:10,durationMs:10};
 const destination={id:'fixture-door',name:'fixture door',point:end,district:'d'};
 const calls=[];const world={gate:id=>id===from?liveGate:id===to?liveTarget:null,area:()=>({metro:{gates:new Map([[from,gate],[to,targetGate]])}}),at:()=>null};
 const session={world,scope,pin,map:{pin:()=>pin},guideLife:()=>liveLife,guide:()=>door,scene:()=>scene,walkOnlyGuide:()=>false,locked:()=>false,directions:async()=>({start:point,to:destination,route}),mark:()=>{},bookmark:async d=>{calls.push(['bookmark',d]);if(d===null&&clearDelay)await clearDelay;if(fail)throw Error('failed');door=d},confirmGuide:async(d,f)=>{calls.push(['confirm',d]);return confirm&&f()},destination:async()=>destination};
 const ui={point:()=>point,available:()=>true,railEnabled:()=>true,counter:{identity:()=>liveScope},close:()=>{},follow:()=>{},tell:()=>{},stopGuide:()=>{}};
 const fn=new Function('hallId','hallName','walkLabel','publicTitle','sessionStorage','same','length',first+'\n'+exact+'\n'+ownerSrc+'\nreturn createDoorGuide;');
 const guide=fn(x=>x,x=>x.name,x=>String(x),x=>x.name,{removeItem(){},setItem(){},getItem(){return null}},(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1],(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]))(session,ui);
 return {guide,session,ui,world,gate,targetGate,point,from,to,line,pin,calls,scope,life,setScene:v=>scene=v,setScope:v=>liveScope=v,setLife:v=>liveLife=v,setGate:v=>liveGate=v,setTarget:v=>liveTarget=v,setConfirm:v=>confirm=v,setFail:v=>fail=v,setClearDelay:v=>clearDelay=v};
}
const makeDefault=src=>new Function(get(src,'export function createGuidedMetroDefault','function selector')+';return createGuidedMetroDefault')();
const controls=(src,env)=>{const a=src.indexOf("shortcut=button('station','附近地铁',async()=>{"),b=src.indexOf("    stopGuide.hidden=",a);assert(a>=0&&b>a);const section=src.slice(a,b);return new Function(...Object.keys(env),'let shortcut,gateKey,lines,selectedGate,connection,shop,stopGuide;'+section+';return {shortcut,lines,connection,shop,stopGuide}').apply(null,Object.values(env))};
const actualPublic=(src,env)=>new Function(...Object.keys(env),'let gateKey;'+get(src,'    const navigate=async id=>','    const setup=')+';return {navigate,cancelGuide}').apply(null,Object.values(env));
const externalNavigate=(src,env)=>new Function(...Object.keys(env),'let gateKey;return ({'+get(src,'    navigate:async(...args)=>','    navigationFailure:')+'}).navigate').apply(null,Object.values(env));
async function fixture(G,B,{wrong=false,confirm=true,hidden=false,event=null}={}){
 const f=createOwner(G);assert(await f.guide.begin('fixture-door'));
 const c=makeDefault(B)();f.setConfirm(confirm);
 const selected=wrong?{...f.gate,exitId:'wrong',entry:{...f.gate.entry,id:'wrong'}}:f.gate;
 let selectedRequest=null,entryCount=0,release;
 if(hidden||event)f.setClearDelay(new Promise(r=>release=r));
 const doInteract=(id,request=null)=>{entryCount++;selectedRequest=request??c.capture(f.guide.plannedMetroDefault?.(f.world.gate(id)));};
 const uiControls=controls(B,{nearestGate:selected,active:()=>false,guide:f.guide,ui:f.ui,session:f.session,world:{...f.world,ground:()=>({clear:()=>true}),gate:id=>id==='wrong'?selected:f.world.gate(id)},distance:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),guidedMetroDefault:c,frameCurrent:()=>true,interact:doInteract,interchange:()=>[f.gate,f.targetGate],nearby:()=>{},selector:(id,label,change)=>change,button:(id,label,click)=>click});
 const pending=uiControls.shortcut();if(hidden||event){for(let i=0;i<12&&!f.calls.some(x=>x[0]==='bookmark'&&x[1]===null);i++)await Promise.resolve();assert(f.calls.some(x=>x[0]==='bookmark'&&x[1]===null),'original clear is awaiting actual bookmark');if(hidden)c.cancel();
  const env={guide:f.guide,guidedMetroDefault:c};
  if(event==='stop')uiControls.stopGuide();
  if(event==='publicCancel')await actualPublic(B,env).cancelGuide();
  if(event==='publicNavigate')await actualPublic(B,env).navigate('new-target');
  if(event==='externalNavigate')await externalNavigate(B,env)('new-target');
  if(event==='line')uiControls.lines(f.to);
  if(event==='repeat')await uiControls.shortcut();
  if(event==='directGuideCancel')await f.guide.cancel();
  if(event==='directGuideBegin')await f.guide.begin('new-target');
  release();}await pending;
 return {...f,c,selectedRequest,entryCount};
}
const current=(f,token)=>f.guide.plannedMetroDefaultCurrent(token)===true;
const entered=(f,token)=>({stage:'enter',lineId:f.line,stationId:f.from,proof:{kind:'enter',lineId:f.line,stationId:f.from,exitId:f.from,revision:f.pin.revision,manifestDigest:f.pin.manifestDigest,startedMs:20,readyMs:120000},runId:null,toId:null});
const attempt=(f,owner,p,seq=3,over={})=>f.c.take({owner,p,seq,actions:[{id:'choose:'+f.to,disabled:false}],current:t=>current(f,t),foreground:true,busy:false,...over});
let f=await fixture(originalGuide,originalGame);assert.equal(f.entryCount,1);assert.equal(f.selectedRequest,null);assert.equal(f.session.guide(),null);assert.deepEqual(f.calls,[['bookmark','fixture-door'],['confirm','fixture-door'],['bookmark',null]]);
f=await fixture(candidateGuide,candidateGame);assert.equal(f.entryCount,1);assert(f.selectedRequest?.intent?.cleared);assert.equal(f.session.guide(),null);assert.deepEqual(f.calls,[['bookmark','fixture-door'],['confirm','fixture-door'],['bookmark',null]]);
let token=f.selectedRequest.intent,p=entered(f),owner={};f.setScene('metro');assert(current(f,token));assert(f.c.accepted(f.selectedRequest,owner,p,3,true));
for(let i=0;i<120;i++)assert.equal(attempt(f,owner,p),null);
const platform={...p,stage:'platform',status:'platform',blocked:null,toId:'old-stop'};assert.equal(attempt(f,owner,platform),'choose:'+f.to);assert.equal(attempt(f,owner,platform),null);
for(const options of [{wrong:true},{confirm:false},{hidden:true}]){
 f=await fixture(candidateGuide,candidateGame,options);assert.equal(f.selectedRequest,null);
 assert.equal(f.entryCount,options.confirm===false?0:1);
}
for(const change of [
 f=>f.setScope('d'.repeat(64)),f=>f.setLife('e'.repeat(64)),f=>f.setGate({...f.gate,entry:{...f.gate.entry,point:[101,200]}}),f=>f.setTarget({...f.targetGate,lineId:'other'}),f=>f.guide.exited(),f=>f.guide.cancel()
]){
 f=await fixture(candidateGuide,candidateGame);const token=f.selectedRequest.intent;await change(f);assert.equal(current(f,token),false);
}
f=await fixture(candidateGuide,originalGame);assert.equal(f.selectedRequest,null,'old game cannot capture cleared intent');
f=await fixture(originalGuide,candidateGame);assert.equal(f.selectedRequest,null,'old guide no cleared token');

f=await fixture(candidateGuide,candidateGame);
const actualOwner={pose:()=>f.session.scene()==='metro'?entered(f):null,sequence:()=>3,pending:()=>false};
const actionsSent=[];
f.session.metro=()=>actualOwner;f.session.floor=()=>null;f.session.transition=async(action,fields)=>{actionsSent.push({action,fields});f.setScene('metro');return true};
const interactFn=new Function('session','world','context','current','distance','guidedMetroDefault','guide','frameCurrent',get(candidateGame,'  function interact(','  function move(')+';return interact')(
 f.session,{gate:f.world.gate,door:()=>null,ground:()=>({clear:()=>true})},{point:()=>f.point,hold:()=>{},tell:()=>{}},()=>f.session.scene(),(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),f.c,f.guide,()=>true);
assert(interactFn(f.from,f.selectedRequest));await Promise.resolve();await Promise.resolve();
assert.deepEqual(actionsSent,[{action:'metro',fields:{lineId:f.line,stationId:f.from,exitId:f.from}}]);
p=entered(f);assert.equal(attempt(f,actualOwner,p),null);
assert.equal(attempt(f,actualOwner,{...p,stage:'platform',status:'platform',blocked:null,toId:'old-stop'}),'choose:'+f.to);
assert.equal(attempt(f,actualOwner,{...p,stage:'platform',status:'platform',blocked:null,toId:'old-stop'}),null);
let helper=makeDefault(candidateGame)(),saved=helper.capture(f.selectedRequest.intent);assert.equal(helper.afterClear(saved,{...f.selectedRequest.intent,serial:f.selectedRequest.intent.serial+1,to:'wrong'}),null);

// V2 original reviewed defect: explicit cancel while the real server bookmark clear is in flight.
let blocked=await fixture(v2Guide,v2Game,{event:'stop'});assert(blocked.selectedRequest?.intent?.cleared,'V2 regression reproduced at actual stopGuide callback');
for(const event of ['stop','publicCancel','publicNavigate','externalNavigate','line','repeat','directGuideCancel','directGuideBegin']){
 const guarded=await fixture(candidateGuide,candidateGame,{event});
 assert.equal(guarded.selectedRequest,null,event+' cannot restore canceled intent');
 assert.equal(guarded.entryCount,1,'original confirmed entrance remains single; no additional write for '+event);
 assert.deepEqual(guarded.calls,[['bookmark','fixture-door'],['confirm','fixture-door'],['bookmark',null]],'no extra server bookmark for '+event);
}
for(const src of [originalGuide,originalGame,v2Guide,v2Game,candidateGuide,candidateGame])new SourceTextModule(src);
console.log(JSON.stringify({sourceOnly:true,actualOriginalShortcutFailureReproduced:true,originalClearPreserved:true,actualShortcutCandidateOneChoose:true,longEntryPolls:120,guards:20,actualInteractReceipt:true,v2DeferredStopReproduced:true,deferredCallbackCases:8,syntax:6}));
