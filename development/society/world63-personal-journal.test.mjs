import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
const owner=world63OwnerEntry({});
import {appendWorldEvent} from '../freedom/shark/world-events.mjs';

const url='https://world63-journal.invalid/api/world/world63/society?feed=personal-journal';
const get=(env,user,extra='',method='GET')=>owner.fetch(new Request(url+extra,{
 method,headers:{'X-Xile-Map-Mode':'national-63',...(user?{cookie:'__Host-xile_session='+user.token}:{})}
}),env);
function setup(){
 const e=sandbox();
 e.SOCIETY='enabled';
 e.WORLD63_OWNER_ROLLOUT='owner-approved-v1';
 e.WORLD_CLOCK.fetch=()=>{throw Error('journal must not call the clock')};
 return e;
}
function seed(state,actor,receipt,kind,data,worldMs=100){
 return appendWorldEvent(state,{actor,receipt,kind,data,worldMs});
}
function snapshot(e,state){
 e.db.prepare('INSERT INTO society_world VALUES(1,8,?)').run(JSON.stringify(state));
}

test('own journal only; no global data, no tick and no balances written',async()=>{
 const e=setup(),a=await guest(e.db),b=await guest(e.db),s={format:2};
 e.db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('people',?,8,?)")
  .run(a.id,JSON.stringify({streetBonds:{first:{name:'邻居甲'}},privateNote:'do not expose'}));
 seed(s,a.id,'appt-a','appointment.kept',{resident:'first',at:60});
 seed(s,b.id,'appt-b','appointment.cancelled',{resident:'other',at:99});
 seed(s,a.id,'work-a','work.paid',{firm:6,role:1,amountMinor:24});
 seed(s,b.id,'work-b','work.paid',{firm:7,role:0,amountMinor:392});
 seed(s,a.id,'line-a','life.succeeded',{fromGeneration:1,generation:2,method:'relative'});
 seed(s,b.id,'line-b','life.succeeded',{fromGeneration:8,generation:9,method:'new'});
 snapshot(e,s);
 assert.equal((await owner.fetch(new Request(url.replace('/world/world63/','/world/')),e)).status,404);
 assert.equal((await get({...e,WORLD63_OWNER_ROLLOUT:undefined},a)).status,404);
 assert.equal((await get(e,null)).status,401);
 assert.equal((await owner.fetch(new Request(url,{headers:{Cookie:'trial_id='+a.token,'X-Xile-Map-Mode':'national-63'}}),e)).status,401);
 assert.equal((await owner.fetch(new Request(url,{headers:{Cookie:'__Host-xile_session='+a.token}}),e)).status,403);
 const response=await get(e,a,'&actor='+b.id);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 assert.equal(response.headers.get('Vary'),'Cookie');
 assert.deepEqual(await response.json(),{
  coverage:'recorded-only',appointmentHistory:[{name:'邻居甲',at:60,status:'kept'}],
  employmentHistory:[{kind:'work.paid',worldMs:100,firm:6,role:1,amountMinor:24,settlement:'full'}],
  lineageHistory:[{fromGeneration:1,generation:2,method:'relative',worldMs:100}]
 });
 assert.equal((await get(e,a,'','POST')).status,405);
 e.db.prepare("UPDATE sessions SET expires_at='2000-01-01' WHERE user_id=?").run(a.id);
 assert.equal((await get(e,a)).status,401);
 assert.equal(e.db.prepare('SELECT version FROM society_world').get().version,8);
 assert.equal(e.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0);
 assert.equal(e.db.prepare('SELECT SUM(deposit) total FROM bank_accounts').get().total,4000);
});

test('legacy people and archived/cutoff history stay distinct',async()=>{
 const e=setup(),a=await guest(e.db),b=await guest(e.db);
 const s={people:{[a.id]:{streetBonds:{first:{name:'旧邻居'}}},[b.id]:{streetBonds:{first:{name:'其他账号'}}}}};
 const old=seed(s,a.id,'archive-first','appointment.cancelled',{resident:'first',at:50});
 const paid=seed(s,a.id,'archive-second','job.left',{firm:9,role:2,finalWageMinor:66,settlement:'early'});
 const coldLine=seed(s,a.id,'archive-third','life.succeeded',{fromGeneration:1,generation:2,method:'new'});
 const hot=seed(s,a.id,'hot-last','appointment.kept',{resident:'first',at:90});
 const other=seed(s,b.id,'archive-other','appointment.kept',{resident:'first',at:99});
 e.db.exec('CREATE TABLE freedom_event_archive(sequence INTEGER PRIMARY KEY, actor TEXT, source TEXT, body TEXT)');
 for(const v of [old,paid,coldLine,hot,other]){
  e.db.prepare('INSERT INTO freedom_event_archive VALUES(?,?,?,?)').run(v.sequence,v.actor,v.source,JSON.stringify(v));
 }
 s.worldEventRelay={...s.worldEventRelay,archivedThrough:coldLine.sequence,events:[hot]};
 snapshot(e,s);
 const resp=await get(e,a);
 assert.equal(resp.status,200);
 const data=await resp.json();
 assert.deepEqual(data.appointmentHistory,[{name:'旧邻居',at:90,status:'kept'},{name:'旧邻居',at:50,status:'cancelled'}]);
 assert.equal(data.employmentHistory[0].amountMinor,66);
 assert.equal(data.lineageHistory[0].generation,2);
});

test('same session without a world returns empty known history without creating anything',async()=>{
 const e=setup(),a=await guest(e.db);
 const resp=await get(e,a);
 assert.equal(resp.status,200);
 assert.deepEqual(await resp.json(),{coverage:'recorded-only',appointmentHistory:[],employmentHistory:[],lineageHistory:[]});
 assert.equal(e.db.prepare('SELECT COUNT(*) n FROM society_world').get().n,0);
});
