import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {trialEnterpriseQuoteChoice} from '../../../tools/enterprise-quote-choice.mjs';

(national?test:test.skip)('actual retailer reprices, one buyer declines and another confirms the new quote on the same ledger',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1',site=districtSites[0],{id,i,j}=site;
 const [owner,decliner,buyer]=await Promise.all([guest(env.db),guest(env.db),guest(env.db)]);
 let now=0,seq=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 async function send(who,body,path=''){
  const reply=await worker.fetch(new Request(origin+'/api/world/society'+path,{
   ...(body?{method:'POST',body:JSON.stringify({request:'quote-choice-'+ ++seq,...body})}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:reply.status,body:await reply.json()}
 }
 async function ok(...args){const r=await send(...args);assert.equal(r.status,200,JSON.stringify(r.body));return r.body}
 const place=(who,room,x,y)=>ok(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const tx=(who,op,price)=>ok(who,{type:'enterprise',id,op,...(price!=null?{price}:{})});
 const charges=who=>env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=? AND delta<>0').get(who.id).n;
 const bank=who=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(who.id).deposit;
 const calls=[];
 function choice(who){
  return trialEnterpriseQuoteChoice(async cmd=>{calls.push([who===buyer?'buy':'decline',cmd?.op??'GET']);return send(who,cmd)},id)
 }
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await ok(owner,{type:'develop',id,kind:1});now=1800000;
 await desk(owner);await tx(owner,'register');
 now=(await tx(owner,'order')).enterprises[id].delivery.due;
 await desk(owner);await tx(owner,'open');
 await desk(decliner);await desk(buyer);await desk(owner);
 const first=choice(decliner),second=choice(buyer),old=await first.readOffer();
 assert.equal(old.price,18);
 const unauthorized=await send(decliner,{type:'enterprise',id,op:'price',price:20});
 assert.equal(unauthorized.status,409);
 assert.equal((await ok(decliner)).enterprises[id].price,18);
 await tx(owner,'price',20);
 const newOffer=await first.readOffer(), buyOffer=await second.readOffer();
 assert.deepEqual(newOffer,{door:id,licence:old.licence,price:20});
 const previewOff=trialEnterpriseQuoteChoice(async cmd=>{
  assert.equal(cmd,undefined,'a non-trial response can never lead to a write');
  const r=await send(buyer);r.body.preview=false;return r;
 },id);
 assert.equal(await previewOff.readOffer(),null);
 const before=await ok(owner),oldShop=before.enterprises[id],declinerBalance=bank(decliner),buyerBalance=bank(buyer);
 assert.equal(oldShop.stock,6);
 assert.equal((await first.choose(old,'buy')).state,'review-current-offer');
 assert.equal((await first.choose(newOffer,'decline')).state,'declined');
 assert.equal((await first.choose(newOffer,'buy')).state,'no-active-offer');
 assert.equal((await second.choose(newOffer,'buy')).state,'no-active-offer');
 assert.equal(bank(decliner),declinerBalance);
 assert.equal(charges(decliner),0);
 assert.deepEqual((await ok(owner)).enterprises[id],oldShop,'no sales, cash, or stock effects for voluntary decline');
 assert.ok(calls.filter(x=>x[0]==='decline').every(x=>x[1]==='GET'));
 const [confirmed,repeated]=await Promise.all([second.choose(buyOffer,'buy'),second.choose(buyOffer,'buy')]);
 assert.equal(confirmed.state,'bought');assert.equal(repeated.state,'no-active-offer');
 assert.equal(calls.filter(x=>x[1]==='buy').length,1);
 const after=await ok(owner),shop=after.enterprises[id],proof=shop.latestRetailCredit;
 assert.equal(confirmed.request,env.db.prepare('SELECT request_id FROM society_receipts WHERE actor=? AND delta=-20').get(buyer.id).request_id);
 assert.equal(charges(buyer),1);
 assert.equal(bank(buyer),buyerBalance-20);
 assert.equal(shop.stock,oldShop.stock-1);assert.equal(shop.sales,oldShop.sales+1);
 assert.equal(proof.gross,20);assert.equal(proof.tax,after.treasury-before.treasury);
 assert.equal(proof.netReceived,shop.cash-oldShop.cash);assert.equal(proof.gross,proof.netReceived+proof.tax);
 assert.equal(charges(decliner),0);
});
