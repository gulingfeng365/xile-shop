import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {newClockTrustedTally} from './live-tally.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)), read=async n=>readFile(path.join(here,n),'utf8');
const make=new Function(await read('../registry/world-political-registry.js')+'\n'+await read('../voting-model/world-voting-model.js')+'\nreturn {politicalRegistryStatus,xileVotingModel}');
const {politicalRegistryStatus:r,xileVotingModel:m}=make(), status=await r();
assert(status.ready);
const require=createRequire(import.meta.url),{Miniflare,convertV4MiniflareOptions}=require('../../../v40/budget/harness/node_modules/miniflare');
const temp=await mkdtemp(path.join(tmpdir(),'xile-poll-model-'));
const cfg=convertV4MiniflareOptions({cf:false,port:0,host:'127.0.0.1',workers:[{name:'fresh-model',compatibilityDate:'2026-12-12',modulesRoot:temp,modules:[{type:'ESModule',path:temp+'/worker.mjs',contents:'export default {fetch(){return new Response("isolated",{status:404})}}'}],d1Databases:['PRIVATE_REHEARSAL'],outboundService:()=>new Response('offline',{status:503})}]});
const mf=new Miniflare({...cfg,resourcePersistencePath:temp}); const db=await mf.getD1Database('PRIVATE_REHEARSAL');
const data=new TextEncoder(),bytes=x=>data.encode(JSON.stringify(x)),digest=async x=>Buffer.from(await crypto.subtle.digest('SHA-256',bytes(x))).toString('hex');
const secret=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const issue=async body=>({body,signature:await crypto.subtle.sign('HMAC',secret,bytes(body))});
const verify=async x=>x?.signature instanceof ArrayBuffer&&await crypto.subtle.verify('HMAC',secret,x.signature,bytes(x.body))?x.body:null;
try{
 const statements=[];let s='';
 for (const line of (await read('schema.sql')).split('\n')) {
  if(!line.trim()||line.trim().startsWith('--'))continue;
  s+=line+'\n';
  if(line.trim().endsWith(';')&&(!/^CREATE TRIGGER/i.test(s.trim())||line.trim()==='END;')){statements.push(db.prepare(s));s='';}
 }
 await db.batch(statements);
 const base=1797120000000,results=[];
 for(const [i,text] of ['是否同意增加公共交通班次？','是否同意减少公共交通班次？'].entries()){
   const worldMs=base+i*10000,id='fresh-local-'+i, lock=await m.lock({id,text,worldMs,registry:status.digest});
   const open=m.publicLock(lock);assert(!JSON.stringify(open).includes(lock.seed));
   const plan=await m.prepare(lock),blocks=[];
   for(const part of [0,1]){
     const rows=[...plan.range(part*1000+1,1000)],eligible=rows.filter(x=>x.eligible);
     blocks.push({part,source:'political-npc',ballotRoot:await digest(eligible.map(x=>[x.cid,x.choice])),
       counts:{registered:eligible.length,yes:eligible.filter(x=>x.choice==='yes').length,no:eligible.filter(x=>x.choice==='no').length,invalid:0,blank:0}});
   }
   let t=worldMs;
   const poll=newClockTrustedTally(db,()=>t,verify);
   await poll.freeze({id,registry:status.digest,commitment:lock.commitment,startMs:t,endMs:t+500,chunks:2,npcRoll:blocks.reduce((n,x)=>n+x.counts.registered,0),playerRoll:2});
   const bind=x=>({electionId:id,registry:status.digest,commitment:lock.commitment,...x});
   const t0=await issue(bind(blocks[0]));await assert.rejects(poll.ingest(t0));
   t+=500;await poll.close(id);
   await poll.ingest(t0);assert.equal((await poll.snapshot(id)).postedNpcBlocks,1);
   const p=await issue(bind({part:0,source:'player',ballotRoot:await digest([id,'synthetic-player']),counts:{registered:2,yes:1,no:1,blank:0,invalid:0}}));
   await poll.ingest(p);await poll.ingest(await issue(bind(blocks[1])));
   const done=await poll.snapshot(id);assert.equal(done.phase,'complete-awaiting-certification');assert.equal(done.outcome,null);
   await assert.rejects(poll.ingest({...t0,body:{...t0.body,counts:{...t0.body.counts,yes:0}}}),/unverified/);
   results.push({id,topic:text,roll:done.npc.registered,npcYes:done.npc.yes,npcNo:done.npc.no,commitment:lock.commitment,withoutFormalResult:true});
 }
 assert.notEqual(results[0].commitment,results[1].commitment);
 assert.notDeepEqual(results.map(x=>[x.npcYes,x.npcNo])[0],results.map(x=>[x.npcYes,x.npcNo])[1]);
 const summary={scope:'local isolated workerd+D1; 2 fresh elections, 2,000 checked identities each, different preferences and private random seed; secret HMAC test-only; no production or official result',results};
 await writeFile(path.join(here,'model-test-result.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary));
}finally{await mf.dispose();await rm(temp,{recursive:true,force:true});}
