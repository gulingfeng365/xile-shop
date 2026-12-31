import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {gateSource as gate,verifyArchive} from './compose-world63-g10-vocational-campus.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
if(!process.argv[2])throw Error('exact archive material directory required');const dir=pathToFileURL(resolve(process.argv[2])+'/');
const sha=s=>createHash('sha256').update(s).digest('hex');
const runtime=readFileSync(new URL('pop-campus-team-runtime.mjs',dir),'utf8');
const seedRaw=readFileSync(new URL('campus-4.json',dir),'utf8');
assert.equal(sha(runtime),'34c6f29e6a5ac47beceebbc99aad24a97cdd47915d2e8b44838fad17ba9e7902');
assert.equal(sha(seedRaw),'beb583669352f98b46f345c7d0d09c61c97f9d908b212245f309127f1ff9a991');const seed=verifyArchive(runtime,seedRaw);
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
 const before=JSON.stringify(v);assert.equal(JSON.stringify((await(await get()).json()).pilot),before);
 console.log(JSON.stringify({native:true,n,unique:new Set(seen).size,seedTables:Object.keys(seed.expected).length,formalUnchanged:true,final:{title:v.title,phase:v.phase,status:v.status,paid:v.paid,school:v.school,wallet:v.wallet,intervals:v.intervals,settlements:v.settlements,teacherMetres:v.teacherMetres,learnerMetres:v.learnerMetres,learnerFrames:v.learnerFrames,graduated:v.graduated}}));
}finally{await mf.dispose()}
