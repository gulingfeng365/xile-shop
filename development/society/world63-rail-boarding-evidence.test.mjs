import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {national,blockKey} from '../../site/city2d-grid.js';
import {connections,terminals,ordinaryRailGate} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {railMotionProtocol} from '../../site/city2d-rail-resume.js';

for(const lineName of ['G102','G101','K102'])test(lineName+' displays only the rider’s committed zero-fare boarding receipt, not a ticket',{skip:!national},async t=>{
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const user=await guest(db,123),other=await guest(db,51),refresh=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(refresh),user.id);
 const worldMs=1700000000000,motionMs=33000000000;
 const state=create(worldMs);
 for(const account of [user,other]){
  act(state,account.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[account.id],{cid:'fixture-'+account.id,generation:2});
 }
 db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(worldMs-500);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const clock={protocol:railMotionProtocol,revision:3,motionMs,worldMs,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const server=world63OwnerEntry({}),base='https://example.invalid/api/world/world63/society';
 const line=connections.find(x=>x.name===lineName),[from,to]=line.path;
 const route={line:lineName,from,to};
 const query=(p={})=>base+'?'+new URLSearchParams({feed:'rail-boarding-record',...route,...p});
 const request=(url,token,body)=>server.fetch(new Request(url,{method:body?'POST':'GET',headers:{
  Origin:'https://example.invalid','X-Xile-Map-Mode':'national-63','Content-Type':'application/json',
  ...(token?{Cookie:'__Host-xile_session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 const get=async(token=user.token,p={})=>{
  const response=await request(query(p),token);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  return response.json();
 };
 const no={sales:'unavailable',fare:null,ticket:null,boarding:null};
 assert.deepEqual(await get(),no);
 assert.equal((await request(query(),null)).status,401);
 assert.equal((await request(query({to:'not-a-real-station'}),user.token)).status,400);
 const command={type:'railLife',op:'board',...route,request:'issue-boarding-'+lineName};
 assert.equal((await request(query(),user.token,command)).status,405);
 assert.equal((await request(base,user.token,command)).status,409);
 assert.deepEqual(await get(user.token,{fee:1,station:'test-gate',receipt:command.request,x:420,y:250}),no);
 const terminal=terminals.find(q=>q.name===from),gate=lineName==='K102'?ordinaryRailGate:metro2Gate;
 db.prepare('INSERT INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
  .run(user.id,'metro-'+blockKey(terminal.i,terminal.j)+':1',gate.x,gate.y,0,Date.now(),'test');
 const accepted=await request(base,user.token,command);
 assert.equal(accepted.status,200);
 const trip=(await accepted.json()).me.railJourney;
 const found={...no,boarding:{...route,evidence:'committed-zero-fare-boarding',status:'journey-recorded',boardedAt:worldMs}};
 assert.deepEqual(await get(),found);
 assert.deepEqual(await get(refresh),found);
 assert.deepEqual(await get(other.token,{uid:user.id,receipt:command.request}),no);
 assert.deepEqual(await get(user.token,{from:to,to:from}),no);
 // A persisted state/ledger mismatch must not become a purchase, including
 // when the direction looks right and someone adds an apparent debit.
 const setDelta=db.prepare('UPDATE society_receipts SET delta=? WHERE actor=? AND request_id=?');
 setDelta.run(-1,user.id,trip.id);
 assert.deepEqual(await get(),no);
 setDelta.run(0,user.id,trip.id);
 const done={type:'railLife',op:'arrive',line:lineName,journey:trip.id,request:'arrival-'+lineName};
 clock.motionMs=trip.arriveMotion+1;clock.worldMs=worldMs+Math.ceil((clock.motionMs-motionMs)*1.5);
 assert.equal((await request(base,refresh,done)).status,200);
 const receiptsBefore=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 const at=await get();
 assert.deepEqual(at,{...no,boarding:{...found.boarding,status:'arrival-recorded',arrivedAt:clock.worldMs}});
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receiptsBefore);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,123);
 const role=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user.id).body);
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?")
  .run(JSON.stringify({...role,cid:'replacement',generation:3}),user.id);
 assert.deepEqual(await get(),no);
});

test('station UI only queries read-only evidence from an already physically open station panel',()=>{
 const main=readFileSync(new URL('../../site/city2d-transit.js',import.meta.url),'utf8');
 const label=main.indexOf("btn(panel,'查我的登乘记录'");
 const segment=main.slice(main.lastIndexOf("if(official&&",label),main.indexOf('  const destination=stops.get(to);',label));
 assert.match(segment,/尚未开放正式售票/);
 assert.match(segment,/if\(atBoardingPoint\(firstLeg\)\)/);
 assert.match(segment,/feed:'rail-boarding-record'/);
 assert.doesNotMatch(segment,/railLife\(|\bboard\(|\.ride\(|method:'POST'/);
});
