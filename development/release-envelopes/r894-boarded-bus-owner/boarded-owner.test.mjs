import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createBoardedBusOwner} from './boarded-owner.mjs';
const db=new DatabaseSync(':memory:');
// Isolated synthetic fixtures. Names of existing role/receipt/bank tables
// mirror the current society owner. The synthetic authority and seat tables
// are not proposed production migrations and confer no real seat rights.
db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
INSERT INTO society_world VALUES(1,1,'{}');
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);
CREATE TABLE test_authority(uid TEXT PRIMARY KEY,cid TEXT,generation INTEGER,epoch TEXT,scope TEXT,revision INTEGER,position_revision INTEGER,position_proof TEXT,motion INTEGER,movement TEXT,paused INTEGER);
CREATE TABLE test_seat(run TEXT,seat TEXT,owner TEXT,journey TEXT,PRIMARY KEY(run,seat));
INSERT INTO test_seat VALUES('run-1','seat-1',NULL,NULL);`);
const users=['a','b','c'];for(const [i,uid] of users.entries()){
 db.prepare("INSERT INTO society_entities VALUES('people',?,1,?)").run(uid,JSON.stringify({cid:'cid-'+uid,generation:1}));
 db.prepare('INSERT INTO bank_accounts VALUES(?,100)').run(uid);
 db.prepare("INSERT INTO test_authority VALUES(?,?,1,'epoch-1',?,1,1,?,1000,'foot',0)").run(uid,'cid-'+uid,'abc'[i].repeat(64),'foot-proof-'+uid);
}
const sessions={one:'a',reopened:'a',other:'b',third:'c'};
let noSeat=false,badDoor=false,arrivalObserved=false,wrongArrival=false,positionMoves=false,sessionRevoked=false,revokeAfterProof=false;
const scopeKeys=['uid','cid','generation','epoch','scope'];
const ownerOf=c=>Object.fromEntries(scopeKeys.map(k=>[k,c[k]]));
function snapshot(uid){const a=db.prepare('SELECT * FROM test_authority WHERE uid=?').get(uid);return a?{
 source:'official-self-bus-context-v1',...ownerOf(a),authorityRevision:a.revision,positionRevision:a.position_revision,
 positionProof:a.position_proof,motionMs:a.motion,movement:a.movement,paused:!!a.paused,admitted:true,live:true}:null}
const sameFence=c=>JSON.stringify(snapshot(c.uid))===JSON.stringify(c);
const rawRole=uid=>db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid);
const getBank=uid=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
const seat=()=>db.prepare("SELECT owner,journey FROM test_seat WHERE run='run-1' AND seat='seat-1'").get();
const receipts=uid=>db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(uid).map(x=>x.delta);
const command=i=>JSON.stringify(i.action==='board'?['board',i.intentId]:['arrive',i.journeyId]);
const inspect=async(c,requestId)=>{
 if(!sameFence(c))return null;
 const row=rawRole(c.uid),p=JSON.parse(row.body),r=requestId?db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(c.uid,requestId):null;
 return {revision:row.revision,active:p.busRide??null,receipt:r?{...JSON.parse(r.command),delta:r.delta}:null}
};
const fare=uid=>uid==='a'?2:0; // TEST synthetic authorized game-fare fixture only.
const boarding=(c,intent)=>({...ownerOf(c),source:'official-bus-boarding-proof-v1',authorityRevision:c.authorityRevision,
 positionRevision:c.positionRevision,positionProof:c.positionProof,intentId:intent,
 approvedIntent:intent==='approved-'+c.uid,doorOpen:!badDoor,seatVerified:!noSeat,fareAuthorized:true,
 journeyId:'journey-'+c.uid+'-'+intent,runId:'run-1',vehicleId:'bus-instance-1',seatId:'seat-1',departureId:'departure-1',
 route:'route-1',from:'curb-a',to:'curb-b',topology:'topo-1',farePolicy:'synthetic-test-approved-price',
 seatReservationProof:'actual-fixture-seat-owner',fareAuthorityProof:'existing-fixture-bank-fare-owner',
 fareAmount:fare(c.uid),boardStart:900,boardEnd:1100,departMotion:1100,arriveMotion:1500});
const proveBoard=async(_e,c,intent)=>{
 const p=boarding(c,intent);
 if(positionMoves){positionMoves=false;db.prepare('UPDATE test_authority SET position_revision=position_revision+1 WHERE uid=?').run(c.uid)}
 if(revokeAfterProof){revokeAfterProof=false;sessionRevoked=true}
 return p
};
const proveArrival=async(_e,c,r)=>({...ownerOf(c),source:'official-bus-arrival-proof-v1',authorityRevision:c.authorityRevision,
 positionRevision:c.positionRevision,positionProof:c.positionProof,doorOpen:arrivalObserved,arrivedAtDestination:arrivalObserved,
 journeyId:r.journeyId,runId:r.runId,vehicleId:wrongArrival?'different-bus':r.vehicleId,seatId:r.seatId,departureId:r.departureId,
 route:r.route,to:r.to,topology:r.topology,confirmedMotion:c.motionMs,arrivalAuthorityProof:'synthetic-arrival-owner'});
const rollback=()=>{db.exec('ROLLBACK');return null};
const transact=async(c,rev,input,proof)=>{
 db.exec('BEGIN IMMEDIATE');
 try{
  if(!sameFence(c))return rollback();
  const row=rawRole(c.uid),role=JSON.parse(row.body),world=db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version;
  if(row.revision!==rev||db.prepare('SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?').get(c.uid,input.requestId))return rollback();
  const newVersion=world+1,receiptId='original-receipt:'+c.uid+':'+input.requestId;
  let delta=0,journey;
  if(input.action==='board'){
   // Real atomic synthetic fixture of existing owner checks, no production
   // claims. The adapter must be replaced by the actual authorized owners.
   if(c.movement!=='foot'||role.busRide||c.paused||!proof.approvedIntent||!proof.doorOpen||!proof.seatVerified||!proof.fareAuthorized||
    proof.intentId!=='approved-'+c.uid||proof.fareAmount!==fare(c.uid)||c.motionMs<proof.boardStart||c.motionMs>proof.boardEnd)return rollback();
   if(db.prepare('UPDATE test_seat SET owner=?,journey=? WHERE run=? AND seat=? AND owner IS NULL').run(c.uid,proof.journeyId,proof.runId,proof.seatId).changes!==1)return rollback();
   if(db.prepare('UPDATE bank_accounts SET deposit=deposit-? WHERE user_id=? AND deposit>=?').run(proof.fareAmount,c.uid,proof.fareAmount).changes!==1)return rollback();
   delta=-proof.fareAmount;journey=proof.journeyId;
   role.busRide={...proof,source:'official-boarded-bus-receipt-v1',status:'boarded',boardReceiptId:receiptId};
   db.prepare("UPDATE test_authority SET revision=revision+1,movement='bus' WHERE uid=?").run(c.uid);
  }else{
   const r=role.busRide;
   if(!r||r.journeyId!==input.journeyId||c.movement!=='bus'||c.motionMs<r.arriveMotion||!proof.arrivedAtDestination||
     proof.runId!==r.runId||proof.vehicleId!==r.vehicleId||proof.seatId!==r.seatId||proof.to!==r.to)return rollback();
   if(db.prepare('UPDATE test_seat SET owner=NULL,journey=NULL WHERE run=? AND seat=? AND owner=? AND journey=?').run(r.runId,r.seatId,c.uid,r.journeyId).changes!==1)return rollback();
   journey=r.journeyId;delete role.busRide;
   db.prepare("UPDATE test_authority SET revision=revision+1,movement='foot' WHERE uid=?").run(c.uid);
  }
  const receipt={...ownerOf(c),requestId:input.requestId,action:input.action,command:command(input),journeyId:journey,receiptId,delta};
  if(db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people' AND entity_id=? AND revision=?").run(newVersion,JSON.stringify(role),c.uid,rev).changes!==1)return rollback();
  if(db.prepare('UPDATE society_world SET version=? WHERE singleton=1 AND version=?').run(newVersion,world).changes!==1)return rollback();
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(c.uid,input.requestId,JSON.stringify(receipt),delta,newVersion,c.motionMs);
  db.exec('COMMIT');
  return{revision:newVersion,active:role.busRide??null,receipt}
 }catch{return rollback()}
};
const owner=createBoardedBusOwner({authorize:async req=>sessionRevoked?null:sessions[req.headers.get('X-Test-Session')],
 readContext:async(_e,uid)=>snapshot(uid),inspect,proveBoard,proveArrival,transact});
const call=(session,body,origin='https://isolated.invalid')=>owner(new Request('https://isolated.invalid/boarded',{
 method:body===undefined?'GET':'POST',headers:{'X-Test-Session':session,Origin:origin,'Content-Type':'application/json'},
 ...(body===undefined?{}:{body:JSON.stringify(body)})}),{});
const board=(uid,req='board-'+uid,rev=rawRole(uid).revision)=>({action:'board',requestId:req,expectedRevision:rev,intentId:'approved-'+uid});
const arrive=(uid,journey,req='arrive-'+uid)=>({action:'arrive',requestId:req,expectedRevision:rawRole(uid).revision,journeyId:journey});
const moveClock=(uid,t)=>db.prepare('UPDATE test_authority SET motion=? WHERE uid=?').run(t,uid);
let n=0,r;
assert.equal((await call('one')).body.ride,null);assert.equal((await call('other')).body.ride,null);n++;
assert.equal((await call('one',{...board('a'),seatId:'local-seat',vehicleId:'local-bus'})).status,400);
assert.equal((await call('one',board('a'),'https://other.invalid')).status,403);n++;
noSeat=true;assert.equal((await call('one',board('a'))).body.error,'official-board-seat-fare-proof-required');noSeat=false;assert.equal(getBank('a'),100);n++;
badDoor=true;assert.equal((await call('one',board('a'))).status,409);badDoor=false;n++;
positionMoves=true;assert.equal((await call('one',board('a'))).body.error,'authority-or-transaction-conflict');assert.equal(getBank('a'),100);assert.equal(seat().owner,null);n++;
revokeAfterProof=true;assert.equal((await call('one',board('a'))).body.error,'session-changed');sessionRevoked=false;n++;
db.prepare('UPDATE bank_accounts SET deposit=1 WHERE user_id=?').run('a');
assert.equal((await call('one',board('a'))).body.error,'authority-or-transaction-conflict');
assert.equal(seat().owner,null);assert.equal(getBank('a'),1);assert.deepEqual(receipts('a'),[]);
db.prepare('UPDATE bank_accounts SET deposit=100 WHERE user_id=?').run('a');n++;
const aBoard=board('a');const concurrent=await Promise.all([call('one',aBoard),call('reopened',{...aBoard,requestId:'second-board-a'})]);
assert.equal(concurrent.filter(x=>x.status===200).length,1);
const won=concurrent.find(x=>x.status===200).body,wonCommand=won.receiptId.endsWith('second-board-a')?{...aBoard,requestId:'second-board-a'}:aBoard;
assert.equal(getBank('a'),98);assert.deepEqual(receipts('a'),[-2]);assert.equal(seat().owner,'a');assert.equal(won.ride.seatId,'seat-1');n++;
r=await call('reopened');assert.deepEqual(r.body.ride,won.ride);assert.equal(r.body.resumeOnly,true);assert(!('uid'in r.body.ride)&&!('scope'in r.body.ride));n++;
r=await call('reopened',wonCommand);assert.equal(r.body.replay,true);assert.deepEqual(r.body.ride,won.ride);assert.equal(getBank('a'),98);assert.deepEqual(receipts('a'),[-2]);n++;
assert.equal((await call('one',{...wonCommand,intentId:'not-original'})).body.error,'request-id-conflict');n++;
assert.equal((await call('one',board('a','fresh'))).status,409);assert.equal((await call('other')).body.ride,null);
assert.equal((await call('other',arrive('b',won.ride.journeyId))).status,409);n++;
assert.equal((await call('other',board('b'))).body.error,'authority-or-transaction-conflict');assert.equal(getBank('b'),100);assert.deepEqual(receipts('b'),[]);n++;
db.prepare('UPDATE test_authority SET paused=1 WHERE uid=?').run('a');
assert.deepEqual((await call('reopened')).body.ride,won.ride);assert.equal((await call('reopened',arrive('a',won.ride.journeyId))).body.error,'world-paused');
db.prepare('UPDATE test_authority SET paused=0 WHERE uid=?').run('a');n++;
arrivalObserved=true;moveClock('a',1499);assert.equal((await call('reopened',arrive('a',won.ride.journeyId))).body.error,'original-vehicle-arrival-unconfirmed');n++;
moveClock('a',1500);wrongArrival=true;assert.equal((await call('reopened',arrive('a',won.ride.journeyId))).body.error,'original-vehicle-arrival-unconfirmed');wrongArrival=false;n++;
arrivalObserved=false;assert.equal((await call('reopened',arrive('a',won.ride.journeyId))).status,409);arrivalObserved=true;n++;
const aArrive=arrive('a',won.ride.journeyId);const exits=await Promise.all([call('one',aArrive),call('reopened',{...aArrive,requestId:'second-arrive-a'})]);
assert.equal(exits.filter(x=>x.status===200).length,1);const exit=exits.find(x=>x.status===200).body;
const exitCmd=exit.receiptId.endsWith('second-arrive-a')?{...aArrive,requestId:'second-arrive-a'}:aArrive;
assert.deepEqual(receipts('a'),[-2,0]);assert.equal(seat().owner,null);assert.equal(getBank('a'),98);n++;
assert.equal((await call('one',exitCmd)).body.replay,true);assert.equal((await call('reopened')).body.ride,null);
assert.equal((await call('reopened',wonCommand)).body.ride,null);assert.deepEqual(receipts('a'),[-2,0]);n++;
// Actual synthetic seat CAS competition between two distinct owners.
const bCmd=board('b'),cCmd=board('c');const last=await Promise.all([call('other',bCmd),call('third',cCmd)]);
assert.equal(last.filter(x=>x.status===200).length,1);const lastRide=last.find(x=>x.status===200).body.ride;
const lastUid=seat().owner,lastSession=lastUid==='b'?'other':'third';assert.equal(lastRide.fareAmount,0);
assert.deepEqual(receipts(lastUid),[0]);assert.equal(getBank(lastUid),100);n++;
// No manual role transplant or history restart.
db.prepare('UPDATE test_authority SET generation=2,scope=? WHERE uid=?').run('f'.repeat(64),lastUid);
assert.equal((await call(lastSession)).body.error,'own-ride-unproven');assert.equal((await call(lastSession,arrive(lastUid,lastRide.journeyId))).status,409);n++;
assert.equal((await call('unknown')).status,401);n++;
assert.equal(n,22);console.log('PASS',n,'actual Native SQLite synthetic seat/bank/role+existing receipt transaction fixture; no real seat, fare, or production action');
