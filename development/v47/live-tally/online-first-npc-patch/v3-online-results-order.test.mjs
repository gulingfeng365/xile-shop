import assert from 'node:assert/strict';
import {C38CertifiedPublicationFlow} from './publication.mjs';
const id='c38-ref-00000000-0000-4000-8000-000000000008',h='1'.repeat(64);
const at=Date.now()-1000;
function make({expires=at+60000,active=true}={}){
 let closed=null,att=0,afterClose=0;
 const db={prepare(s){return {bind(){
  return {async first(){
   if(s.includes(' now_at,')){assert.equal(closed,50000);afterClose++;return {now_at:Date.now(),ready:Number(++att>=2),active:Number(active)};}
   if(s.includes('SELECT CAST(unixepoch(e.closes_at'))return {at};
   if(s.includes('SELECT a.clock_revision'))return {clock_revision:1,plan_digest:h,end_ms:50000,closes_at:new Date(at).toISOString(),closed_by_ms:closed};
   if(s.includes('SELECT closed_by_ms FROM xile_new_referendum'))return {closed_by_ms:closed};
   if(s.includes('SELECT m.plan_digest,p.npc_manifest'))return {plan_digest:h,npc_manifest:h,expires};
   throw Error('unexpected query '+s);
  },async run(){
   assert(s.includes('SET closed_by_ms=end_ms')&&s.includes('unixepoch')&&s.includes('EXISTS'));
   closed=50000;return {success:true};
  }};
 }};}};
 const certs=[];
 const ctx={env:{ELECTIONS:db,V3_PLAN:{async readOfficialPublication(){return null;}},
  V3_CLOSE:{async readV3WallClose(){return null;},async certifyV3WallClose(i){
   assert.equal(i,id);assert.equal(att,2);assert.equal(closed,50000);certs.push(i);
   // Don't create a fake verified certificate in this workflow-order fixture.
   // The wall runtime verifier is exercised separately with actual signatures.
   return {verified:false};
  }}}};
 const steps=[];
 const step={async do(label,_options,f){steps.push(label);return f();},
  async sleep(label){assert.equal(closed,50000);steps.push(label);},
  async sleepUntil(){throw Error('deadline already passed expected');}};
 return {apply:()=>C38CertifiedPublicationFlow.prototype.run.call(ctx,{payload:{id}},step),steps,certs,afterClose:()=>afterClose};
}
const normal=make();
await assert.rejects(normal.apply(),/independent signed close unavailable/);
assert.equal(normal.afterClose(),2);
assert.equal(normal.certs.length,1);
assert(normal.steps.findIndex(x=>x.startsWith('Close exact native'))<normal.steps.findIndex(x=>x.startsWith('Read sealed NPC')));
for(const bad of [{expires:at},{active:false}]){
 const t=make(bad);
 await assert.rejects(t.apply(),/did not finish within its authorized custody lifetime/);
 assert.equal(t.certs.length,0);
 assert.equal(t.afterClose(),1);
}
console.log('results Workflow closes the actual native ballot window before NPC attendance; authorized readiness alone calls independent wall signature; expiry/revocation fail closed');
