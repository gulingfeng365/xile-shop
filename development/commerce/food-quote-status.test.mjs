import test from 'node:test';
import assert from 'node:assert/strict';
import {shopCounter,shopDoorNotice} from '../../site/city2d-enterprise.js';
import {address} from '../../site/city2d-jobs.js';
test('known physical retail door retains inventory and only valid price',()=>{
 const id=address(0,6).id,lot={plotId:id,use:'retail',sector:6,city:0,name:'店'};
 const firms=[];firms[6]={city:0,sector:6,open:true,stock:4,price:0};
 assert.equal(shopDoorNotice(lot,id,firms)?.price,null);
 assert.equal(shopDoorNotice(lot,id,firms)?.stock,4);
 firms[6].price=18;assert.equal(shopDoorNotice(lot,id,firms)?.price,18);
});
function mount(price,{kind=1,open=true,stock=4,newPrice=18}={}){
 const id='existing-fixture-shop',shop={number:'店铺',mine:false,open,stock,price};
 const packet={account:{deposit:80},enterprises:{[id]:shop}};
 const actions={children:[],append(x){this.children.push(x)},replaceChildren(){this.children=[]},contains(x){return this.children.includes(x)}};
 const title={},body={},calls=[];
 const society={tradeSnapshot:()=>packet,async compete(command){calls.push(command);return {...packet,enterprises:{[id]:{...shop,price:newPrice}},me:{history:['回执']}}}};
 shopCounter({id,kind,society,button:(label,press)=>({label,press}),title,body,actions,modal:{open:true}});
 return {id,body,calls,find:q=>actions.children.find(x=>q.test(x.label))};
}
test('invalid food prices do not create malformed purchase requests',()=>{
 for(const price of [undefined,null,'18',0,-1,1.5,Infinity,201]){
  const q=mount(price);assert.match(q.body.textContent,/现行报价待核实/);assert.equal(q.find(/^购买/),undefined);assert.deepEqual(q.calls,[]);
 }
});
test('valid food price uses existing exact quote and original transaction path once',async()=>{
 for(const price of [1,18,200]){
  const q=mount(price);assert.ok(q.find(/^购买/));await q.find(/^购买/).press();
  assert.deepEqual(q.calls,[{type:'enterprise',id:q.id,op:'buy',price}]);
 }
});
test('refresh recovers an authoritative quote without inventing one',async()=>{
 const q=mount(null,{newPrice:26});assert.equal(q.find(/^购买/),undefined);
 await q.find(/^刷新账目/).press();assert.deepEqual(q.calls,[undefined]);assert.match(q.find(/^购买/).label,/26/);
 await q.find(/^购买/).press();assert.deepEqual(q.calls,[undefined,{type:'enterprise',id:q.id,op:'buy',price:26}]);
});
test('closed, empty and non-food counters keep prior behavior',()=>{
 assert.equal(mount(18,{open:false}).find(/^购买/),undefined);
 assert.equal(mount(18,{stock:0}).find(/^购买/),undefined);
 const clinic=mount(36,{kind:2});assert.ok(clinic.find(/^预约康复/));
});
