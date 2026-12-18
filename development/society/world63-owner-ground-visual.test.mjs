import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {act,create} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {ownerGroundVisualPath} from './world63-owner-ground-visual.mjs';
import {coreX,coreY} from '../../site/city2d-grid.js';

const origin='https://ground-visual-fixture.invalid';
test('authenticated current owner receives 24 visual tokens once; existing economy, law and other actors stay unchanged',async()=>{
 const env=sandbox(),app=world63OwnerEntry({});
 try{
  const [owner,ordinary]=await Promise.all([guest(env.db),guest(env.db)]);
  const clock={worldMs:0,motionMs:0,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:1};
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   XILE_OWNER_UID:owner.id,WORLD_CLOCK:{fetch:async()=>Response.json(clock)}});
  const initial=create(0);
  for(const [i,id] of [owner.id,ordinary.id].entries()){
   act(initial,id,{type:'stride',run:false});
   Object.assign(initial.people[id],{cid:'fictional-current-character-'+i,generation:1})
  }
  const epoch=env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('','national-initial-world.formal.v1','initial-national-world',0,1,0);
  await env.XILE_DB.batch([epoch,...writeState(env.XILE_DB,initial,1)]);
  const send=(actor,path=ownerGroundVisualPath,data)=>app.fetch(new Request(origin+path,{
   method:data?'POST':'GET',headers:{Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',
    ...(actor?{Cookie:'__Host-xile_session='+actor.token}:{})},...(data?{body:JSON.stringify(data)}:{})}),env);
  assert.equal((await send(null)).status,401);
  assert.equal((await send(ordinary)).status,404);
  const initialView=await (await send(owner)).json();assert.equal(initialView.item,null);
  const issue=(op,fields={})=>({op,scope:initialView.scope,requestId:crypto.randomUUID(),...fields});
  assert.equal((await send(ordinary,ownerGroundVisualPath,issue('grant'))).status,404);
  assert.equal((await send(owner,ownerGroundVisualPath,issue('grant',{scope:'bad'}))).status,409);
  const g=await (await send(owner,ownerGroundVisualPath,issue('grant'))).json();
  assert.deepEqual(g.item,{name:'地面试射器',remaining:24,equipped:false});
  assert.equal((await (await send(owner,ownerGroundVisualPath,issue('grant'))).json()).item.remaining,24);
  assert.equal((await send(owner,ownerGroundVisualPath,issue('use'))).status,409);
  assert.equal((await (await send(owner,ownerGroundVisualPath,issue('equip'))).json()).item.equipped,true);
  assert.equal((await send(owner,ownerGroundVisualPath,issue('use',{target:'someone'}))).status,400);
  const pos='/api/world/world63/society/presence';
  await send(owner,pos,{room:'district-0-6:1',x:400,y:260});
  assert.equal((await send(owner,ownerGroundVisualPath,issue('use'))).status,409);
  const land={room:'street',x:coreX+160,y:coreY+200};
  assert.equal((await send(owner,pos,{...land,vehicle:true,style:'sedan'})).status,200);
  assert.equal((await send(owner,ownerGroundVisualPath,issue('use'))).status,409);
  assert.equal((await send(owner,pos,land)).status,200);
  const attempt=issue('use');
  const done=await send(owner,ownerGroundVisualPath,attempt);
  assert.equal(done.status,200,done.ok?'':JSON.stringify(await done.json()));
  assert.deepEqual(await done.json(),{...g,item:{...g.item,remaining:23,equipped:true},effect:true});
  const replay=await (await send(owner,ownerGroundVisualPath,attempt)).json();
  assert.equal(replay.effect,false);assert.equal(replay.replay,true);assert.equal(replay.item.remaining,23);
  const reload=await (await send(owner)).json();assert.equal(reload.item.remaining,23);
  assert.equal((await (await send(owner,ownerGroundVisualPath,issue('grant'))).json()).item.remaining,23);
  for(let i=22;i>=0;i--){
   if(i%6===0)assert.equal((await send(owner,pos,land)).status,200);
   const v=await send(owner,ownerGroundVisualPath,issue('use'));
   const next=await v.json();assert.equal(v.status,200,next?.error);
   assert.equal(next.item.remaining,i);assert.equal(next.effect,true);
  }
  assert.equal((await send(owner,ownerGroundVisualPath,issue('use'))).status,409);
  assert.equal((await (await send(owner,ownerGroundVisualPath,issue('grant'))).json()).item.remaining,0);
  const saved=await readState(env.XILE_DB);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.state.people)),JSON.parse(JSON.stringify(initial.people)));
  assert.equal(saved.state.legalEvents?.length??0,0);assert.equal(saved.state.ownerGroundVisual.serial,24);
  const rows=env.db.prepare("SELECT delta FROM society_receipts WHERE actor=?").all(owner.id);
  assert.equal(rows.length,26);assert.ok(rows.every(x=>x.delta===0));
  assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit,2000);
 }finally{env.db.close()}
});
