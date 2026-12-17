import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {identity,locate} from '../../../site/city2d-routine.js';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';

test('A genuine household delivery survives reopening; only its helper can see the receipt and hear the recall',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'freedom-letter-')),opened=[];
 let worldMs=3600000;
 const open=()=>{
  const env=sandbox(join(folder,'letters.sqlite'));opened.push(env);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
  return env;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(folder,{recursive:true,force:true})});
 const helper=await guest(env.db),observer=await guest(env.db);
 const request=(who,body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await request(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const walk=async(who,id)=>{
  const state=(await readState(env.XILE_DB)).state;
  const where=locate(expand(region(simulate(0)),0,()=>{}),identity(id),worldMs,[],state?.routines??{});
  await ok(who,{room:where.room,x:Math.round(where.x+12),y:Math.round(where.y)},'/presence');
 };
 const action=(op,resident,request,extra={})=>({type:'outing',op,resident,request,...extra});
 const sender='ginkgo-0';
 await ok(helper);
 await walk(helper,sender);
 const note=(await ok(helper,action('promise',sender,'letter-promise-auth'))).me.letter;
 assert.equal(note.to,'ginkgo-1');
 assert(!Object.hasOwn((await ok(observer)).me,'letter'));
 assert(!Object.hasOwn((await ok(helper)).me,'letterJournal'));
 const deliver=action('deliver',note.to,'letter-delivery-auth');
 assert.equal((await request(helper,deliver)).status,409);
 worldMs+=500000;
 // Two real authenticated sessions can visit the same receiver. The bystander
 // still cannot fulfill a promise they did not make.
 await walk(helper,note.to);await walk(observer,note.to);
 assert.equal((await request(observer,deliver)).status,409);
 const completed=await ok(helper,deliver);
 const expected={from:note.from,to:note.to,by:note.by,name:note.name,status:'delivered',at:worldMs};
 assert.deepEqual(completed.me.letterJournal,[expected]);
 assert(!Object.hasOwn(completed.me,'letter'));
 assert.equal(completed.me.streetBonds[note.from].trust,1);
 assert.equal(completed.me.streetBonds[note.to].trust,1);
 assert.equal((await ok(helper,deliver)).replay,true);
 env.db.close();env=open();
 assert.deepEqual((await ok(helper)).me.letterJournal,[expected]);
 assert(!Object.hasOwn((await ok(observer)).me,'letterJournal'));
 worldMs+=800000;
 await walk(helper,sender);
 const remembered=await ok(helper,action('topic',sender,'letter-recall-auth',{index:2}));
 assert.match(remembered.me.history[0],/多亏你把话带给/);
 assert.deepEqual(remembered.me.letterJournal,[expected]);
});
