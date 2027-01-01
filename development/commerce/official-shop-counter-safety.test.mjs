import test from 'node:test';
import assert from 'node:assert/strict';
import {shopCounter} from '../../site/city2d-enterprise.js';
import {byDoor} from '../../site/city2d-development.js';
import {enterprise,enterpriseView,processDeliveries} from '../society/enterprise.mjs';

const parcel=byDoor.values().next().value;
assert.ok(parcel,'existing original national development catalogue');
const door=parcel.id,owner='isolated-counter-owner',p={energy:40},spot={room:door+':1',x:420,y:250};
const check=(ok,reason)=>assert.ok(ok,reason);
function state(){
 const s={now:1000,development:{[door]:{phase:'open',kind:1}}};
 assert.equal(enterprise(s,owner,p,{id:door,op:'register'},spot,check)[0],-120);
 return s;
}
function view(s){return {me:{cid:'fixture',history:['已确认']},account:{deposit:80},enterprises:enterpriseView(s,owner)}}
function panel(data,dispatch){
 const calls=[],actions={children:[],replaceChildren(...xs){this.children=xs},append(x){this.children.push(x)},contains(x){return this.children.includes(x)}};
 const modal={open:true},title={},body={};
 const ui={id:door,kind:1,modal,actions,title,body,button:(label,click)=>({label,click,disabled:false}),
 society:{tradeSnapshot:()=>data,compete:async a=>{calls.push(a);return dispatch(a)}}};
 function render(){shopCounter(ui)}
 function choose(re){const b=actions.children.find(x=>re.test(x.label));assert.ok(b,String(re));return b}
 render();return {modal,actions,title,body,calls,render,choose,setData:d=>data=d};
}
test('actual original price owner accepts the clamped boundary proposals, never 0 or 201',async()=>{
 for(const [price,label,target] of [[2,/提案降价至 1 元/,1],[199,/提案提价至 200 元/,200]]){
  const s=state();
  enterprise(s,owner,p,{id:door,op:'proposePrice',price},spot,check);
  enterprise(s,owner,p,{id:door,op:'approvePrice'},spot,check);
  const q=panel(view(s),a=>{const [delta]=enterprise(s,owner,p,a,spot,check);assert.equal(delta,0);return view(s)});
  const b=q.choose(label);await b.click();
  assert.equal(q.calls.length,1);assert.equal(q.calls[0].price,target);
  assert.equal(s.enterprises[door].pendingPrice.price,target);
 }
});
test('repeat and stale controls do not dispatch new commands while an actual original operation is pending',async()=>{
 const s=state();let settle;
 const q=panel(view(s),a=>new Promise(resolve=>{settle=()=>{
  const [delta]=enterprise(s,owner,p,a,spot,check);assert.equal(delta,0);
  resolve(view(s));
 }}));
 const b=q.choose(/开始营业/);
 const first=b.click();await b.click();assert.equal(q.calls.length,1);
 q.modal.open=false;q.modal.open=true;q.render();
 assert.equal(q.actions.children.some(x=>x.label==='开始营业'),false);
 await q.choose(/刷新账目/).click();assert.equal(q.calls.length,1);
 settle();await first;
 assert.equal(s.enterprises[door].open,true);
 q.setData(view(s));q.render();
 await b.click();assert.equal(q.calls.length,1);
 assert.ok(q.choose(/暂停营业/));
});
test('a failed or lost result requires fresh read; never auto repeats the committed actual owner operation',async()=>{
 const s=state();let failRead=true;
 const q=panel(view(s),a=>{
  if(!a){if(failRead)throw Error('isolated network read failure');return view(s)}
  const [delta]=enterprise(s,owner,p,a,spot,check);assert.equal(delta,0);throw Error('isolated response loss after commit');
 });
 const b=q.choose(/开始营业/);await b.click();
 assert.equal(s.enterprises[door].open,true);
 assert.equal(q.calls.length,1);assert.match(q.body.textContent,/操作结果未确认/);
 assert.equal(q.actions.children.some(x=>x.label==='开始营业'||x.label==='暂停营业'),false);
 await b.click();assert.equal(q.calls.length,1);
 q.modal.open=false;q.modal.open=true;q.render();
 assert.equal(q.actions.children.some(x=>x.label==='开始营业'),false);
 await q.choose(/刷新账目/).click();
 assert.equal(q.calls.length,2);assert.equal(q.calls[1],undefined);
 assert.ok(q.choose(/刷新账目/));assert.equal(q.actions.children.some(x=>x.label==='开始营业'),false);
 failRead=false;await q.choose(/刷新账目/).click();
 assert.equal(q.calls.length,3);assert.equal(q.calls[2],undefined);
 assert.ok(q.choose(/暂停营业/));assert.equal(s.enterprises[door].open,true);
 assert.equal(s.enterprises[door].journal.filter(x=>x==='已开门营业').length,1);
});
test('an unconfirmed operation reply or a pre-dispatch rejection stays refresh-only, without invented result',async()=>{
 const s=state();let denied=true;
 const q=panel(view(s),a=>{if(a&&denied)return {error:'位置尚未确认'};if(!a)return view(s);assert.fail('must not dispatch a second write')});
 const b=q.choose(/开始营业/);await b.click();assert.match(q.body.textContent,/位置尚未确认.*操作结果未确认/);
 assert.equal(s.enterprises[door].open,false);assert.equal(q.calls.length,1);
 await b.click();assert.equal(q.calls.length,1);
 denied=false;await q.choose(/刷新账目/).click();
 assert.ok(q.choose(/开始营业/));assert.deepEqual(q.calls.map(x=>x?.op??null),['open',null]);
});

test('a real stocked meal purchase lost after commit debits the original quoted price only once and refreshes stock',async()=>{
 const s=state(),buyer={energy:40};let deposited=80;
 s.firms=[];s.treasury=0;
 s.firms[parcel.city*12+6]={city:parcel.city,sector:6,open:true,stock:8,cash:0,name:'local fixture supplier'};
 s.firms[parcel.city*12+8]={city:parcel.city,sector:8,open:true,cash:0,name:'local fixture carrier'};
 assert.equal(enterprise(s,owner,p,{id:door,op:'order'},spot,check)[0],0);
 const received=s.enterprises[door].delivery.due;
 assert.equal(processDeliveries(s,received),true);
 assert.equal(s.enterprises[door].stock,6);
 enterprise(s,owner,p,{id:door,op:'open'},spot,check);
 const fresh=()=>({...view(s),account:{deposit:deposited},enterprises:enterpriseView(s,'isolated-counter-buyer')});
 const q=panel(fresh(),a=>{
  if(!a)return fresh();
  const [delta]=enterprise(s,'isolated-counter-buyer',buyer,a,spot,check);
  deposited+=delta;
  throw Error('isolated committed purchase response lost');
 });
 const buy=q.choose(/购买简餐 · 18 元/);
 await buy.click();await buy.click();
 assert.equal(q.calls.length,1);
 assert.equal(deposited,62);assert.equal(s.enterprises[door].stock,5);
 assert.equal(s.enterprises[door].sales,1);assert.equal(buyer.energy,52);
 assert.equal(q.actions.children.some(x=>/购买简餐/.test(x.label)),false);
 await q.choose(/刷新账目/).click();
 assert.equal(q.calls.length,2);assert.equal(q.calls[1],undefined);
 assert.match(q.body.textContent,/个人存款 62 元/);assert.match(q.body.textContent,/库存 5 份/);
 assert.equal(deposited,62);assert.equal(s.enterprises[door].sales,1);
});
