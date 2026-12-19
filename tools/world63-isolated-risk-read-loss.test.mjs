import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../development/society/world63-isolated-water-effect-issuer.mjs';
import {createIsolatedConditionReadHarness} from '../development/society/world63-isolated-condition-read-harness.mjs';
import {createIsolatedRiskReadLossView} from '../development/society/world63-isolated-risk-read-loss.mjs';
import {bindSceneCondition,bindWornProtection} from '../site/city2d-scene-condition.js';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const parent=read('./world63-isolated-water-vitals.test.mjs');
const start=parent.indexOf('const who='),end=parent.indexOf('\ntest(',start);
assert.ok(start>=0&&end>start);
const {fixture,who,nonce,session,topology,sourceRef,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(start,end)+';return {fixture,who,nonce,session,topology,sourceRef,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const prior=read('./world63-isolated-water-effect-issuer.test.mjs');
const a=prior.indexOf('const issuerOwner='),b=prior.indexOf('\ntest(',a);assert.ok(a>=0&&b>a);
const runtime=Function('fixture','who','nonce','sourceRef','session','topology','clock','assert','initializeIsolatedWaterEffectIssuer',
 prior.slice(a,b)+';return runtime;')(fixture,who,nonce,sourceRef,session,topology,clock,assert,initializeIsolatedWaterEffectIssuer);
async function listen(t,app){
 const server=createServer(async(req,res)=>{
  try{
   const r=await app(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 return 'http://127.0.0.1:'+server.address().port;
}
test('actual local 503 and recovery clears only the advisory; never the committed bars or waiting aid',async t=>{
 const f=runtime(t);f.event();assert.equal(f.issue().ok,true);assert.equal(f.apply().ok,true);
 const before=f.state(),rows=f.rows(),owner=Object.freeze({});
 f.db.exec('PRAGMA query_only=ON');
 const active={...who,session,revision:8,worldMs:clock.worldMs,committedEffect:nonce};
 const readAid=async active=>({active,nonce,source:'isolated-current-aid-state-v1',state:'safe-down-awaiting-aid'});
 const primary=createIsolatedConditionReadHarness({enabled:true,db:f.db,authorize:async()=>active,readAid});
 let health=200,qualification='trained';
 const statuses=[];
 const url=await listen(t,request=>{
  if(new URL(request.url).pathname!=='/risk-fixture')return primary(request);
  statuses.push(health);
  if(health!==200)return Response.json({state:'advisory-temporarily-unavailable'},{status:health});
  return Response.json({active,revision:8,readOnly:true,risk:{mode:'water-advisory',qualification,maySettle:false},
   // This secondary source is not allowed to provide these two values.
   aid:{mode:'claimed-false-clear'},me:{sceneCondition:{health:{value:99,max:100}}}});
 });
 const meters=['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,parentElement,count};
 });
 const hud={hidden:true,querySelectorAll:()=>meters,querySelector:()=>null},paint=bindSceneCondition(hud);
 const pack={hidden:true,textContent:''},worn=bindWornProtection(pack),seen=[];
 const c=createIsolatedRiskReadLossView({enabled:true,owner,readRisk:()=>fetch(url+'/risk-fixture'),
  paint:view=>{seen.push(view);paint(view?.condition);worn.update(view?{me:{sceneCondition:view.condition}}:null,who.scope)}});
 c.activate(owner,active);
 const original=await fetch(url+'/scene-condition');
 assert.equal(original.status,200);assert.equal(original.headers.get('cache-control'),'no-store');
 assert.equal(c.acceptCommitted(owner,{active,source:'isolated-current-authorized-read-v1',readOnly:true,
  revision:8,payload:await original.json()}),true);
 await c.refreshRisk(owner);
 const a1=seen.at(-1);
 assert.equal(a1.risk.qualification,'trained');assert.equal(a1.aid.mode,'safe-down-awaiting-aid');
 assert.deepEqual(meters.map(n=>n.count.textContent),['1/100','6/36','6/6']);
 health=503;
 assert.equal(await c.refreshRisk(owner),false);
 const lost=seen.at(-1);
 assert.deepEqual(lost.risk,{mode:'unknown',qualification:'unknown',maySettle:false});
 assert.strictEqual(lost.condition,a1.condition);assert.strictEqual(lost.aid,a1.aid);
 assert.equal(pack.textContent,'已穿戴防具 · 耐久 6/6');
 qualification='not-qualified';health=200;
 assert.equal(await c.refreshRisk(owner),true);
 assert.equal(seen.at(-1).risk.qualification,'not-qualified');
 assert.strictEqual(seen.at(-1).aid,a1.aid);
 assert.deepEqual(statuses,[200,503,200]);

 const pending=c.refreshRisk(owner);
 c.activate(owner,{...active,cid:'fixture-successor-role',generation:who.generation+1});
 assert.equal(await pending,false);
 assert.equal(seen.at(-1),null);assert.equal(hud.hidden,true);assert.equal(pack.hidden,true);
 assert.equal(c.acceptCommitted(owner,{active,source:'isolated-current-authorized-read-v1',readOnly:true,
  revision:9,payload:{me:{sceneCondition:a1.condition},aid:a1.aid}}),false);
 assert.deepEqual(f.state(),before);assert.deepEqual(f.rows(),rows);
});
