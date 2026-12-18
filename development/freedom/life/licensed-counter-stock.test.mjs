import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

function counter(id,initial,compete){
 const actions={children:[],replaceChildren(){this.children=[]},contains(b){return this.children.includes(b)},
  append(b){this.children.push(b)}};
 const title={},body={},modal={open:true};
 const button=(label,click)=>({label,click});
 shopCounter({id,kind:1,society:{tradeSnapshot:()=>initial,compete},button,title,body,actions,modal});
 const get=text=>actions.children.find(b=>b.label.startsWith(text));
 return {body,modal,get};
}

(national?test:test.skip)('regular licensed meal: stale last-unit rejection shows authoritative sold-out, and restock restores the same offer',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1', {id,i,j}=districtSites[0],price=licences[1].price;
 let now=0,sequence=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,viewer,...buyers]=await Promise.all(Array.from({length:8},()=>guest(env.db)));
 async function call(who,body,route=''){
  const response=await worker.fetch(new Request(origin+'/api/world/society'+route,{
   ...(body?{method:'POST',body:JSON.stringify({...body,request:'licensed-stock-'+ ++sequence})}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:response.status,data:await response.json()};
 }
 async function ok(...args){
  const v=await call(...args);assert.equal(v.status,200,JSON.stringify(v.data));return v.data;
 }
 const place=(who,room,x,y)=>ok(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const tx=(who,op,...args)=>ok(who,{type:'enterprise',id,op,...Object.assign({},...args)});
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await ok(owner,{type:'develop',id,kind:1});
 now+=1800000;await desk(owner);await tx(owner,'register');
 const pending=await tx(owner,'order');
 now=pending.enterprises[id].delivery.due;
 assert.equal((await ok(owner)).enterprises[id].stock,6);
 await desk(owner);await tx(owner,'open');
 for(const p of buyers.slice(0,-1)){await desk(p);await tx(p,'buy',{price});}
 await desk(viewer);
 const old=await ok(viewer);assert.equal(old.enterprises[id].stock,1);assert.equal(old.enterprises[id].delivery,undefined);
 let log=[];
 const menu=counter(id,old,async cmd=>{
  const v=await call(viewer,cmd);
  log.push({cmd,status:v.status});
  return v.data
 });
 assert.match(menu.body.textContent,/库存 1 份/);
 const originalLabel=menu.get('购买简餐').label, last=buyers.at(-1);
 await desk(last);await tx(last,'buy',{price});
 await menu.get('购买简餐').click();
 assert.deepEqual(log,[{cmd:{type:'enterprise',id,op:'buy',price},status:409},{cmd:undefined,status:200}]);
 assert.match(menu.body.textContent,/暂时售罄/);assert.equal(menu.get('购买简餐'),undefined);
 assert.equal((await ok(viewer)).account.deposit,old.account.deposit);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(viewer.id).n,0);
 assert.equal(menu.get('进货'),undefined,'another actor never gets the owner-only restock action');
 // Keep the original published repurchase price; buying stock is still the
 // owner's existing fixture operation, never part of customer refresh.
 await desk(owner);const refill=await tx(owner,'order');
 assert.ok(refill.enterprises[id].delivery.due>now);
 await menu.get('刷新账目').click();assert.match(menu.body.textContent,/暂时售罄/);
 now=refill.enterprises[id].delivery.due;
 await menu.get('刷新账目').click();
 assert.match(menu.body.textContent,/库存 6 份/);assert.doesNotMatch(menu.body.textContent,/暂时售罄|券/);
 assert.equal(menu.get('购买简餐').label,originalLabel);
 assert.deepEqual(log.slice(2),[{cmd:undefined,status:200},{cmd:undefined,status:200}]);
});

test('failed stock read never reports sold-out or re-enables the stale offer until a successful read',async()=>{
 const id='known-fixture-counter';
 const listing={me:{history:[]},enterprises:{[id]:{open:true,stock:1,price:18}}};
 let reads=0,writes=0;
 const menu=counter(id,listing,async cmd=>{
  if(cmd){writes++;return {error:'库存或报价已变化'}}
  return ++reads===3?listing:{error:'暂未同步'}
 });
 await menu.get('购买简餐').click();
 assert.match(menu.body.textContent,/库存和报价待刷新/);assert.doesNotMatch(menu.body.textContent,/售罄|库存 1/);
 assert.equal(menu.get('购买简餐'),undefined);
 await menu.get('刷新账目').click();assert.equal(menu.get('购买简餐'),undefined);
 await menu.get('刷新账目').click();assert.ok(menu.get('购买简餐'));
 assert.equal(writes,1);assert.equal(reads,3);
});
