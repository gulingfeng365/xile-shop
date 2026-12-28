import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/r850-g10-six-society-cross.json',import.meta.url),'utf8'));
const {spans}=fixture;
const directManufacturing={type:'duty',op:'manufacturing-batch'};
const clinicCommand={type:'clinic',firm:4};
const marketCommand={type:'purchase',sale:5,price:80,bid:1};
const examCommand={type:'exam',op:'cancel',firm:7,role:1,ticket:6,scope:'a'.repeat(64)};
const plain=o=>JSON.parse(JSON.stringify(o));
function harness(){
 const storage=new Map(),requests=[],waiters=[],responses=[],events={},controls=[],proofNode={textContent:'fixture old'},refreshNode={disabled:false};
 let sequence=0;
 const c={storage,requests,waiting:waiters,responses,
  world63OwnerPlay:true,world63ReadOnly:false,visualReturnScope:'a'.repeat(64),sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,
  data:{me:{cid:'fixture-role',generation:1,firm:7,role:1,energy:40,training:{7:1},xp:{7:4}},firms:Array.from({length:12},(_,i)=>({sector:i,reputation:60})),paused:false,preview:false,trafficClock:{paused:false},worldVersion:2,visualReturnScope:'a'.repeat(64),tick:10,projects:[{id:7,city:0,kind:'library',finished:false,volunteered:false,due:22}]},
  tab:6,city:0,sector:7,firm:7,syncAfterError:false,sceneClock:{ready:()=>true},busy:false,pending:null,reading:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,
  dialog:{open:true,addEventListener:(name,fn)=>{(events['dialog:'+name]??=[]).push(fn)}},document:{hidden:false,body:{hasAttribute:()=>false},addEventListener:(name,fn)=>{(events['document:'+name]??=[]).push(fn)}},window:{addEventListener:(name,fn)=>{(events['window:'+name]??=[]).push(fn)}},
  roleGeneration:d=>d?.me?.generation,notice:{textContent:''},status:{textContent:''},body:{querySelector:()=>null,querySelectorAll:k=>k.includes('proof')?[proofNode]:[refreshNode]},
  root:{isConnected:true},render(){},el(){return {textContent:'',setAttribute(){}}},button(root,label,click,disabled=false){const b={label,click,disabled,setAttribute(){}};controls.push(b);return b},
  sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  crypto:{subtle:webcrypto.subtle,randomUUID:()=>('fixture-request-'+(++sequence))},TextEncoder,Uint8Array,
  overviewGrace:{clear(){},flush(){}},ownerLease:{epoch:()=>0},clinicFlight:null,updateIndustryControls:null,
  towns:[],endpoint:'/fixture/society',overviewCrew:()=>0,localCity:()=>0,performance:{now:()=>0},
  volunteerPending:{sent(){}},commandQueue:[],showCommunications(){},incident:{error(){}},cab:{active:()=>false,error(){}},
  pendingCommandWarning:'fixture unresolved',flushPending(){},readSceneOnWake(){},
  readSocietyResponse:async r=>r.result,
  fetch:async(url,options)=>{const req={url,body:options.body?JSON.parse(options.body):null,headers:options.headers};requests.push(req);waiters.shift()?.();return new Promise(resolve=>responses.push(resolve))}
 };
 vm.createContext(c);
 vm.runInContext(Object.values({role:spans.role,school:spans.school,manufacturing:spans.manufacturing,care:spans.care,sync:spans.sync,helper:spans.helper.replace('export function','function'),tutor:spans.tutor+'return null;};',career:spans.career}).join('\n')+'\nfunction marketGateCurrent(){'+spans.market+'return playerMarketGate}\nObject.assign(globalThis,{manufacturingSubmit,manufacturingContext,manufacturingRecovery,careContext,formalCareRecovery,submitFormalCare,sync,educationClickGate,formalStudentSelection,volunteerScope,volunteerCurrent,marketGateCurrent,action,g10ReadPromotionEvidence,g10PromotionOverviewVerified,g10ClearPromotionReadouts,readTutorTicket:()=>nightSchoolTutorRetry})',c);
 return {c,storage,requests,controls,proofNode,refreshNode,events,async waitFor(n){while(requests.length<n)await new Promise(resolve=>waiters.push(resolve))},finish(status,error){const r=responses.shift();assert.ok(r,'outstanding fetch');r({status,ok:false,result:{error}})},finishResult(result){const r=responses.shift();assert.ok(r);r({status:200,ok:true,result})}};
}

const tutorCommand={type:'tutor',project:7};
function tutor(h){return h.c.action(h.c.root,'报名','tutor',{project:7});}
test('actual guarded tutor request does not enter generic pending, retains same ID after ambiguity; manufacturing and clinic each retain own ID',async()=>{
 const h=harness(),{c}=h;const b=tutor(h);const p=b.click();await h.waitFor(1);assert.equal(c.pending,null);const tid=h.requests[0].body.request;assert.match(tid,/fixture-request/);
 assert.deepEqual(plain(h.requests[0].body),{...tutorCommand,request:tid});await b.click();assert.equal(h.requests.length,1);
 const m=c.manufacturingContext(),n=c.careContext();await c.manufacturingSubmit(m,c.root,directManufacturing);await c.submitFormalCare(n,c.root);assert.equal(h.requests.length,1);assert.equal(c.commandQueue.length,0);
 h.finish(503,'unknown');await p;assert.equal(c.pending,null);assert.equal(c.readTutorTicket().request,tid);
 const mp=c.manufacturingSubmit(m,c.root,directManufacturing);await h.waitFor(2);const mid=h.requests[1].body.request;assert.notEqual(mid,tid);h.finish(503,'unknown');await mp;assert.equal(c.manufacturingRecovery.read(m).record.request,mid);
 const np=c.submitFormalCare(n,c.root);await h.waitFor(3);const nid=h.requests[2].body.request;assert.notEqual(nid,tid);assert.notEqual(nid,mid);h.finish(503,'unknown');await np;assert.equal(c.formalCareRecovery.read(n).record.request,nid);
 const retry=tutor(h).click();await h.waitFor(4);assert.equal(h.requests[3].body.request,tid);assert.equal(c.pending,null);h.finish(503,'unknown');await retry;
 assert.equal(c.manufacturingRecovery.read(m).record.request,mid);assert.equal(c.formalCareRecovery.read(n).record.request,nid);assert.equal(c.commandQueue.length,0);
});
test('closed or replaced view rejects old success before shared snapshot applies and promotion evidence clears',async()=>{
 for(const mode of ['close','role','scene','hidden']){
  const h=harness(),{c}=h,old=c.data,oldCID=old.me.cid;
  const p=tutor(h).click();await h.waitFor(1);const tid=h.requests[0].body.request;
  if(mode==='close'){c.dialog.open=false;for(const f of h.events['dialog:close'])f()}
  if(mode==='role'){c.visualReturnScope='b'.repeat(64);c.data={...old,visualReturnScope:c.visualReturnScope,me:{...old.me,cid:'new',generation:2}};for(const f of h.events['window:xile-npc-communication-scope'])f()}
  if(mode==='scene'){c.sceneWakeEpoch++;c.g10ClearPromotionReadouts()}
  if(mode==='hidden'){c.document.hidden=true;for(const f of h.events['document:visibilitychange'])f()}
  const now=c.data;h.finishResult({...old,me:{...old.me,energy:30}});await p;
  assert.equal(c.data,now);assert.equal(c.pending,null);assert.equal(c.readTutorTicket().request,tid);
  assert.match(h.proofNode.textContent,/待核实/);assert.equal(h.refreshNode.disabled,true);
  if(mode==='role'){assert.notEqual(c.data.me.cid,oldCID);const n=tutor(h).click();await h.waitFor(2);assert.notEqual(h.requests[1].body.request,tid);h.finish(503,'unknown');await n;}
 }
});
test('promotion evidence busy/foreign reads fail closed; generic tutor and unrelated pending are inert',async()=>{
 const h=harness(),{c}=h,s=c.data,scope=c.visualReturnScope,role=c.volunteerScope();
 const args={snapshot:s,previous:{snapshot:s,scope,cid:role.cid,generation:role.generation,city:0,crew:0,scene:1,traffic:1},ticket:role,city:0,crew:0,scene:1,traffic:1,scope,current:true,busy:false,pending:null};
 assert.equal(c.g10PromotionOverviewVerified(args),true);assert.equal(c.g10PromotionOverviewVerified({...args,busy:true}),false);assert.equal(c.g10PromotionOverviewVerified({...args,scope:'b'.repeat(64)}),false);
 assert.equal(c.g10ReadPromotionEvidence(s,7,1,{requires:5}).meetsThree,true);
 assert.match((await c.sync(tutorCommand)).error,/未提交/);assert.equal(h.requests.length,0);
 const original=c.pending={key:'other',body:'fixture unrelated'};await tutor(h).click();assert.equal(c.pending,original);assert.equal(h.requests.length,0);
});
