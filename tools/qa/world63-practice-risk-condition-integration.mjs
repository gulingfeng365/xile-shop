import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../../development/society/world63-isolated-water-vitals-provenance.mjs';
import {createIsolatedConditionReadHarness} from '../../development/society/world63-isolated-condition-read-harness.mjs';
import {createIsolatedOrderedConditionView} from '../../development/society/world63-isolated-ordered-condition-view.mjs';
import {createIsolatedRiskReadLossView} from '../../development/society/world63-isolated-risk-read-loss.mjs';
import {sceneCondition} from '../../development/society/player-scene-condition.mjs';
import {bindSceneCondition,bindWornProtection} from '../../site/city2d-scene-condition.js';

// Use the local e5fc0068 Sol worktree, never a live account:
// XILE_SWIM_PRACTICE_FILE=/path/development/society/world63-swim-practice.mjs node --test tools/qa/world63-practice-risk-condition-integration.mjs
const f=process.env.XILE_SWIM_PRACTICE_FILE;
assert.ok(f);
const practiceURL=f.startsWith('file:')?new URL(f):pathToFileURL(f);
assert.equal(practiceURL.protocol,'file:');
const ledgerURL=new URL('./world63-swim-practice-sqlite.mjs',practiceURL);
for(const [url,sha] of [[practiceURL,'cc1a475cd733a34eb8a254e26ccc2130b8fe4c0a'],[ledgerURL,'25262f32db941c81f27ffacd6cac7f6c1e4d403b']]){
 const blob=readFileSync(url);
 assert.equal(createHash('sha1').update('blob '+blob.byteLength+'\0').update(blob).digest('hex'),sha);
}
const {createWorld63SwimPracticeSessions,createWorld63SwimPracticeHandler,isolatedSwimPracticePolicy}=await import(practiceURL.href);
const {openWorld63SwimPracticeSqlite}=await import(ledgerURL.href);
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const inherited=read('../world63-isolated-water-vitals.test.mjs');
const start=inherited.indexOf('const who='),end=inherited.indexOf('\ntest(',start);
assert.ok(start>=0&&end>start);
const {fixture,who,session}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 inherited.slice(start,end).replace("uid:'water-fixture-actor',cid:'water-fixture-current',generation:2,worldEpoch:'fixture-water-init'",
  "uid:'practice-account-A',cid:'practice-CID-A',generation:1,worldEpoch:'practice-epoch-A'")+';return {fixture,who,session};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);

async function listen(t,app){
 const server=createServer(async(req,res)=>{
  try{
   let body='';for await(const s of req)body+=s;
   const here='http://127.0.0.1:'+server.address().port;
   const r=await app(new Request(here+req.url,{method:req.method,headers:req.headers,...(body?{body}:{})}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 return 'http://127.0.0.1:'+server.address().port;
}
test('actual practice passes and revokes; only risk changes, readiness clears on successor role',async t=>{
 const sim=fixture(t),ledger=openWorld63SwimPracticeSqlite(),owner=Object.freeze({});
 t.after(()=>ledger.close());
 const active={...who,session,revision:7,worldMs:1500};
 const identity={worldEpoch:who.worldEpoch,scope:who.scope,session,cid:who.cid,generation:who.generation};
 const epoch={id:who.worldEpoch,at:1000},person={key:who.uid,cid:who.cid,generation:who.generation};
 const prior=JSON.parse(sim.state().snapshot);
 sim.db.prepare('UPDATE fixture_vital_actor SET snapshot=?').run(JSON.stringify({
  ...prior,health:74,vitals:{...prior.vitals,natural:19}
 }));
 const original=sim.state();
 sim.db.exec('PRAGMA query_only=ON');
 const practice=createWorld63SwimPracticeSessions(isolatedSwimPracticePolicy,{ledger});
 const practiceToken=practice.open('A');
 const practiceRead=createWorld63SwimPracticeHandler({html:'<main data-isolated-swim-practice></main>',sessions:practice});
 const readPrimary=createIsolatedConditionReadHarness({enabled:true,db:sim.db,authorize:async()=>active,
  readBaseline:async active=>({active,condition:sceneCondition(JSON.parse(sim.state().snapshot),1500)})});
 let riskStatus=200;
 const site=await listen(t,req=>{
  const path=new URL(req.url).pathname;
  if(path.startsWith('/practice/'))return practiceRead(req);
  if(path!=='/advisory-fixture')return readPrimary(req);
  if(riskStatus===503)return Response.json({status:'advisory-unavailable'},{status:503});
  const found=ledger.read(person,epoch).proof;
  return Response.json({readOnly:true,active:identity,revision:active.revision,risk:{
   mode:'water-advisory',maySettle:false,qualification:found?'trained':'unknown'}});
 });
 const cookie={cookie:'practice_role='+practiceToken};
 const rows=['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,parentElement,count};
 });
 const panel={hidden:true,querySelectorAll:()=>rows,querySelector:()=>null};
 const draw=bindSceneCondition(panel),bag={hidden:true,textContent:''},wear=bindWornProtection(bag),frames=[];
 const risk=createIsolatedRiskReadLossView({enabled:true,owner,readRisk:()=>fetch(site+'/advisory-fixture'),
  paint:value=>{frames.push(value);draw(value?.condition);wear.update(value?{me:{sceneCondition:value.condition}}:null,who.scope)}});
 risk.activate(owner,identity);
 const ordered=createIsolatedOrderedConditionView({owner,render:view=>{
  if(view)risk.acceptCommitted(owner,{active:identity,source:'isolated-current-authorized-read-v1',
   readOnly:true,revision:active.revision,payload:{me:{sceneCondition:view}}});
 }});
 ordered.activate(owner,identity);
 const received=await(await fetch(site+'/scene-condition')).json();
 const condition=received.me.sceneCondition;
 assert.deepEqual([condition.health.value,condition.shield.value,condition.protection.value],[74,25,6]);
 // These are the already held, same-cut values in this local authorized fixture.
 const main={source:'isolated-current-avatar-condition-v1',status:'committed',active:identity,revision:7,
  current:{health:condition.health,naturalShield:{value:19,max:30},swimTrained:condition.swimTrained},
  worn:{source:'isolated-current-issued-slots-v1',active:identity,revision:7,
   projection:{sceneCondition:condition,slots:{helmet:'verified',vest:'not-worn'}}}};
 assert.equal(ordered.receive(owner,main).accepted,true);
 await risk.refreshRisk(owner);assert.equal(frames.at(-1).risk.qualification,'unknown');
 const before=frames.at(-1).condition;
 for(const action of ['start','right','up','right','right','down','down','right','up']){
  const r=await fetch(site+'/practice/action',{method:'POST',
   headers:{...cookie,origin:site,'content-type':'application/json'},body:JSON.stringify({action})});
  assert.equal(r.status,200);
 }
 const trained=await(await fetch(site+'/practice/state',{headers:cookie})).json();
 assert.equal(trained.receipt.outcome,'passed');assert.deepEqual([trained.health,trained.shield],[74,19]);
 assert.equal(ordered.receive(owner,{...main,source:'isolated-swim-practice-receipt-v1',revision:900,
  practice:trained.receipt}).mode,'unrecognized-source');
 await risk.refreshRisk(owner);assert.equal(frames.at(-1).risk.qualification,'trained');
 assert.strictEqual(frames.at(-1).condition,before);
 practice.revokeQualification('A'); // dedicated private training ledger only
 assert.equal(ledger.read(person,epoch).proof,null);
 riskStatus=503;await risk.refreshRisk(owner);
 assert.equal(frames.at(-1).risk.mode,'unknown');assert.strictEqual(frames.at(-1).condition,before);
 riskStatus=200;await risk.refreshRisk(owner);
 assert.equal(frames.at(-1).risk.qualification,'unknown');assert.strictEqual(frames.at(-1).condition,before);
 assert.deepEqual(rows.map(x=>x.count.textContent),['74/100','25/36','6/6']);

 const later={...identity,cid:'practice-next-life',generation:2};
 const pending=risk.refreshRisk(owner);
 risk.activate(owner,later);ordered.activate(owner,later);
 assert.equal(ordered.receive(owner,main).mode,'different-life');
 assert.equal(await pending,false);assert.equal(frames.at(-1),null);
 assert.equal(panel.hidden,true);assert.equal(bag.hidden,true);
 assert.deepEqual(sim.state(),original);assert.equal(sim.count(),0);
});
