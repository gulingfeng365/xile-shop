import assert from 'node:assert/strict';
import {readCurrentIsolatedCampusEvidence} from '../development/society/world63-current-isolated-campus-evidence.mjs';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
assert(process.argv[2],'supply verified R829 archive/seed directory');const dir=pathToFileURL(resolve(process.argv[2])+'/');
const sha=s=>createHash('sha256').update(s).digest('hex');
const runtime=readFileSync(new URL('runtime-view-compact.mjs',dir),'utf8');
const seedRaw=readFileSync(new URL('campus-4.json',dir),'utf8');
assert.equal(sha(runtime),'e70620b1ebc24ddde14213d89c948611d7b179b51c0bc93cd5852ad89c76f667');
assert.equal(sha(seedRaw),'beb583669352f98b46f345c7d0d09c61c97f9d908b212245f309127f1ff9a991');const seed=JSON.parse(seedRaw);
const gate="const campusVocationalPath='/api/world/world63/pop-campus-vocational';\nconst campusVocationalMode='isolated-nonplayer-v1';\nfunction campusVocationalBinding(env){\n const db=env?.POP_CAMPUS_TEAM_4_DB,uid=env?.WORLD63_POP_CAMPUS_TEAM_UID;\n return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.XILE_DB?.prepare&&env.WORLD_CLOCK?.fetch&&\n  db?.prepare&&db.batch&&!Object.keys(env).some(k=>k!=='POP_CAMPUS_TEAM_4_DB'&&env[k]===db)&&\n  env.WORLD63_POP_CAMPUS_TEAM_ACTIVE===campusVocationalMode&&typeof uid==='string'&&!!uid.trim()?db:null;\n}\nfunction campusVocationalPageEnabled(url,env,uid){\n const q=url?.searchParams;\n return url?.pathname==='/open-world'&&q.size===1&&q.getAll('pop-campus-vocational').length===1&&q.get('pop-campus-vocational')==='1'&&\n  !!campusVocationalBinding(env)&&env.WORLD63_POP_CAMPUS_TEAM_UID===uid;\n}\nasync function runCampusVocational(request,env,authorize,load){\n const hidden=()=>Response.json({error:'独立职业培训试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});\n const url=new URL(request.url);\n if(url.pathname!==campusVocationalPath||url.search!==''||!campusVocationalBinding(env))return hidden();\n try{\n  const U=await authorize(request,env);if(typeof U!=='string'||U!==env.WORLD63_POP_CAMPUS_TEAM_UID)return hidden();\n  const M=await load();url.pathname='/api/world/world63/pop-campus-team';url.search='?campus=4';\n  return await M.protectedCampusService({enabled:true,authorize:()=>U})(new Request(url,request),env);\n }catch{return Response.json({error:'职业培训试点暂不可用。'},{status:503,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}})}\n}\n";
const entry=gate+`
export default {async fetch(r,e){
 const u=new URL(r.url);const auth=(request)=>request.headers.get('x-qa-synthetic-session');
 if(u.pathname==='/open-world')return Response.json({admitted:campusVocationalPageEnabled(u,e,await auth(r))});
 return runCampusVocational(r,e,auth,()=>import('./pop-campus-team-runtime.mjs'))
}};`;
const id=crypto.randomUUID(),fid=crypto.randomUUID();
const esm=contents=>({type:'esm',contents}),d1=id=>({type:'d1',id,dev:{remote:false}}),txt=value=>({type:'text',value});
const worker=(name,modules,env={})=>({config:{name,env,compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules}}});
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 worker('vocational',{'entry.mjs':esm(entry),'pop-campus-team-runtime.mjs':esm(runtime)},{SOCIETY:txt('enabled'),WORLD63_OWNER_ROLLOUT:txt('owner-approved-v1'),WORLD63_POP_CAMPUS_TEAM_ACTIVE:txt('isolated-nonplayer-v1'),WORLD63_POP_CAMPUS_TEAM_UID:txt('synthetic-owner'),POP_CAMPUS_TEAM_4_DB:d1(id),XILE_DB:d1(fid),WORLD_CLOCK:{type:'worker',worker:'clock',dev:{remote:false}}}),
 worker('clock',{'entry.mjs':esm('export default {fetch(){return Response.json({synthetic:true})}}')})
]});
try{
 const origin=String(await mf.ready).replace(/\/$/,'');let db=await mf.getD1Database('POP_CAMPUS_TEAM_4_DB'),formal=await mf.getD1Database('XILE_DB');
 await formal.prepare('CREATE TABLE sentinel(x INTEGER NOT NULL)').run();await formal.prepare('INSERT INTO sentinel VALUES(9001)').run();
 const api='/api/world/world63/pop-campus-vocational';const headers={'X-Xile-Map-Mode':'national-63','x-qa-synthetic-session':'synthetic-owner'};
 const get=(path=api,auth=headers)=>fetch(origin+path,{headers:auth});
 assert.equal((await get()).status,404); // empty isolated store never grants
 for(const group of seed.groups){const r=await db.batch(group.map(([q,a])=>a.length?db.prepare(q).bind(...a):db.prepare(q)));assert(r.every(x=>x.success))}
 for(const [name,v]of Object.entries(seed.expected)){const rows=(await db.prepare('SELECT * FROM '+name).all()).results.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));assert.equal(rows.length,v.rows,name);assert.equal(sha(JSON.stringify(rows)),v.sha256,name)}
 const guest={...headers,'x-qa-synthetic-session':'synthetic-guest'};assert.equal((await get(api,guest)).status,404);assert.equal((await get(api+'?campus=4')).status,404);assert.equal((await get('/api/world/world63/pop-campus-team?campus=4')).status,404);
 assert.equal((await (await get('/open-world?pop-campus-vocational=1')).json()).admitted,true);
 for(const q of ['/open-world','/open-world?pop-campus-vocational=1&pop-pilot=1','/open-world?pop-campus-vocational=1&pop-campus-vocational=1'])assert.equal((await (await get(q)).json()).admitted,false);
 assert.equal((await (await get('/open-world?pop-campus-vocational=1',guest)).json()).admitted,false);
 const first=await get();assert.equal(first.status,200,await first.clone().text());let v=(await first.json()).pilot;assert.equal(v.next,'teacher-start');
 const answers=['红','12','6 公里','核实原单据','注明数据来源','分类并保留分歧','98%','180','5','25%','保留并解释'];let n=0;const seen=[];
 const post=(payload,extra={})=>fetch(origin+api,{method:'POST',headers:{...headers,origin,'Content-Type':'application/json',...extra},body:JSON.stringify(payload)});
 const rejected=await post({action:'teacher-start',requestId:'campus-forbidden-00001'},{origin:'https://evil.invalid'});assert.notEqual(rejected.status,200);
 assert.equal((await(await get()).json()).pilot.next,'teacher-start');
 while(v.next){assert.ok(n<150);const action=v.next,body={action,requestId:'campus-fixed-'+String(++n).padStart(8,'0')};
 if(action==='answer'){const choice=v.question.choices.findIndex(x=>answers.includes(x));assert.ok(choice>=0);body.selection='answer-'+choice}
 const r=await post(body);assert.equal(r.status,200,await r.clone().text());v=(await r.json()).pilot;assert.ok(v.ok,JSON.stringify({action,v}));seen.push(action);
 if(n%10===0){assert.deepEqual((await(await get()).json()).pilot,v);console.log({n,next:v.next})}
 }
 assert.equal(v.intervals,24);assert.equal(v.measured,14400000);assert.equal(v.settlements,1);assert.equal(v.graduated,true);assert.equal(v.school+v.wallet,100);assert.equal(v.paid,v.wallet);assert.equal((await formal.prepare('SELECT x FROM sentinel').first()).x,9001);
 const scope=await db.prepare('SELECT pilot_id pilotId,epoch,mode FROM pop_pilot_meta').first(),student=await db.prepare('SELECT local_id id,cid,generation,proof_id enrollmentProof FROM pop_pilot_academic_student').first(),slot=(await db.prepare('SELECT slot_id FROM pop_pilot_campus_slot').first()).slot_id;
 const guard=await db.prepare('SELECT world_ms FROM pop_pilot_duty_head').first();
 const permit=async (h,t)=>({...h,...t,...student,approved:true,formal:false,synthetic:true,revision:1,receipt:'fixture-owner-approval',expiresAt:h.worldMs+3600000,guardianApproved:true,guardianReceipt:'consent:'+student.id,guardianExpiresAt:h.worldMs+3600000});
 const snapshot=async()=>Object.fromEntries(await Promise.all(Object.keys(seed.expected).map(async name=>[name,sha(JSON.stringify((await db.prepare('SELECT * FROM '+name).all()).results.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))))])));
 const beforeEvidence=await snapshot();
 const evidence=await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'qualification-review',readPermit:permit});
 if(!evidence){let c=await db.prepare('SELECT slot,person FROM pop_pilot_campus_slot').first(),l=await db.prepare("SELECT lesson FROM pop_pilot_campus_receipt WHERE json_extract(intent,'$.action')='begin'").first(),u=await db.prepare('SELECT route FROM pop_pilot_campus_live_learner').first(),work=(await db.prepare('SELECT * FROM pop_pilot_work_interval ORDER BY start_ms LIMIT 3').all()).results;console.log(JSON.stringify({slot:JSON.parse(c.slot),lesson:JSON.parse(l.lesson),routeSummary:{v:JSON.parse(u.route).v,first:JSON.parse(u.route).frames[0],last:JSON.parse(u.route).frames.at(-1)},work}));}
 assert(evidence, 'actual current-school completed record');assert.equal(evidence.qualification.graduated,true);assert.equal(evidence.practice.passed,true);assert.equal(evidence.grantsJob,false);assert.equal(evidence.grantsLicense,false);assert.equal(evidence.paid,0);
 assert.equal(await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'qualification-review',readPermit:async(h,t)=>({...await permit(h,t),approved:false})}),null);
 assert.equal(await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'qualification-review',readPermit:async(h,t)=>({...await permit(h,t),generation:student.generation+1})}),null);
 assert.equal(await readCurrentIsolatedCampusEvidence({db,scope:{...scope,pilotId:'trial-campus-duty-research-51',epoch:'synthetic.trial-campus-duty-research-51.v1'},slot,purpose:'qualification-review',readPermit:permit}),null);
 assert.equal(await readCurrentIsolatedCampusEvidence({db:formal,scope,slot,purpose:'qualification-review',readPermit:permit}),null);
 assert.equal(await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'qualification-review',readPermit:async(h,t)=>({...await permit(h,t),guardianReceipt:'wrong-consent'})}),null);
 let authReads=0;assert.equal(await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'qualification-review',readPermit:async(h,t)=>({...await permit(h,t),receipt:'fixture-'+(++authReads)})}),null);
 assert((await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'school-record',readPermit:permit})).course.minutes>0);
 assert((await readCurrentIsolatedCampusEvidence({db,scope,slot,purpose:'internship-review',readPermit:permit})).practice.passed);
 assert.deepEqual(await snapshot(),beforeEvidence);
 console.log(JSON.stringify({readOnlyEvidence:true,source:evidence.source,minutes:evidence.course.minutes,graduated:evidence.qualification.graduated,internship:evidence.practice.passed,denials:6,unchanged:true}));
 const before=JSON.stringify(v);assert.equal(JSON.stringify((await(await get()).json()).pilot),before);
 console.log(JSON.stringify({native:true,n,unique:new Set(seen).size,seedTables:Object.keys(seed.expected).length,formalUnchanged:true,final:{title:v.title,phase:v.phase,status:v.status,paid:v.paid,school:v.school,wallet:v.wallet,intervals:v.intervals,settlements:v.settlements,teacherMetres:v.teacherMetres,learnerMetres:v.learnerMetres,learnerFrames:v.learnerFrames,graduated:v.graduated}}));
}finally{await mf.dispose()}

