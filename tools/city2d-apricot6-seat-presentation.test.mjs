import assert from 'node:assert/strict';
import test from 'node:test';
import {apricot6SeatPresentation} from '../site/city2d-apricot6-seat-presentation.js';
import {formalRoleReadPath,wireApricot6ColdResume} from '../site/city2d-apricot6-seat-identity.js';

const key='1'.repeat(64),route='apricot-north-bus:06';
const role={readOnly:true,preview:false,visualReturnScope:'a'.repeat(64),me:{cid:'probed-role',generation:2},seatSessionBinding:key};
const run={route,vehicleId:route,cycle:4,from:'杏花北苑',to:'杏花北苑西南站'};
const riding={ok:true,state:'riding',paused:false,...run,vehicle:{x:2,y:3,angle:1,stopped:false},seatSessionBinding:key};
const waiting={ok:true,state:'awaiting-exit',...run,stop:run.to,arrivalCycle:4,seatSessionBinding:key};
function fixture(){
 const callbacks=[],updates=[],rows=new Map();
 let next=riding,notify=null;
 const wire=wireApricot6ColdResume({canApply:()=>true,
  storage:()=>({getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}),
  fetchImpl:async path=>({status:200,json:async()=>path===formalRoleReadPath?role:next})
 });
 const ui=apricot6SeatPresentation({wire,present:update=>updates.push(update),
  queue:fn=>{callbacks.push(fn);const tell=notify;notify=null;tell?.()}
 });
 return {callbacks,updates,reply:value=>{next=value},
  issue(){const scheduled=new Promise(resolve=>{notify=resolve});return {scheduled,result:ui.refresh()}},
  close:()=>ui.close()
 };
}
test('old riding presentation delivered after confirmed exit is suppressed with the actual two-read front end',async()=>{
 const t=fixture(),older=t.issue();await older.scheduled;
 t.reply(waiting);const newest=t.issue();await newest.scheduled;
 t.callbacks[1]();assert.equal(await newest.result,'awaiting-exit');
 t.callbacks[0]();assert.equal(await older.result,'superseded');
 assert.deepEqual(t.updates.map(x=>x.status),['awaiting-exit']);
 assert.equal(t.updates[0].attachment,null);
 assert.equal(t.updates[0].exit.keepExistingFollow,false);
});
test('when the existing same-run exterior view was genuinely presented, a later blocked exit retains only that view',async()=>{
 const t=fixture(),first=t.issue();await first.scheduled;t.callbacks[0]();assert.equal(await first.result,'confirmed');
 t.reply({...waiting,state:'exit-blocked'});const blocked=t.issue();await blocked.scheduled;
 t.callbacks[1]();assert.equal(await blocked.result,'exit-blocked');
 assert.equal(t.updates[1].exit.keepExistingFollow,true);
 assert.equal(t.updates[1].attachment,null);
});
test('a transient missing/read-pending result does not supersede an already authorized queued attach; explicit close does',async()=>{
 const t=fixture(),first=t.issue();await first.scheduled;
 t.reply({ok:false,code:'unavailable'});const transient=t.issue();
 assert.equal(await transient.result,'pending');
 t.callbacks[0]();assert.equal(await first.result,'confirmed');
 t.reply(waiting);const exiting=t.issue();await exiting.scheduled;t.close();
 t.callbacks[1]();assert.equal(await exiting.result,'superseded');
 assert.deepEqual(t.updates.map(x=>x.status),['confirmed']);
});
