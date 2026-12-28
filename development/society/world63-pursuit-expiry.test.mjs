import assert from 'node:assert/strict';
import {test} from 'node:test';
import {national} from '../../site/city2d-grid.js';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create,act} from './model.mjs';
import {streetStops} from '../../site/city2d-geometry.js';
import {seconds} from '../../site/city2d-armory.js';
const start=1700000000000;
test('a delayed pursuit heartbeat acknowledges a case expired in that same advance',{skip:!national},async context=>{
 const app=world63OwnerEntry({});
 const {db,XILE_DB}=sandbox();
 context.after(()=>db.close());
 const player=await guest(db,100);
 const clock={worldMs:start,paused:false,rate:50};
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)},WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 const state=create(start);
 act(state,player.id,{type:'shop',firm:6,price:18});
 const [x,y]=streetStops.home;
 const point={room:'street',x,y};
 act(state,player.id,{type:'armory',op:'streetCrime',kind:'robbery'},null,point);
 Object.assign(state.people[player.id],{cid:'test-rescue',generation:2,health:1,vitals:{natural:0},
  combatKnockdown:{at:start,until:start+10*seconds,reason:'emergency-rescue'}});
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 db.prepare("INSERT INTO society_entities VALUES('people',?,7,?)").run(player.id,JSON.stringify(state.people[player.id]));
 const base='https://localhost',api='/api/world/world63/society';
 async function req(path,body,expected=200){
  const headers={Origin:base,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+player.token};
  const res=await app.fetch(new Request(base+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),env);
  const data=await res.json();assert.equal(res.status,expected,data.error);return data;
 }

 const first=await req(api);
 assert.equal(first.me.armory.case.stage,'dispatch');
 assert.equal(first.me.health,1);
 const sync={type:'armory',op:'police',request:crypto.randomUUID()};
 clock.worldMs=start+36*seconds;
 await req(api,sync,409); // missing presence cannot acknowledge
 await req(api+'/presence',point);
 await req(api,{...sync,op:'surrender'},409);
 assert.equal((await req(api)).worldVersion,first.worldVersion);
 const ack=await req(api,sync);
 assert.equal(ack.me.armory.case,undefined);
 assert.equal(ack.me.health,100);
 assert.equal(ack.me.sceneCondition.shield.value,30);
 assert.equal(ack.me.cid,first.me.cid);
 assert.equal(ack.me.generation,first.me.generation);
 assert.equal(ack.me.combatKnockdown,undefined);
 assert.equal(ack.account.deposit,first.account.deposit);
 assert.equal(Boolean(ack.account.frozen),first.account.frozen);
 assert.equal((await req(api,sync)).replay,true);
 await req(api,{...sync,request:crypto.randomUUID()},409); // no case at start
 const final=await req(api);
 assert.equal(final.worldVersion,first.worldVersion+1);
 assert.equal(final.me.armory.case,undefined);
 assert.equal(final.me.health,100);
 assert.deepEqual(final.account,first.account);
 const receipt=db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').get(player.id,sync.request);
 assert.equal(receipt.delta,0);
});
