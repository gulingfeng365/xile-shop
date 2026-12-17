import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {fleet,quoteCar} from '../../site/city2d-fleet.js';
import {registeredParkedLocations} from '../../site/city2d-depot-title.js';
const origin='https://example.invalid',path='/api/world/world63/society';
test('official title is stable across sessions; anonymous presence and local parking do not create a shared parked car',async t=>{
 const env=sandbox(),clock={worldMs:1802480205842,paused:true,rate:0,revision:1};
 const a=await guest(env.db,100000),b=await guest(env.db,100000);t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:a.id});
 for(const who of [a,b])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(who.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,clock)).ok,true);
 Object.assign(clock,{paused:false,rate:50,revision:2});
 const app=world63OwnerEntry([]);
 const client=token=>async(suffix='',body)=>app.fetch(new Request(origin+path+suffix,{
  method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token,Origin:origin,'Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const callA=client(a.token),callB=client(b.token);
 async function json(call,suffix='',body){const r=await call(suffix,body);assert.equal(r.status,200,await r.clone().text());return r.json()}
 const model=fleet.findIndex(o=>o[4]==='sedan'),fee=quoteCar(model).daily;
 const commands=[{type:'rentCar',city:0,model,price:fee,request:'two-tab-parking-a'},{type:'rentCar',city:0,model,price:fee,request:'two-tab-parking-b'}];
 const first=await json(callA,'',commands[0]),second=await json(callB,'',commands[1]);
 const [plateA,plateB]=[first.me.caravan.plate,second.me.caravan.plate];
 assert.notEqual(plateA,plateB);
 const x=7895433,y=8349728,spot={room:'street',x,y};
 const seen=await json(callA,'/presence',{...spot,vehicle:true,style:'sedan',plate:plateB,parked:true});
 const near=await json(callB,'/presence',{...spot,x:x+10});
 const peer=near.nearby.find(p=>p.alias===seen.alias);assert.ok(peer);
 assert.equal(peer.vehicle,1);assert.equal(peer.x,x);assert.equal(peer.y,y);
 assert.ok(!Object.hasOwn(peer,'plate')&&!Object.hasOwn(peer,'parked'));
 const mark=registeredParkedLocations(),reload=registeredParkedLocations(),scope='a'.repeat(64),key='title-a';
 mark.put(scope,key,{x,y,heading:0});assert.ok(mark.get(scope,key));assert.equal(reload.get(scope,key),null);
 await json(callA,'/presence',{...spot,x:x+20});
 const afterward=await json(callB,'/presence',{...spot,x:x+10});
 assert.equal(afterward.nearby.find(p=>p.alias===seen.alias)?.vehicle,0);
 for(const [call,expected] of [[client(a.token),plateA],[client(b.token),plateB]]){
  const snapshot=await json(call);
  assert.equal(snapshot.me.caravan.plate,expected);
  assert.equal(snapshot.account.deposit,100000-fee);
  assert.ok(!Object.hasOwn(snapshot.me.caravan,'parked')&&!Object.hasOwn(snapshot.me.caravan,'x'));
 }
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta !=0').get().n,2);
});
