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
import {archiveWorldRelay,initializeIsolatedArchive,readIsolatedParticipantHistory} from '../shark/event-archive.mjs';

test('Archived invitation and outcome remain linked and visible only to the player after reopening the database',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'freedom-appointment-')),opened=[];
 let worldMs=3600000;
 const open=()=>{
  const env=sandbox(join(folder,'history.sqlite'));opened.push(env);
  env.SOCIETY_WORLD_EVENTS='isolated';
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50,revision:1});
  return env;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(folder,{recursive:true,force:true})});
 assert.equal((await initializeIsolatedArchive(env)).ok,true);
 const owner=await guest(env.db),stranger=await guest(env.db),resident='ginkgo-0';
 const http=(who,body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await http(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const topic=(index,request)=>({type:'outing',op:'topic',resident,index,request});
 await ok(owner,{room:'street',x:160,y:200},'/presence');
 for(const index of [0,3]){
  await ok(owner,topic(index,'cold-contact-'+index));worldMs+=250000;
 }
 const booking=(await ok(owner,topic(4,'cold-booking'))).reunions.entries[0];
 const state=async()=>(await readState(env.XILE_DB)).state;
 const schedule=(await state()).worldEventRelay.events[0];
 assert.equal(schedule.kind,'appointment.scheduled');
 assert.equal((await archiveWorldRelay(env,schedule.sequence)).moved,1);
 assert.deepEqual((await state()).worldEventRelay.events,[]);
 assert.equal((await http(owner,topic(5,'cold-too-early'))).status,409);
 worldMs=booking.at;
 const location=locate(expand(region(simulate(0)),0,()=>{}),identity(resident),worldMs,[],(await state()).routines);
 await ok(owner,{room:location.room,x:Math.round(location.x+15),y:Math.round(location.y)},'/presence');
 const keep=topic(5,'cold-attendance'),display={name:booking.name,at:booking.at,status:'kept'};
 assert.deepEqual((await ok(owner,keep)).appointmentHistory,[display]);
 const outcome=(await state()).worldEventRelay.events[0];
 assert.equal(outcome.parentId,schedule.id);
 assert.equal(outcome.kind,'appointment.kept');
 assert.equal(outcome.depth,1);
 assert.equal((await archiveWorldRelay(env,outcome.sequence)).moved,1);
 assert.deepEqual((await state()).worldEventRelay.events,[]);
 env.db.close();env=open();
 assert.deepEqual((await ok(owner)).appointmentHistory,[display]);
 assert.deepEqual((await ok(stranger)).appointmentHistory,[]);
 assert.equal((await ok(owner,keep)).replay,true);
 assert.deepEqual((await ok(owner)).appointmentHistory,[display]);
 assert.deepEqual((await readIsolatedParticipantHistory(env,owner.id)).map(x=>[x.kind,x.parentId]),
  [['appointment.scheduled',null],['appointment.kept',schedule.id]]);
 assert.deepEqual(await readIsolatedParticipantHistory(env,stranger.id),[]);
});
