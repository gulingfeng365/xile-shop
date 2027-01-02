// Root coordinator source-only. Pass C config into an async CF execute closure.
// No action by default; no R2/database mutation, no HTTP route, no queue purge/delete.
const ap='/accounts/'+accountId,owner='xile-national-life-owner-v17',worker=ap+'/workers/scripts/'+owner,queuePath=ap+'/queues',qname='xile-national-life-v17-continuation-a3bdaddd';
const ROOT='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',HOST='b7d04a3e4e3178b557d2ccd942c19de62dbd278cf983c3e11ede0024e60df21b',CORE='33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1';
const phase=C.phase??'preflight',mutations=['create-queue','stage-queue','activate-queue','attach-consumer','kick-once','stop-queue'];
if(mutations.includes(phase)&&(C.approvedScope!=='approved-model-queue-continuation-only'||!/^[0-9a-f-]{36}$/.test(C.expectedOwnerVersion??'')||!Number.isSafeInteger(C.expectedEpochAt)))throw Error('exact owner version/epoch and approved dedicated queue scope required');
const get=path=>cloudflare.request({method:'GET',path}),post=(path,body)=>cloudflare.request({method:'POST',path,body});
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,'0')).join('');
const decode=x=>typeof x==='string'?x:new TextDecoder().decode(x);
const active=d=>{const v=d.result?.deployments?.[0]?.versions;if(v?.length!==1||v[0].percentage!==100)throw Error('nonunique owner version');return v[0].version_id};
const eq=(a,b)=>a.length===b.length&&a.every(e=>b.some(q=>Object.keys(e).every(k=>q[k]===e[k])));
const expectedNames=['WORLD63_NATIONAL_LIFE_INPUTS','WORLD63_NATIONAL_LIFE_ARCHIVE','XILE_DB','WORLD_CLOCK','SOCIETY','WORLD63_OWNER_ROLLOUT','WORLD63_DUAL_PHASE','WORLD63_NATIONAL_LIFE_SOURCE','WORLD63_NATIONAL_LIFE_EPOCH_ID','WORLD63_NATIONAL_LIFE_EPOCH_AT','WORLD63_NATIONAL_LIFE_PROGRESS','WORLD63_NATIONAL_LIFE_SCHEDULED','WORLD63_NATIONAL_LIFE_VIEW','WORLD63_NATIONAL_LIFE_QUEUE','WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS'];
function normalize(b){const x={name:b.name,type:b.type};if(b.type==='plain_text')x.text=b.text;else if(b.type==='r2_bucket')x.bucket_name=b.bucket_name;else if(b.type==='d1')x.database_id=b.database_id;else if(b.type==='service'){x.service=b.service;x.environment=b.environment}else if(b.type==='queue')x.queue_name=b.queue_name;else throw Error('unexpected owner binding');return x}
async function ownerState(checkVersion=true){
 const [d,c,u,raw]=await Promise.all([get(worker+'/deployments'),get(worker+'/schedules'),get(worker+'/subdomain'),get(worker+'/content/v2')]);
 const version=active(d),s=await get(worker+'/versions/'+version);
 if(s.result?.id!==version||!s.result?.resources?.script?.etag)throw Error('active owner version metadata unconfirmed');
 const bindings=s.result.resources.bindings.map(normalize),gate=bindings.find(b=>b.name==='WORLD63_NATIONAL_LIFE_QUEUE')?.text,queued=gate==='owner-approved-model-continuation-v1';
 if(checkVersion&&C.expectedOwnerVersion&&C.expectedOwnerVersion!==version)throw Error('owner active version changed');
 if(s.result.resources.script_runtime?.compatibility_date!=='2025-04-01'||u.result?.enabled!==false||u.result?.previews_enabled!==false)throw Error('owner private/runtime mismatch');
 const sc=c.result?.schedules??c.result;if(!Array.isArray(sc)||sc.length)throw Error('owner cron must be stopped before queue changes');
 if(bindings.length!==(queued?16:15)||!expectedNames.every(n=>bindings.some(b=>b.name===n)))throw Error('owner binding count/name mismatch');
 if(bindings.find(b=>b.name==='WORLD63_NATIONAL_LIFE_SOURCE')?.text!==ROOT||bindings.find(b=>b.name==='WORLD63_NATIONAL_LIFE_EPOCH_ID')?.text!=='national-initial-world.formal.v2'||
 C.expectedEpochAt!==undefined&&bindings.find(b=>b.name==='WORLD63_NATIONAL_LIFE_EPOCH_AT')?.text!==String(C.expectedEpochAt))throw Error('owner root/epoch pin mismatch');
 if(bindings.find(b=>b.name==='WORLD63_NATIONAL_LIFE_PROGRESS')?.text!=='owner-approved-model-day-v1'||bindings.find(b=>b.name==='WORLD63_NATIONAL_LIFE_SCHEDULED')?.text!=='owner-approved-model-batches-v1')throw Error('original model owner activation required first');
 if(queued){if(!bindings.some(b=>b.name==='NATIONAL_LIFE_CONTINUATION_QUEUE'&&b.type==='queue'&&b.queue_name===qname))throw Error('queue binding mismatch')}
 else if(gate!=='disabled'||bindings.some(b=>b.type==='queue'))throw Error('queue gate mismatch');
 const txt=decode(raw),boundary=txt.slice(0,txt.indexOf('\r\n')),parts=txt.split(boundary).filter(q=>/name="[^"]+"/.test(q)).map(q=>{const i=q.indexOf('\r\n\r\n');return {name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}});
 if(parts.length!==2||await sha(parts.find(p=>p.name==='national-life-official-owner.mjs')?.code)!==HOST||await sha(parts.find(p=>p.name==='national-life.mjs')?.code)!==CORE)throw Error('original owner module pins changed');
 return {version,bindings,queued,parts};
}
const queueList=async()=>{const q=await get(queuePath);const list=Array.isArray(q.result)?q.result:q.result?.queues;if(!Array.isArray(list))throw Error('queue list not confirmed');return list};
const queueInfo=async()=>{const list=await queueList(),q=list.find(q=>q.queue_name===qname);if(!q?.queue_id)throw Error('dedicated queue absent');if(C.queueId&&C.queueId!==q.queue_id)throw Error('queue ID drift');return q};
const consumers=async id=>{const x=await get(queuePath+'/'+id+'/consumers');const a=Array.isArray(x.result)?x.result:x.result?.consumers;if(!Array.isArray(a))throw Error('consumer list unconfirmed');return a};
const expectedConsumer={type:'worker',script_name:owner,settings:{batch_size:1,max_concurrency:1,max_retries:3,max_wait_time_ms:1000,retry_delay:60}};
const sameConsumer=x=>x?.type==='worker'&&x.script_name===owner&&Object.keys(expectedConsumer.settings).every(k=>x.settings?.[k]===expectedConsumer.settings[k]);
const bindingDiff=b=>b.map(q=>q.name==='WORLD63_NATIONAL_LIFE_QUEUE'?{...q,text:'owner-approved-model-continuation-v1'}:q).concat({name:'NATIONAL_LIFE_CONTINUATION_QUEUE',type:'queue',queue_name:qname});
const stageInfo=async id=>{const x=await get(worker+'/versions/'+id);if(x.result?.id!==id||!x.result.resources?.script?.etag)throw Error('version unconfirmed');return {id,etag:x.result.resources.script.etag,bindings:x.result.resources.bindings.map(normalize)}};
const st=await ownerState();
if(phase==='preflight'){const q=(await queueList()).find(x=>x.queue_name===qname);return {phase,owner,ownerVersion:st.version,root:ROOT,queueGate:st.queued?'active':'disabled',bindings:st.bindings.length,schedules:[],queue:q?{name:qname,id:q.queue_id}:null,productionWrites:0}}
if(phase==='create-queue'){
 if(st.queued||(await queueList()).some(q=>q.queue_name===qname))throw Error('queue already present; verify owner receipts, do not duplicate');
 const q=await post(queuePath,{queue_name:qname,settings:{delivery_delay:0,message_retention_period:86400}});
 const actual=await queueInfo();if(!q.success||actual.queue_name!==qname)throw Error('queue creation unconfirmed');
 return {phase,queue:{name:qname,id:actual.queue_id},ownerVersion:st.version,root:ROOT};
}
const q=await queueInfo(),p=queuePath+'/'+q.queue_id;
if(phase==='stage-queue'){
 if(st.queued||(await consumers(q.queue_id)).length)throw Error('expected unused queue and disabled owner gate');
 const next=bindingDiff(st.bindings),form=new FormData();
 form.append('metadata',new Blob([JSON.stringify({main_module:'national-life-official-owner.mjs',compatibility_date:'2025-04-01',compatibility_flags:[],bindings:next,annotations:{'workers/message':'#1316 dedicated queue continuation only'}})],{type:'application/json'}));
 for(const part of st.parts)form.append(part.name,new Blob([part.code],{type:'application/javascript+module'}),part.name);
 const r=await post(worker+'/versions',form);if(!r.result?.id)throw Error('stage unconfirmed');
 const v=await stageInfo(r.result.id);if(!eq(next,v.bindings))throw Error('stage binding drift');
 return {phase,stagedVersion:v.id,etag:v.etag,rollback:st.version,queueId:q.queue_id,bindings:v.bindings.length,modulesUnchanged:true};
}
if(phase==='activate-queue'){
 if(st.queued||(await consumers(q.queue_id)).length||C.stageReceipt?.rollback!==st.version||C.stageReceipt?.queueId!==q.queue_id)throw Error('stage receipt/scope mismatch');
 const v=await stageInfo(C.stageReceipt.stagedVersion);if(v.etag!==C.stageReceipt.etag||!eq(v.bindings,bindingDiff(st.bindings)))throw Error('stage binding drift');
 const r=await post(worker+'/deployments',{strategy:'percentage',versions:[{version_id:v.id,percentage:100}]});if(!r.result?.id)throw Error('queue owner activation unconfirmed');
 const after=await ownerState(false);if(after.version!==v.id||!after.queued)throw Error('queue owner activation not verified');
 return {phase,ownerVersion:after.version,rollback:st.version,queueId:q.queue_id,modulesUnchanged:true,bindings:after.bindings.length,schedules:[]};
}
if(phase==='attach-consumer'){
 if(!st.queued||(await consumers(q.queue_id)).length)throw Error('expected enabled owner, unused queue');
 await post(p+'/consumers',expectedConsumer);const c=await consumers(q.queue_id);
 if(c.length!==1||!sameConsumer(c[0])||!c[0].consumer_id)throw Error('consumer readback unconfirmed');
 return {phase,queueId:q.queue_id,consumerId:c[0].consumer_id,ownerVersion:st.version,settings:expectedConsumer.settings};
}
if(phase==='kick-once'){
 const c=await consumers(q.queue_id);
 if(!st.queued||c.length!==1||!sameConsumer(c[0])||c[0].consumer_id!==C.consumerId||C.approvedKick!==true)throw Error('matching explicit kickoff approval required');
 const metrics=await get(p+'/metrics');const count=metrics.result?.backlog_count??metrics.result?.metrics?.backlog_count;
 if(count!==0)throw Error('queue backlog not confirmed zero; no duplicate kickoff');
 const r=await post(p+'/messages',{content_type:'json',body:{kind:'national-life-continue-v1'},delay_seconds:0});
 if(!r.success)throw Error('kickoff unconfirmed');
 return {phase,queueId:q.queue_id,ownerVersion:st.version,accepted:true,oneOpaqueMessage:true,productionModelDataNotRead:true};
}
if(phase==='verify-queue'){
 const c=await consumers(q.queue_id),m=await get(p+'/metrics');
 return {phase,queueId:q.queue_id,ownerVersion:st.version,queueGate:st.queued?'active':'disabled',consumerCount:c.length,consumerExact:c.length===1&&sameConsumer(c[0]),metrics:m.result,productionWrites:0};
}
if(phase==='stop-queue'){
 const c=await consumers(q.queue_id);
 if(!st.queued||c.length!==1||!sameConsumer(c[0])||c[0].consumer_id!==C.consumerId)throw Error('exact active consumer required');
 const old=await stageInfo(C.rollbackVersion),without=st.bindings.filter(b=>b.type!=='queue').map(b=>b.name==='WORLD63_NATIONAL_LIFE_QUEUE'?{...b,text:'disabled'}:b);
 if(!eq(old.bindings,without))throw Error('rollback binding drift');
 await cloudflare.request({method:'DELETE',path:p+'/consumers/'+C.consumerId});if((await consumers(q.queue_id)).length)throw Error('consumer removal not confirmed');
 const d=await post(worker+'/deployments',{strategy:'percentage',versions:[{version_id:old.id,percentage:100}]});if(!d.result?.id)throw Error('owner rollback unconfirmed');
 const after=await ownerState(false);if(after.queued||after.version!==old.id)throw Error('queue gate rollback unconfirmed');
 return {phase,queueId:q.queue_id,consumerDetached:true,ownerVersion:after.version,archiveRetained:true,queueRetained:true,schedules:[]};
}
throw Error('unknown queue phase');

