import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/r850-g10-four-society-cross.json',import.meta.url),'utf8'));
const {spans}=fixture;
const directManufacturing={type:'duty',op:'manufacturing-batch'};
const clinicCommand={type:'clinic',firm:4};
const marketCommand={type:'purchase',sale:5,price:80,bid:1};
const examCommand={type:'exam',op:'cancel',firm:7,role:1,ticket:6,scope:'a'.repeat(64)};
const plain=o=>JSON.parse(JSON.stringify(o));
function harness(){
 const storage=new Map(),requests=[],waiters=[],responses=[];
 let sequence=0;
 const c={storage,requests,waiting:waiters,responses,
  world63OwnerPlay:true,world63ReadOnly:false,visualReturnScope:'a'.repeat(64),sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,
  data:{me:{cid:'fixture-role',generation:1,firm:7,role:1},firms:Array.from({length:12},(_,i)=>({sector:i})),paused:false},
  tab:5,city:0,busy:false,pending:null,reading:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,
  dialog:{open:true,addEventListener(){}},document:{hidden:false,body:{hasAttribute:()=>false}},
  roleGeneration:d=>d?.me?.generation,notice:{textContent:''},status:{textContent:''},body:{querySelector:()=>null},
  root:{isConnected:true},render(){},el(){},button(){},
  sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  crypto:{subtle:webcrypto.subtle,randomUUID:()=>('fixture-request-'+(++sequence))},TextEncoder,Uint8Array,
  overviewGrace:{clear(){},flush(){}},ownerLease:{epoch:()=>0},clinicFlight:null,updateIndustryControls:null,
  towns:[],endpoint:'/fixture/society',overviewCrew:()=>0,localCity:()=>0,performance:{now:()=>0},
  volunteerPending:{sent(){}},commandQueue:[],showCommunications(){},incident:{error(){}},cab:{active:()=>false,error(){}},
  pendingCommandWarning:'fixture unresolved',flushPending(){},readSceneOnWake(){},
  readSocietyResponse:async r=>r.result,
  fetch:async(url,options)=>{const req={url,body:JSON.parse(options.body),headers:options.headers};requests.push(req);waiters.shift()?.();return new Promise(resolve=>responses.push(resolve))}
 };
 vm.createContext(c);
 vm.runInContext(Object.values({role:spans.role,school:spans.school,manufacturing:spans.manufacturing,care:spans.care,sync:spans.sync}).join('\n')+'\nfunction marketGateCurrent(){'+spans.market+'return playerMarketGate}\nObject.assign(globalThis,{manufacturingSubmit,manufacturingContext,manufacturingRecovery,careContext,formalCareRecovery,submitFormalCare,sync,educationClickGate,formalStudentSelection,volunteerScope,volunteerCurrent,marketGateCurrent})',c);
 return {c,storage,requests,async waitFor(n){while(requests.length<n)await new Promise(resolve=>waiters.push(resolve))},finish(status,error){const r=responses.shift();assert.ok(r,'outstanding fetch');r({status,ok:false,result:{error}})}};
}
test('shared sync exact R850 candidate: ambiguous manufacturing and nursing retain distinct IDs; unrelated guarded market/education cannot enqueue while busy',async()=>{
 const h=harness(),{c}=h;const m=c.manufacturingContext(),n=c.careContext();
 const p=c.manufacturingSubmit(m,c.root,directManufacturing);
 await h.waitFor(1);assert.equal(c.busy,true);assert.equal(h.requests[0].body.op,'manufacturing-batch');const mr=h.requests[0].body.request;
 assert.equal(c.manufacturingRecovery.read(m).record.request,mr);
 const gate=c.marketGateCurrent();assert.equal(gate(c.root,marketCommand,()=>true),false);
 const eGate=c.educationClickGate({current:()=>true,busy:()=>c.busy,feedback:()=>{}});
 assert.equal(eGate(c.root,()=>c.sync(examCommand),{mutate:true})(),false);
 await c.submitFormalCare(n,c.root);assert.equal(h.requests.length,1);assert.equal(c.commandQueue.length,0);assert.equal(c.formalCareRecovery.read(n).state,'empty');
 h.finish(503,'fixture unavailable');await p;assert.equal(c.pending,null);assert.equal(c.busy,false);assert.equal(c.manufacturingRecovery.read(m).record.request,mr);
 const p2=c.submitFormalCare(n,c.root);await h.waitFor(2);assert.deepEqual(plain(h.requests[1].body),{...clinicCommand,request:h.requests[1].body.request});const cr=h.requests[1].body.request;assert.notEqual(cr,mr);assert.equal(c.formalCareRecovery.read(n).record.request,cr);
 assert.equal(gate(c.root,marketCommand,()=>true),false);assert.equal(eGate(c.root,()=>c.sync(examCommand),{mutate:true})(),false);
 h.finish(503,'fixture unavailable');await p2;assert.equal(c.pending,null);assert.equal(c.manufacturingRecovery.read(m).record.request,mr);assert.equal(c.formalCareRecovery.read(n).record.request,cr);assert.equal(c.commandQueue.length,0);
 // Confirm read and explicitly re-use only the original manufacturing ID.
 assert.equal(await c.manufacturingRecovery.arm(m,()=>true),true);const mRetry=c.manufacturingSubmit(m,c.root,null,true);await h.waitFor(3);assert.equal(h.requests[2].body.request,mr);h.finish(409,'需现有正式操作岗位、实际到岗及保留量余量');await mRetry;assert.equal(c.manufacturingRecovery.read(m).state,'empty');assert.equal(c.formalCareRecovery.read(n).record.request,cr);
 const confirmed=await c.formalCareRecovery.confirmRead(n,c.data.me,()=>true);assert.equal(confirmed,'retry-ready');const cRetry=c.submitFormalCare(n,c.root,true);await h.waitFor(4);assert.equal(h.requests[3].body.request,cr);h.finish(409,'当前无需护理。');await cRetry;assert.equal(c.formalCareRecovery.read(n).record.rejected,true);assert.equal(await c.formalCareRecovery.confirmRead(n,c.data.me,()=>true),'rejected');assert.equal(c.formalCareRecovery.read(n).state,'empty');
 assert.equal(c.pending,null);assert.equal(c.commandQueue.length,0);
});
test('dual asynchronous starts: one shared busy slot, different business records, no second unaudited request',async()=>{
 const h=harness(),{c}=h;
 const t1=c.manufacturingContext(),t2=c.careContext();const a=c.manufacturingSubmit(t1,c.root,directManufacturing),b=c.submitFormalCare(t2,c.root);
 await h.waitFor(1);await new Promise(resolve=>setTimeout(resolve,25));assert.equal(h.requests.length,1);assert.equal(c.commandQueue.length,0);
 const sent=h.requests[0].body;if(sent.type==='clinic'){assert.equal(c.manufacturingRecovery.read(t1).state,'empty');assert.equal(c.formalCareRecovery.read(t2).record.request,sent.request)}else{assert.equal(c.formalCareRecovery.read(t2).state,'empty');assert.equal(c.manufacturingRecovery.read(t1).record.request,sent.request)}
 h.finish(503,'fixture unavailable');await Promise.all([a,b]);assert.equal(c.pending,null);assert.equal(c.busy,false);
});
test('unguarded malformed or direct manufacturing calls cannot use shared generic sync; separate market valid selection still uses normal ID',async()=>{
 const h=harness(),{c}=h;
 const outcome=await c.sync(directManufacturing);assert.match(outcome.error,/原请求编号/);assert.equal(h.requests.length,0);
 const wrong=await c.sync({type:'sell',op:'manufacturing-inspect',item:6,price:1});assert.match(wrong.error,/原请求编号/);assert.equal(h.requests.length,0);
 const p=c.marketGateCurrent()(c.root,marketCommand,()=>true);await h.waitFor(1);assert.deepEqual(plain(h.requests[0].body),{...marketCommand,request:'fixture-request-1'});h.finish(409,'fixture stale quote');await p;assert.equal(c.pending,null);assert.equal(c.commandQueue.length,0);
 const p2=c.educationClickGate({current:()=>true,busy:()=>c.busy,feedback:()=>{}})(c.root,()=>c.sync(examCommand),{mutate:true})();await h.waitFor(2);assert.deepEqual(plain(h.requests[1].body),{...examCommand,request:'fixture-request-2'});h.finish(409,'fixture stale paper');await p2;assert.equal(c.pending,null);
 const selected=c.formalStudentSelection.reconcile(c.volunteerScope());assert.equal(selected,'self');assert.equal(c.formalStudentSelection.choose(c.volunteerScope(),'child'),true);c.data.me.generation=2;assert.equal(c.formalStudentSelection.reconcile(c.volunteerScope()),'self');
});
