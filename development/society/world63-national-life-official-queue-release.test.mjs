// Isolated queue-control plane fixture. No actual Cloudflare resources.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';
const dir=process.env.NATIONAL_LIFE_BUILD,body=readFileSync(new URL('world63-national-life-official-queue-release-body.js',import.meta.url),'utf8');
const run=new Function('cloudflare','accountId','C','return (async()=>{'+body+'})()');
test('queue staged binding only, one private consumer/kick, duplicate kick refused, stop rolls back gate and retains queue/archive',{skip:!dir},async()=>{
 const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',owner='xile-national-life-owner-v17',qname='xile-national-life-v17-continuation-a3bdaddd',epochAt=1802479753842;
 const initial='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',newId='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',queueId='fixturequeue',consumerId='fixtureconsumer';
 const pt=(name,text)=>({name,type:'plain_text',text:String(text)});
 const b=[{name:'WORLD63_NATIONAL_LIFE_INPUTS',type:'r2_bucket',bucket_name:'xile-national-life-v17-input-a3bdaddd'},{name:'WORLD63_NATIONAL_LIFE_ARCHIVE',type:'r2_bucket',bucket_name:'xile-national-life-v17-archive-a3bdaddd'},
 {name:'XILE_DB',type:'d1',database_id:'fixture-db'},{name:'WORLD_CLOCK',type:'service',service:'xile-local-transit-scope',environment:'production'},
 pt('SOCIETY','enabled'),pt('WORLD63_OWNER_ROLLOUT','owner-approved-v1'),pt('WORLD63_DUAL_PHASE','cutover-v1'),pt('WORLD63_NATIONAL_LIFE_SOURCE',root),pt('WORLD63_NATIONAL_LIFE_EPOCH_ID','national-initial-world.formal.v2'),pt('WORLD63_NATIONAL_LIFE_EPOCH_AT',epochAt),
 pt('WORLD63_NATIONAL_LIFE_PROGRESS','owner-approved-model-day-v1'),pt('WORLD63_NATIONAL_LIFE_SCHEDULED','owner-approved-model-batches-v1'),pt('WORLD63_NATIONAL_LIFE_VIEW','owner-approved-model-aggregate-v1'),pt('WORLD63_NATIONAL_LIFE_QUEUE','disabled'),pt('WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS','30')];
 const modules=['national-life-official-owner.mjs','national-life.mjs'].map(name=>({name,code:readFileSync(join(dir,name),'utf8')}));
 const versions=new Map([[initial,{bindings:b,etag:'old-etag'}]]);let active=initial,latest=initial,queue=null,consumer=null,backlog=0,mutations=0;
 const api={async request({method,path,body}){
  if(path.endsWith('/workers/scripts/'+owner+'/deployments')){if(method==='POST'){mutations++;active=body.versions[0].version_id;return{result:{id:'deployment'}}}return{result:{deployments:[{versions:[{version_id:active,percentage:100}]}]}}}
  if(path.endsWith('/workers/scripts/'+owner+'/settings'))return{result:{bindings:versions.get(latest).bindings,compatibility_date:'2025-04-01'}};
  if(path.endsWith('/workers/scripts/'+owner+'/schedules'))return{result:{schedules:[]}};
  if(path.endsWith('/workers/scripts/'+owner+'/subdomain'))return{result:{enabled:false,previews_enabled:false}};
  if(path.endsWith('/workers/scripts/'+owner+'/content/v2'))return '--BOUNDARY\r\n'+modules.map(x=>'Content-Disposition: form-data; name="'+x.name+'"\r\n\r\n'+x.code+'\r\n--BOUNDARY').join('\r\n')+'--\r\n';
  if(path.endsWith('/workers/scripts/'+owner+'/versions')){assert.equal(method,'POST');const m=JSON.parse(await body.get('metadata').text());assert.equal(m.bindings.length,16);
   for(const f of modules)assert.equal(await body.get(f.name).text(),f.code);versions.set(newId,{bindings:m.bindings,etag:'new-etag'});latest=newId;mutations++;return {result:{id:newId}}}
  if(path.includes('/workers/scripts/'+owner+'/versions/')){const id=path.split('/').at(-1),v=versions.get(id);assert.ok(v);return {result:{id,resources:{script:{etag:v.etag},script_runtime:{compatibility_date:'2025-04-01'},bindings:v.bindings}}}}
  if(path.endsWith('/queues')){if(method==='POST'){assert.equal(body.queue_name,qname);queue={queue_name:qname,queue_id:queueId};mutations++;return{success:true,result:queue}}return {result:queue?[queue]:[]}}
  if(path.endsWith('/queues/'+queueId+'/consumers')){if(method==='POST'){consumer={...body,consumer_id:consumerId};mutations++;return {result:consumer}}return{result:consumer?[consumer]:[]}}
  if(path.endsWith('/queues/'+queueId+'/consumers/'+consumerId)){assert.equal(method,'DELETE');consumer=null;mutations++;return{success:true}}
  if(path.endsWith('/queues/'+queueId+'/metrics'))return{result:{backlog_count:backlog,backlog_bytes:0,oldest_message_timestamp_ms:0}};
  if(path.endsWith('/queues/'+queueId+'/messages')){assert.equal(method,'POST');assert.deepEqual(body.body,{kind:'national-life-continue-v1'});backlog++;mutations++;return {success:true,result:{}}}
  throw Error('unexpected fixture request');
 }};
 const base={approvedScope:'approved-model-queue-continuation-only',expectedEpochAt:epochAt};
 const act=(phase,extra={})=>run(api,'fixture-account',{...base,expectedOwnerVersion:active,phase,...extra});
 assert.equal((await act('preflight')).queueGate,'disabled');assert.equal(mutations,0);
 const created=await act('create-queue');assert.equal(created.queue.id,queueId);
 const staged=await act('stage-queue',{queueId});assert.equal(staged.rollback,initial);
 const enabled=await act('activate-queue',{queueId,stageReceipt:staged});assert.equal(enabled.ownerVersion,newId);
 const consumerProof=await act('attach-consumer',{queueId});assert.equal(consumerProof.consumerId,consumerId);
 const kick=await act('kick-once',{queueId,consumerId,approvedKick:true});assert.equal(kick.oneOpaqueMessage,true);
 await assert.rejects(act('kick-once',{queueId,consumerId,approvedKick:true}),/backlog/);
 const stopped=await act('stop-queue',{queueId,consumerId,rollbackVersion:initial});assert.equal(stopped.ownerVersion,initial);assert.ok(stopped.archiveRetained&&stopped.queueRetained);
 assert.equal((await act('preflight')).queueGate,'disabled');assert.equal(versions.get(latest).bindings.find(x=>x.name==='WORLD63_NATIONAL_LIFE_QUEUE').text,'owner-approved-model-continuation-v1');assert.equal(consumer,null);assert.equal(queue.queue_id,queueId);assert.equal(backlog,1);
});

