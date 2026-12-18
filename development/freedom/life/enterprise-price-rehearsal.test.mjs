import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences} from '../../../site/city2d-enterprise.js';
import {createEnterprisePriceRehearsal} from '../../../tools/enterprise-price-rehearsal.mjs';

(national?test:test.skip)('real registered operator proposes a price; only the original counter applies it; old receipts remain unchanged',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,oldBuyer,nextBuyer]=await Promise.all([guest(env.db),guest(env.db),guest(env.db)]);
 const origin='http://127.0.0.1', {id,i,j}=districtSites[0], price=licences[1].price;
 const people={owner,oldBuyer,nextBuyer};
 async function send(who,body,endpoint=''){
  const res=await worker.fetch(new Request(origin+'/api/world/society'+endpoint,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+people[who].token}
  }),env);
  return {status:res.status,body:await res.json()};
 }
 const place=(who,room,x,y)=>send(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const cmd=(who,op,request,fields={})=>send(who,{type:'enterprise',id,op,request,...fields});
 assert.equal((await place('owner','street',i*840+180,streetTop(j)+streetInset(j)+520)).status,200);
 assert.equal((await send('owner',{type:'develop',id,kind:1,request:'prepare-retail'})).status,200);
 now+=1800000;
 assert.equal((await desk('owner')).status,200);
 assert.equal((await cmd('owner','register','register-retail')).status,200);
 const inbound=(await cmd('owner','order','order-retail')).body.enterprises[id].delivery;
 now=inbound.due;
 assert.equal((await desk('owner')).status,200);
 assert.equal((await cmd('owner','open','open-retail')).status,200);
 assert.equal((await desk('oldBuyer')).status,200);
 const before=await cmd('oldBuyer','buy','priced-old-sale',{price});
 assert.equal(before.status,200);assert.equal(before.body.account.deposit,2000-price);
 const sql=env.db.prepare('SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?');
 const oldReceipt=sql.get(oldBuyer.id,'priced-old-sale');
 assert.equal(oldReceipt.delta,-price);
 const get=(actor,door)=>send(actor).then(res=>res.body.enterprises?.[door]);
 const proto=createEnterprisePriceRehearsal(get,(actor,door,request,price)=>send(actor,{type:'enterprise',id:door,op:'price',request,price}));
 assert.equal((await proto.propose('oldBuyer',id,'untrusted-price',price+2)).code,'no-verified-operator');
 assert.equal((await cmd('oldBuyer','price','non-owner-original-price',{price:price+2})).status,409);
 assert.equal((await proto.propose('owner',id,'owner-price',price+2)).phase,'proposed');
 assert.equal((await get('nextBuyer',id)).price,price);
 assert.equal((await proto.review('oldBuyer','owner-price')).code,'no-verified-operator');
 assert.equal((await place('owner','street',i*840+180,streetTop(j)+streetInset(j)+520)).status,200);
 assert.deepEqual(await proto.review('owner','owner-price'),{ok:false,code:'original-gate-rejected',status:409});
 assert.equal((await get('nextBuyer',id)).price,price);
 assert.equal(sql.get(owner.id,'owner-price'),undefined);
 assert.equal((await desk('owner')).status,200);
 assert.deepEqual(await proto.review('owner','owner-price'),{ok:true,phase:'applied',replay:false,price:price+2});
 assert.equal(sql.get(owner.id,'owner-price').delta,0);
 assert.equal((await proto.review('owner','owner-price')).replay,true);
 assert.equal((await get('nextBuyer',id)).price,price+2);
 assert.equal((await desk('nextBuyer')).status,200);
 assert.equal((await cmd('nextBuyer','buy','unaccepted-old-price',{price})).status,409);
 assert.equal(sql.get(nextBuyer.id,'unaccepted-old-price'),undefined);
 const next=await cmd('nextBuyer','buy','priced-new-sale',{price:price+2});
 assert.equal(next.status,200);assert.equal(next.body.account.deposit,2000-price-2);
 assert.equal(sql.get(nextBuyer.id,'priced-new-sale').delta,-price-2);
 const replay=await cmd('oldBuyer','buy','priced-old-sale',{price});
 assert.equal(replay.body.replay,true);assert.equal(replay.body.account.deposit,2000-price);
 assert.deepEqual(sql.get(oldBuyer.id,'priced-old-sale'),oldReceipt);
 await proto.propose('owner',id,'out-of-range-proposal',price+100);
 assert.deepEqual(await proto.review('owner','out-of-range-proposal'),{ok:false,code:'original-gate-rejected',status:409});
 assert.equal((await get('nextBuyer',id)).price,price+2);
 assert.equal(sql.get(owner.id,'out-of-range-proposal'),undefined);
});
