import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare'),release=resolve(process.env.RELEASE_BUNDLE),model=process.env.MODEL_FIXTURE,openingDir=process.env.OPENING_FIXTURE;
const mraw=await readFile(openingDir+'/manifest.json'),m=JSON.parse(mraw),closureRaw=await readFile(process.env.OPENING_CLOSURE),closure=JSON.parse(closureRaw),catRaw=await readFile(model+'/inputs/catalogue.json'),cat=JSON.parse(catRaw),releaseMeta=JSON.parse(await readFile(join(release,'release-manifest.json')));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(closureRaw),'e8907f2286f52b6a29573ed8076097afbed2ecbf49e6940b885bb5bde403013d');
const modules=await Promise.all(releaseMeta.artifacts.map(async a=>{const contents=await readFile(join(release,a.name),'utf8');assert.equal(sha(contents),a.sha256);return {type:'ESModule',path:join(release,a.name),contents}}));
// Put actual entry first, then remaining modules.
modules.sort((a,b)=>Number(b.path.endsWith('/'+releaseMeta.entry))-Number(a.path.endsWith('/'+releaseMeta.entry)));
const caller=`export default {async fetch(req,env){const args=await req.json(),op=args.op;try{return Response.json(await env.PHASE[op](args.args))}catch(e){return Response.json({error:e.message},{status:422})}}}`;
const clock=`export default {fetch(){return Response.json({protocol:'world63-dual-phase-v1',worldMs:${m.anchor[3]+14400000},motionMs:123456,revision:4,rate:1.5,paused:false,calendar:{revision:'display-only',displayInstantMs:999999999999}})}}`;
const bindings={WORLD63_CURRENT_PHASE_MODE:'owner-approved-current-activity-v3',WORLD63_CURRENT_PHASE_MANIFEST_HASH:m.manifestHash,WORLD63_CURRENT_PHASE_CLOSURE_HASH:closure.closureHash,WORLD63_CURRENT_PHASE_SOURCE_ROOT:m.sourceRoot,WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS:'1999999999999',WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS:String(m.anchor[3]+Number(process.env.SCOPE_WINDOW_MS??14400000))};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'caller',compatibilityDate:'2025-04-01',modules:true,script:caller,serviceBindings:{PHASE:{name:'phase',entrypoint:'CurrentPhaseControl'}}},
 {name:'phase',compatibilityDate:'2025-04-01',modulesRoot:release,modules,serviceBindings:{WORLD_CLOCK:'clock'},r2Buckets:{XILE_CURRENT_LIFE_R2:'isolated-current-bucket',WORLD63_NATIONAL_LIFE_INPUTS:'isolated-source-bucket'},bindings},
 {name:'clock',compatibilityDate:'2025-04-01',modules:true,script:clock}
]});
try{
 const current=await mf.getR2Bucket('XILE_CURRENT_LIFE_R2','phase'),source=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','phase');
 const root='national-life-inputs/'+m.sourceRoot+'/',prefix=closure.modelManifestKey.slice(0,-'manifest.json'.length),row=cat.rows[0],entry=m.entries[0],split=m.entries.find(e=>e.bytes===4677978);
 await source.put(root+'catalogue.json',catRaw);
 for(const e of [entry,split]){const d=cat.rows.find(r=>r.district===e.district),raw=await readFile(openingDir+'/'+e.sha+'.gz');await source.put(root+'districts/'+e.district+'.json',await readFile(model+'/inputs/districts/'+e.district+'.json'));
  let off=0;for(const p of closure.entries.find(x=>x.district===e.district).parts){const b=raw.subarray(off,off+p.bytes);assert.equal(sha(b),p.sha);await current.put(p.key,b);off+=p.bytes}}
 await current.put(prefix+'manifest.json',mraw);await current.put(prefix+'storage-closure.json',closureRaw);
 const publicWorker=await mf.getWorker('phase');assert.equal((await publicWorker.fetch('https://fixture.invalid/')).status,404);
 const c=await mf.getWorker('caller'),run=async(op,args={})=>{const r=await c.fetch('https://caller.invalid/',{method:'POST',body:JSON.stringify({op,args})});const body=await r.json();assert.equal(r.status,200,JSON.stringify(body));return body};
 const win=Number(process.env.FIRST_WINDOW_MS??14400000);const start=await run('start',{windowMs:win});assert.equal(start.ok,true);assert.equal(start.target,m.anchor[3]+win);assert.equal(start.queued,false);
 const tasks=await run('pending');assert.equal(tasks.items.length,16);assert.equal(tasks.items[0].district,row.district);
 let task=tasks.items[0],runs=0,begin=Date.now();
 const first=await run('step',task);assert.equal(first.ok,true,JSON.stringify(first));assert.equal(first.next.first,262144);runs++;
 const repeat=await run('step',task);assert.deepEqual(repeat.next,first.next);
 task=first.next;
 while(task){const x=await run('step',task);assert.equal(x.ok,true,JSON.stringify(x));runs++;task=x.next}
 const status=await run('status');assert.equal(status.completed,1);assert.equal(status.target,start.target);
 const splitStep=await run('step',{op:'district',runId:start.runId,district:split.district,first:0});assert.equal(splitStep.ok,true,JSON.stringify(splitStep));
 const list=await current.list({prefix:releaseMeta.outputPrefix});assert.equal(list.objects.filter(x=>x.key.endsWith('/head.json')&&x.key.includes('plan-cache-v1')).length,Math.ceil(row.population/65536)+4);
 const currentManifest=await current.get(prefix+'manifest.json');assert.equal(sha(new Uint8Array(await currentManifest.arrayBuffer())),sha(mraw));
 const currentClosure=await current.get(prefix+'storage-closure.json');assert.equal(sha(new Uint8Array(await currentClosure.arrayBuffer())),sha(closureRaw));
 assert.equal(sha(new Uint8Array(await (await source.get(root+'districts/'+row.district+'.json')).arrayBuffer())),row.digest);
 console.log(JSON.stringify({source:'exact built Workerd RPC, shared physical R2 with protected prefix',privateStart:true,public404:true,manualPhase:'first district complete + 4 genuine largest district lanes',runs,wallMs:Date.now()-begin,checkpointBytes:list.objects.filter(x=>x.key.endsWith('.phase')).reduce((n,x)=>n+x.size,0),descriptorBytes:list.objects.filter(x=>x.key.includes('plan-cache-v1')&&x.key.endsWith('.gz')).reduce((n,x)=>n+x.size,0),completed:status.completed,outputObjects:list.objects.length,formalWrites:0,target:start.target}));
}finally{await mf.dispose()}

