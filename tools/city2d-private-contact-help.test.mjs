// Exercise the shipped contacts loop. The synthetic friend has never helped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const start=source.indexOf('for(const q of data.contacts){');
const end=source.indexOf('for(const letter of me.letters||[])',start);
assert.ok(start>0&&end>start);
const paint=source.slice(start,source.indexOf('\n',end));
const details='合成帮忙回执只在帮助者的口信里显示';
const base={index:30,firm:6,name:'甲',mentor:'柜员',activity:'在岗',cityName:'喜乐',
 trust:0,day:7,kind:'garden',story:'陪我给花浇水吧。',label:'浇花 · 10 体力',done:true};
function render(q,letters=[]){
 const cards=[],text=[],actions=[];
 const context={data:{contacts:[q]},me:{letters},employer:null,body:{},firms:{6:{name:'街坊小店'}},
  card(...args){cards.push(args);return {}},el(_,tag,t){text.push([tag,t])},action(_,label,op,args){actions.push([label,op,{...args}])},
  profileLine:x=>x,residentProfile:()=>'',residentAgeTime:()=>0};
 runInNewContext(paint,context,{timeout:500});
 return {cards,text,actions}
}
test('an already-acquainted bystander sees completion without the helper receipt or task controls',()=>{
 const q={...base,thanks:details,memory:details};
 const ui=render(q);
 assert.equal(ui.text.find(([tag])=>tag==='blockquote')[1],'今天这件家事已经办妥。');
 assert.equal(JSON.stringify(ui).includes(details),false);
 assert.equal(ui.actions.length,0);
 assert.equal(q.thanks,details)
});
test('contacts do not read legacy private fields, even when provided',()=>{
 const q={...base,get thanks(){throw Error('private receipt accessed')},get memory(){throw Error('personal detail accessed')}};
 assert.equal(render(q).cards.length,1)
});
test('the helper still receives the original personal letter exactly once',()=>{
 const ui=render({...base,thanks:details},[details]);
 assert.deepEqual(ui.text.filter(([,s])=>s===details),[['p',details]]);
 assert.equal(ui.actions.length,0)
});
test('unfinished tasks keep the verified daily action and never show a stale thank-you',()=>{
 const ui=render({...base,done:false,thanks:details});
 assert.equal(ui.text.find(([tag])=>tag==='blockquote')[1],base.story);
 assert.equal(JSON.stringify(ui).includes(details),false);
 assert.deepEqual(ui.actions,[[base.label,'helpNeighbor',{resident:30,day:7,kind:'garden'}]])
});
