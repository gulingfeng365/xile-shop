import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../../development/society/world63-isolated-water-effect-issuer.mjs';
import {createIsolatedConditionReadHarness} from '../../development/society/world63-isolated-condition-read-harness.mjs';
import {createIsolatedWaterStateBoundary,isolatedWaterStateBoundaryPolicy} from '../../development/society/world63-isolated-water-state-boundary.mjs';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

const local=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const candidate=process.env.XILE_R139_READ_PREFLIGHT;
assert.ok(candidate,'supply the local 7fc38d development/release/preflight-r139-vitals-read-receiver-ordinary-qa.json');
const archive=readFileSync(candidate.startsWith('file:')?new URL(candidate):candidate);
assert.equal(createHash('sha1').update('blob '+archive.byteLength+'\0').update(archive).digest('hex'),
 '9ee9ead899c2ce57ffe5d8660c98f27025b70751');
const manifest=JSON.parse(archive);
assert.ok(manifest.status.startsWith('HOLD:'));
assert.equal(manifest.before,manifest.rollback);
const source=manifest.groups['/city2d-society.js'][0][1];
const start=source.indexOf('export function createSceneConditionReadGate'),end=source.indexOf('\n\nexport function connect');
assert.ok(start>=0&&end>start);
const readGate=Function(source.slice(start,end).replace('export function','function')+';return createSceneConditionReadGate;')();

const parent=local('../world63-isolated-water-vitals.test.mjs');
const s=parent.indexOf('const who='),e=parent.indexOf('\ntest(',s);assert.ok(s>=0&&e>s);
const {fixture,who,nonce,session,topology,sourceRef,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(s,e)+';return {fixture,who,nonce,session,topology,sourceRef,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const previous=local('../world63-isolated-water-effect-issuer.test.mjs');
const a=previous.indexOf('const issuerOwner='),b=previous.indexOf('\ntest(',a);assert.ok(a>=0&&b>a);
const runtime=Function('fixture','who','nonce','sourceRef','session','topology','clock','assert','initializeIsolatedWaterEffectIssuer',
 previous.slice(a,b)+';return runtime;')(fixture,who,nonce,sourceRef,session,topology,clock,assert,initializeIsolatedWaterEffectIssuer);

test('cold launch in read-only production profile: original HUD projection only, all new state paths inert',async t=>{
 const f=runtime(t);
 f.event(); // malicious policy assumption: even a full fixture source is present
 f.db.exec('PRAGMA query_only=ON');
 const before=f.state(),rows=f.rows();
 const liveA={...who,session,revision:7};
 // Earlier formal GET shape only. This fixture is not an actual user request.
 const legacyProjection={health:{value:100,max:100},shield:{value:30,max:30},swimTrained:false};
 const meters=['health','shield'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {value:0,max:1,dataset:{vital},parentElement,count};
 });
 const hud={hidden:true,querySelectorAll:()=>meters,querySelector:()=>null},render=bindSceneCondition(hud);
 const gate=readGate(render),ordinary={readOnly:true,worldVersion:7,visualReturnScope:who.scope,
  me:{generation:1,sceneCondition:legacyProjection}};
 assert.equal(gate.accept(gate.issue(),ordinary),true);
 assert.deepEqual(meters.map(x=>x.count.textContent),['100/100','30/30']);
 const oldActionEcho={...ordinary,readOnly:false,me:{...ordinary.me,sceneCondition:{
  health:{value:1,max:100},shield:{value:0,max:30}}}};
 assert.equal(gate.accept(gate.issue(),oldActionEcho),false);
 assert.equal(hud.hidden,true);

 let touched=0;
 const unexpected=()=>{touched++;throw Error('new launch write callback used')};
 const boundary=createIsolatedWaterStateBoundary({policy:isolatedWaterStateBoundaryPolicy,owner:where(),db:{prepare:unexpected},
  env:{SOCIETY:'production',WORLD63_DUAL_PHASE:'isolated-v1'},enableWrites:true,
  readCurrentIdentity:async()=>liveA,readSnapshot:async()=>legacyProjection,
  issueExisting:unexpected,consumeExisting:unexpected});
 assert.deepEqual(await boundary(where(),{readOnly:true}),{mode:'read-only',view:legacyProjection});
 assert.deepEqual(await boundary(where(),{readOnly:false,nonce}),{mode:'no-op',reason:'writes-disabled'});
 const notMounted=createIsolatedConditionReadHarness({db:f.db,authorize:unexpected,readAid:unexpected});
 assert.equal((await notMounted(new Request('http://fixture.invalid/scene-condition'))).status,404);
 assert.equal(touched,0);
 assert.deepEqual(f.state(),before);assert.deepEqual(f.rows(),rows);
});
const ticket=Object.freeze({});
function where(){return ticket;}
