import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';

test('only the author and the actual night-school tutor can place an exact recreational reading',async t=>{
 const env=sandbox();t.after(()=>env.db.close());env.SOCIETY_CULTURE='isolated';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const author=await guest(env.db),tutor=await guest(env.db),outsider=await guest(env.db),
       otherTutor=await guest(env.db);
 const origin='http://127.0.0.1';let seq=0;
 const send=(actor,a,request)=>worker.fetch(new Request(origin+'/api/world/society',{
  ...(a?{method:'POST',body:JSON.stringify({request:request??'night-school-'+(++seq),...a})}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
 }),env);
 const ok=async(...args)=>{const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const cultural=(actor,a,request)=>ok(actor,{type:'culture',...a},request);
 const list=x=>x.culture.nightReadings??[];
 const x=(await ok(author,{type:'organize',city:0,kind:'library'})).projects.find(p=>p.city===0&&p.kind==='library');
 const y=(await ok(outsider,{type:'organize',city:1,kind:'library'})).projects.find(p=>p.city===1&&p.kind==='library');
 assert.notEqual(x.id,y.id);
 await ok(tutor,{type:'apply',firm:5,role:0});
 await ok(otherTutor,{type:'apply',firm:17,role:0});
 const roles=await ok(tutor,{type:'tutor',project:x.id});
 await ok(otherTutor,{type:'tutor',project:y.id});
 assert.equal(roles.projects.find(p=>p.id===x.id).progress,3);
 const work={op:'save',title:'湖畔手记',pen:'青洲',genre:'地方纪事',body:'夜色沿着桥面退去，街坊都坐下来翻书。'};
 const draft=(await cultural(author,work)).culture.drafts[0];
 const pub=(await cultural(author,{op:'publish',id:draft.id,revision:1,confirm:'in-world-original'})).culture.shelf[0];
 const offer={op:'offerReading',project:x.id,number:pub.number,confirm:'in-world-night-reading'};
 assert.equal((await send(outsider,{type:'culture',...offer})).status,409);
 assert.equal((await send(author,{type:'culture',...offer,confirm:false})).status,409);
 await cultural(author,offer);
 assert.equal(list(await ok(outsider)).length,0);
 assert.equal(list(await ok(otherTutor)).length,0);
 const [pending]=list(await ok(tutor));
 assert.equal(pending.body,undefined);assert.equal(pending.mayAdopt,true);
 const adopt={type:'culture',op:'adoptReading',project:x.id,number:pub.number,confirm:'night-school-choice'};
 for(const actor of [author,outsider,otherTutor])
  assert.equal((await send(actor,adopt)).status,409);
 assert.equal((await send(otherTutor,{...adopt,project:y.id})).status,409);
 assert.equal((await send(tutor,{...adopt,confirm:false})).status,409);
 const accepted=await ok(tutor,adopt,'night-reading-chosen');
 const [reading]=list(await ok(outsider));
 assert.equal(reading.title,work.title);assert.equal(reading.body,work.body);
 assert.equal(reading.project,x.id);assert.equal(reading.pen,work.pen);assert.equal(reading.revision,1);
 assert.equal(reading.mayWithdraw,false);
 assert(!['owner','actor','tutor','reader'].some(k=>Object.hasOwn(reading,k)));
 assert.equal(accepted.account.deposit,roles.account.deposit);
 assert.deepEqual(accepted.me.students,roles.me.students);
 assert.equal(accepted.projects.find(p=>p.id===x.id).progress,3);
 assert.equal((await ok(tutor,adopt,'night-reading-chosen')).replay,true);
 // Revoke just the night-school permission. The original edition stays public.
 await cultural(author,{op:'withdrawReading',project:x.id,number:pub.number});
 assert.deepEqual(list(await ok(outsider)),[]);
 assert.equal((await ok(outsider)).culture.shelf[0].body,work.body);
 await cultural(author,offer);
 await ok(tutor,adopt);
 await cultural(author,{op:'withdraw',id:draft.id,number:pub.number});
 assert.equal(list(await ok(outsider)).length,0);
 assert.equal((await ok(outsider)).culture.shelf.length,0);
});
