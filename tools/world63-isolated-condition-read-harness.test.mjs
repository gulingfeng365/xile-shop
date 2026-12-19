import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../development/society/world63-isolated-water-effect-issuer.mjs';
import {createIsolatedConditionReadHarness} from '../development/society/world63-isolated-condition-read-harness.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {bindSceneCondition} from '../site/city2d-scene-condition.js';

const source=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const parent=source('./world63-isolated-water-vitals.test.mjs');
const start=parent.indexOf('const who='),end=parent.indexOf('\ntest(',start);
assert.ok(start>=0&&end>start);
const {fixture,who,nonce,session,topology,sourceRef,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(start,end)+';return {fixture,who,nonce,session,topology,sourceRef,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const prior=source('./world63-isolated-water-effect-issuer.test.mjs');
const a=prior.indexOf('const issuerOwner='),b=prior.indexOf('\ntest(',a);
assert.ok(a>=0&&b>a);
const runtime=Function('fixture','who','nonce','sourceRef','session','topology','clock','assert','initializeIsolatedWaterEffectIssuer',
 prior.slice(a,b)+';return runtime;')(fixture,who,nonce,sourceRef,session,topology,clock,assert,initializeIsolatedWaterEffectIssuer);
function hud(){
 const rows=['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,parentElement,count};
 });
 const injury={hidden:true,textContent:''},panel={hidden:true,querySelectorAll:()=>rows,querySelector:()=>injury};
 return {rows,injury,panel,render:bindSceneCondition(panel),labels:()=>rows.map(r=>r.count.textContent)};
}
async function onLoopback(t,app){
 const server=createServer(async (req,res)=>{
  try{
   const out=await app(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text());
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 return 'http://127.0.0.1:'+server.address().port;
}
test('real local read endpoint: risk is advisory, explicit settled aid state is current-role only',async t=>{
 const f=runtime(t),surface=hud(),before=f.state();
 const scope={...who,session,worldMs:clock.worldMs};
 let active={...scope,revision:7},aidEvidence=null,flip=false;
 const alert={mode:'verified-deep-observation',qualification:'unknown',maySettle:false};
 const href=await onLoopback(t,createIsolatedConditionReadHarness({enabled:true,db:f.db,
  authorize:async r=>r.headers.get('x-fixture-local-view')==='test-only-local' ? active : null,
  readBaseline:async pin=>{const state=f.state();return state.revision===pin.revision?
   {active:pin,condition:sceneCondition(JSON.parse(state.snapshot),pin.worldMs)}:null},
  readRisk:async pin=>{
   if(flip){flip=false;active={...active,cid:'other-current-life'};}
   return {active:pin,state:alert};
  },
  readAid:async()=>aidEvidence
 }));
 const get=(path='/scene-condition',init={})=>fetch(href+path,{headers:{'x-fixture-local-view':'test-only-local'},...init});
 assert.equal((await get('/scene-condition',{method:'POST'})).status,405);
 assert.equal((await get('/scene-condition?actor=other')).status,404);
 assert.equal((await get('/scene-condition',{headers:{}})).status,401);
 const preview=await get();
 assert.equal(preview.status,200);assert.equal(preview.headers.get('cache-control'),'no-store');
 const got=await preview.json();
 assert.deepEqual(got.risk,{mode:'water-advisory',qualification:'unknown',maySettle:false});
 assert.equal(got.aid,undefined);
 surface.render(got.me.sceneCondition);assert.deepEqual(surface.labels(),['6/100','11/36','6/6']);
 assert.deepEqual((await (await get()).json()).me.sceneCondition,got.me.sceneCondition);
 assert.deepEqual(f.state(),before);assert.deepEqual(f.rows(),[0,0,0,0]);

 f.event();assert.equal(f.issue().ok,true);assert.equal(f.apply().ok,true);
 active={...scope,revision:8,committedEffect:nonce};
 const after=await(await get()).json();
 surface.render(after.me.sceneCondition);assert.deepEqual(surface.labels(),['1/100','6/36','6/6']);
 assert.equal(surface.injury.textContent,'需要救助');
 assert.equal(after.aid,undefined,'floor alone never invents a downed/aid state');
 aidEvidence={active:{...active},source:'isolated-current-aid-state-v1',nonce,state:'safe-down-awaiting-aid'};
 const approved=await(await get()).json();
 assert.deepEqual(approved.aid,{mode:'safe-down-awaiting-aid',label:'当前处于安全倒地状态，等待救助。'});
 const serialized=JSON.stringify(approved);
 for(const privateRef of [who.uid,who.cid,who.scope,nonce,session])assert.equal(serialized.includes(privateRef),false);
 const recovered=f.state();assert.deepEqual(f.rows(),[1,1,1,1]);assert.deepEqual(f.state(),recovered);
 const trustworthy=active;flip=true;
 const stale=await get();assert.equal(stale.status,409);assert.deepEqual(await stale.json(),{state:'condition-unavailable'});
 surface.render(null);assert.equal(surface.panel.hidden,true);
 assert.equal((await get()).status,409);active=trustworthy;
 aidEvidence={...aidEvidence,active:{...aidEvidence.active,generation:1}};
 assert.equal((await(await get()).json()).aid,undefined);
 assert.deepEqual(f.state(),recovered);assert.deepEqual(f.rows(),[1,1,1,1]);
});
