// Body for root coordinator Cloudflare execute. C, P and LOCAL are supplied by orchestrator.
const ap='/accounts/'+accountId, scripts=ap+'/workers/scripts/', buckets=ap+'/r2/buckets',root=P.im.root,n={...P.names};
 let selected=P.shard;n.importer=selected.worker;
const get=(p,q)=>cloudflare.request({method:'GET',path:p,...(q?{query:q}:{})});
const post=(p,body)=>cloudflare.request({method:'POST',path:p,body});
const put=(p,body)=>cloudflare.request({method:'PUT',path:p,body});
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof b==='string'?new TextEncoder().encode(b):b)),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=x=>typeof x==='string'?new TextEncoder().encode(x):x instanceof Uint8Array?x:x instanceof ArrayBuffer?new Uint8Array(x):null;
const decode=x=>new TextDecoder().decode(bytes(x));
const is404=e=>/HTTP 404\b/.test(String(e?.message??e));
const pt=(name,text)=>({name,type:'plain_text',text:String(text)});
const r2=(name,bucket_name)=>({name,type:'r2_bucket',bucket_name});
const compat='2025-04-01';
const expectedPins=kind=>kind==='importer'?selected.modules:[{name:'national-life-official-owner.mjs',sha:P.hm.officialOwnerSha256,bytes:P.hm.officialOwnerBytes},{name:'national-life.mjs',sha:P.hm.sha256,bytes:P.hm.bytes}];
function activeVersion(d){const v=d?.result?.deployments?.[0]?.versions;if(v?.length!==1||v[0].percentage!==100)throw Error('nonunique active version');return v[0].version_id}
async function status(){
 const p=scripts+'xile-world63-official',[d,s]=await Promise.all([get(p+'/deployments'),get(p+'/settings')]);
 const id=activeVersion(d),b=s.result.bindings,db=b.find(x=>x.type==='d1'&&x.name==='XILE_DB'),clock=b.find(x=>x.type==='service'&&x.name==='WORLD_CLOCK');
 if(!db?.database_id||clock?.service!=='xile-local-transit-scope'||clock.environment!=='production')throw Error('official binding drift');
 if(['SOCIETY','WORLD63_DUAL_PHASE','WORLD63_OWNER_ROLLOUT'].some((k,i)=>b.find(x=>x.name===k)?.text!==['enabled','cutover-v1','owner-approved-v1'][i]))throw Error('official rollout drift');
 if(C.expectedOfficialVersion&&C.expectedOfficialVersion!==id)throw Error('official active version changed; re-pin before action');
 const q=await post(ap+'/d1/database/'+db.database_id+'/query',{sql:"SELECT w.version,json_extract(w.body,'$.now') processedWorldMs,e.world_ms epochAt,e.request_id epochId FROM society_world w CROSS JOIN society_receipts e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.actor='' AND e.command='initial-national-world' AND e.delta=0 AND e.request_id='national-initial-world.formal.v2' AND e.version=2",params:[]});
 if(q.result?.[0]?.results?.length!==1)throw Error('formal epoch unresolved');
 const h=q.result[0].results[0];
 if(h.epochId!=='national-initial-world.formal.v2'||!Number.isSafeInteger(h.epochAt)||!Number.isSafeInteger(h.processedWorldMs)||h.processedWorldMs<h.epochAt||!Number.isSafeInteger(h.version))throw Error('formal elapsed cursor invalid');
 const start=Math.ceil((h.epochAt+28800000)/86400000)*86400000-28800000,days=Math.max(0,Math.floor((h.processedWorldMs-start)/86400000));
 if(C.expectedEpochAt!==undefined&&C.expectedEpochAt!==h.epochAt)throw Error('formal epoch changed; stop');
 return {id,h,days,db:db.database_id,clock:{name:'WORLD_CLOCK',type:'service',service:clock.service,environment:clock.environment},officialBindingCount:b.length};
}
async function readR2(){const r=await get(buckets);if(!Array.isArray(r?.result?.buckets))throw Error('R2 bucket list unconfirmed');return r.result.buckets}
async function listScripts(){const x=await get(ap+'/workers/scripts');if(!Array.isArray(x.result))throw Error('Worker list unconfirmed');return new Set(x.result.map(q=>q.id))}
const publicStatus=s=>({officialVersion:s.id,officialBindingCount:s.officialBindingCount,epochId:s.h.epochId,epochAt:s.h.epochAt,worldVersion:s.h.version,processedWorldMs:s.h.processedWorldMs,elapsedMs:s.h.processedWorldMs-s.h.epochAt,completeElapsedModelDays:s.days,clockService:s.clock.service});
function bindings(kind,mode,s){
 if(kind==='importer')return [r2('WORLD63_NATIONAL_LIFE_INPUTS',n.input),pt('WORLD63_NATIONAL_LIFE_SOURCE',root),pt('WORLD63_NATIONAL_LIFE_IMPORT_SHARD',selected.index),pt('WORLD63_NATIONAL_LIFE_IMPORT',mode==='active'?'owner-approved-original-source-shard-v1':'disabled')];
 const x=[r2('WORLD63_NATIONAL_LIFE_INPUTS',n.input),r2('WORLD63_NATIONAL_LIFE_ARCHIVE',n.archive),{name:'XILE_DB',type:'d1',database_id:s.db},s.clock,pt('SOCIETY','enabled'),pt('WORLD63_OWNER_ROLLOUT','owner-approved-v1'),pt('WORLD63_DUAL_PHASE','cutover-v1'),pt('WORLD63_NATIONAL_LIFE_SOURCE',root),pt('WORLD63_NATIONAL_LIFE_EPOCH_ID',s.h.epochId),pt('WORLD63_NATIONAL_LIFE_EPOCH_AT',s.h.epochAt),pt('WORLD63_NATIONAL_LIFE_PROGRESS',mode==='active'?'owner-approved-model-day-v1':'disabled'),pt('WORLD63_NATIONAL_LIFE_SCHEDULED',mode==='active'?'owner-approved-model-batches-v1':'disabled'),pt('WORLD63_NATIONAL_LIFE_VIEW',mode==='active'?'owner-approved-model-aggregate-v1':'disabled'),pt('WORLD63_NATIONAL_LIFE_QUEUE','disabled')];
 if(mode==='active'){if(!Number.isSafeInteger(C.approvedInitialDays)||C.approvedInitialDays<1||C.approvedInitialDays>366)throw Error('explicit initial elapsed-day catchup approval required');x.push(pt('WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS',C.approvedInitialDays))}
 else x.push(pt('WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS','1'));
 return x;
}
const sameBindings=(actual,expected)=>Array.isArray(actual)&&actual.length===expected.length&&expected.every(e=>actual.some(a=>Object.keys(e).every(k=>a[k]===e[k])));
async function moduleHashes(kind){
 const raw=await get(scripts+n[kind]+'/content/v2'),txt=decode(raw),boundary=txt.slice(0,txt.indexOf('\r\n'));
 if(!boundary?.startsWith('--'))throw Error('worker content unverified');
 const parts=txt.split(boundary).filter(q=>/name="[^"]+"/.test(q)).map(q=>{const i=q.indexOf('\r\n\r\n');return {name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}});
 const expected=expectedPins(kind);
 if(parts.length!==expected.length)throw Error('worker module count mismatch');
 for(const m of expected){const p=parts.find(q=>q.name===m.name);if(!p||await sha(p.code)!==m.sha)throw Error('worker module hash mismatch')}
 return {count:parts.length,digest:await sha(JSON.stringify(expected.map(q=>[q.name,q.sha])))};
}
async function scheduled(kind){const x=await get(scripts+n[kind]+'/schedules');const rows=x.result?.schedules??x.result;if(!Array.isArray(rows))throw Error('schedules response unconfirmed');return rows.map(q=>q.cron)}
async function privateWorker(kind){const r=await get(scripts+n[kind]+'/subdomain');return r.result?.enabled===false&&r.result?.previews_enabled===false}
async function verifyWorker(kind,mode,s){
 const p=scripts+n[kind],d=await get(p+'/deployments'),v=activeVersion(d),set=await get(p+'/versions/'+v),actual=set.result?.resources?.bindings,expected=bindings(kind,mode,s);
 if(set.result?.id!==v||!set.result?.resources?.script?.etag||!sameBindings(actual,expected)||set.result?.resources?.script_runtime?.compatibility_date!==compat||!await privateWorker(kind))throw Error('dedicated worker binding/private surface mismatch');
 return {worker:n[kind],version:v,hashes:await moduleHashes(kind),bindingCount:actual.length,schedules:await scheduled(kind),private:true};
}
async function formFor(kind,mode,s){
 const expected=expectedPins(kind);if(LOCAL.length!==expected.length)throw Error('artifact package absent');
 const f=new FormData(),main=kind==='importer'?'import-shard.mjs':'national-life-official-owner.mjs';
 f.append('metadata',new Blob([JSON.stringify({main_module:main,compatibility_date:compat,compatibility_flags:[],bindings:bindings(kind,mode,s),annotations:{'workers/message':'#1316 immutable original model '+kind+' '+mode}})],{type:'application/json'}));
 for(const q of expected){const m=LOCAL.find(x=>x.name===q.name);if(!m)throw Error('module missing');const v=typeof m.asciiCode==='string'?new TextEncoder().encode(m.asciiCode):Uint8Array.from(atob(m.b64),x=>x.charCodeAt(0));if(v.length!==q.bytes||await sha(v)!==q.sha)throw Error('module byte mismatch');f.append(q.name,new Blob([v],{type:'application/javascript+module'}),q.name)}
 return f;
}
async function verifyVersion(kind,mode,s,id){
 const x=await get(scripts+n[kind]+'/versions/'+id),res=x.result?.resources;
 if(x.result?.id!==id||!sameBindings(res?.bindings,bindings(kind,mode,s))||res?.script_runtime?.compatibility_date!==compat||!res?.script?.etag)throw Error('staged version binding/runtime verification failed');
 return {worker:n[kind],stagedVersion:id,mode,etag:res.script.etag,moduleCount:expectedPins(kind).length,bindingCount:res.bindings.length};
}
async function stage(kind,mode,s){
 const r=await post(scripts+n[kind]+'/versions',await formFor(kind,mode,s)),id=r.result?.id;
 if(!id)throw Error('staged version unconfirmed');return verifyVersion(kind,mode,s,id);
}
async function activate(kind,version,mode,s){
 if(!/^[0-9a-f-]{36}$/.test(version??''))throw Error('exact staged version required');
 const verified=await verifyVersion(kind,mode,s,version);
 if(C.stagedReceipt?.stagedVersion!==version||C.stagedReceipt?.worker!==n[kind]||C.stagedReceipt?.mode!==mode||C.stagedReceipt?.etag!==verified.etag)throw Error('matching stage receipt required');
 if((await scheduled(kind)).length)throw Error('unscheduled activation required');
 const r=await post(scripts+n[kind]+'/deployments',{strategy:'percentage',versions:[{version_id:version,percentage:100}],annotations:{'workers/message':'#1316 explicit gated '+mode}});
 if(!r.result?.id)throw Error('deployment unconfirmed');
 const proof=await verifyWorker(kind,mode,s);if(proof.version!==version)throw Error('active version changed');return proof;
}
async function hashSource(f){
 const key='national-life-inputs/'+root+'/'+f.name,raw=await get(buckets+'/'+n.input+'/objects/'+key),v=bytes(raw);
 if(!v||v.byteLength!==f.bytes||await sha(v)!==f.sha)throw Error('source object missing/digest mismatch: '+f.name);return v;
}
async function verifyImport(){
 if(selected.index<2){
  const rows=P.im.objectDigests.slice(1+selected.start,1+selected.end);if(rows.length!==148)throw Error('shard object count');
  for(let i=0;i<rows.length;i+=6)await Promise.all(rows.slice(i,i+6).map(hashSource));
  return {root,shard:selected.index,start:selected.start,end:selected.end,objects:148,districts:148,bytes:rows.reduce((s,r)=>s+r.bytes,0),verifiedHashes:true,modelOnly:true,cataloguePublished:false};
 }
 const cat=P.im.objectDigests.find(f=>f.name==='catalogue.json'),catalogue=JSON.parse(decode(await hashSource(cat)));
 let last=0;const ids=new Set();if(catalogue.rows?.length!==296||catalogue.kernelSha!==P.im.kernelSha)throw Error('catalogue range unverified');
 for(const q of catalogue.rows){if(ids.has(q.district)||q.ordinalFirst!==last+1||q.ordinalLast!==last+q.population||!P.im.objectDigests.some(f=>f.name==='districts/'+q.district+'.json'&&f.sha===q.digest))throw Error('catalogue district/range mismatch');ids.add(q.district);last=q.ordinalLast}if(last!==25000000)throw Error('catalogue population unverified');
 const rows=P.im.objectDigests.filter(f=>f!==cat);if(rows.length!==296)throw Error('source object count');
 for(let i=0;i<rows.length;i+=6)await Promise.all(rows.slice(i,i+6).map(hashSource));
 return {root,shard:2,objects:297,districts:296,population:25000000,bytes:P.im.bytes,verifiedHashes:true,modelOnly:true,cataloguePublished:true};
}
async function verifyRetiredShards(s,limit=3){
 const prev=selected,worker=n.importer,out=[];try{for(const shard of P.im.shards.slice(0,limit)){selected=shard;n.importer=shard.worker;const q=await verifyWorker('importer','disabled',s);if(q.schedules.length)throw Error('import shard not retired');out.push(q)}}finally{selected=prev;n.importer=worker}return out;
}
async function checkImportReceipt(){
 const v=C.importReceipt;if(v?.root!==root||v.shard!==2||v.cataloguePublished!==true||v.objects!==297||v.districts!==296||v.bytes!==P.im.bytes||v.verifiedHashes!==true||v.modelOnly!==true)throw Error('full prior import verification receipt required');
 await hashSource(P.im.objectDigests.find(f=>f.name==='catalogue.json'));
}
async function proofOwner(s){
 const prefix='national-life-v1/'+s.h.epochId+'/'+s.h.epochAt+'/'+root+'/',getObj=key=>get(buckets+'/'+n.archive+'/objects/'+prefix+key);
 let raw;try{raw=await getObj('progress')}catch(e){if(is404(e))return {progress:false,code:'not-yet-settled'};throw e}
 const p=JSON.parse(decode(raw));
 if(p.root!==root||p.epochId!==s.h.epochId||p.epochAt!==s.h.epochAt||!Number.isSafeInteger(p.day)||!Number.isSafeInteger(p.offset)||p.offset<0||p.offset>296||!Number.isSafeInteger(p.processedWorldMs)||p.processedWorldMs<s.h.epochAt||p.processedWorldMs>s.h.processedWorldMs||!Number.isSafeInteger(p.worldVersion)||p.worldVersion>s.h.version)throw Error('progress scope invalid');
 const safe={progress:true,root,day:p.day,offset:p.offset,completedDays:p.day-1,processedWorldMs:p.processedWorldMs,worldVersion:p.worldVersion,formal:false,modelOnly:true};
 if(p.offset>0){const cat=P.im.objectDigests.find(f=>f.name==='catalogue.json'),row=JSON.parse(decode(await hashSource(cat))).rows[p.offset-1];
 if(!row?.district)throw Error('checkpoint district unverified');const v=bytes(await getObj('national-life/'+root+'/'+p.day+'/'+row.district));if(!v||!v.length)throw Error('checkpoint missing');
 safe.lastCheckpoint={district:row.district,bytes:v.length,sha:await sha(v)};
 }
 if(p.day<=1)return safe;
 const day=p.day-1,r=await getObj('reports/'+day),cl=await getObj('national-life/'+root+'/'+day+'/complete');
 if(await sha(bytes(r))!==p.reportHash||await sha(bytes(cl))!==p.closedHash)throw Error('sealed day digest mismatch');
 const report=JSON.parse(decode(r)),closed=JSON.parse(decode(cl));
 if(report.root!==root||report.epochId!==s.h.epochId||report.epochAt!==s.h.epochAt||report.day!==day||report.closedHash!==p.closedHash||report.modelOnly!==true||report.rows.length!==296||closed.entries.length!==296||report.totals.population!==25000000||closed.totals.population!==25000000)throw Error('sealed day scope invalid');
 return {...safe,seal:p.closedHash,reportHash:p.reportHash,dayTotals:Object.fromEntries(['population','households','employed','employedNow','worked','earned','spent','hungry'].map(k=>[k,report.totals[k]]))};
}
const phase=C.phase??'preflight',mutations=['create-buckets','bootstrap-importer','bootstrap-owner','stage-import','activate-import','trigger-import','retire-import','stage-owner','activate-owner','trigger-owner','stop-owner','disable-owner'];
 if(mutations.includes(phase)&&(C.approvedScope!=='approved-original-model-two-buckets-only'||!/^[0-9a-f-]{36}$/.test(C.expectedOfficialVersion??'')||!Number.isSafeInteger(C.expectedEpochAt)))throw Error('explicit root-approved scope/version/epoch required');
 const s=await status();
let bucketsList;try{bucketsList=await readR2()}catch{return {phase,...publicStatus(s),r2Ready:false,code:'R2_ACCOUNT_OR_PERMISSION_UNAVAILABLE',productionWrites:0}}
const wanted=[n.input,n.archive],existing=new Set(bucketsList.map(b=>b.name));
if(phase==='preflight')return {phase,...publicStatus(s),r2Ready:true,buckets:wanted.map(x=>({name:x,exists:existing.has(x)})),shards:P.im.shards.map(x=>({index:x.index,worker:x.worker,start:x.start,end:x.end})),productionWrites:0};
if(phase==='create-buckets'){
 const created=[];for(const name of wanted){if(existing.has(name)){if(!C.confirmExistingOwnedBuckets?.includes(name))throw Error('existing bucket needs prior ownership receipt');continue}const r=await post(buckets,{name,storageClass:'Standard'});if(r.result?.name!==name)throw Error('bucket creation unconfirmed');created.push(name)}
 const after=await readR2();if(!wanted.every(x=>after.some(q=>q.name===x)))throw Error('bucket readback missing');
 return {phase,created,buckets:wanted,root,officialVersion:s.id,modelOnly:true};
}
if(!wanted.every(x=>existing.has(x)))throw Error('both dedicated buckets required');
if(phase==='verify-import')return {phase,...await verifyImport(),productionWrites:0};
if(['bootstrap-importer','bootstrap-owner'].includes(phase)){
 const kind=phase.endsWith('importer')?'importer':'owner',scriptsList=await listScripts();
 if(scriptsList.has(n[kind]))throw Error('dedicated Worker already exists; verify ownership, do not overwrite');
 const p=scripts+n[kind];await put(p,await formFor(kind,'disabled',s));
 await post(p+'/subdomain',{enabled:false,previews_enabled:false});await put(p+'/schedules',[]);
 return {phase,...await verifyWorker(kind,'disabled',s),officialVersion:s.id};
}
if(phase==='stage-import'){await verifyWorker('importer','disabled',s);if(selected.index===2){
 if(![0,1].every(i=>C.shardReceipts?.some(r=>r.shard===i&&r.root===root&&r.objects===148&&r.verifiedHashes===true&&r.modelOnly===true)))throw Error('both original district shard receipts required');
 await verifyRetiredShards(s,2);
 }return {phase,shard:selected.index,...await stage('importer','active',s)}}
if(phase==='activate-import')return {phase,...await activate('importer',C.version,'active',s)};
if(phase==='trigger-import'){
 const info=await verifyWorker('importer','active',s);if(info.schedules.length||C.approvedTemporaryTrigger!==true)throw Error('explicit temporary import trigger approval required');
 await put(scripts+n.importer+'/schedules',[{cron:'* * * * *'}]);return {phase,temporary:true,next:'verify-import then retire-import immediately',schedules:await scheduled('importer'),version:info.version};
}
if(phase==='retire-import'){
 await verifyWorker('importer','active',s);const verified=await verifyImport();await put(scripts+n.importer+'/schedules',[]);
 if((await scheduled('importer')).length)throw Error('importer schedule not retired');
 const disabled=C.importerDisabledVersion;if(C.importerBootstrapReceipt?.worker!==n.importer||C.importerBootstrapReceipt?.version!==disabled||!/^[0-9a-f-]{36}$/.test(disabled??''))throw Error('exact original disabled importer receipt required');
 await verifyVersion('importer','disabled',s,disabled);const deploy=await post(scripts+n.importer+'/deployments',{strategy:'percentage',versions:[{version_id:disabled,percentage:100}]});
 if(!deploy.result?.id)throw Error('disable deployment unconfirmed');
 return {phase,verified,retired:await verifyWorker('importer','disabled',s),officialVersion:s.id};
}
if(phase==='stage-owner'){
 await verifyRetiredShards(s);const previous=await verifyWorker('owner','disabled',s);
 if(previous.schedules.length)throw Error('unexpected trigger');
 if(C.approvedInitialDays<Math.max(1,s.days))throw Error('initial elapsed catchup approval stale');
 await checkImportReceipt();return {phase,rollback:previous.version,...await stage('owner','active',s)};
}
if(phase==='activate-owner'){
 await verifyRetiredShards(s);
 if(C.approvedInitialDays<Math.max(1,s.days))throw Error('initial elapsed catchup approval stale');
 await checkImportReceipt();return {phase,...await activate('owner',C.version,'active',s),schedulingStillDisabled:true};
}
if(phase==='trigger-owner'){
 const info=await verifyWorker('owner','active',s);if(info.schedules.length||C.approvedModelComputeTrigger!==true)throw Error('explicit computation trigger approval required');
 await put(scripts+n.owner+'/schedules',[{cron:'* * * * *'}]);return {phase,schedules:await scheduled('owner'),version:info.version,modelOnly:true};
}
if(phase==='verify-owner'){const owner=Number.isSafeInteger(C.approvedInitialDays)?await verifyWorker('owner','active',s):null;return {phase,...publicStatus(s),owner,...await proofOwner(s),productionWrites:0}};
if(phase==='stop-owner'){
 await verifyWorker('owner','active',s);await put(scripts+n.owner+'/schedules',[]);if((await scheduled('owner')).length)throw Error('owner trigger not stopped');
 return {phase,schedules:[],officialVersion:s.id,modelOnly:true};
}
if(phase==='disable-owner'){
 await verifyWorker('owner','active',s);await put(scripts+n.owner+'/schedules',[]);if((await scheduled('owner')).length)throw Error('owner trigger not stopped');
 const disabled=C.ownerDisabledVersion;if(C.ownerBootstrapReceipt?.worker!==n.owner||C.ownerBootstrapReceipt?.version!==disabled||!/^[0-9a-f-]{36}$/.test(disabled??''))throw Error('exact original disabled owner receipt required');
 await verifyVersion('owner','disabled',s,disabled);const deploy=await post(scripts+n.owner+'/deployments',{strategy:'percentage',versions:[{version_id:disabled,percentage:100}]});
 if(!deploy.result?.id)throw Error('disable deployment unconfirmed');return {phase,disabled:await verifyWorker('owner','disabled',s),archiveRetained:true,officialVersion:s.id};
}
throw Error('unknown phase');

