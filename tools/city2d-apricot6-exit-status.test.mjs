import test from 'node:test';
import assert from 'node:assert/strict';
import {formalRoleReadPath,wireApricot6ColdResume} from '../site/city2d-apricot6-seat-identity.js';

const key='1'.repeat(64),other='2'.repeat(64),route='apricot-north-bus:06';
const me={readOnly:true,preview:false,visualReturnScope:'a'.repeat(64),
 me:{cid:'synthetic-role',generation:2},seatSessionBinding:key};
const run={route,vehicleId:route,cycle:8,from:'杏花北苑',to:'杏花北苑西南站'};
const live={ok:true,state:'riding',paused:false,...run,vehicle:{x:5,y:6,angle:1,stopped:false},seatSessionBinding:key};
const awaiting={ok:true,state:'awaiting-exit',...run,arrivalCycle:8,stop:run.to,seatSessionBinding:key};
const blocked={...awaiting,state:'exit-blocked'};
function fixture(initial){
 let projection=initial;
 const rows=new Map(),calls=[];
 const w=wireApricot6ColdResume({canApply:()=>true,storage:()=>({
  getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)
 }),fetchImpl:async(path,options)=>{
  calls.push([path,options.method,String(options.body??'')]);
  assert.equal(path.includes('?'),false);
  return {status:200,json:async()=>path===formalRoleReadPath?me:projection};
 }});
 return {w,move:r=>{projection=r},rows,calls};
}
test('cold authenticated exit read shows wait or blocked but never supplies a fresh exterior pose or action',async()=>{
 for(const input of [awaiting,blocked]){
  const t=fixture({...input,vehicle:{x:99,y:99},landing:{x:8,y:8},action:'alight'});
  const out=await t.w.check();
  assert.equal(out.status,input.state);assert.equal(out.attachment,null);
  assert.equal(out.exit.keepExistingFollow,false);assert.equal(out.exit.vehicle,undefined);
  assert.equal(out.exit.landing,undefined);assert.equal(out.exit.action,undefined);
  assert.match(out.exit.message,input.state==='exit-blocked'?/仍在原车/:/尚未下车/);
  assert.equal(t.calls.length,3);
  assert.equal(t.calls.every(([,,body])=>body===''),true);
  assert.deepEqual(t.calls.map(([,method])=>method),['GET','GET','GET']);
 }
});
test('the same confirmed exterior view can be retained while blocked, without consuming its hint or claiming arrival',async()=>{
 const t=fixture(live);
 const first=await t.w.check();assert.equal(first.attachment.view,'exterior-vehicle-follow');
 assert.equal(t.w.rememberConfirmedSeat(first.attachment),true);assert.equal(t.rows.size,1);
 t.move(awaiting);const at=await t.w.refreshExit();assert.equal(at.exit.keepExistingFollow,true);assert.equal(t.rows.size,1);
 t.move(blocked);const hold=await t.w.refreshExit();assert.equal(hold.exit.keepExistingFollow,true);assert.equal(hold.attachment,null);
 t.move({ok:true,state:'none',seatSessionBinding:key});
 assert.deepEqual(await t.w.refreshExit(),{status:'none',attachment:null});
 assert.equal(t.rows.size,0);
});
test('wrong destination, wrong arrival cycle, wrong session or superseded riding cycle never retain a view',async()=>{
 for(const wrong of [{...awaiting,arrivalCycle:9},{...awaiting,stop:run.from},
   {...awaiting,seatSessionBinding:other},{...awaiting,cycle:9,arrivalCycle:9}]){
  const t=fixture(live);assert.equal((await t.w.check()).status,'confirmed');t.move(wrong);
  const answer=await t.w.refreshExit();assert.equal(answer.attachment,null);assert.equal(answer.exit,undefined);
 }
});
test('return-leg actual destination window is in the following running cycle',async()=>{
 const back={...awaiting,from:run.to,to:run.from,stop:run.from,arrivalCycle:9};
 assert.equal((await fixture(back).w.check()).status,'awaiting-exit');
 assert.equal((await fixture({...back,arrivalCycle:8}).w.check()).status,'pending');
});
