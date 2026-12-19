// Offline Node loopback of delayed official-shape projections, no network.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [map,condition,society]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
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

const i=society.indexOf('export function createSceneConditionReadGate('), j=society.indexOf('export function connect(',i);
assert.ok(i>=0&&j>i);
const create=Function(society.slice(i,j).replace('export function','function')+'return createSceneConditionReadGate')();
const ui=layout, gate=create(p=>ui.update(p)),scope='a'.repeat(64);
const packet=(cid,worldVersion,health)=>({readOnly:true,visualReturnScope:scope,worldVersion,
 me:{cid,generation:1,sceneCondition:{health:{value:health,max:100},shield:{value:40,max:100}}}});
const send=packet=>gate.accept(gate.issue(),packet);
const A='fixture-a',B='fixture-b';assert.ok(send(packet(A,1,91)));
const before=ui.sample(),late=gate.issue();
let unblock;const delayed=new Promise(resolve=>{unblock=resolve}).then(x=>gate.accept(late,x));
gate.revoke();assert.equal(ui.sample().visible,false);
unblock(packet(A,2,77));assert.equal(await delayed,false);assert.equal(ui.sample().health,'');
assert.ok(send(packet(A,3,54)));
assert.equal(send(packet(A,2,77)),false);assert.equal(ui.sample().health,'54/100');
assert.equal(ui.sample().status,before.status);assert.equal(ui.sample().waterWrites,before.waterWrites);
assert.equal(send(packet(B,4,80)),false);assert.equal(ui.sample().visible,false);
assert.equal(send(packet(A,5,100)),false);assert.equal(ui.sample().health,'');
assert.match(society,/conditionGate\?\.revoke\(\);sessionRejected=true/);
assert.match(society,/if\(!command\)conditionGate\?\.accept\(conditionRead,result\)/);
console.log('5/5: immediate clear, delayed discard, same life reproof, old D1 revision, CID switch latch; same native shore text');
