import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {shiftMs} from '../../../site/city2d-jobs.js';
import {readState} from '../../society/storage.mjs';

test('Actual meal stock and volunteer action create a lasting private community record and a real public kitchen outcome',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'freedom-community-')),opened=[];
 let worldMs=3600000;
 const open=()=>{
  const env=sandbox(join(folder,'community.sqlite'));opened.push(env);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
  return env;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(folder,{recursive:true,force:true})});
 const volunteer=await guest(env.db),donor=await guest(env.db),observer=await guest(env.db);
 const request=(who,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await request(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const setup=await ok(volunteer,{type:'organize',city:0,kind:'kitchen',request:'community-kitchen'});
 const project=setup.projects.find(q=>q.city===0&&q.kind==='kitchen').id;
 const service={type:'volunteer',project,request:'community-volunteer'};
 await ok(volunteer,service);
 assert.equal((await request(volunteer,{...service,request:'community-volunteer-again'})).status,409);
 const pledge=n=>({type:'donate',project,request:'community-donation-'+n});
 assert.equal((await request(donor,pledge(0))).status,409);
 for(let n=1;n<=3;n++){
  const p=await ok(donor);
  await ok(donor,{type:'shop',firm:6,price:p.firms[6].price,request:'community-buy-'+n});
  if(n===3)break;
  await ok(donor,pledge(n));
 }
 const pending=await ok(donor);
 assert.equal(pending.me.communityHistory,undefined);
 assert.equal(pending.communityBulletins[0],undefined);
 env.db.exec(`CREATE TEMP TRIGGER fail_project BEFORE INSERT ON society_receipts
  WHEN NEW.request_id='community-donation-3' BEGIN SELECT RAISE(ABORT,'project-failed'); END`);
 assert.equal((await request(donor,pledge(3))).status,503);
 env.db.exec('DROP TRIGGER fail_project');
 const before=await ok(donor);
 assert.equal(before.me.bag[6],1);
 assert.equal(before.projects.find(x=>x.id===project).finished,false);
 const completed=await ok(donor,pledge(3));
 assert.equal(completed.me.bag[6],0);
 assert.equal(completed.districts[0].mealsUntil,6);
 assert.equal(completed.account.deposit,before.account.deposit);
 const view=completed.projects.find(x=>x.id===project);
 assert.equal(view.success,true);
 assert.equal(Object.hasOwn(view,'donors'),false);
 const results=(await readState(env.XILE_DB)).state;
 assert.equal(results.npcs.filter(n=>n.meal==='街坊夜班食堂').length,5);
 const [notice]=completed.communityBulletins[0];
 assert.deepEqual(notice,{project,name:'夜班食堂',success:true,publishedAt:worldMs,summary:view.outcome});
 assert.deepEqual((await ok(observer)).communityBulletins[0],[notice]);
 assert(!JSON.stringify(notice).includes(donor.id));
 assert.equal((await ok(observer)).communityBulletins[1],undefined);
 const [mine]=completed.me.communityHistory;
 assert.deepEqual(mine,{project,city:0,title:'夜班食堂',points:6,volunteered:false,success:true,at:worldMs});
 assert.equal((await ok(volunteer)).me.communityHistory[0].points,1);
 assert.equal((await ok(volunteer)).me.communityHistory[0].volunteered,true);
 assert.equal((await ok(observer)).me.communityHistory,undefined);
 assert.equal((await ok(donor,pledge(3))).replay,true);
 env.db.close();env=open();
 worldMs=19*shiftMs;
 const later=await ok(donor);
 assert(!later.projects.some(x=>x.id===project),'public feed should rotate');
 assert.deepEqual(later.me.communityHistory,[mine]);
 assert.deepEqual(later.communityBulletins[0].find(x=>x.project===project),notice);
});
