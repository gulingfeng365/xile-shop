import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences} from '../../../site/city2d-enterprise.js';
import {createIsolatedPriceFeedback} from '../../../tools/enterprise-price-feedback-fixture.mjs';

(national?test:test.skip)('one isolated price dispute joins an actual raised quote and an uncharged old quote failure',async t=>{
 const env=sandbox(':memory:');
 t.after(()=>env.db.close());
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,first,second]=await Promise.all([guest(env.db),guest(env.db),guest(env.db)]);
 const origin='http://127.0.0.1', {id,i,j}=districtSites[0], price=licences[1].price;
 async function send(who,body,path=''){
  const res=await worker.fetch(new Request(origin+'/api/world/society'+path,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:res.status,body:await res.json()};
 }
 const place=(who,room,x,y)=>send(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const cmd=(who,op,request,more={})=>send(who,{type:'enterprise',id,op,request,...more});
 const receipt=(who,request)=>env.db.prepare('SELECT request_id,command,delta,version FROM society_receipts WHERE actor=? AND request_id=?').get(who.id,request);
 const head=()=>env.db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version;
 assert.equal((await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520)).status,200);
 assert.equal((await send(owner,{type:'develop',id,kind:1,request:'feedback-develop'})).status,200);
 now+=1800000;
 await desk(owner);
 assert.equal((await cmd(owner,'register','feedback-register')).status,200);
 const ordered=await cmd(owner,'order','feedback-order');
 now=ordered.body.enterprises[id].delivery.due;
 await desk(owner);
 assert.equal((await cmd(owner,'open','feedback-open')).status,200);
 const quoted=(await send(second)).body.enterprises[id];
 const before={site:id,licence:quoted.number,price:quoted.price,version:head()};
 assert.equal(before.price,price);assert.ok(quoted.stock>1);
 await desk(first);
 assert.equal((await cmd(first,'buy','same-cohort-old-sale',{price})).status,200);
 assert.equal(receipt(first,'same-cohort-old-sale').delta,-price);

 const changed=await cmd(owner,'price','feedback-price-plus-2',{price:price+2});
 assert.equal(changed.status,200);
 const row=receipt(owner,'feedback-price-plus-2'),command=JSON.parse(row.command);
 assert.deepEqual([command.type,command.op,command.id,command.price],['enterprise','price',id,price+2]);
 const proof={id:row.request_id,kind:command.op,site:command.id,price:command.price,delta:row.delta,version:row.version};
 const current=(await send(second)).body, paired=current.enterprises[id];
 const after={site:id,licence:paired.number,price:paired.price,open:paired.open,stock:paired.stock,version:head()};
 assert.equal(after.price,price+2);assert.ok(after.stock>0);
 await desk(second);
 const rejected=await cmd(second,'buy','same-cohort-old-attempt',{price});
 assert.equal(rejected.status,409);
 assert.equal(receipt(second,'same-cohort-old-attempt'),undefined);
 const attempt={site:id,cohort:'isolated-store-pair',price,status:rejected.status,reason:rejected.body.error,hasReceipt:false};

 const monitor=createIsolatedPriceFeedback();
 for(const broken of [
  {receipt:null,before,after,attempt},
  {receipt:proof,before,after:{...after,stock:0},attempt},
  {receipt:proof,before,after,attempt:{...attempt,site:'different-site'}},
  {receipt:proof,before,after,attempt:{...attempt,reason:'余额不足'}}
 ])assert.equal(monitor.observe(broken).ok,false);
 assert.deepEqual(monitor.snapshot(),[]);
 const one=monitor.observe({receipt:proof,before,after,attempt});
 assert.equal(one.ok,true);assert.equal(one.replay,false);
 assert.deepEqual(one.event,{kind:'isolated.quote-dispute',site:id,priceVersion:row.version,
  oldPrice:18,newPrice:20,message:'报价已变，请核对。'});
 assert.doesNotMatch(JSON.stringify(one.event),new RegExp(second.id));
 const retry=await cmd(second,'buy','same-cohort-old-retry',{price});
 assert.equal(retry.status,409);
 assert.equal(receipt(second,'same-cohort-old-retry'),undefined);
 assert.deepEqual(monitor.observe({receipt:proof,before,after,attempt:{...attempt,status:retry.status,reason:retry.body.error}}),
  {ok:true,replay:true,event:one.event});
 assert.deepEqual(monitor.snapshot(),[one.event]);
 assert.equal((await send(second)).body.account.deposit,current.account.deposit);
 assert.equal((await send(owner)).body.enterprises[id].cash,changed.body.enterprises[id].cash);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta!=0').get(second.id).n,0);
});
