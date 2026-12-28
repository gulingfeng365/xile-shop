import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {resolve} from 'node:path';import {DatabaseSync} from 'node:sqlite';
const esbuild=await import(process.env.XILE_SCHOOL_ESBUILD_MODULE??'esbuild');
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
if(process.env.CITY_NATIONAL!=='1')throw Error('CITY_NATIONAL=1 required');
const root=fileURLToPath(new URL('../',import.meta.url));
const bundle=await esbuild.build({absWorkingDir:root,entryPoints:['tools/world63-g08-university-native-fixture.mjs'],bundle:true,write:false,plugins:[{name:'cache-suffix',setup(b){b.onResolve({filter:/^\..*\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],platform:'browser',format:'esm',target:'es2022',define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
const id=crypto.randomUUID(),formalId=crypto.randomUUID(),esm=contents=>({type:'esm',contents}),text=value=>({type:'text',value}),d1=id=>({type:'d1',id,dev:{remote:false}});
const scope={pilotId:'trial-academic-city2',epoch:'synthetic.pop.academic.city2.v1',mode:'isolated-nonplayer-v1'};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'university',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':esm(bundle.outputFiles[0].text)}},env:{FIXTURE_ONLY:text('disposable-university-native-v1'),SOCIETY:text('enabled'),WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'),POP_ACADEMIC_TEAM_DB:d1(id),XILE_DB:d1(formalId),WORLD63_POP_ACADEMIC_TEAM_ID:text(scope.pilotId),WORLD63_POP_ACADEMIC_TEAM_EPOCH:text(scope.epoch),WORLD63_POP_ACADEMIC_TEAM_ACTIVE:text(scope.mode),WORLD63_POP_ACADEMIC_TEAM_UID:text('synthetic-owner'),WORLD_CLOCK:{type:'worker',worker:'fixture-clock',dev:{remote:false}}}}},{config:{name:'fixture-clock',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':esm('export default {fetch(){return Response.json({synthetic:true})}}')}}}}]});
const read=p=>readFileSync(root+p,'utf8'),files=['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1','occupation-pilot-scene','occupation-pilot-academic','occupation-work-pilot','occupation-work-academic-pilot','academic-service-schema'];
const schema=()=>{const p=new DatabaseSync(':memory:'),out=[];try{for(let s of ['CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);',...files.map(f=>read('development/society/world63-'+f+'.sql'))])while((s=s.trim())){let q=p.prepare(s);out.push(q.sourceSQL);q.run();s=s.slice(q.sourceSQL.length)}return out}finally{p.close()}};
try{
 const origin=String(await mf.ready).replace(/\/$/,''),db=await mf.getD1Database('POP_ACADEMIC_TEAM_DB'),formal=await mf.getD1Database('XILE_DB');
 const api='/api/world/world63/pop-academic-team',headers={'X-Xile-Map-Mode':'national-63','x-fixture-session':'synthetic-owner'},guest={...headers,'x-fixture-session':'other'};
 const get=async(path=api,h=headers)=>fetch(origin+path,{headers:h});const post=async(path,body)=>fetch(origin+path,{method:'POST',headers:{...headers,origin,'content-type':'application/json'},body:JSON.stringify(body)});
 await formal.batch([formal.prepare('CREATE TABLE sentinel(x INTEGER)'),formal.prepare('INSERT INTO sentinel VALUES(9001)')]);
 assert.equal((await get()).status,404);
 const ddl=schema();assert(ddl.length>80);await db.batch([...ddl.map(q=>db.prepare(q)),db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode)]);
 const init=await(await post('/fixture/bootstrap',{})).json();assert(init.ok,JSON.stringify(init));assert.equal(init.hired,0);assert.equal(init.admitted,0);
 assert.equal((await get(api,guest)).status,404);assert.equal((await get(api+'?campus=2')).status,400);assert.equal((await(await get('/open-world?pop-academic-team=1')).json()).enabled,true);assert.equal((await(await get('/open-world?pop-academic-team=1&pop-campus-vocational=1')).json()).enabled,false);
 const view=async()=>{const r=await get();assert.equal(r.status,200,await r.clone().text());const v=(await r.json()).pilot;assert(v.ok,JSON.stringify(v));return v};
 let r=await view(),steps=0;const counts={};
 assert.equal(await(await get('/fixture/evidence')).json(),null);
 while(r.next){assert(steps<280);let next=r.next;if(next.question){next=r.choices.find(x=>['逐渐分开','98%','保留并解释'].includes(x.label));assert(next,JSON.stringify(r.choices))}
  const body={action:next.action,selection:next.selection,requestId:'university-native-'+String(++steps).padStart(6,'0')};if(body.selection==null)delete body.selection;
  const res=await post(api,body);assert.equal(res.status,200,await res.clone().text());const a=(await res.json()).pilot;assert(a.ok,JSON.stringify({step:steps,body,a}));
  counts[body.action]=(counts[body.action]??0)+1;r=await view();if(steps%25===0)console.log(JSON.stringify({steps,next:r.next?.action}));
 }
 assert(r.completed&&r.student.graduated);assert.equal(r.lesson.end-r.lesson.start,3600000);assert.equal(r.student.score,84);assert.equal(r.student.eligibility.education,20);assert.equal(r.student.doors,7);assert.equal(r.paidWages,58);assert.equal(r.settled,4);
 const before=(await db.prepare('SELECT count(*) n FROM pop_pilot_academic_log').first()).n;
 const evidence=await(await get('/fixture/evidence')).json();assert(evidence,JSON.stringify(r.student));assert.equal(evidence.practice,true);assert.equal(evidence.education,20);assert.equal(evidence.grantsJob,false);assert.equal(evidence.grantsLicense,false);assert.equal(evidence.formal,false);assert.equal(evidence.intervals,6);assert.equal(evidence.paid,0);
 assert.equal(await(await get('/fixture/evidence?deny=1')).json(),null);assert.equal((await get('/fixture/evidence',guest)).status,404);assert.equal((await db.prepare('SELECT count(*) n FROM pop_pilot_academic_log').first()).n,before);assert.equal((await formal.prepare('SELECT x FROM sentinel').first()).x,9001);
 console.log(JSON.stringify({native:true,steps,counts,school:'松泽大学/博士研究院',student:r.student,lesson:r.lesson,paid:r.paidWages,evidence,formalUnchanged:true}));
}finally{await mf.dispose()}
