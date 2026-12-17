import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {national} from '../../site/city2d-grid.js';
import {connections} from '../../site/city2d-hubs.js';
import {legacyRailArrival,railMotionProtocol} from '../../site/city2d-rail-resume.js';

test('one old confirmed G102 arrival checks the original receipt and deadline',{skip:!national},async()=>{
 const {db,XILE_DB}=sandbox(),actor=await guest(db,123),other=await guest(db,49),noReceipt=await guest(db,70);
 const token2=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token2),actor.id);
 const now=1700000000000,state=create(now);
 for(const p of [actor,other,noReceipt]){
  act(state,p.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[p.id],{cid:'fixture-'+p.id,generation:2});
 }
 const line=connections.find(q=>q.name==='G102'&&q.mode==='高铁'),[from,to]=line.path;
 // Same-looking state with no ledger evidence is *not* an accepted old trip.
 act(state,noReceipt.id,{type:'railLife',op:'board',line:line.name,from,to});
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const clock={worldMs:now,rate:50,paused:false,revision:2};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const worker=world63OwnerEntry({});
 const request=(token,body)=>worker.fetch(new Request('https://legacy-rail-fixture.invalid/api/world/world63/society',{
  method:body?'POST':'GET',headers:{Origin:'https://legacy-rail-fixture.invalid','Content-Type':'application/json',
   'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token},...(body?{body:JSON.stringify(body)}:{})
 }),env);
 const oldBoard={type:'railLife',op:'board',line:line.name,from,to,request:'issue-old-g102-1'};
 const first=await request(actor.token,oldBoard);
 assert.equal(first.status,200);
 const old=(await first.json()).me.railJourney;
 assert.equal(old.departedAt,now);assert.equal(old.motionProtocol,undefined);
 const done={type:'railLife',op:'legacyArrive',line:line.name,from,to,departedAt:now,request:'confirm-old-g102-1'};
 Object.assign(clock,{worldMs:old.until-1,rate:1.5,revision:3,protocol:railMotionProtocol,motionMs:39000000000});
 assert.equal(legacyRailArrival(old,line,clock).ready,false);
 assert.equal((await request(token2,done)).status,409);
 clock.worldMs++;
 assert.equal(legacyRailArrival(old,line,clock).ready,true);
 assert.equal(legacyRailArrival({...old,motionProtocol:railMotionProtocol},line,clock),null);
 assert.equal(legacyRailArrival(old,connections.find(q=>q.name==='K102'),clock),null);
 assert.equal((await request(token2,{...done,from:to,to:from})).status,409);
 assert.equal((await request(token2,{...done,departedAt:now-1})).status,409);
 assert.equal((await request(other.token,done)).status,409);
 assert.equal((await request(noReceipt.token,done)).status,409);
 const answer=await request(token2,done);
 assert.equal(answer.status,200);
 const closed=(await answer.json()).me;
 assert.equal(closed.railJourney,undefined);
 assert.deepEqual(closed.railHistory[0],{line:line.name,from,to,departedAt:now,arrivedAt:old.until,
  legacyBoardReceipt:oldBoard.request,generation:2});
 const replay=await request(actor.token,done);
 assert.equal(replay.status,200);
 assert.ok((await replay.json()).replay);
 assert.equal((await request(token2,{...done,request:'a-new-second-confirm'})).status,409);
 assert.equal((await request(actor.token).then(r=>r.json())).me.railHistory.length,1);
 assert.deepEqual(db.prepare('SELECT request_id,delta FROM society_receipts WHERE actor=? ORDER BY version').all(actor.id)
   .map(r=>[r.request_id,r.delta]),[[oldBoard.request,0],[done.request,0]]);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit,123);
 // No change of ordinary location or source of visual presence.
 assert.equal(db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 db.close()
});
