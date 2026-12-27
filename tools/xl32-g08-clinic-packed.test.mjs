// Only static public edit tuples and isolated synthetic records are used.
// No provider script, network request or externally supplied source is run.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {atWork} from '../development/society/attendance.mjs';
import {recover} from '../development/society/habits.mjs';
import {patchClinicMain,clinicHead,clinicGuard,beforeSHA,afterSHA} from './xl32-g08-clinic-packed.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
function edits(name,sha){
 const file=p=>readFileSync(new URL('../development/releases/'+name+'/'+p,import.meta.url),'utf8');
 const src=file('recompose-current.js');
 assert.equal(digest(src),sha);
 const text=src.split('for(const [a,b] of ')[1];
 const list=JSON.parse(text.slice(0,text.indexOf(']])')+2));
 const [start,replacement]=list[0];
 assert.ok(replacement.endsWith(start));
 return {start,list,wrapper:replacement.slice(0,-start.length),manifest:JSON.parse(file('manifest.json'))};
}
const clinic=edits('formal-clinic-r525','896515298a4a6dd9832a0b72bdd31a0f945ad87f02ac17b4c6b8a9d1214c755f');
const sanitation=edits('formal-sanitation-r526','c46a5ed2e2b12e65811adcd9769509f2c786d0cb1d590e4941b0d11dc80de61b');
assert.equal(clinic.manifest.main,sanitation.manifest.base);
let before=clinic.list[1][1];
for(const [a,b] of sanitation.list.slice(1,3)){
 assert.equal(before.split(a).length,2);
 before=before.replace(a,()=>b);
}
assert.equal(digest(before),beforeSHA);
const after=before.replace(clinicHead,()=>clinicHead+clinicGuard);
assert.equal(digest(after),afterSHA);
// Minimal pt shell supplies the existing read-only bindings and exposes the
// bank delta. SQLite and HTTP transactions are tested in clinic-intent.qa.
const source=sanitation.wrapper+clinic.wrapper+clinic.start+
 'let b=0,w="",f=e.firms[n.firm];switch(n.type){'+before+'return null}}return b}pt';
const expectedMain=digest(source);
const {body,report}=await patchClinicMain(source,{expectedMain});
test('the R525/R526 branch changes only by the guard, and reverses byte for byte',async()=>{
 assert.equal(body,source.replace(before,()=>after));
 assert.equal(report.insertedBytes,434);
 assert.equal(report.expectedTarget,digest(body));
 assert.equal((await patchClinicMain(body,{...report,reverse:true})).body,source);
 assert.equal((await patchClinicMain(source,report)).body,body);
});
test('a changed hash, duplicate, wrong wrapper, moved signature or repeated edit stops composition',async()=>{
 for(const changed of [source+before,source+clinic.start,source+sanitation.wrapper,body,
   source.replace('function pt(','function pt2('),source.replace('clean-start','new-start'),
   source.replace(before,before.replace('Pe','other')),source.replace('Formal personal','Changed personal')]){
  await assert.rejects(patchClinicMain(changed,{expectedMain:digest(changed)}),/mismatch/);
 }
 await assert.rejects(patchClinicMain(source,{}),/mismatch/);
 await assert.rejects(patchClinicMain(source,{expectedMain:'0'.repeat(64)}),/mismatch/);
 await assert.rejects(patchClinicMain(source,{expectedMain,expectedTarget:expectedMain}),/mismatch/);
 await assert.rejects(patchClinicMain(body,{reverse:true,expectedMain}),/mismatch/);
 await assert.rejects(patchClinicMain(body,{reverse:true,expectedMain:'1'.repeat(64),expectedTarget:digest(body)}),/mismatch/);
});
const old=compile(source),fixed=compile(body);
function compile(script){
 const pt=runInNewContext(script,{Pe:atWork,g8:recover,structuredClone,Y(ok,message){if(!ok)throw Error(message)}});
 return (s,cmd,spot={room:'district-0-4:1',x:420,y:290},formal=true)=>
  pt(s,'test',cmd,null,spot,[],null,null,null,formal);
}
const care={type:'clinic',firm:4,request:'qa-intent-01'};
const fixture=()=>({now:1700000000000,tick:0,people:{test:{cid:'synthetic',health:50,energy:40}},
 firms:[null,null,null,null,{city:0,sector:4,open:true,cash:0,stock:2}]});
test('the historical branch debits queue, the guard refuses the same visit before effects',()=>{
 const queue={...care,op:'queue'};
 const prior=fixture();
 assert.equal(old(prior,queue),-12);
 assert.equal(prior.firms[4].stock,1);
 const fresh=fixture();
 for(const extra of [{op:'queue'},{op:'refer'},{op:'depart'},{op:'register'},{action:'submit'},
  {op:null},{op:''},{op:'care'},{op:'clean-start',requestId:'pilot'},{firm:'4'}]){
  assert.throws(()=>fixed(fresh,{...care,...extra}),/医院操作不匹配/);
  assert.deepEqual(fresh,fixture());
 }
 assert.throws(()=>fixed(fresh,care,{room:'district-1-4:1',x:420,y:290}),/到达医院/);
 assert.deepEqual(fresh,fixture());
 assert.equal(fixed(fresh,queue,undefined,false),null);
 assert.equal(fixed(fresh,{...care,type:'study',op:'queue'}),null);
});
test('existing paid care, replay and zero-wage cleaning match the historical branch',()=>{
 const original=fixture(),next=fixture();
 const compare=(cmd,delta,spot)=>{
  assert.equal(old(original,cmd,spot),delta);
  assert.equal(fixed(next,cmd,spot),delta);
  assert.equal(JSON.stringify(next),JSON.stringify(original));
 };
 compare(care,-12);
 compare(care,0);
 compare({...care,op:'clean-start',request:'qa-clean-01'},0);
 compare({...care,op:'clean-cancel',request:'qa-clean-02'},0);
 compare({...care,op:'clean-start',request:'qa-clean-03'},0);
 original.now+=120000;next.now+=120000;
 compare({...care,op:'clean-finish',request:'qa-clean-04'},0,{room:'district-0-4:1',x:380,y:290});
 assert.equal(next.people.test.energy,75);
 assert.equal(next.firms[4].formalSanitation.completed,1);
 assert.equal(next.firms[4].cash,12);
});
