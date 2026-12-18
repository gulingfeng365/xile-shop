import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

(national?test:test.skip)('the licensed owner card shows the original collected sale, not capital, a working balance, or profit',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1',{id,i,j}=districtSites[0],price=licences[1].price;
 let now=0,seq=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,buyer,frozen]=await Promise.all([guest(env.db),guest(env.db),guest(env.db)]);
 async function call(actor,body,suffix=''){
  const result=await worker.fetch(new Request(origin+'/api/world/society'+suffix,{
   ...(body?{method:'POST',body:JSON.stringify({request:'visible-retail-'+ ++seq,...body})}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);
  return {status:result.status,data:await result.json()};
 }
 async function ok(...args){const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.data));return r.data}
 const place=(who,room,x,y)=>ok(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const act=(op,more)=>({type:'enterprise',id,op,...more});
 const tx=(who,op,values)=>ok(who,act(op,values));
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n;
 const bank=who=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(who.id).deposit;
 async function currentCard(who){
  const actions={children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)},
   contains(b){return this.children.includes(b)}};
  const title={},body={},modal={open:true};
  await shopCounter({id,kind:1,society:{compete:op=>{assert.equal(op,undefined,'read only');return ok(who)}},
   title,body,actions,modal,button:(label,click)=>({label,click})});
  return body.textContent;
 }
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await ok(owner,{type:'develop',id,kind:1});now=1800000;
 await desk(owner);await tx(owner,'register');
 assert.match(await currentCard(owner),/暂无可核对的到店实收/);
 ++now;const placed=await tx(owner,'order');now=placed.enterprises[id].delivery.due;
 assert.equal((await ok(owner)).enterprises[id].stock,6);
 await desk(owner);await tx(owner,'deposit');await tx(owner,'open');
 const prior=await ok(owner),opening=prior.enterprises[id],buyerBalance=bank(buyer);
 assert.equal(opening.latestRetailCredit,undefined);
 // Insufficient/frozen buyer fails at the same original ledger commit: no
 // successful receipt, new sale amount, shop/cash movement or stock change.
 await desk(frozen);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(frozen.id);
 const failed=await call(frozen,act('buy',{price}));
 assert.equal(failed.status,409);
 assert.deepEqual((await ok(owner)).enterprises[id],opening);
 await desk(buyer);
 const paid={price,request:'customer-verified-sale-1'};
 const publicReceipt=await tx(buyer,'buy',paid);
 assert.equal(publicReceipt.enterprises[id].latestRetailCredit,undefined);
 const own=await ok(owner),proof=own.enterprises[id].latestRetailCredit;
 const tax=own.treasury-prior.treasury,received=own.enterprises[id].cash-opening.cash;
 assert.deepEqual(proof,{sale:opening.sales+1,worldMs:now,gross:buyerBalance-bank(buyer),tax,netReceived:received});
 assert.equal(received,17);assert.equal(tax,1);assert.equal(received+tax,18);
 assert.equal((await tx(buyer,'buy',paid)).replay,true);
 assert.equal(bank(buyer),buyerBalance-price);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?').get(buyer.id,paid.request).n,1);
 await desk(owner);await tx(owner,'deposit');await tx(owner,'price',{price:20});
 assert.deepEqual((await ok(owner)).enterprises[id].latestRetailCredit,proof);
 assert.equal((await call(owner,act('refund',{price:18}))).status,409);
 assert.deepEqual((await ok(owner)).enterprises[id].latestRetailCredit,proof);
 const before=changes(),line=await currentCard(owner);
 assert.match(line,/收款 18 联邦币 · 本单税费 1 联邦币 · 入企业账 17 联邦币。未扣进货及工资，不是利润。/);
 assert.doesNotMatch(line,/收款 20 联邦币/);
 assert.doesNotMatch(await currentCard(buyer),/最近一笔已入账到店销售|入企业账/);
 assert.equal(changes(),before);
 // Keep exactly the legal registration in place but swap its current
 // operator in the detached fixture. The original operator/receipt cannot
 // appear in the new operator's projection or UI.
 env.db.prepare('UPDATE society_world SET body=json_set(body,?,?) WHERE singleton=1')
  .run('$.enterprises."'+id+'".owner',buyer.id);
 assert.equal((await ok(owner)).enterprises[id].latestRetailCredit,undefined);
 assert.equal((await ok(buyer)).enterprises[id].latestRetailCredit,undefined);
 assert.match(await currentCard(buyer),/暂无可核对的到店实收/);
});
