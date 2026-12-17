import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {create,act,quote} from './model.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {national} from '../../site/city2d-grid.js';

test('public company price is the exact quote used by authenticated checkout without revealing owner',async t=>{
 assert.ok(national,'run CITY_NATIONAL=1');
 const e=sandbox();t.after(()=>e.db.close());
 const [owner,buyer]=await Promise.all([guest(e.db),guest(e.db,1000)]);
 const clock={worldMs:0,rate:50,paused:false,revision:1};
 Object.assign(e,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(clock.worldMs);
 act(state,buyer.id,{type:'shop',firm:6,price:quote(state.firms[6])});
 act(state,owner.id,{type:'found',city:0,sector:6,name:'报价验收商户'});
 const firm=state.firms.length-1;
 state.firms[firm].stock=2; // Stock only: formal endpoint performs the purchase.
 e.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({});
 const site='https://fixture-official.invalid',path='/api/world/world63/society';
 const req=(body,token=buyer.token)=>app.fetch(new Request(site+path,{method:body?'POST':'GET',
  headers:{Origin:site,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',
   ...(token?{Cookie:'__Host-xile_session='+token}:{})}, ...(body?{body:JSON.stringify(body)}:{})}),e);
 const before=await(await req()).json(),listed=before.firms[firm];
 assert.equal(listed.price,quote(state.firms[firm]));
 assert.equal(Object.hasOwn(listed,'owner'),false);
 assert.equal(listed.mine,false);
 assert.equal(before.firms[6].price,quote(state.firms[6]));
 const command={request:'official-company-quote-proof',type:'shop',firm,price:listed.price};
 assert.equal((await req(command,'')).status,401);
 const stale=await req({...command,price:listed.price-9,request:'stale-private-company-quote'});
 assert.equal(stale.status,409);
 assert.match((await stale.json()).error,/报价已变化/);
 assert.equal((await(await req()).json()).account.deposit,1000);
 const reply=await req(command);
 assert.equal(reply.status,200);
 const paid=await reply.json();
 assert.equal(paid.account.deposit,1000-listed.price);
 assert.equal(paid.firms[firm].cash,listed.cash+listed.price);
 assert.equal(paid.firms[firm].stock,listed.stock-1);
 const again=await(await req(command)).json();
 assert.equal(again.account.deposit,paid.account.deposit);
 assert.equal(again.firms[firm].cash,paid.firms[firm].cash);
 const rows=e.db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').all(buyer.id,command.request);
 assert.equal(rows.length,1);
 assert.equal(rows[0].delta,-listed.price);
});
