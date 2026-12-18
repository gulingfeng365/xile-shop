import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {apricot6SeatReadEntry} from './world63-apricot6-seat-read.mjs';
import {apricot6BoardingIsolatedDDL,apricot6ActiveSeatIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {withVerifiedBusSeatSession} from './world63-bus-seat-response-binding.mjs';
import {wireApricot6ColdResume,formalRoleReadPath} from '../../site/city2d-apricot6-seat-identity.js';
import {apricot6ActiveSeatPath} from '../../site/city2d-apricot6-cold-resume.js';

const uid='round-local-account',cid='round-local-role',generation=2;
const epoch='national-initial-world.formal.v2:1800000000000';
const worldMs=1800000100000, revision=5, nowIso='2027-01-15T11:00:00.000Z';
const hash=s=>createHash('sha256').update(s).digest('hex');
const topologyVersion='isolated-two-leg-topology';
const routeKey='apricot-north-bus:06', from='杏花北苑',to='杏花北苑西南站';
const cycle=1,cycleMs=38000,boarded=cycleMs+100,arrival=cycleMs+19000,travel=10000;
// Synthetic two-leg geometry input; the exact fleet reader computes the pose.
const pose=(x,angle,travel)=>({x,y:500,angle,length:travel/100,travel});
const route={key:routeKey,cycleMs,stations:[{name:from,footX:100,footY:500},{name:to,footX:200,footY:500}],
 legs:[{travel,poses:[pose(100,0,0),pose(200,0,travel)]},{travel,poses:[pose(200,Math.PI,0),pose(100,Math.PI,travel)]}]};

function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT); CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT); CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT); CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER); INSERT INTO society_world VALUES(1,2,'{\"format\":2}'); INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',2,1800000000000,0);"+apricot6BoardingIsolatedDDL+apricot6ActiveSeatIsolatedDDL);
 db.prepare('INSERT INTO users VALUES (?)').run(uid);
 db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run(uid,JSON.stringify({cid,generation}));
 function setCookie(token){
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(uid);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(uid,hash(token),'2099-01-01T00:00:00.000Z');
 }
 let token='isolation-cookie-original',motionMs=cycleMs+10000;
 setCookie(token);
 db.prepare("INSERT INTO world63_apricot6_boarding_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
  .run('fixture-existing-receipt','fixture-foot-proof',uid,cid,generation,epoch,topologyVersion,'world63-dual-phase-v1',
   revision,routeKey,routeKey,cycle,from,to,worldMs,boarded,17,arrival,0);
 db.prepare("INSERT INTO world63_apricot6_active_seats VALUES(?,?,?,?,?,?,?,?,?,?)")
  .run('fixture-existing-receipt',uid,cid,generation,epoch,topologyVersion,cycle,routeKey,boarded,null);
 const readOnly={
  prepare(sql){
   assert.match(sql.trim(),/^(WITH|SELECT)\b/);
   assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|REPLACE|DROP)\b/i);
   const indexes=[],statement=db.prepare(sql.replace(/\?(\d+)/g,(_,i)=>(indexes.push(+i-1),'?')));
   return {bind(...args){return {async first(){return statement.get(...(indexes.length?indexes.map(i=>args[i]):args))??null}}}};
  }
 };
 const authenticate=async req=>{
  const supplied=req.headers.get('cookie')?.match(/^__Host-xile_session=(.*)$/)?.[1];
  return supplied?db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').get(hash(supplied),nowIso)?.user_id:null;
 };
 // Exact unmounted seat reader. Isolation adapters stand in only for existing
 // production auth/clock wiring and the broad society role projection.
 const readSeat=apricot6SeatReadEntry({enabled:true,route,topologyVersion,authenticateWorld63:authenticate,
  readAuthority:async(_,who)=>({ok:who===uid,uid:who,clock:{protocol:'world63-dual-phase-v1',worldMs,motionMs,revision,rate:1.5,paused:false}})});
 const rows=new Map();
 const localStorage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 const calls=[],bindings=[];
 let hold=null;
 const client=()=>wireApricot6ColdResume({storage:()=>localStorage,canApply:()=>true,fetchImpl:async(path,opt)=>{
  assert.equal(opt.method,'GET');assert.equal(opt.credentials,'same-origin');assert.equal(opt.cache,'no-store');
  assert.equal(path.includes('?'),false);
  const req=new Request('https://isolation.invalid'+path,{method:'GET',headers:{...opt.headers,cookie:'__Host-xile_session='+token}});
  const account=await authenticate(req);
  const me=account&&JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(account).body);
  const scope={uid:account,cid:me?.cid,generation:me?.generation,worldEpoch:epoch};
  const res=path===formalRoleReadPath?(me?Response.json({readOnly:true,preview:false,visualReturnScope:'a'.repeat(64),me}):Response.json({}, {status:401})):
   await readSeat(req,{XILE_DB:readOnly});
  const wrapped=await withVerifiedBusSeatSession(req,res,readOnly,scope,{nowIso});
  const projected=await wrapped.clone().json();
  calls.push({path,state:projected.state});
  bindings.push(projected.seatSessionBinding);
  if(path===apricot6ActiveSeatPath&&hold){
   const waiting=hold;hold=null;
   waiting.arrived();
   await waiting.release;
  }
  return wrapped
 }});
 const total=()=>db.prepare('SELECT total_changes() AS n').get().n;
 function switchSession(){token='isolation-cookie-relogin';setCookie(token)}
 function pauseSeatResponse(){
  let arrived,release;
  const ready=new Promise(resolve=>arrived=resolve);
  hold={arrived,release:new Promise(resolve=>release=resolve)};
  return {ready,release};
 }
 return {client,total,calls,bindings,rows,switchSession,pauseSeatResponse,endSeat:()=>{motionMs=arrival}};
}

test('exact server projection and decorator round-trip to one client follow; new document after arrival rejects old hint without writes',async t=>{
 const f=fixture(t),baseline=f.total(),p=f.client();
 const got=await p.check();
 assert.equal(got.status,'confirmed');
 assert.deepEqual(got.attachment,{route:routeKey,vehicleId:routeKey,cycle,from,to,state:'riding',paused:false,
  view:'exterior-vehicle-follow',vehicle:{x:110,y:500,angle:0,stopped:false}});
 assert.deepEqual(f.calls.map(x=>x.path),[formalRoleReadPath,apricot6ActiveSeatPath,formalRoleReadPath]);
 assert.match(f.bindings[0],/^[a-f0-9]{64}$/);
 assert.equal(new Set(f.bindings).size,1);
 assert.equal(p.rememberConfirmedSeat(got.attachment),true);
 assert.equal(JSON.stringify([...f.rows.values()]).includes(f.bindings[0]),false);
 assert.deepEqual(await p.check(),{status:'none',attachment:null});
 assert.equal(f.calls.length,3);
 f.endSeat();
 assert.deepEqual(await f.client().check(),{status:'none',attachment:null});
 assert.equal(f.calls.at(-2).state,'none');
 assert.equal(f.rows.size,0);
 assert.equal(f.total(),baseline);
});
test('real old-session seat response held across logout/relogin to same native role cannot attach',{timeout:3000},async t=>{
 const f=fixture(t),barrier=f.pauseSeatResponse(),p=f.client();
 const result=p.check();
 await barrier.ready;f.switchSession();const baseline=f.total();barrier.release();
 assert.deepEqual(await result,{status:'rejected',attachment:null});
 assert.equal(f.bindings.length,3);assert.equal(f.bindings[0],f.bindings[1]);assert.notEqual(f.bindings[1],f.bindings[2]);
 assert.deepEqual(await p.check(),{status:'none',attachment:null});
 assert.equal(f.total(),baseline);
});
