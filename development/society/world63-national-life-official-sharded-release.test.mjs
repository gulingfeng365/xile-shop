// Source-only control plane contract test, no Cloudflare network.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
const dir=process.env.NATIONAL_LIFE_SHARDED_INPUT_PACKAGE,host=process.env.NATIONAL_LIFE_BUILD,rawDir=process.env.NATIONAL_LIFE_INPUT_DIR;
const body=readFileSync(new URL('world63-national-life-official-sharded-cf-release-body.js',import.meta.url),'utf8');
const make=new Function('cloudflare','accountId','C','P','LOCAL','return (async()=>{'+body+'})()');
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5';
const names={input:'xile-national-life-v17-input-a3bdaddd',archive:'xile-national-life-v17-archive-a3bdaddd',importer:'xile-national-life-import-a3bdaddd-0',owner:'xile-national-life-owner-v17'};
function mock(){
 const active='00000000-0000-0000-0000-000000000001',epochAt=1802479753842,clock='xile-local-transit-scope';
 const scripts=new Map(),buckets=new Set();let next=2,writes=0,ready=false;
 const world={version:6569,epochId:'national-initial-world.formal.v2',epochAt,processedWorldMs:epochAt+28*86400000+50000000};
 const mainBindings=[{name:'XILE_DB',type:'d1',database_id:'fixture-db'}, {name:'WORLD_CLOCK',type:'service',service:clock,environment:'production'},
 ...[['SOCIETY','enabled'],['WORLD63_OWNER_ROLLOUT','owner-approved-v1'],['WORLD63_DUAL_PHASE','cutover-v1']].map(([name,text])=>({name,type:'plain_text',text}))];
 const id=()=>('00000000-0000-0000-0000-'+String(next++).padStart(12,'0'));
 const api={async request({method,path,body}){
  if(path.endsWith('/workers/scripts/xile-world63-official/deployments'))return{result:{deployments:[{versions:[{version_id:active,percentage:100}]}]}};
  if(path.endsWith('/workers/scripts/xile-world63-official/settings'))return{result:{bindings:mainBindings}};
  if(path.endsWith('/d1/database/fixture-db/query')){assert.equal(method,'POST');assert.match(body.sql,/^SELECT/);return{result:[{results:[world]}]}}
  if(path.endsWith('/r2/buckets')){
   if(!ready)throw Error('HTTP 403');
   if(method==='GET')return {result:{buckets:[...buckets].map(name=>({name}))}};
   assert.equal(method,'POST');assert.ok([names.input,names.archive].includes(body.name));writes++;buckets.add(body.name);return {result:{name:body.name}};
  }
  if(path.includes('/r2/buckets/')&&path.includes('/objects/')){
   assert.equal(method,'GET');assert.ok(path.includes(names.input));
   const key=path.split('/objects/')[1],name=key.slice(('national-life-inputs/'+root+'/').length);
   assert.ok(name==='catalogue.json'||name.startsWith('districts/'));
   return Uint8Array.from(readFileSync(join(rawDir,name)));
  }
  if(path.endsWith('/workers/scripts'))return {result:[...scripts.keys()].map(id=>({id}))};
  const parts=path.split('/workers/scripts/')[1]?.split('/');assert.ok(parts,path);
  const [name,op,version]=parts;assert.ok([names.importer,'xile-national-life-import-a3bdaddd-1','xile-national-life-import-a3bdaddd-catalogue',names.owner].includes(name));
  if(method==='PUT'&&!op||method==='POST'&&op==='versions'){
   writes++;const meta=JSON.parse(await body.get('metadata').text()),vid=id(),files=[];
   for(const [k,v]of body.entries())if(k!=='metadata')files.push({name:k,code:await v.text()});
   const rec={vid,meta,files,etag:'etag-'+vid};
   if(!scripts.has(name))scripts.set(name,{versions:new Map(),active:vid,schedules:[],private:false});
   const s=scripts.get(name);s.versions.set(vid,rec);s.latest=vid;if(method==='PUT')s.active=vid;return {result:{id:vid}};
  }
  const s=scripts.get(name);assert.ok(s);const rec=s.versions.get(s.active);
  if(op==='subdomain'){
   if(method==='POST'){writes++;assert.deepEqual(body,{enabled:false,previews_enabled:false});s.private=true;}
   return {result:{enabled:!s.private,previews_enabled:!s.private}}
  }
  if(op==='schedules'){
   if(method==='PUT'){writes++;s.schedules=body}
   return{result:{schedules:s.schedules}}
  }
  if(op==='deployments'){
   if(method==='POST'){writes++;s.active=body.versions[0].version_id;assert.ok(s.versions.has(s.active));return{result:{id:id()}}}
   return{result:{deployments:[{versions:[{version_id:s.active,percentage:100}]}]}};
  }
  if(op==='versions'){const v=s.versions.get(version);assert.ok(v);return{result:{id:version,resources:{bindings:v.meta.bindings,script_runtime:{compatibility_date:v.meta.compatibility_date},script:{etag:v.etag}}}}}
  if(op==='settings'){const latest=s.versions.get(s.latest);return{result:{bindings:latest.meta.bindings,compatibility_date:latest.meta.compatibility_date}}}
  if(op==='content')return '--BOUNDARY\r\n'+rec.files.map(f=>'Content-Disposition: form-data; name="'+f.name+'"\r\n\r\n'+f.code+'\r\n--BOUNDARY').join('\r\n')+'--\r\n';
  throw Error('unexpected control path');
 }};
 return {api,active,epochAt,setReady(){ready=true},writes:()=>writes};
}
test('isolated sharded control-plane: two exact retired input shard receipts and independent catalogue finalizer before host activation',{skip:!dir||!host||!rawDir},async()=>{
 const im=JSON.parse(readFileSync(join(dir,'sharded-import-manifest.json'))),hm=JSON.parse(readFileSync(join(host,'official-host-manifest.json'))),m=mock();
 const local=(index)=>index!==null?im.shards[index].modules.map(q=>({...q,b64:readFileSync(join(dir,String(index),q.name)).toString('base64')})):[{name:'national-life-official-owner.mjs',b64:readFileSync(join(host,'national-life-official-owner.mjs')).toString('base64')},{name:'national-life.mjs',b64:readFileSync(join(host,'national-life.mjs')).toString('base64')}];
 const c={approvedScope:'approved-original-model-two-buckets-only',expectedOfficialVersion:m.active,expectedEpochAt:m.epochAt,approvedInitialDays:30};
 const run=(phase,index=2,extra={},files=[])=>make(m.api,'fixture-account',{...c,phase,...extra},{im,hm,names,shard:im.shards[index]},files);
 const blocked=await run('preflight');assert.equal(blocked.r2Ready,false);assert.equal(m.writes(),0);
 m.setReady();assert.equal((await run('preflight')).r2Ready,true);assert.equal((await run('create-buckets')).created.length,2);
 const bs=[];for(let i=0;i<3;i++)bs.push(await run('bootstrap-importer',i,{},local(i)));
 const owner=await run('bootstrap-owner',2,{},local(null));assert.equal(owner.hashes.count,2);assert.equal(owner.schedules.length,0);
 await assert.rejects(run('stage-import',2,{},local(2)),/both original district shard receipts/);
 const receipts=[];
 for(let i=0;i<3;i++){
  const st=await run('stage-import',i,{shardReceipts:receipts},local(i));assert.equal(st.mode,'active');
  const ac=await run('activate-import',i,{version:st.stagedVersion,stagedReceipt:st});assert.equal(ac.version,st.stagedVersion);
  const trigger=await run('trigger-import',i,{approvedTemporaryTrigger:true});assert.equal(trigger.schedules.length,1);
  const ret=await run('retire-import',i,{importerDisabledVersion:bs[i].version,importerBootstrapReceipt:bs[i]});assert.equal(ret.verified.objects,i===2?297:148);assert.equal(ret.retired.schedules.length,0);receipts.push(ret.verified);
 }
 assert.equal(receipts[0].cataloguePublished,false);assert.equal(receipts[1].cataloguePublished,false);assert.equal(receipts[2].cataloguePublished,true);
 const so=await run('stage-owner',2,{importReceipt:receipts[2]},local(null));assert.equal(so.rollback,owner.version);
 const ao=await run('activate-owner',2,{version:so.stagedVersion,stagedReceipt:so,importReceipt:receipts[2]});assert.equal(ao.schedulingStillDisabled,true);
});
