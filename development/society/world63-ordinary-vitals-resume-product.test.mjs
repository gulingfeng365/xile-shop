import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createVitalsResume,createVitalsReadFlight,vitalsReadIdentity} from '../../site/city2d-vitals-resume.js';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

// Reuse d5db897's 9+5 fixtures for identity, event coalescing and single-flight.
// Here the fresh tests exercise the real adapter, event hookups, GET
// admission/selection and HUD feed against local deferred response objects.
const readFile=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const client=readFile('../../site/city2d-society.js'),map=readFile('../../site/city2d.js');
const builder=readFile('../../tools/build-city2d-worker.py');
const section=(src,a,b)=>{
 const i=src.indexOf(a),end=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&end>i,a);return src.slice(i,end);
};
const phase=section(client,' let confirmedVitalsLife=null;',' const ambientRoadClock=');
const hooks=section(client," if(world63OwnerPlay){\n  document.addEventListener('visibilitychange',()=>{\n   if(document.hidden)vitalsResume.leave();"," sync();\n");
const admit=section(client,'  const vitalsStamp=world63OwnerPlay','  const issuedGearEpoch=');
const useSlot=section(client,'   const url=societyReadUrl();','   if(res.status===401)');
const beforeAccepted=client.split('\n').find(l=>l.includes('if(world63OwnerPlay&&!command){officialFarm=result.officialFarm'));
const accepted=section(client,'   if(vitalsStamp){confirmedVitalsLife=','   effortClock=');
const settle=section(client,'   if(!command)visualReturnPending=false;','  }\n }\n function open(');
const expose=client.match(/sceneHudCondition:\(\)=>vitalsResume\.projection\(data\?\.me\?\.sceneCondition\),sceneHudStale:\(\)=>vitalsResume\.stale\(\)/)?.[0];
const render=map.split('\n').filter(l=>l.includes('updateSceneCondition(society?.sceneHudCondition')||l.includes('const stale=society?.sceneHudStale'));
assert.equal(render.length,2);
assert.ok(builder.includes("'city2d-scene-condition.js','city2d-vitals-resume.js','city2d-routine.js'"));
assert.ok(expose&&beforeAccepted);

const CID='fixture-ordinary-role',OTHER='fictional-other-role',SCOPE='b'.repeat(64);
const format=(id=CID,version=42,health=78,shield=11)=>({
 readOnly:true,worldVersion:version,visualReturnScope:SCOPE,paused:false,
 me:{cid:id,generation:1,sceneCondition:{health:{value:health,max:100},shield:{value:shield,max:30}}},
 firms:[],projects:[],districts:[],weather:[],development:[]
});
const tokens=['health','shield'];
const makeEventTarget=()=>{
 const callbacks=new Map();
 return {addEventListener(name,cb){(callbacks.get(name)??callbacks.set(name,[]).get(name)).push(cb);},
  emit(name,value){for(const cb of callbacks.get(name)??[])cb(value)}};
};
const ticks=async()=>{for(let i=0;i<2;i++)await new Promise(r=>setImmediate(r))};
const body=(packet,status=200)=>new Response(JSON.stringify(packet),{status,headers:{'Content-Type':'application/json'}});

function harness(seed=format()){
 const window=makeEventTarget(),document={...makeEventTarget(),hidden:false};
 const rows=tokens.map(k=>{
  const text={textContent:''};
  return {dataset:{vital:k},parentElement:{hidden:true,querySelector:()=>text},text,value:0,max:k==='health'?100:30};
 });
 const panel={hidden:true,querySelectorAll:()=>rows};
 const syncNotice={hidden:true}, calls=[],stateUpdates=[];
 const hudPaint=bindSceneCondition(panel);
 const fetcher=(url,opts)=>{
  assert.equal(url,'/api/world/world63/society?crew=1,1');
  assert.equal(opts.method??'GET','GET');
  assert.equal(opts.body,undefined);
  if(opts.method==='GET'||useSlot.includes("{headers:{'X-Xile-Map-Mode':'national-63'}}"))
   assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
  return new Promise((resolve,reject)=>{
   const call={resolve,reject,opts};calls.push(call);
   opts.signal?.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});
  });
 };
 const c=actualConnect(createVitalsResume,createVitalsReadFlight,vitalsReadIdentity,window,document,fetcher,seed,(...args)=>stateUpdates.push(args),hudPaint,syncNotice);
 return {c,calls,stateUpdates,document,window,panel,syncNotice,read:()=>{c.render();return rows.map(v=>v.text.textContent)},
  leave(){document.hidden=true;document.emit('visibilitychange');window.emit('pagehide')},
  back(){document.hidden=false;document.emit('visibilitychange');window.emit('pageshow',{persisted:true})}};

}
// The wiring factory uses actual source slices; only browser/network and the
// unrelated gameplay callbacks are supplied by the harness.
const actualConnect=new Function('createVitalsResume','createVitalsReadFlight','vitalsReadIdentity','window','document','fetch','seed','syncMap','updateSceneCondition','sceneHudNotice',[
 "const world63OwnerPlay=true,towns=[0,1,2,3],city=1,localCity=()=>1,endpoint='/api/world/world63/society';",
 "const dialog={open:false},body={querySelector:()=>null};",
 "let sessionRejected=false,visualReturnScope=seed.visualReturnScope,data=seed,busy=false,reading=false,officialFarm=null,last=0,visualReturnPending=false;",
 "const flushPending=()=>{};",
 phase,
 "confirmedVitalsLife=vitalsReadIdentity(seed);",
 hooks,
 "const society={tradeSnapshot:()=>data,"+expose+"};",
 "async function existingGet(){const command=null;if(busy)return;",
 admit,
 "busy=true;reading=true;",
 "try{",
 useSlot,
 "const result=await res.json();if(!res.ok)return;",
 beforeAccepted,
 accepted,
 "}finally{",settle,"}}",
 "return {render:()=>{"+render.join('\n')+"},existingGet, snapshot:()=>data,",
 "vitals:()=>vitalsResume};"
].join('\n'));

test('wired BFCache events read once, only paint life and shield, never replace shared state',async()=>{
 const h=harness(),baseline=h.c.snapshot();assert.deepEqual(h.read(),['78/100','11/30']);
 h.leave();h.back();await ticks();assert.equal(h.calls.length,1);
 h.calls[0].resolve(body(format(CID,43,83,14)));await ticks();
 h.window.emit('pageshow',{persisted:true});await ticks();assert.equal(h.calls.length,1);
 assert.deepEqual(h.read(),['83/100','14/30']);assert.equal(h.c.snapshot(),baseline);
 assert.deepEqual(h.stateUpdates,[]);assert.equal(h.syncNotice.hidden,true);
});

test('wired ordinary GET started in this return is reused; no competing fetch',async()=>{
 const h=harness();h.leave();h.document.hidden=false;const normal=h.c.existingGet();h.back();await ticks();
 assert.equal(h.calls.length,1);h.calls[0].resolve(body(format(CID,43,83,14)));await normal;await ticks();
 assert.equal(h.calls.length,1);assert.deepEqual(h.read(),['83/100','14/30']);
 assert.equal(h.stateUpdates.length,1);
});

test('wired ordinary GET arriving second can share a matching display flight',async()=>{
 const h=harness();h.leave();h.back();await ticks();assert.equal(h.calls.length,1);
 const normal=h.c.existingGet();h.calls[0].resolve(body(format(CID,43,83,14)));await normal;await ticks();
 assert.equal(h.calls.length,1);assert.deepEqual(h.read(),['83/100','14/30']);
 assert.equal(h.stateUpdates.length,1);
});

test('wired prior-episode normal GET completes first, then one fresh GET updates HUD',async()=>{
 const h=harness(),normal=h.c.existingGet();await ticks();assert.equal(h.calls.length,1);h.leave();h.back();await ticks();
 assert.equal(h.calls.length,1);h.calls[0].resolve(body(format(CID,42,78,11)));await normal;await ticks();
 assert.equal(h.calls.length,2);assert.deepEqual(h.read(),['78/100','11/30']);
 h.calls[1].resolve(body(format(CID,43,83,14)));await ticks();
 assert.deepEqual(h.read(),['83/100','14/30']);assert.equal(h.stateUpdates.length,1);
});

test('wired old same-role reply cannot lower displayed values; transient failure does not reset',async()=>{
 const h=harness();h.leave();h.back();await ticks();h.calls[0].resolve(body(format(CID,44,83,14)));await ticks();
 h.leave();h.back();await ticks();h.calls[1].resolve(body(format(CID,43,1,0)));await ticks();
 assert.deepEqual(h.read(),['83/100','14/30']);assert.equal(h.syncNotice.hidden,false);
 h.leave();h.back();await ticks();h.calls[2].resolve(body({},503));await ticks();
 assert.deepEqual(h.read(),['83/100','14/30']);assert.equal(h.calls.length,3);assert.equal(h.stateUpdates.length,0);
});

test('wired denial or a different native CID does not show original life or shield',async()=>{
 for(const packet of [body({},401),body(format(OTHER,43,100,30))]){
  const h=harness();h.leave();h.back();await ticks();h.calls[0].resolve(packet);await ticks();
  assert.deepEqual(h.read(),['','']);assert.equal(h.stateUpdates.length,0);assert.equal(h.panel.hidden,true);
 }
});

test('wired no verified CID, ordinary startup or invisible persisted page sends no extra request',async()=>{
 const no=harness(format('',42));no.leave();no.back();await ticks();assert.equal(no.calls.length,0);
 const h=harness();h.window.emit('pageshow',{persisted:false});h.leave();h.window.emit('pageshow',{persisted:true});await ticks();
 assert.equal(h.calls.length,0);assert.deepEqual(no.read(),['78/100','11/30']);
 h.back();await ticks();assert.equal(h.calls.length,1);h.calls[0].resolve(body(format(CID,43,83,14)));await ticks();
});

test('flight refuses prior return reuse and cancels before external slot holder continues',async()=>{
 const sent=[],flight=createVitalsReadFlight((url,opts)=>new Promise((_,reject)=>{
  sent.push(opts);opts.signal.addEventListener('abort',()=>reject(new Error('cancelled')),{once:true});
 }));
 const proof=vitalsReadIdentity(format()),old=flight.open('/qa-read-view',proof,2);
 await ticks();const later=flight.take('/qa-read-view',proof,3,false);assert.ok(later.wait);assert.equal(later.response,undefined);
 await later.wait;await assert.rejects(old,/cancelled/);assert.equal(flight.occupied(),false);assert.equal(sent.length,1);
 assert.equal(sent[0].method,'GET');assert.equal(sent[0].body,undefined);
});

test('wired older shared GET after return cannot roll back a higher accepted ordinary version',async()=>{
 const h=harness(),current=h.c.existingGet();await ticks();h.calls[0].resolve(body(format(CID,44,83,14)));await current;
 assert.deepEqual(h.read(),['83/100','14/30']);
 h.leave();h.document.hidden=false;const older=h.c.existingGet();h.back();await ticks();
 h.calls[1].resolve(body(format(CID,43,7,1)));await older;await ticks();
 assert.equal(h.calls.length,2);assert.deepEqual(h.read(),['83/100','14/30']);assert.equal(h.syncNotice.hidden,false);
});

test('wired asynchronous prior display read cannot paint after another hide and return',async()=>{
 const h=harness();h.leave();h.back();await ticks();assert.equal(h.calls.length,1);
 h.leave();h.back();await ticks();assert.equal(h.calls.length,1);
 h.calls[0].resolve(body(format(CID,43,4,1)));await ticks();
 assert.equal(h.calls.length,2);assert.deepEqual(h.read(),['78/100','11/30']);
 h.calls[1].resolve(body(format(CID,44,83,14)));await ticks();assert.deepEqual(h.read(),['83/100','14/30']);
 assert.equal(h.stateUpdates.length,0);
});
