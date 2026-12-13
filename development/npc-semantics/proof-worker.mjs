import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import {Miniflare} from 'miniflare';
const real=JSON.parse(fs.readFileSync('actual-provider.json','utf8')).output;
const parsed=JSON.parse(real.content);
const modelAnswer=parsed[0];
const pre=fs.readFileSync('candidate/_worker.js','utf8').replace(/export \{\s*pages_template_worker_default as default\s*\};/,'');
assert(!pre.includes('as default'));
const fake=`let calls=0;
export default {fetch(r,env,ctx){
 if(new URL(r.url).pathname==='/_fixture-calls')return Response.json({calls});
 const bot={run(_m,params){calls++;const [a]=JSON.parse(params.messages[1].content);
  if(a.text==='坏响应')return {choices:[{finish_reason:'length',message:{content:''}}]};
  const v=${JSON.stringify(modelAnswer)};
  v.id=a.id;v.options.forEach((x,i)=>x.id=a.options[i].id);
  if(a.text==='含糊')return {choices:[{finish_reason:'stop',message:{content:JSON.stringify([{id:a.id,state:'unclear',options:[]}])}}]};
  return {choices:[{finish_reason:'stop',message:{content:JSON.stringify([v])}}]};
 }};
 return pages_template_worker_default.fetch(r,{...env,XILE_NPC_AI:bot},ctx);
}};
`;
const mf=new Miniflare({modules:true,compatibilityDate:'2025-09-17',script:pre+fake,d1Databases:['XILE_DB','XILE_ELECTION_DB'],bindings:{XILE_OWNER_UID:'owner'}});
const t=(n)=>new Date(Date.now()+n).toISOString(), origin='https://xile.example';
const digest=x=>createHash('sha256').update(x).digest('hex');
const tag=(user,t)=>digest(JSON.stringify(['civic-session-v1',user,digest(t)]));
const endpoint='/api/elections/referendum';
async function call(p,who,body,alt=origin){
 const headers={};
 if(who)headers.Cookie='__Host-xile_session='+who;
 if(body){headers.Origin=alt;headers['Content-Type']='application/json';}
 const r=await mf.dispatchFetch(origin+p,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
 return {status:r.status,data:await r.json()};
}
try{
 const people=await mf.getD1Database('XILE_DB'),civ=await mf.getD1Database('XILE_ELECTION_DB');
 for(const s of ['CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INTEGER)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)'])await people.prepare(s).run();
 for(const [u,tok] of [['owner','ow'],['player','pl']]){
  await people.prepare('INSERT INTO users VALUES(?,?,100)').bind(u,u).run();
  await people.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(digest(tok),u,t(60000)).run();
 }
 for(const file of ['baseline.sql','src/production-schema.sql']){
  const sql=fs.readFileSync(file,'utf8').split('\n').filter(x=>!x.startsWith('--')).join('\n');
  const parts=[...sql.matchAll(/^CREATE (?:TRIGGER[\s\S]*?END;|[^;]+;)/gm)].map(x=>x[0]);
  assert.equal(parts.length,file==='baseline.sql'?27:4);
  await civ.batch(parts.map(q=>civ.prepare(q)));
 }
 const p={requestId:randomUUID(),sessionTag:tag('owner','ow'),title:'图书馆公投',description:'周五图书馆提前一小时关门。',options:['维持现状','采纳调整'],opensAt:t(1800),closesAt:t(3750)};
 assert.equal((await call(endpoint,'pl',p)).status,403);
 assert.equal((await call(endpoint,'ow',p,'https://elsewhere.example')).status,403);
 assert.equal((await call(endpoint,'ow',{...p,description:'含糊'})).status,422);
 assert.equal((await call(endpoint,'ow',{...p,description:'坏响应'})).status,503);
 assert.equal((await civ.prepare('SELECT count(*) AS n FROM civic_elections').first()).n,0);
 const posted=await call(endpoint,'ow',p);
 assert.equal(posted.status,201,JSON.stringify(posted));
 const id=posted.data.id;
 const prior=await call(endpoint,'ow',p);
 assert.equal(prior.status,200);assert(prior.data.replayed);
 assert.equal((await call(endpoint,'ow',{...p,description:'不同意思'})).status,409);
 let up=(await call('/api/elections','pl')).data.elections[0];
 assert(up.includesNpc && up.npcResult===undefined && up.description===p.description);
 assert(!('npcSnapshot' in up)&&up.options.every(o=>o.votes===null));
 const sleep=ms=>new Promise(res=>setTimeout(res,Math.max(0,ms)));
 await sleep(Date.parse(p.opensAt)-Date.now()+60);
 const cast=await call('/api/elections','pl',{electionId:id,optionId:'option-2',requestId:randomUUID(),voterTag:tag('player','pl')});
 assert.equal(cast.status,201,JSON.stringify(cast));
 up=(await call('/api/elections','pl')).data.elections[0];
 assert.equal(up.cast,1);assert.equal(up.npcResult,undefined);
 assert(up.options.every(o=>o.votes===null));
 await sleep(Date.parse(p.closesAt)-Date.now()+60);
 const final=(await call('/api/elections',null)).data.elections[0];
 assert.equal(final.stage,'closed');
 assert.equal(final.npcResult.cast.players,1);
 assert.equal(final.npcResult.cast.combined,final.npcResult.cast.npc+1);
 assert.equal(final.npcResult.options[1].votes,1);
 assert.equal((await people.prepare('SELECT sum(balance) AS n FROM users').first()).n,200);
 console.log(JSON.stringify({state:'PASS',closed:final.npcResult,worker:'exact candidate plus fixture adapter',aiCalls:(await call('/_fixture-calls')).data.calls},null,2));
} finally{await mf.dispose();}
