import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {wards,apartment} from '../site/city2d-atlas.js';
import {cityNames} from '../site/city2d-cities.js';

const src=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const start=src.indexOf('   if(data.homeMarket&&(data.preview||world63OwnerPlay)){');
const end=src.indexOf('else if(world63OwnerPlay?homeTiming',start);
function scene(deposit=10000,extra=[]){
 const calls=[];
 const node=(tag,text='')=>({tag,text,items:[],setAttribute(){},value:'',
  append(n){this.items=this.items.filter(x=>x!==n);this.items.push(n)},
  replaceChildren(){this.items=[];this.value=''}
 });
 const root=node('div');
 const el=(parent,tag,text='')=>{
  const v=node(tag,text);parent.append(v);
  if(tag==='option'&&parent.items.length===1)Object.defineProperty(v,'value',{set:x=>{parent.value=String(x)}});
  return v
 };
 const all=parent=>[parent,...parent.items.flatMap(all)];
 const find=label=>all(root).find(n=>n.text===label);
 const context={data:{preview:true,account:{deposit},homeMarket:{revision:3,quotes:[[0,60,7200],[30,55,6600],...extra]}},
  city:0,me:{},cityNames,wards,apartment,el,card:t=>el(root,'article',t),
  button:(p,t,fn,disabled=false)=>Object.assign(el(p,'button',t),{onclick:fn,disabled}),
  sync:async a=>{calls.push(a)}
 };
 runInNewContext(src.slice(start,end),context);
 return {find,calls,order:all(root).filter(x=>x.tag==='select')[1],select:all(root).filter(x=>x.tag==='select')[0]}
}
test('switch city clears confirmation and a fresh offer submits exactly the selected terms',()=>{
 const {find,calls,select}=scene();
 find('租七天 60 元').onclick();
 assert.ok(find('确认租住七天'));assert.equal(calls.length,0);
 select.value='1';select.onchange();
 assert.equal(find('确认租住七天'),undefined);
 find('购买 6600 元').onclick();find('确认购入').onclick();
 assert.equal(JSON.stringify(calls),JSON.stringify([{type:'homeMarket',op:'buy',unit:30,price:6600,revision:3}]))
});
test('preview underfunding blocks confirmation and cancel clears it',()=>{
 const {find,calls}=scene(10);find('租七天 60 元').onclick();
 assert.equal(find('确认租住七天').disabled,true);
 find('取消').onclick();assert.equal(find('确认租住七天'),undefined);
 assert.equal(calls.length,0)
});
test('compare rent, balance and repurchase spread before any debit',()=>{
 const {find,calls,order}=scene(10000,[[1,54,6480]]);
 find('购买 7200 元').onclick();
 assert.ok(find('试玩存款 10000 元 · 交易后剩余 2800 元'));
 assert.ok(find('按当前规则可售回 6480 元，买卖差额 720 元。'));
 order.value='rent';order.onchange();
 assert.equal(find('确认购入'),undefined);
 find('租七天 54 元').onclick();
 assert.ok(find('试玩存款 10000 元 · 交易后剩余 9946 元'));
 assert.ok(find('预付七天租金，到期不自动续费。'));
 assert.equal(calls.length,0);
 find('确认租住七天').onclick();
 assert.equal(calls[0].unit,1);assert.equal(calls[0].price,54)
});
test('unknown balance and empty cities cannot submit offers',()=>{
 const {find,calls,select}=scene(NaN);
 find('购买 7200 元').onclick();assert.equal(find('确认购入').disabled,true);
 select.value='2';select.onchange();
 assert.ok(find('本市暂无空房'));assert.equal(find('确认购入'),undefined);
 assert.equal(calls.length,0)
});
