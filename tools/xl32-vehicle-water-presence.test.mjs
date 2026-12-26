import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {presence} from '../development/society/presence.mjs';
test('formal common water contract denies ordinary vehicle pose and continuous crossing without affecting swimming presence',async()=>{
 const env=sandbox(),a=await guest(env.db,100),b=await guest(env.db,100);
 try{
  await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
  await processWorld(env,b.id,{type:'stride',request:crypto.randomUUID(),run:false});
  const x=7843920+420,y=8347520+343,stamp=Date.now();
  const send=(actor,u,v,i,vehicle=true)=>presence(env.XILE_DB,actor.id,{room:'street',x:u,y:v,vehicle,style:'sedan',angle:Math.PI/2,driving:true},stamp+i,3600000+i*50,()=>null);
  await assert.rejects(send(a,x,y,0),/水域/);
  await send(a,x,y-180,1);
  await assert.rejects(send(a,x,y+180,200),/水域/);
  const row=env.db.prepare('SELECT x,y FROM society_presence WHERE actor=?').get(a.id);assert.equal(row.y,y-180);
  await send(b,x,y,1,false);
  const can=env.db.prepare('SELECT vehicle FROM society_presence WHERE actor=?').get(b.id);assert.equal(can.vehicle,0);
 }finally{env.db.close()}
});
