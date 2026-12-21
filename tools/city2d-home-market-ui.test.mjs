import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {wards,apartment} from '../site/city2d-atlas.js';
import {cityNames} from '../site/city2d-cities.js';

const src=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const start=src.indexOf('   if(data.homeMarket&&data.preview){');
const end=src.indexOf('else if(world63OwnerPlay?homeTiming',start);
function scene(deposit=10000){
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
 const context={data:{preview:true,account:{deposit},homeMarket:{revision:3,quotes:[[0,60,7200],[30,55,6600]]}},
  city:0,me:{},cityNames,wards,apartment,el,card:t=>el(root,'article',t),
  button:(p,t,fn,disabled=false)=>Object.assign(el(p,'button',t),{onclick:fn,disabled}),
  sync:async a=>{calls.push(a)}
 };
 runInNewContext(src.slice(start,end),context);
 return {find,calls,select:all(root).filter(x=>x.tag==='select')[0]}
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
