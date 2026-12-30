import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {shopCounter,licences,licensedServiceAvailability} from '../../site/city2d-enterprise.js';
import {localDay} from '../../site/city2d-leisure.js';
import {byDoor} from '../../site/city2d-development.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {enterprise,processDeliveries} from '../society/enterprise.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {readState,writeState} from '../society/storage.mjs';

const parcel=byDoor.values().next().value,door=parcel.id,spot={room:door+':1',x:420,y:250};
const scope='a'.repeat(64),check=(ok,err)=>assert.ok(ok,err);
const oldPath=process.env.XILE_LICENSED_SERVICE_OLD;
const old=oldPath?(await import(pathToFileURL(oldPath).href)).shopCounter:null;
function panel(initial,kind,send,implementation=shopCounter){
 let data=initial;
 const calls=[],actions={children:[],replaceChildren(...q){this.children=q},append(x){this.children.push(x)},contains(x){return this.children.includes(x)}};
 const modal={open:true},title={},body={},button=(label,click)=>({label,click,disabled:false});
 const ui={id:door,kind,society:{tradeSnapshot:()=>data,compete:async a=>{calls.push(a);const result=await send(a);if(result?.me)data=result;return result}},button,title,body,actions,modal};
 const render=()=>implementation(ui),find=()=>actions.children.find(x=>x.label.startsWith(licences[kind].service));
 render();return {body,calls,actions,find,render,update:q=>data=q};
}
async function ownerFixture(t,kind){
 const env=sandbox();t.after(()=>env.db.close());const buyer=await guest(env.db,100),owner='isolated-licensed-service-owner';
 const s=create(0);s.development={[door]:{phase:'open',kind}};
 const licence=licences[kind],p={energy:40};
 enterprise(s,owner,p,{id:door,op:'register'},spot,check);
 enterprise(s,owner,p,{id:door,op:'order'},spot,check);
 const now=s.enterprises[door].delivery.due;
 assert.equal(processDeliveries(s,now),true);enterprise(s,owner,p,{id:door,op:'open'},spot,check);
 assert.equal(s.enterprises[door].stock,6);
 s.now=now;s.tick=Math.floor(now/shiftMs);
 s.people[buyer.id]={...newBlankPlayer(),cid:'fixture-service-'+kind,generation:1,energy:100,health:100,tuitionDay:localDay(now)};
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 const present=()=>env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(buyer.id,'isolated-buyer',spot.room,spot.x,spot.y,0,Date.now());
 const wrap=q=>({...q,preview:false,visualReturnScope:scope,trafficClock:{worldMs:q.now,paused:false,rate:50},me:{...q.me,cid:'fixture-service-'+kind,generation:1}});
 const read=async()=>wrap(await processWorld(env,buyer.id));
 const send=async (args,request)=>{present();return wrap(await processWorld(env,buyer.id,{...args,request}))};
 const updatePlayer=async fields=>{const {version,state,previous}=await readState(env.XILE_DB);Object.assign(state.people[buyer.id],fields);await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));return read()};
 const deposit=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(buyer.id).deposit;
 const receipts=()=>env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='enterprise' ORDER BY rowid").all(buyer.id).map(x=>x.delta);
 return {read,send,updatePlayer,deposit,receipts};
}
for(const [kind,reason,eligible] of [
 [0,/体力已满/,{energy:40}], [1,/体力已满/,{energy:40}],
 [2,/无需康复/,{health:70}], [3,/已经补习/,{tuitionDay:-1}]]){
 test('original '+licences[kind].service+' refuses known ineligible state and accepts exactly one legal service purchase',async t=>{
  const f=await ownerFixture(t,kind),before=await f.read(),price=licences[kind].price,cmd={type:'enterprise',id:door,op:'buy',price};
  assert.equal(before.enterprises[door].stock,6);assert.equal(before.enterprises[door].sales,undefined,'non-owner sees public stock, not private sales');
  if(old){const bad=panel(before,kind,()=>f.send(cmd,'old-ui-denied'),old);assert.ok(bad.find(),'exact old counter incorrectly offers known-refused service')}
  await assert.rejects(f.send(cmd,'original-owner-denied-'+kind),reason);
  assert.equal(f.deposit(),100);assert.deepEqual(f.receipts(),[]);
  const fresh=panel(before,kind,a=>a?f.send(a,'valid-purchase-'+kind):f.read());
  assert.equal(fresh.find(),undefined);assert.ok(licensedServiceAvailability(before,kind).blocked);assert.ok(licensedServiceAvailability(before,kind).note);assert.match(fresh.body.textContent,/暂|每日/);
  const valid=await f.updatePlayer(eligible);fresh.update(valid);fresh.render();assert.ok(fresh.find());
  const button=fresh.find();await button.click();await button.click();assert.equal(fresh.calls.length,1);
  const after=await f.read();assert.equal(after.enterprises[door].stock,5);assert.equal(f.deposit(),100-price);assert.deepEqual(f.receipts(),[-price]);
  if(kind===0)assert.equal(after.me.energy,64);
  if(kind===1)assert.equal(after.me.energy,52);
  if(kind===2)assert.equal(after.me.health,82);
  if(kind===3)assert.equal(after.me.tuitionDay,localDay(after.now));
 });
}
test('known new own state rechecks a connected old service button without purchase; unknown clock or old own state remains server-reviewed',async t=>{
 const f=await ownerFixture(t,1),valid=await f.updatePlayer({energy:40});
 const q=panel(valid,1,()=>{throw Error('known-refused old control must not dispatch')});const button=q.find();assert.ok(button);
 const blocked=await f.updatePlayer({energy:100});q.update(blocked);await button.click();assert.deepEqual(q.calls,[]);assert.equal(q.find(),undefined);assert.deepEqual(f.receipts(),[]);
 const noEnergy=structuredClone(valid);delete noEnergy.me.energy;assert.equal(licensedServiceAvailability(noEnergy,1).blocked,false);assert.match(licensedServiceAvailability(noEnergy,1).note,/待核实/);
 const day=await ownerFixture(t,3),body=await day.read(),unknown={...body,trafficClock:null};assert.equal(licensedServiceAvailability(unknown,3).blocked,false);
 assert.match(licensedServiceAvailability(unknown,3).note,/待核实/);
 const next={...body,trafficClock:{...body.trafficClock,worldMs:body.trafficClock.worldMs+86400000},calendar:{displayInstantMs:body.now}};
 assert.equal(licensedServiceAvailability(next,3).blocked,false,'display calendar cannot extend today’s original daily limit');
 assert.equal(licensedServiceAvailability({...body,calendar:{displayInstantMs:body.now+86400000}},3).blocked,true,'display calendar cannot create another daily entitlement');
 assert.equal(licensedServiceAvailability({...body,preview:true},3).blocked,false,'old preview owner unchanged');
});
