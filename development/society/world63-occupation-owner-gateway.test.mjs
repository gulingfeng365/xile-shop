import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {byCity} from '../../site/city2d-employment.js';

const host='https://occupation-owner-fixture.invalid';
const path='/api/world/world63/society',feed='?feed=occupation&city=0';
const now=1700000000000,baseVersion=7;
const forbiddenSql=/\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/;

async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());
 const {id,token}=await guest(env.db,100),state=create(now);
 state.people[id]={...newBlankPlayer(),cid:'isolated-existing-fixture',generation:2};
 env.XILE_DB.batch(writeState(env.XILE_DB,state,baseVersion));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const app=world63OwnerEntry({});
 return {env,id,request:(suffix,method='GET',{signedIn=true,body,header=true}={})=>app.fetch(new Request(host+path+suffix,{
  method,headers:{...(signedIn?{Cookie:'__Host-xile_session='+token}:{}),Origin:host,'Content-Type':'application/json',
   ...(header?{'X-Xile-Map-Mode':'national-63'}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})
 }),env)};
}
const changes=db=>db.prepare('SELECT total_changes() AS n').get().n;

test('official owner-gateway occupation feed refuses all non-GET methods and ambiguous query parameters before database access',async t=>{
 const f=await fixture(t),{db}=f.env,changeCount=changes(db),sql=[],prepare=f.env.XILE_DB.prepare;
 f.env.XILE_DB.prepare=query=>{sql.push(query);return prepare(query)};
 for(const [suffix,method] of [[feed,'POST'],[feed,'HEAD'],[feed,'PUT'],[feed,'DELETE'],
  ['?feed=police&feed=occupation&city=0','POST'],['?feed=occupation&feed=occupation&city=0','POST']]){
  const r=await f.request(suffix,method);
  assert.equal(r.status,405,method+' '+suffix);
  assert.equal(r.headers.get('allow'),'GET');
 }
 const ambiguous=await f.request('?feed=police&feed=occupation&city=0');
 assert.equal(ambiguous.status,400);assert.equal(sql.length,0);
 assert.equal(changes(db),changeCount);
});

test('official occupation GET uses the authenticated exact snapshot and ordinary gameplay POST still works',async t=>{
 const f=await fixture(t),{db}=f.env,changeCount=changes(db),queries=[],prepare=f.env.XILE_DB.prepare;
 let projections=0;
 f.env.XILE_DB.prepare=query=>{
  queries.push(query);assert.doesNotMatch(query,forbiddenSql);
  if(!/^WITH head AS/.test(query))return prepare(query);
  projections++;
  return {bind(...args){
   assert.equal(args.length,75,'version, time, own actor and 72 scoped fixed rows');
   const queryPlan=db.prepare('EXPLAIN QUERY PLAN '+query).all(...args).map(v=>v.detail);
   assert.ok(queryPlan.some(x=>/SEARCH society_entities.*kind=\? AND entity_id=\?/.test(x)),'own actor is looked up by PK');
   assert.equal(queryPlan.filter(x=>/SEARCH e .*kind=\? AND entity_id=\?/.test(x)).length,2);
   return prepare(query).bind(...args);
  }};
 };
 assert.equal((await f.request(feed,'GET',{signedIn:false})).status,401);
 assert.equal((await f.request(feed,'GET',{header:false})).status,403);
 assert.equal((await f.request(feed+'&city=62')).status,400);
 const r=await f.request(feed);assert.equal(r.status,200);
 assert.match(r.headers.get('cache-control'),/private, no-store/);
 const {occupationReadout}=await r.json();
 assert.equal(occupationReadout.worldVersion,baseVersion);assert.equal(occupationReadout.city,0);
 assert.equal(occupationReadout.rows[1].rosterCount,5);assert.equal(occupationReadout.rows[1].onDutyCount,null);
 assert.equal(occupationReadout.rows.reduce((a,q)=>a+q.rosterCount,0),59);
 assert.equal(projections,1);assert.equal(changes(db),changeCount);
 assert.doesNotMatch(JSON.stringify(occupationReadout),/isolated-existing-fixture|"(?:uid|cid|generation|funds|token|receipt|deposit)":/);
 // This ordinary purchase is a regression of the already-supported command
 // on its ordinary path, not an occupation-feed request.
 f.env.XILE_DB.prepare=prepare;
 const normal=await f.request('','POST',{body:{type:'shop',firm:6,price:18,request:'pop-owner-guard-fixture-order'}});
 assert.equal(normal.status,200);
 const body=await normal.json();assert.equal(body.account.deposit,82);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE request_id=?').get('pop-owner-guard-fixture-order').n,1);
});

test('occupation read never combines old world version with new model rows after an interleaved save',async t=>{
 const f=await fixture(t),{db}=f.env,prepare=f.env.XILE_DB.prepare;
 const initial=(await (await f.request(feed)).json()).occupationReadout;
 let attempts=0;
 const row=byCity[0].find(r=>r.sector===1&&r.workers+2<=r.slots);
 assert.ok(row);
 f.env.XILE_DB.prepare=query=>{
  if(/^WITH head AS/.test(query)&&++attempts===1){
   const change=JSON.stringify({[row.key]:[0,2]});
   db.prepare("UPDATE society_world SET version=?,body=json_set(body,'$.now',?,'$.labour',json(?)) WHERE singleton=1")
    .run(baseVersion+1,now+1,change);
  }
  return prepare(query);
 };
 const r=await f.request(feed);assert.equal(r.status,200);
 const {occupationReadout}=await r.json();assert.equal(occupationReadout.worldVersion,baseVersion+1);
 assert.equal(occupationReadout.rows[1].modelWorkers,initial.rows[1].modelWorkers+2);
 assert.ok(occupationReadout.rows.every(row=>row.revision===baseVersion+1));
 assert.equal(attempts,2,'one bounded retry on real newer head');
});
