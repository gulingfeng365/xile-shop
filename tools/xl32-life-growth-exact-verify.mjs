// Apply only #597's tools/xl32-life-growth-admission-r498.patch in a disposable checkout.
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import assert from 'node:assert/strict';
import {fixture,localApp} from './xl32-g11-growth-replay.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {beginWorld63LifeCommit as watchBusinessGrowth,finishWorld63LifeCommit as verifyBusinessGrowth} from '../development/society/world63-life-growth-admission.mjs';
import {act,create} from '../development/society/model.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const app=await localApp(process.argv[2],process.argv[3]);
const found=()=>({type:'found',city:2,sector:6,name:'本机验收铺',request:crypto.randomUUID()});
for(const [mode,deposit,count] of [['base',600,3785],['day',600,4095],['post',600,4100],['base',499,3780]]){
 const f=await fixture(app,mode,deposit);
 try{
  const cmd=mode==='day'?{type:'stride',run:false,request:crypto.randomUUID()}:found();
  const denied=deposit<500;
  const attempts=await Promise.all([f.request(cmd),f.request(cmd)]);
  const reload=await f.request();
  const end=await f.read();
  assert.equal(reload.status,200);
  assert.equal(reload.data.account.deposit,denied||mode==='day'?deposit:deposit-500);
  assert.equal(end.state.npcs.length,count);
  assert.equal(end.state.firms.length,count/5);
  assert.equal(end.version,denied?7:8);
  assert.equal(end.state.people[f.actor.id].cid,f.s.people[f.actor.id].cid);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE request_id=?').get(cmd.request).n,denied?0:1);
  if(denied)assert.ok(attempts.every(a=>a.status===409));
  else assert.ok(attempts.some(a=>a.status===200));
  console.log(mode,deposit,attempts.map(a=>a.status),count,reload.data.account.deposit);
 }finally{f.db.close()}
}
const s=create(0);
s.people.user={...newBlankPlayer(),cid:'retained',generation:1,health:50,history:[]};
for(const change of [
 t=>t.npcs.pop(),t=>t.npcs.push({}),t=>t.npcs.reverse(),
 t=>{t.npcs[0]={...t.npcs[0]}},t=>{t.npcs.at(-1).generation=2},
 t=>{t.npcs[14].deceased=true},t=>{t.npcs.at(-1).deceased=true},
 t=>{t.people.user.health=0},t=>{t.people.user.cid='replacement'},
 t=>{t.firms.pop()},t=>{delete t.people.user}
]){
 const t=structuredClone(s),before=watchBusinessGrowth(t);
 act(t,'user',found());
 change(t);
 assert.equal(verifyBusinessGrowth(before,t),false);
}
console.log('11 prohibited edits rejected');

// A different request ID must compete for real capital. On the first tick
// exactly one human founder may follow the 63 self-funded firms.
const joint=await fixture(app,'day',600);
try{
 const commands=[found(),{...found(),name:'本机第二铺'}];
 const attempts=await Promise.all(commands.map(joint.request));
 assert.deepEqual(attempts.map(a=>a.status).sort(),[200,409]);
 const winner=commands[attempts.findIndex(a=>a.status===200)];
 assert.equal((await joint.request(winner)).status,200);
 assert.equal((await joint.request()).data.account.deposit,100);
 const end=await joint.read();
 assert.equal(end.version,8);
 assert.equal(end.state.firms.length,820);
 assert.equal(end.state.npcs.length,4100);
 assert.equal(end.state.firms.at(-1).name,winner.name);
 assert.equal(end.state.firms.at(-1).cash,500);
 assert.equal(end.state.firms.filter(f=>f.owner===joint.actor.id).length,1);
 console.log('first tick plus competing businesses: one committed, one rejected, one replay');
}finally{joint.db.close()}

const normal=structuredClone(s);
const snapshot=watchBusinessGrowth(normal);
act(normal,'user',found());
assert.equal(verifyBusinessGrowth(snapshot,normal),true);
assert.equal(verifyBusinessGrowth(snapshot,normal),false);
const short=structuredClone(s);
short.npcs.pop();
const missing=watchBusinessGrowth(short);
act(short,'user',found());
assert.equal(verifyBusinessGrowth(missing,short),false);
console.log('used evidence and silent roster backfill rejected');
