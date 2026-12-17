import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {identity,locate,second} from '../../../site/city2d-routine.js';
import {streetInvite} from '../../../site/city2d-life.js';
import {sandbox,guest} from '../../society/preview.mjs';
import {participantsNear} from '../../society/armory-impact.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';

test('only authentic kept meetings improve the NPC’s private reliability and extend its existing activity invitation',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'freedom-reliability-')),opened=[];
 let worldMs=3600000;
 const open=()=>{
  const e=sandbox(join(folder,'relationship.sqlite'));opened.push(e);
  e.SOCIETY_WORLD_EVENTS='isolated';
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50,revision:1});
  return e;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(folder,{recursive:true,force:true})});
 const owner=await guest(env.db),other=await guest(env.db),resident='ginkgo-0';
 const map=expand(region(simulate(0)),0,()=>{}),person=identity(resident);
 const send=(who,body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const topic=(index,request)=>({type:'outing',op:'topic',resident,index,request});
 const state=async()=>(await readState(env.XILE_DB)).state;
 const where=(s,dx=15)=>{const q=locate(map,person,worldMs,[],s.routines);
  return {room:q.room,x:Math.round(q.x+dx),y:Math.round(q.y)}};
 const position=async()=>await ok(owner,where(await state()),'/presence');
 const book=async(request)=>{await position();return (await ok(owner,topic(4,request))).reunions.entries[0]};
 const relation=async()=>(await state()).people[owner.id].verifiedNeighborRelationships?.[resident];
 await ok(owner,{room:'street',x:160,y:200},'/presence');
 for(const index of [0,3]){
  await ok(owner,topic(index,'reliable-contact-'+index));worldMs+=5*second;
 }
 const cancelled=await book('reliable-schedule-cancel');
 await ok(owner,{type:'outing',op:'cancelReunion',resident,at:cancelled.at,request:'reliable-cancel'});
 assert.equal(await relation(),undefined);
 worldMs+=6*second;
 for(let i=1;i<=2;i++){
  const meeting=await book('reliable-booking-'+i);
  assert.equal((await send(owner,topic(5,'reliable-too-early-'+i))).status,409);
  assert.equal((await relation())?.dimensions.reliability,i===1?undefined:3);
  worldMs=meeting.at;
  await position();
  const got=await ok(owner,topic(5,'reliable-attend-'+i));
  assert.equal(got.me.verifiedNeighborRelationships,undefined);
  assert.equal(got.me.reliableStreetContacts?.[resident],i===2?true:undefined);
  assert.equal((await ok(owner,topic(5,'reliable-attend-'+i))).replay,true);
  const row=await relation();
  assert.equal(row.from,resident);assert.equal(row.to,owner.id);assert.equal(row.reason,'keptCommitment');
  assert.equal(row.dimensions.reliability,3*i);
  worldMs+=6*second;
 }
 env.db.close();env=open();
 assert.equal((await ok(other)).me.reliableStreetContacts,undefined);
 const mine=(await ok(owner)).me,old=await state();
 assert.deepEqual(mine.reliableStreetContacts,{[resident]:true});
 const {reliableStreetContacts,...legacy}=mine;
 let candidate;
 for(let i=0;i<120;i++){
  worldMs+=second;
  const spot=where(old,0);
  const q=participantsNear({...old,now:worldMs},spot).find(p=>p.id===resident);
  const invite=streetInvite(q,mine,worldMs);
  if(invite&&!streetInvite(q,legacy,worldMs)){
   assert.equal(streetInvite({...q,activity:'在岗'},mine,worldMs),undefined);
   candidate={spot,invite};break;
  }
 }
 assert(candidate,'a real invitation must exist in the extension window');
 await ok(owner,candidate.spot,'/presence');
 const chosen=await ok(owner,{type:'outing',op:'respond',resident,reply:'accept',request:'reliable-accept-extension',
  index:candidate.invite.index,until:candidate.invite.until});
 assert.equal(chosen.me.leisure.active.index,candidate.invite.index);
 assert.equal(await relation().then(x=>x.dimensions.reliability),6);
});
