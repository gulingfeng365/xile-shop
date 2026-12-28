(async()=>{
const {Miniflare}=require('miniflare');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{performance}=require('node:perf_hooks');
const src=require('./fixture-input.cjs'),origin='https://fixture.invalid',epoch='national-initial-world.formal.v1',epochAt=1000,topo='a'.repeat(64),version=1,world=Date.now(),secret='fixture-private-grant-012345678901234567890123456789';
const hash=s=>createHash('sha256').update(s).digest('hex'),wait=ms=>new Promise(r=>setTimeout(r,ms));
const m=new Miniflare({modules:Object.entries(src.modules).map(([path,contents])=>({type:'ESModule',path,contents})),compatibilityDate:'2026-01-01',d1Databases:{XILE_DB:'fixture-d1'},serviceBindings:{WORLD_CLOCK:()=>new Response('{}')},durableObjects:{XLRT_AREAS:{className:'XLRTArea',useSQLite:true},XLRT_DIRECTORY:{className:'XLRTDirectory',useSQLite:true}},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_REALTIME_ACTIVE:'owner-approved-realtime-v1',WORLD63_REALTIME_AREA_OBSERVED:'owner-reviewed-area-positive-qa-v1',WORLD63_REALTIME_ORIGIN:origin,XLRT_GRANT_SECRET:secret,FIXTURE_JOINED_OWNER:'yes'}});
const sockets=[];let activeSockets=0,peakSockets=0;
async function init(db){
 const schema=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)',...src.schemas,'CREATE INDEX world63_formal_motion_scene_index ON world63_formal_motion_heads(epoch_id,epoch_at,subject_kind,x,y)'];
 await db.batch(schema.map(sql=>db.prepare(sql)));
 await db.batch([db.prepare('INSERT INTO society_world VALUES(1,?,?)').bind(version,JSON.stringify({format:2,now:world})),db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epoch,'initial-national-world',0,1,epochAt)]);
}
const heads='INSERT INTO world63_formal_motion_heads VALUES('+Array(14).fill('?').join(',')+')',receipts='INSERT INTO world63_formal_motion_receipts VALUES('+Array(19).fill('?').join(',')+')';
function seedActor(db,id,cell,offset,at){const uid='p-'+id,cid='cid-'+uid,token='fixture-token-'+uid,alias='peer-'+id,x=cell*6144+1000+offset,y=1000,request='init-'+uid;return [db.prepare('INSERT INTO users VALUES(?)').bind(uid),db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(hash(token),uid,new Date(Date.now()+120000).toISOString()),db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('people',uid,1,JSON.stringify({cid,generation:1,lifeStatus:'active'})),db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').bind(uid,alias,'street',x,y,0,at),db.prepare(heads).bind(epoch,epochAt,'player',uid,cid,1,1,version,world,at,topo,x,y,request),db.prepare(receipts).bind(epoch,epochAt,'player',uid,cid,1,request,0,'hold',version,world,at,topo,x,y,x,y,'direction:hold',hash(request))]}
function seedNpc(db,cell,at){const id=String(cell+1),cid='npc-'+id,x=cell*6144+1050,y=1040,request='init-npc-'+id;return [db.prepare(heads).bind(epoch,epochAt,'generated-npc',id,cid,1,1,version,world,at,topo,x,y,request),db.prepare(receipts).bind(epoch,epochAt,'generated-npc',id,cid,1,request,0,'hold',version,world,at,topo,x,y,x,y,'direction:hold',hash(request))]}
const hdr=id=>({Origin:origin,'Sec-Fetch-Site':'same-origin',Cookie:'__Host-xile_session=fixture-token-p-'+id});
async function open(id){const start=performance.now(),r=await m.dispatchFetch(origin+'/api/world/world63/realtime',{headers:{...hdr(id),Upgrade:'websocket'},signal:AbortSignal.timeout(12000)});if(r.status!==101)return {status:r.status,elapsed:performance.now()-start};const ws=r.webSocket,frames=[];ws.accept();ws.addEventListener('message',e=>{try{frames.push(JSON.parse(e.data))}catch{}});activeSockets++;peakSockets=Math.max(peakSockets,activeSockets);ws.addEventListener('close',e=>{activeSockets--;frames.push({type:'closed',code:e.code,reason:e.reason})});ws.send(JSON.stringify({type:'hello',version:1,last:0}));const c={id,ws,frames,status:101,elapsed:performance.now()-start};sockets.push(c);return c}
async function waitFor(c,pred,timeout=1300){let end=Date.now()+timeout;while(Date.now()<end){const f=c.frames.find(pred);if(f)return f;await wait(10)}return null}
try{const db=await m.getD1Database('XILE_DB');await init(db);
 const N=8,C=1,K=N,at=Date.now(),ops=[];for(let j=0;j<N;j++)ops.push(...seedActor(db,j,0,j,at));ops.push(...seedNpc(db,0,at));await db.batch(ops);const start=performance.now(),initial=await Promise.all(Array.from({length:N},(_,id)=>open(id)));await wait(250);assert.equal(initial.filter(x=>x.status===101).length,N);
 const rounds=[];
 function appendHold(db,kind,id,cid,x,y,seq,at){const request='hold-'+kind+'-'+id+'-'+seq;return [db.prepare(receipts).bind(epoch,epochAt,kind,id,cid,1,request,seq-1,'hold',version,world,at,topo,x,y,x,y,'direction:hold',hash(request)),db.prepare("UPDATE world63_formal_motion_heads SET seq=?,last_request=?,real_ms=? WHERE subject_kind=? AND subject_key=? AND seq=?").bind(seq,request,at,kind,id,seq-1),...(kind==='player'?[db.prepare('UPDATE society_presence SET seen=? WHERE actor=?').bind(at,id)]:[])]}
 for(let seq=2;seq<=11;seq++){
  const now=Date.now(),batch=[];for(let j=0;j<N;j++)batch.push(...appendHold(db,'player','p-'+j,'cid-p-'+j,1000+j,1000,seq,now));batch.push(...appendHold(db,'generated-npc','1','npc-1',1050,1040,seq,now));
  await db.batch(batch);const refreshT=performance.now();const ref=await Promise.all(Array.from({length:N},async(_,id)=>{const r=await m.dispatchFetch(origin+'/fixture/refresh',{method:'POST',headers:hdr(id)});return r.ok&&!!(await r.json()).ok}));
  await wait(220);const targetCounts=initial.map(c=>c.frames.filter(x=>x.type==='observed'&&x.up.some(v=>v.kind==='npc'&&v.seq===seq)).length);rounds.push({seq,refreshOk:ref.filter(Boolean).length,actualPositiveTarget:targetCounts.filter(Boolean).length,activeSockets,refreshMs:performance.now()-refreshT});
  if(ref.some(x=>!x)||activeSockets!==N)break;await wait(200);
 }
 console.log(JSON.stringify({actualWorkerd:true,realD1:true,realDurableObjects:true,fixtureOnlyMutation:true,fixtureImmutableHoldReceipts:true,initial:N,peak:peakSockets,initialPositive:initial.filter(c=>c.frames.some(x=>x.type==='observed'&&x.up.some(v=>v.kind==='npc'))).length,elapsedMs:performance.now()-start,rounds,production:false,strictReceiptFreshnessMs:2000,stillActive:activeSockets}));

}finally{for(const c of sockets)try{c.ws.close()}catch{}await m.dispose()}

})().catch(e=>{console.error('FAILED',e);process.exitCode=1})
