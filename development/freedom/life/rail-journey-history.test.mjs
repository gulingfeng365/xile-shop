import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {connections} from '../../../site/city2d-hubs.js';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';

test('Only elapsed high-speed rail legs appear in the traveler’s private history and restore after reopening',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'freedom-rail-history-')),opened=[];
 let worldMs=3600000,paused=false;
 const open=()=>{
  const env=sandbox(join(dir,'rail.sqlite'));opened.push(env);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,paused,rate:paused?0:50});
  return env;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(dir,{recursive:true,force:true})});
 const rider=await guest(env.db),observer=await guest(env.db);
 const request=(who,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify({type:'railLife',...body})}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await request(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const train=connections.find(q=>q.mode==='高铁'),[from,to]=train.path,line=train.name;
 const board={op:'board',line,from,to,request:'journey-first-board'},arrive={op:'arrive',line,request:'journey-first-arrive'};
 const first=await ok(rider,board);
 const departedAt=worldMs,arrivedAt=first.me.railJourney.until;
 assert.equal(first.me.railJourney.departedAt,departedAt);
 assert.equal(first.me.railHistory,undefined);
 assert.equal((await request(rider,arrive)).status,409);
 assert.equal((await request(rider,{...board,request:'journey-premature-board'})).status,409);
 worldMs=arrivedAt;
 paused=true;
 assert.equal((await request(rider,arrive)).status,409);
 paused=false;
 assert.equal((await request(rider,{...board,line:'fake',request:'journey-invalid-board'})).status,409);
 assert.equal((await ok(rider)).me.railHistory,undefined);
 const next=await ok(rider,{...board,from:to,to:from,request:'journey-after-reconnect'});
 const expected={line,from,to,departedAt,arrivedAt};
 assert.deepEqual(next.me.railHistory,[expected]);
 assert.equal(next.me.railJourney.from,to);
 assert.equal((await request(rider,arrive)).status,409);
 worldMs=next.me.railJourney.until;
 const after=await ok(rider,{...arrive,request:'journey-second-arrive'});
 assert.deepEqual(after.me.railHistory,[{line,from:to,to:from,departedAt:arrivedAt,arrivedAt:worldMs},expected]);
 assert.equal((await ok(rider,{...arrive,request:'journey-second-arrive'})).replay,true);
 assert.equal((await ok(observer)).me.railHistory,undefined);
 assert.equal(after.account.deposit,first.account.deposit);
 env.db.close();env=open();
 assert.deepEqual((await ok(rider)).me.railHistory,after.me.railHistory);
});
