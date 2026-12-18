import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Exercise production enterprise() itself with an isolated store and fake
// geography, without initializing an account, HTTP server or production DB.
const code=readFileSync(new URL('./enterprise.mjs',import.meta.url),'utf8');
const entry=code.slice(code.indexOf('function entry('),code.indexOf('function sale('));
const fn=code.slice(code.indexOf('export function enterprise(s,'));
assert.ok(fn.startsWith('export function enterprise(s,'));
const door='test-door';
const orderCost=Number(readFileSync(new URL('../../site/city2d-enterprise.js',import.meta.url),'utf8').match(/export const orderCost=(\d+)/)?.[1]);
assert.ok(orderCost>0);
const enterprise=new Function('byDoor','licences','mapCities','orderCost','address','originY','travelKm',
 entry+fn.replace('export function','function')+'\nreturn enterprise;')(
 new Map([[door,{city:0}]]),[{input:9,office:'housing'}],[{id:'test-city'}],orderCost,()=>({i:0,j:0}),()=>0,()=>1.25);
const fixture=()=>{
 const supplier={city:0,sector:9,name:'supplier',stock:5,cash:200,open:true};
 const carrier={city:0,sector:8,name:'carrier',stock:0,cash:300,open:true};
 const shop={owner:'operator',cash:100,stock:2,journal:[]};
 const s={now:0,development:{[door]:{phase:'open',kind:0}},enterprises:{[door]:shop},firms:Array(12).fill({})};
 s.firms[8]=carrier;s.firms[9]=supplier;
 const post=()=>enterprise(s,'operator',{}, {id:door,op:'order'},{room:door+':1',x:420,y:250},
  (condition,msg)=>{if(!condition)throw Error(msg)});
 const view=()=>JSON.parse(JSON.stringify({shop,supplier,carrier}));
 return {shop,supplier,carrier,post,view};
};
test('restocking preserves three-party cash and cannot double-post while in transit',()=>{
 const t=fixture();assert.equal(t.post()[0],0);
 const after=t.view();
 assert.deepEqual([after.shop.cash-100,after.supplier.cash-200,after.carrier.cash-300],[-48,36,12]);
 assert.equal(after.shop.cash+after.supplier.cash+after.carrier.cash,600);
 assert.equal(after.shop.stock,2);assert.equal(after.supplier.stock,3);
 assert.throws(t.post,/在途订单/);assert.deepEqual(t.view(),after);
});
test('closed carrier prevents all three mutations',()=>{
 const t=fixture();t.carrier.open=false;const before=t.view();
 assert.throws(t.post,/承运站暂停营业/);assert.deepEqual(t.view(),before);
});
