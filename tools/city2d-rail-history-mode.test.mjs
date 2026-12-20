import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {connections} from '../site/city2d-hubs.js';
test('completed rail history distinguishes K102, G102 and unknown legacy services without reordering',()=>{
 const src=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf('if(me.railHistory?.length)'),src.indexOf('const passengers=Object.entries(me.railContacts'));
 const entries=['K102','G102','G-unknown'].map(line=>({line,from:'喜乐西站',to:'松泽湖站',arrivedAt:1}));
 const rows=[];
 runInNewContext(block,{me:{railHistory:entries},connections,format:{format:()=> '03:37'},
  card:title=>rows.push(title),el:(_,tag,text)=>rows.push(text)});
 assert.equal(rows[0],'已完成的铁路行程');
 assert.match(rows[1],/^普通铁路 · K102 · 喜乐西站 → 松泽湖站 · 03:37 到站$/);
 assert.match(rows[2],/^高铁 · G102 · /);
 assert.match(rows[3],/^铁路 · G-unknown · /);
});
