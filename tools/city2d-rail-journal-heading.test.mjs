import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const ui=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const a=ui.indexOf('if(me.railHistory?.length){'),b=ui.indexOf('const passengers=',a);
assert.ok(a>=0&&b>a);
const render=Function('me','card','el','format',ui.slice(a,b));
function journal(me){
 const cards=[],timestamps=[];
 render(me,(title,subtitle)=>{const c={title,subtitle,rows:[]};cards.push(c);return c},
  (content,tag,text)=>content.rows.push({tag,text}),{format:t=>{timestamps.push(t);return '日期-'+t}});
 return {cards,timestamps};
}

test('ordinary and high-speed rides share a private railway heading without changing the journey data',()=>{
 assert.deepEqual(journal({railHistory:[
  {line:'K102',from:'松泽湖站',to:'喜乐西站',arrivedAt:10},
  {line:'G102',from:'喜乐西站',to:'松泽湖站',arrivedAt:20}
 ]}),{cards:[{
  title:'已完成的铁路行程',subtitle:'仅自己可见 · 世界时间',
  rows:[{tag:'p',text:'K102 · 松泽湖站 → 喜乐西站 · 日期-10 到站'},{tag:'p',text:'G102 · 喜乐西站 → 松泽湖站 · 日期-20 到站'}]
 }],timestamps:[10,20]});
});

test('a wallet change or no journeys does not create a railway journal card',()=>{
 for(const railHistory of [undefined,[]]){
  assert.deepEqual(journal({railHistory,ledger:[{delta:-60,world_ms:10}]}),{cards:[],timestamps:[]});
 }
});
