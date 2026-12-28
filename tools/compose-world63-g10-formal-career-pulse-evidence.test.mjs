import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createCareerPresenceEvidence,originalPulse,composeCareerPulse,workerHash} from './compose-world63-g10-formal-career-pulse-evidence.mjs';
import {readFileSync} from 'node:fs';
const digest=async s=>createHash('sha256').update(s).digest('hex');
const owner='fixture-uid',person={cid:'fixture-cid',generation:2},epoch={id:'national-initial-world.formal.v2',worldMs:1000},limit=14400000;
const make=()=>createCareerPresenceEvidence(digest);
const clock=(worldMs,rate=50,revision=1,motionMs=worldMs/50)=>({worldMs,paused:false,rate,revision,motionMs:Math.floor(motionMs),protocol:'world63-dual-phase-v1'});
const row=(seen,room='road-fixture:1',x=420)=>({seen,room,x,y:250,vehicle:0});
const baseWork=()=>({elapsed:100000,last:1000000});
const oldPulse=new Function('m','c','o','e','F','Y','switch("pulse"){'+originalPulse+'}');
test('actual old R838 pulse credits missing presence at 1.5x and loses legitimate 50x long read',()=>{
 const absent=baseWork();oldPulse(absent,{},null,{now:1450000},limit,()=>{});assert.equal(absent.elapsed,550000);
 const slowRead=baseWork();oldPulse(slowRead,{}, {onlineSince:1000000},{now:1800000},limit,()=>{});assert.equal(slowRead.elapsed,100000);assert.equal(slowRead.last,1800000);
});
test('ordinary 50x current continuous frames across slow world read count exactly once through observed time',async()=>{
 const api=make(),work=baseWork();let prior=null,mark=null,r;
 for(let i=0;i<=4;i++){r=row(10000+i*4000);mark=await api.next(owner,person,epoch,prior,mark,r,clock(1000000+i*200000,50,1,10000+i*4000));prior=r}
 assert.equal(mark.startWorld,1000000);
 const p=await api.validate(owner,person,epoch,r,mark,26010,clock(1820000,50,1,26400));assert.ok(p);
 assert.equal(api.accumulate(work,p,1820000,limit),800000);assert.equal(work.elapsed,900000);assert.equal(work.last,1800000);
 assert.equal(api.accumulate(work,p,1820000,limit),0);assert.equal(api.accumulate(work,{...p},1820000,limit),0);
});
test('offline/late/missing/role change, 1.5x background resume and normal jitter preserve old recorded work',async()=>{
 const api=make(),work=baseWork(),initial=row(10000),mark=await api.next(owner,person,epoch,null,null,initial,clock(1000000,1.5,2,10000));
 assert.equal(await api.validate(owner,person,epoch,null,mark,16000,clock(1009000,1.5,2,16000)),null);
 assert.equal(await api.validate(owner,person,epoch,initial,mark,15000,clock(1007500,1.5,2,15000)),null);
 assert.equal(api.accumulate(work,null,1450000,limit),0);assert.deepEqual(work,baseWork());
 const returned=row(310000),rmark=await api.next(owner,person,epoch,initial,mark,returned,clock(1450000,1.5,2,310000));
 assert.equal(rmark.startWorld,1450000);
 const first=await api.validate(owner,person,epoch,returned,rmark,310001,clock(1450001,1.5,2,310001));assert.equal(api.accumulate(work,first,1450001,limit),0);
 const r2=row(313000),m2=await api.next(owner,person,epoch,returned,rmark,r2,clock(1454500,1.5,2,313000));
 assert.equal(m2.startWorld,1450000);const p=await api.validate(owner,person,epoch,r2,m2,313020,clock(1454530,1.5,2,313020));
 assert.equal(api.accumulate(work,p,1454530,limit),4500);assert.equal(work.elapsed,104500);
 assert.equal(await api.validate(owner,{...person,cid:'other'},epoch,r2,m2,313020,clock(1454530,1.5,2,313020)),null);
 assert.equal(await api.validate(owner,{...person,generation:3},epoch,r2,m2,313020,clock(1454530,1.5,2,313020)),null);
 assert.equal(await api.validate(owner,person,{...epoch,worldMs:2000},r2,m2,313020,clock(1454530,1.5,2,313020)),null);
});
test('same actual SQLite presence/outfit row, paired ingress fallback only through honest earlier sample',async()=>{
 const api=make(),db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE society_presence(actor TEXT PRIMARY KEY,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT);");
 db.prepare('INSERT INTO society_entities VALUES(?,?,?)').run('people',owner,JSON.stringify({work:{}}));
 const writeRow=r=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?)').run(owner,r.room,r.x,r.y,r.vehicle,r.seen);
 const writeOut=m=>db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(owner,JSON.stringify({_careerPresence:m}));
 const q=(sql,...args)=>({first:async()=>db.prepare(sql).get(...args)??null});
 let old=null,mark=null,r;
 for(let i=0;i<3;i++){r=row(10000+i*3000);mark=await api.next(owner,person,epoch,old,mark,r,clock(1000000+i*150000,50,1,10000+i*3000));old=r}
 writeRow(r);writeOut(mark);
 const ingress=await api.capture(q,owner,()=>16001);assert.ok(ingress);
 // At later processing, current actual sample is newer than request clock.
 const newer=row(19000);const m2=await api.next(owner,person,epoch,r,mark,newer,clock(1450000,50,1,19000));
 writeRow(newer);assert.equal(await api.capture(q,owner,()=>19001),null); // partial original two-write ordering
 writeOut(m2);const c=clock(1310000,50,1,16200);
 const accepted=await api.validateAtPulse(owner,person,epoch,newer,m2,19001,c,ingress);assert.ok(accepted);
 const work=baseWork();assert.equal(api.accumulate(work,accepted,c.worldMs,limit),300000);assert.equal(work.last,1300000);
 assert.equal(await api.validateAtPulse(owner,person,epoch,null,m2,19001,c,ingress),null);
 assert.equal(await api.validateAtPulse(owner,person,epoch,{...newer,x:421},m2,19001,c,ingress),null);
 assert.equal(await api.validateAtPulse(owner,person,epoch,newer,m2,24000,c,ingress),null);
 assert.equal(await api.validateAtPulse(owner,person,epoch,newer,m2,19001,c,{...ingress}),null);
 db.close();
});
test('pause, revised multiplier, rollback, future markers, and end cap never create elapsed history',async()=>{
 const api=make(),r=row(10000),m=await api.next(owner,person,epoch,null,null,r,clock(1000000,50,1,10000)),r2=row(12000);
 assert.equal(await api.next(owner,person,epoch,r,m,r2,{...clock(1000000),paused:true,rate:0}),null);
 const changed=await api.next(owner,person,epoch,r,m,r2,clock(1003000,1.5,2,12000));assert.equal(changed.startWorld,1003000);
 const rollback=await api.next(owner,person,epoch,r,m,r2,clock(900000,50,1,12000));assert.equal(rollback.startWorld,900000);
 const jump=await api.next(owner,person,epoch,r,m,r2,clock(5000000,50,1,12000));assert.equal(jump.startWorld,5000000);
 assert.equal(await api.validate(owner,person,epoch,r,m,10001,clock(999999,50,1,10001)),null);
 const later=await api.next(owner,person,epoch,r,m,r2,clock(1100000,50,1,12000)),proof=await api.validate(owner,person,epoch,r2,later,12001,clock(1100001,50,1,12001));
 const work={elapsed:limit-1,last:1000000};assert.equal(api.accumulate(work,proof,1100001,limit),1);assert.equal(work.elapsed,limit);
 assert.equal(api.accumulate(work,proof,1100001,limit),0);
 // Old valid 50x clock compatibility without retroactive marker credit.
 const legacy={worldMs:1000000,paused:false,rate:50,revision:null};const old=await api.next(owner,person,epoch,null,null,r,legacy);assert.equal(old.startWorld,1000000);
});
test('exact actual Worker pin only; optional local whole-file recomposition',()=>{
 assert.equal(workerHash,'1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d');
 if(process.env.XILE_CAREER_PULSE_WORKER){const src=readFileSync(process.env.XILE_CAREER_PULSE_WORKER,'utf8');const c=composeCareerPulse(src);assert.equal(c.after,'341c6facd7c72b699b4d9e3faad1246c734dbb0947edf2c920377eae95d02830');}
});
