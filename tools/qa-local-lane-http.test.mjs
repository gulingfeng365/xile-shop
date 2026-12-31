import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {create,act} from '../development/society/model.mjs';
import {national} from '../site/city2d-grid.js';
import {createLocalQaLane} from './qa-local-lane.mjs';

assert.equal(national,true,'Run with CITY_NATIONAL=1');
const scene='/api/world/world63/society',presence=scene+'/presence';
const app=world63OwnerEntry({});
const worldMs=1700000000000;
const mode='national-63';
async function openLane(){
 const lane=await createLocalQaLane();
 // Seed an existing fictional actor and in-memory official-shaped clock. This
 // enables the production route adapter without granting any owner privilege.
 const state=create(worldMs);
 act(state,lane.player.id,{type:'shop',firm:6,price:18});
 lane.env.db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const env={SOCIETY:'enabled',XILE_DB:lane.env.XILE_DB,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs,paused:false,rate:50})}};
 let origin;
 const server=createServer(async (req,res)=>{
  try{
   const url=new URL(req.url,origin);
   if(url.origin!==origin||![scene,presence].includes(url.pathname)){res.writeHead(404).end();return}
   const chunks=[];
   for await(const chunk of req)chunks.push(chunk);
   const response=await app.fetch(new Request(url,{
    method:req.method,headers:req.headers,
    ...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})
   }),env);
   res.writeHead(response.status,Object.fromEntries(response.headers));
   res.end(Buffer.from(await response.arrayBuffer()));
  }catch{
   res.writeHead(500).end();
  }
 });
 try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});}
 catch(e){lane.dispose();throw e}
 origin='http://127.0.0.1:'+server.address().port;
 return {...lane,origin,async close(){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));lane.dispose()}};
}
const getReceiptCount=lane=>lane.env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n;
const getPresence=lane=>lane.env.db.prepare('SELECT actor,room,x,y FROM society_presence ORDER BY actor').all().map(row=>({...row}));
const cookie=lane=>'__Host-xile_session='+lane.player.token;
const snapshot=(lane,identity)=>fetch(lane.origin+scene,{headers:{cookie:identity,'X-Xile-Map-Mode':mode}});
const publish=(lane,identity,from=lane.origin)=>fetch(lane.origin+presence,{
 method:'POST',headers:{cookie:identity,origin:from,'X-Xile-Map-Mode':mode,'content-type':'application/json'},
 body:JSON.stringify({room:'street',x:160,y:200,vehicle:false})
});

test('real official-shaped HTTP authenticates and writes only inside its own loopback QA lane',async()=>{
 const a=await openLane();
 try{
  const b=await openLane();
  try{
   for(const lane of [a,b]){
    const response=await snapshot(lane,cookie(lane));
    assert.equal(response.status,200,await response.clone().text());
    const data=await response.json();
    assert.equal(data.account.deposit,60);
    assert.equal(data.preview,false);
    assert.equal(data.readOnly,true);
    assert.equal(getReceiptCount(lane),0);
    assert.deepEqual(getPresence(lane),[]);
   }
   assert.equal((await snapshot(b,cookie(a))).status,401);
   assert.equal((await snapshot(a,'trial_id='+a.player.token)).status,401);
   assert.equal((await publish(b,cookie(a))).status,401);
   assert.equal((await publish(a,cookie(a),b.origin)).status,403);
   assert.deepEqual(getPresence(a),[]);
   assert.deepEqual(getPresence(b),[]);
   const mutation=await publish(a,cookie(a));
   assert.equal(mutation.status,200,await mutation.clone().text());
   assert.ok(Array.isArray((await mutation.json()).nearby));
   assert.deepEqual(getPresence(a),[{actor:a.player.id,room:'street',x:160,y:200}]);
   assert.deepEqual(getPresence(b),[]);
   for(const lane of [a,b]){
    assert.equal(getReceiptCount(lane),0);
    assert.equal(lane.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(lane.player.id).deposit,60);
   }
  }finally{await b.close()}
 }finally{await a.close()}
});
