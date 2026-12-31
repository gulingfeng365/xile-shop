import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {buildRequest} from './build-preview.mjs';
import {catalog} from '../../site/city2d-build-model.js';

const url='http://localhost/api/world/build';
async function setup(t){
 const env=sandbox();
 t.after(()=>env.db.close());
 const a=await guest(env.db),b=await guest(env.db,0);
 async function request(user,body,status=200,origin='http://localhost',query=''){
  const response=await buildRequest(new Request(url+query,{
   method:body?'POST':'GET',headers:{cookie:'trial_id='+user.token,origin,'content-type':'application/json'},
   body:body&&JSON.stringify(body)
  }),env);
  const result=await response.json();
  assert.equal(response.status,status,result.error);
  if(status!==200)assert.ok(result.error);
  return result
 }
 return {env,a,b,request}
}
const save=({plan,revision})=>({plan,revision,eventId:crypto.randomUUID()});
function buy(state){
 const body=structuredClone(save(state));
 body.plan.items.push({id:crypto.randomUUID(),kind:'lamp',stored:true,x:100,y:100,r:0});
 return body
}

test('trial sessions share changes, reject stale edits and apply each charge once',async t=>{
 const {a,b,request,env}=await setup(t);
 const start=await request(a);
 assert.equal(start.unit,'home:1:101');
 const body=buy(start);
 await request({},body,401);
 await request(a,body,403,'https://other.example');
 await request(b,body,403);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(a.id);
 await request(a,body,403);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(a.id);
 const [result,replay]=await Promise.all([request(a,body),request(a,body)]);
 assert.deepEqual(result,replay);
 assert.equal(result.balance,2000-catalog.lamp.price);
 assert.equal(result.revision,1);
 assert.deepEqual(result.owned,[body.plan.items.at(-1).id]);
 await request(b,save(start),409);
 await request(a,{...body,plan:start.plan},409);
 const other=await request(b);
 assert.deepEqual(other.plan,result.plan);
 assert.deepEqual(other.owned,[]);
 const sell={...save(other),plan:start.plan};
 await request(b,sell,403);
 const sold=await request(a,sell);
 assert.equal(sold.balance,result.balance+Math.floor(catalog.lamp.price/2));
 assert.deepEqual(sold.owned,[]);
 assert.deepEqual(await request(a,sell),sold);
 await request(a,{...save(sold),plan:body.plan},409);
 assert.equal(env.db.prepare('SELECT diff FROM trial_build').get().diff,'null');
 assert.equal(env.db.prepare('SELECT sum(delta) AS total FROM society_receipts WHERE actor=?').get(a.id).total,sold.balance-2000)
});

test('invalid geometry, missing assets and duplicate ids cannot change a plan',async t=>{
 const {a,request}=await setup(t);
 const start=await request(a);
 for(const change of [
  items=>items[0].x=-999,
  items=>items.push(items[0]),
  items=>items[0].kind='free'
 ]){
  const body=structuredClone(save(start));
  change(body.plan.items);
  await request(a,body,400)
 }
 const removed=structuredClone(save(start));
 removed.plan.items.pop();
 await request(a,removed,403);
 assert.deepEqual(await request(a),start)
});

test('concurrent edits by two guests commit only one revision and preserve the winner',async t=>{
 const {a,b,request,env}=await setup(t);
 const start=await request(a);
 const post=(user,floor)=>buildRequest(new Request(url,{method:'POST',
  headers:{cookie:'trial_id='+user.token,origin:'http://localhost','content-type':'application/json'},
  body:JSON.stringify({...save(start),plan:{...start.plan,floor}})}),env);
 const results=await Promise.all([post(a,1),post(b,2)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const floor=results.findIndex(r=>r.ok)+1;
 assert.equal((await request(b)).plan.floor,floor);
 assert.deepEqual(JSON.parse(env.db.prepare('SELECT diff FROM trial_build').get().diff),{v:1,floor})
});

test('two homes have independent edits and assets with global receipt and item identities',async t=>{
 const {a,request,env}=await setup(t);
 const second=(body,status)=>request(a,body,status,undefined,'?unit=home:1:102');
 for(const query of ['?unit=','?unit=home:1:103','?unit=home:1:101&unit=home:1:102','?unit=home:1:102&site=x'])
  await request(a,null,400,undefined,query);
 const one=await request(a),two=await second();
 assert.equal(two.unit,'home:1:102');
 const purchase=buy(one);
 purchase.plan.floor=2;
 const first=await request(a,purchase);
 assert.deepEqual(await request(a,purchase,200,undefined,'?unit=home:1:101'),first);
 await second(purchase,409);
 await second({...purchase,unit:one.unit},400);
 const clone=buy(two);
 clone.plan.items.at(-1).id=first.owned[0];
 await second(clone,409);
 assert.equal((await second()).revision,0);
 const other=await second(buy(two));
 assert.equal(other.plan.floor,0);
 assert.equal(other.owned.length,1);
 assert.notEqual(other.owned[0],first.owned[0]);
 assert.deepEqual(await request(a),{...first,balance:other.balance});
 const sell=save(other);
 sell.plan.items.pop();
 const sold=await second(sell);
 assert.deepEqual(sold.owned,[]);
 assert.deepEqual((await request(a)).owned,first.owned);
 assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM trial_asset_units').get().n,1);
 assert.equal(sold.balance,2000-2*catalog.lamp.price+Math.floor(catalog.lamp.price/2))
});

test('100 moves leave one final placement, full receipts and an unchanged outdoor body',async t=>{
 const {env,a,request}=await setup(t);
 const {db}=env;
 let state=await request(a);
 // The first save bootstraps the trial world if no game tick has occurred.
 state=await request(a,buy(state));
 const world=()=>db.prepare('SELECT body FROM society_world WHERE singleton=1').get().body;
 const before=world();
 const original=state.plan.items.at(-1);
 for(let n=1;n<=100;n++){
  const body=save(state);
  const lamp=body.plan.items.find(i=>i.id===original.id);
  Object.assign(lamp,{stored:false,x:400+n,y:350});
  state=await request(a,body)
 }
 const rows=db.prepare('SELECT revision,diff FROM trial_build').all();
 assert.equal(rows.length,1);
 assert.equal(rows[0].revision,101);
 assert.deepEqual(JSON.parse(rows[0].diff),{v:1,items:[[original.id,'lamp',500,350,0,false]]});
 assert.equal(db.prepare('SELECT count(*) AS n FROM trial_assets').get().n,1);
 assert.equal(db.prepare("SELECT count(*) AS n FROM society_receipts WHERE request_id LIKE 'build:%'").get().n,101);
 assert.equal(state.balance,1880);
 assert.equal(world(),before)
});
