import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
const uid='isolated-test-session',pilotId='trial-city2',epoch='synthetic.pop.city2.v1',mode='isolated-nonplayer-v1';
const origin='https://isolated.invalid';
function fixture(t){
 const real=new DatabaseSync(':memory:'),pilot=new DatabaseSync(':memory:');
 t.after(()=>{real.close();pilot.close()});
 real.exec('CREATE TABLE actual_player(balance INTEGER); INSERT INTO actual_player VALUES(100);');
 pilot.exec(`CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT);
 INSERT INTO pop_pilot_meta VALUES('${pilotId}','${epoch}','${mode}');
 CREATE TABLE isolated_receipts(id TEXT PRIMARY KEY,selection TEXT);`);
 const wrap=d=>({prepare:q=>({bind:(...a)=>({first:()=>d.prepare(q).get(...a)})})});
 const env={XILE_DB:wrap(real),POP_PILOT_DB:wrap(pilot),WORLD63_POP_PILOT_UID:uid,WORLD63_POP_PILOT_ACTIVE:mode,
  WORLD63_POP_PILOT_ID:pilotId,WORLD63_POP_PILOT_EPOCH:epoch};
 const calls=[];
 const gateway=occupationPilotGateway({
  authorize:async req=>req.headers.get('X-fixture')===uid?uid:'someone-else',
  readView:async(db,scope)=>{assert.equal(db,env.POP_PILOT_DB);assert.deepEqual(scope,{pilotId,epoch,mode});
    assert.equal(Object.isFrozen(scope),true);calls.push('read');return {receipts:pilot.prepare('SELECT count(*) n FROM isolated_receipts').get().n}},
  actions:{'seek-work':async(db,scope,{requestId,selection})=>{
    assert.equal(db,env.POP_PILOT_DB);assert.deepEqual(scope,{pilotId,epoch,mode});
    if(selection!=='local-job')return {ok:false};calls.push('write');
    pilot.prepare('INSERT OR IGNORE INTO isolated_receipts VALUES (?,?)').run(requestId,selection);return {ok:true,selection}
  }}
 });
 const get=(method='GET',body,override={},headers={})=>gateway(new Request(origin+occupationPilotPath,{method,
  headers:{'X-Xile-Map-Mode':'national-63','X-fixture':uid,origin,'content-type':'application/json',...headers},
  ...(body===undefined?{}:{body:JSON.stringify(body)})}),{...env,...override});
 return{real,pilot,env,calls,get}
}
test('disabled, wrong account, alias or incorrect marker deny before pilot dispatch',async t=>{
 const f=fixture(t);
 assert.equal((await f.get('GET',undefined,{WORLD63_POP_PILOT_ACTIVE:undefined})).status,404);
 assert.equal((await f.get('GET',undefined,{}, {'X-fixture':'wrong'})).status,404);
 assert.equal((await f.get('GET',undefined,{POP_PILOT_DB:f.env.XILE_DB})).status,404);
 assert.equal((await f.get('GET',undefined,{WORLD63_POP_PILOT_EPOCH:'wrong'})).status,404);
 // Distinct JS binding objects may still refer to a formal database.
 f.pilot.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY);');
 assert.equal((await f.get()).status,404);
 assert.equal(f.calls.length,0);
 assert.equal(f.real.prepare('SELECT balance FROM actual_player').get().balance,100)
});
test('authenticated R467-style GET and allowlisted bounded actions cannot inject evidence or write real DB',async t=>{
 const f=fixture(t);
 assert.equal((await f.get()).status,200);
 const requestId='isolated_request_00001',body={action:'seek-work',requestId,selection:'local-job'};
 for(const change of [{uid:'forged'},{epoch},{finance:100},{cid:'fake'},{proof:{}},{action:'constructor'},{requestId:['isolated_request_00001']}])
  assert.equal((await f.get('POST',{...body,...change})).status,400);
 assert.equal((await f.get('POST',body,{}, {origin:'https://wrong.invalid'})).status,403);
 assert.equal((await f.get('POST',body,{}, {'X-Xile-Map-Mode':'regional'})).status,403);
 assert.equal((await f.get('POST',body)).status,200);assert.equal((await f.get('POST',body)).status,200);
 assert.equal(f.pilot.prepare('SELECT count(*) n FROM isolated_receipts').get().n,1);
 assert.equal(f.real.prepare('SELECT balance FROM actual_player').get().balance,100);
 const result=await (await f.get()).json();assert.deepEqual(result,{pilot:{receipts:1}})
});
