// Deployment-free contract exercise for Fleet's prospective read-only push adapter.
// Node: tools/qa/world63-vitals-push-boundary.mjs EXACT_R139_MAP EXACT_R139_CONDITION
// No timers, remote fetch, authorization changes or production subscriptions.
// Sequence/identity gate below is intentionally a test double, not an implemented API.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [map,condition]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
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
// Proposed boundary contract: invalidate and clear BEFORE awaiting subscription proof;
// only a new authorized full snapshot for this scope/cid/life and strictly newer
// sequence is eligible. This fixture does not force the server to implement seq.
function isolateAdapter(ui){
 const same=(a,b)=>a?.scope===b?.scope&&a?.cid===b?.cid&&a?.generation===b?.generation;
 let current=null,seq=-1;
 return {start(next){current=next;seq=-1;ui.update(null)}, revoke(){this.start(null)},
  push(event){if(!current||event?.readOnly!==true||!same(current,event)||!Number.isSafeInteger(event.sequence)||event.sequence<0||event.sequence<=seq)return false;
    seq=event.sequence;ui.update(event.sceneCondition);return true;
  }};
}
const A={scope:'fixture-world-a',cid:'fixture-cid-a',generation:1},B={...A,cid:'fixture-cid-b'};
const row=(who,sequence,health,shield)=>({...who,readOnly:true,sequence,sceneCondition:{health:{value:health,max:100},shield:{value:shield,max:140}}});
const ui=layout,gate=isolateAdapter(ui);
gate.start(A);
assert.ok(gate.push(row(A,4,91,70)));
const before=ui.sample();
assert.ok(gate.push(row(A,5,82,52)));
const after=ui.sample();
assert.equal(after.health,'82/100');assert.equal(after.shield,'52/140');
assert.equal(after.waterWrites,before.waterWrites);
assert.equal(after.assist,'取消辅助');assert.equal(after.status,'正在沿可通行方向返回岸上。');
assert.equal(gate.push(row(A,4,91,70)),false);
assert.equal(gate.push(row(A,5,100,140)),false);
assert.deepEqual(ui.sample(),after);
gate.start(B);
const waiting=ui.sample();
assert.equal(waiting.visible,false);
assert.equal(waiting.health,'');assert.equal(waiting.shield,'');
assert.equal(gate.push(row(A,6,100,140)),false);
assert.equal(gate.push(row({...B,generation:2},6,100,140)),false);
assert.equal(gate.push({...row(B,8,100,140),readOnly:false}),false);
assert.deepEqual(ui.sample(),waiting);
assert.ok(gate.push(row(B,1,63,12)));
assert.equal(ui.sample().health,'63/100');assert.equal(ui.sample().shield,'12/140');
gate.revoke();
assert.equal(gate.push(row(B,2,63,12)),false);assert.equal(ui.sample().visible,false);
// Document current presentation boundary: unordered old data passed directly
// to the production native binder still renders. It is not a security gate.
ui.update(row(A,0,91,70).sceneCondition);
assert.equal(ui.sample().health,'91/100');assert.equal(ui.sample().visible,true);
console.log(JSON.stringify({coverage:['native publication updates bars without rewriting deep text','protected回岸 notice unchanged','old sequence and duplicate rejected by fixture gate','wait/identity/life/revoke clear before render','direct old packet is accepted by native binder, intentionally negative'],adapter:'fixture only',networkWrites:0}));
