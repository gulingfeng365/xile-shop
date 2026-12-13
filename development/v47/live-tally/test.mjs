import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {newClockTrustedTally} from './live-tally.mjs';
const require=createRequire(import.meta.url),{Miniflare,convertV4MiniflareOptions}=require('../../../v40/budget/harness/node_modules/miniflare');
const dir=await mkdtemp(path.join(tmpdir(),'xile-counting-'));
const w=path.dirname(fileURLToPath(import.meta.url));
let m,db,core,t=100,raw;
const issued=new WeakSet();
const boot=async()=>{const cfg=convertV4MiniflareOptions({cf:false,port:0,host:'127.0.0.1',workers:[{name:'count-isolated',compatibilityDate:'2026-12-12',modulesRoot:dir,modules:[{type:'ESModule',path:dir+'/worker.mjs',contents:'export default {fetch(){return new Response("offline",{status:404})}}'}],d1Databases:['COUNT_REHEARSAL'],outboundService:()=>new Response('offline',{status:503})}]});m=new Miniflare({...cfg,resourcePersistencePath:dir});db=await m.getD1Database('COUNT_REHEARSAL');core=newClockTrustedTally(db,()=>t,async r=>issued.has(r)?r:null,async()=>({player:1,npc:5,yes:99}));};
try{
 await boot();
 const file=await readFile(path.join(w,'schema.sql'),'utf8');let buf='',st=[];
 for(const line of file.split('\n')){
   if(!line.trim()||line.trim().startsWith('--'))continue;
   buf+=line+'\n';
   if(line.trim().endsWith(';')&&(!/^CREATE TRIGGER/i.test(buf.trim())||line.trim()==='END;')){st.push(db.prepare(buf));buf='';}
 }
 assert.equal(buf,'');await db.batch(st);
 const id='synthetic-poll-with-distinct-rules', registry='a'.repeat(64), group='b'.repeat(64);
 const cfg={id,registry,commitment:group,startMs:200,endMs:300,chunks:3,npcRoll:15,playerRoll:3};
 const checks=[];
 await core.freeze(cfg);assert.equal((await core.snapshot(id)).phase,'scheduled');
 await assert.rejects(core.freeze(cfg));await assert.rejects(core.close(id),/not yet closed/);
 const issue=(source,part,registered,yes,no)=>{
   const r={source,part,electionId:id,registry,commitment:group,ballotRoot:String(part+1).repeat(64),counts:{registered,yes,no,invalid:0,blank:0}};
   issued.add(r);return r;
 };
 const a=issue('political-npc',0,5,2,1),b=issue('political-npc',1,5,1,3),c=issue('political-npc',2,5,2,1),p=issue('player',0,3,2,0);
 await assert.rejects(core.ingest(a),/closed phase/);await assert.rejects(core.ingest({...a}),/unverified/);
 t=250;let x=await core.snapshot(id);assert.equal(x.phase,'open');assert.deepEqual(x.turnout,{player:1,npc:5});assert.equal(x.player,null);assert.equal(x.npc,null);
 checks.push('Scheduled/open by injected server clock; turnout only, no vote direction; pre-close and untrusted receipts denied');
 t=300;assert.equal((await core.snapshot(id)).phase,'awaiting-close');await core.close(id);
 x=await core.snapshot(id);assert.equal(x.phase,'counting');assert.equal(x.postedNpcBlocks,0);assert.equal(x.outcome,null);
 assert.equal((await Promise.all([core.ingest(a),core.ingest(a)])).filter(z=>z.accepted).length,1);
 assert.equal((await core.snapshot(id)).postedNpcBlocks,1);
 await assert.rejects(core.ingest(issue('political-npc',0,5,0,1)),/conflicting second receipt/);
 await assert.rejects(db.prepare('UPDATE xile_new_referendum_progress SET yes=1').run(),/sealed count/);
 await assert.rejects(db.prepare('UPDATE xile_new_referendum SET npc_roll=99').run(),/frozen referendum rules/);
 checks.push('Genuine committed batches advance progress; duplicates count once, conflicting/rewrite attempts denied');
 await m.dispose();await boot();
 assert.equal((await core.snapshot(id)).postedNpcBlocks,1);
 await core.ingest(c);await core.ingest(p);x=await core.snapshot(id);
 assert.equal(x.postedNpcBlocks,2);assert.equal(x.phase,'counting');assert.equal(x.combined,null);assert.equal(x.outcome,null);
 await core.ingest(b);x=await core.snapshot(id);
 assert.equal(x.phase,'complete-awaiting-certification');assert.equal(x.postedNpcBlocks,3);
 assert.deepEqual([x.player.yes,x.player.no,x.npc.yes,x.npc.no,x.combined.valid,x.provisionalOutcome,x.outcome],[2,0,5,5,12,'pass',null]);
 checks.push('Cold restart retains receipts, out-of-order completion still exact; separate source totals and combined strict majority; formal certification never bypassed');
 raw={scope:'isolated Workerd+D1 synthetic only; verified-receipt adapter is a test double',checks,phases:['scheduled','open','awaiting-close','counting','complete-awaiting-certification'],outcomePublished:false,publicProduction:false};
 await writeFile(path.join(w,'test-result.json'),JSON.stringify(raw,null,2)+'\n');console.log(JSON.stringify(raw));
}finally{await m?.dispose();await rm(dir,{recursive:true,force:true});}
