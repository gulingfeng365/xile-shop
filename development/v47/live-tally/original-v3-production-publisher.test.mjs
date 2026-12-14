import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const x=(await readFile(new URL('./original-v3-production-publisher.mjs',import.meta.url),'utf8')).replace(/import \{WorkerEntrypoint\} from ['"]cloudflare:workers['"];?/g,'class WorkerEntrypoint {}');
const temp=new URL('./native-original-test-import.mjs',import.meta.url);await writeFile(temp,x);const {default:worker}=await import(temp.href);
const origin='https://xn--fjqs1p.shop',p=origin+'/api/elections/referendum';
const cookie='A'.repeat(43),owner='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002',rosterId='c38-ref-00000000-0000-4000-8000-000000000003';
const sha=async x=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))).toString('hex');
const tag=await sha(JSON.stringify(['civic-session-v1',owner,await sha(cookie)]));
const times={opensAt:new Date(Date.now()+120000).toISOString(),closesAt:new Date(Date.now()+240000).toISOString()};
const input={title:'隔离验证，不进入正式公投',options:['同意','不同意'],requestId:id,sessionTag:tag,rosterId,...times};
const request=(data=input,hasSession=true)=>new Request(p,{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'Sec-Fetch-Site':'same-origin',...(hasSession?{'Cookie':'__Host-xile_session='+cookie}:{})},body:JSON.stringify(data)});
function setup(){
 const trace=[];const env={OWNER_UID:owner,NATIVE_V3_FORM_MODE:'enabled',ACCOUNTS:{prepare(){return {bind(){return {first:async()=>({id:owner})}}}}},
  ELECTIONS:{prepare(){throw Error('unexpected legacy database access');}},
  V3_NATIVE_DRAFT:{async createFromOriginalForm(r,x){trace.push('draft');assert.equal(new URL(r.url).pathname,'/api/elections/referendum');assert.equal(r.headers.get('cookie'),'__Host-xile_session='+cookie);assert.equal(x.rosterId,rosterId);return {id:'c38-ref-'+id,requestDigest:'a'.repeat(64),rosterId};}},
  V3_NATIVE_OWNER:{async authorizeOriginalForm(r,x){trace.push('grant');assert.equal(x.id,'c38-ref-'+id);assert.equal(x.sessionTag,tag);return {id:x.id,authorized:true,countModel:'xile-national-station-policy-v3'};}},
  V3_NATIVE_PUBLICATION:{async create(job){trace.push('workflow');assert.equal(job.params.id,'c38-ref-'+id);assert.equal(job.params.opensAt,times.opensAt);}},
 };return {env,trace};
}
test('actual original form handler authenticates and dispatches native workflow once',async()=>{
 const f=setup();const r=await worker.fetch(request(),f.env);const x=await r.json();
 assert.equal(r.status,202);assert.deepEqual(f.trace,['draft','grant','workflow']);assert.equal(x.queued,true);assert.equal(x.published,false);assert.equal(x.countModel,'xile-national-station-policy-v3');
});
test('failed or missing native owner approval never falls back or shows published',async()=>{
 const f=setup();f.env.V3_NATIVE_OWNER.authorizeOriginalForm=async()=>({authorized:false}); const r=await worker.fetch(request(),f.env);
 assert.equal(r.status,503);assert.deepEqual(f.trace,['draft']);assert.notEqual((await r.json()).published,true);
});
test('guest or mismatched session tag makes no draft or workflow',async()=>{
 const f=setup();assert.equal((await worker.fetch(request(input,false),f.env)).status,401);
 assert.equal((await worker.fetch(request({...input,sessionTag:'0'.repeat(64)}),f.env)).status,409);assert.deepEqual(f.trace,[]);
});
