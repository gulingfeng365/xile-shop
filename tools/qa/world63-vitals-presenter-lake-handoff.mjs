// Offline: Node 24+, actual Fleet presenter on SQLite :memory: + decoded immutable R139 UI.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {initializeIsolatedPinnedWaterConsumer} from '../../development/society/world63-isolated-water-vitals-provenance.mjs';
import {readIsolatedCommittedCondition} from '../../development/society/world63-isolated-committed-condition-presenter.mjs';
// node tools/qa/world63-vitals-presenter-lake-handoff.mjs EXACT_MAP EXACT_CONDITION
const [map,condition]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
const source=(p)=>readFileSync(new URL(p,import.meta.url),'utf8');
const a=map.indexOf('function showLakeStatus('),b=map.indexOf('function steer(',a);
assert.ok(a>=0&&b>a);
const view=map.slice(a,b);
const vital=condition.split('// The backpack reads')[0].replace('export function bindSceneCondition','function bindSceneCondition');
const layout=Function(`
 const node=()=>({textContent:'',hidden:true});
 const waterLabel=node();let text='',waterWrites=0;Object.defineProperty(waterLabel,'textContent',{get:()=>text,set:v=>{text=v;waterWrites++}});
 const nodes={world63Lake:node(),world63LakeStatus:waterLabel,world63LakeAssist:node(),status:{textContent:'正在沿可通行方向返回岸上。'}};
 const $=id=>nodes[id],tell=x=>nodes.status.textContent=x;
 let shoreAssist={x:1,y:2};const canAssistShore=()=>true,lakeSwimAssessment=()=> 'unknown';
 const meters=['health','shield','protection'].map(vital=>{const count=node();return {dataset:{vital},value:0,max:0,count,parentElement:{hidden:true,querySelector:()=>count}}});
 const injury=node();
 const panel={hidden:true,querySelectorAll:()=>meters,querySelector:()=>injury};
 `+view+vital+`
 const paint=bindSceneCondition(panel);
 return {update(p){paint(p);showLakeStatus({kind:'deep'})}, sample(){return {visible:!panel.hidden,
   health:meters[0].count.textContent,shield:meters[1].count.textContent,water:text,waterWrites,
   assist:nodes.world63LakeAssist.textContent,status:nodes.status.textContent}}};
`)();

const orig=source('../world63-isolated-water-vitals.test.mjs'), p=orig.indexOf('const who='),q=orig.indexOf('\ntest(',p);
assert.ok(p>=0&&q>p);
const {fixture,who,nonce,sourceRef,session,topology}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 orig.slice(p,q)+';return {fixture,who,nonce,sourceRef,session,topology};')(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const prev=source('../world63-isolated-water-vitals-provenance.test.mjs'),a2=prev.indexOf('const clock='),b2=prev.indexOf('\ntest(',a2);
assert.ok(a2>=0&&b2>a2);
const witness=Function('who','nonce','sourceRef','session','topology',prev.slice(a2,b2)+';return witness;')(who,nonce,sourceRef,session,topology);
const active={...who,session,revision:8,worldMs:1500};
const f=fixture({after:()=>{}}), ui=layout;
try{
 f.put();witness(f.db);assert.equal(f.apply().ok,true);
 ui.update(null);const initial=ui.sample();
 const reading=readIsolatedCommittedCondition(f.db,active,nonce);assert.ok(reading);
 const state=f.state(), count=f.count();
 ui.update(reading);
 const committed=ui.sample();
 assert.equal(committed.health,'1/100');assert.equal(committed.shield,'6/36');
 assert.equal(committed.waterWrites,initial.waterWrites);
 assert.equal(committed.status,'正在沿可通行方向返回岸上。');
 assert.equal(committed.assist,'取消辅助');
 const switched=readIsolatedCommittedCondition(f.db,{...active,cid:'next-fixture-cid'},nonce);
 assert.equal(switched,null);ui.update(switched);
 assert.deepEqual(ui.sample(),{...committed,health:'',shield:'',visible:false});
 assert.deepEqual(f.state(),state);assert.equal(f.count(),count);
 // Re-read original authorized fixture, then invalidate its read authority.
 ui.update(readIsolatedCommittedCondition(f.db,active,nonce));
 f.db.exec("UPDATE fixture_water_qualification SET status='withdrawn'");
 const revoked=readIsolatedCommittedCondition(f.db,active,nonce);assert.equal(revoked,null);ui.update(revoked);
 assert.deepEqual(ui.sample(),{...committed,health:'',shield:'',visible:false});
 assert.deepEqual(f.state(),state);assert.equal(f.count(),count);
 console.log('3/3 committed projection, changed CID, and same-CID revoked proof; real Fleet presenter + R139 HUD via offline SQLite');
}finally{f.db.close()}
