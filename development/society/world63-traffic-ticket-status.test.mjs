import assert from 'node:assert/strict';
import {test} from 'node:test';
import {trafficDesk} from '../../site/city2d-traffic-desk.js';
import {personalTrafficHistory} from './personal-legal-history.mjs';

const ticket=(id,more={})=>({id,at:10_000,fine:60,dir:0,mode:'自动',key:'合成路口',x:1,y:2,revision:0,...more});
function render({tickets=[],trafficRegister=[],now=20_000,statutes=[{id:'redLight',enabled:true}],cameraBook}={}){
 const cards=[],calls=[];
 const card=(title,description)=>{const node={title,description,children:[],buttons:[]};cards.push(node);return node};
 const button=(parent,text,click)=>parent.buttons.push({text,click});
 const el=(parent,tag,text)=>{const node={tag,text,style:{}};parent.children.push(node);return node};
 trafficDesk({data:{me:{tickets,cameraBook},now,law:{statutes},firms:[],trafficRegister},card,button,el,
  sync:command=>calls.push(command)});
 const flat=cards.flatMap(n=>[n.title,n.description,...n.children.map(x=>x.text)]).filter(Boolean).join('\n');
 return {cards,calls,flat,pay:cards.flatMap(c=>c.buttons).filter(b=>b.text.startsWith('缴纳'))};
}

test('issued absence, confirmed payment and legacy unknown stay distinct; only a confirmed unpaid ticket can submit',()=>{
 const state=render({tickets:[ticket(1),ticket(2,{paid:12_000}),ticket(3,{paid:null}),ticket(4,{paid:0}),
  ticket(5,{paid:false}),ticket(6,{paid:'12000'}),ticket(7,{paid:9_999}),ticket(8,{paid:20_001})]});
 assert.match(state.flat,/待缴 1 笔 · 60 元/);
 assert.match(state.flat,/另有 6 笔缴款状态待核验，不计入待缴金额/);
 assert.match(state.flat,/闯红灯 · #2 · 已缴清/);
 for(const id of [3,4,5,6,7,8])assert.ok(state.flat.includes('闯红灯 · #'+id+' · 缴款状态待核验'));
 assert.equal(state.pay.length,1);
 assert.deepEqual(state.calls,[]);
 state.pay[0].click();
 assert.deepEqual(state.calls,[{type:'traffic',op:'pay',ticket:1}]);
});

test('duplicate keys, invalid/future times and unknown amounts never display an unsafe payment button',()=>{
 const state=render({tickets:[ticket(1),ticket(1,{paid:12_000}),ticket(2,{at:Infinity}),ticket(3,{at:20_001}),
  ticket(4,{fine:undefined}),ticket(0),ticket(5,{fine:30,at:20_000})]});
 assert.match(state.flat,/待缴 2 笔 · 已核验 30 元；1 笔金额待核验/);
 assert.match(state.flat,/另有 5 笔缴款状态待核验/);
 assert.match(state.flat,/记录时间待核验/);
 assert.equal(state.pay.length,1);
 state.pay[0].click();
 assert.deepEqual(state.calls,[{type:'traffic',op:'pay',ticket:5}]);
 const unsynced=render({now:null,tickets:[ticket(9)]});
 assert.equal(unsynced.pay.length,0);
 assert.match(unsynced.flat,/缴款状态待核验/);
});

test('duty register reports the same status read-only and preserves missing/unreadable evidence without blocking other rows',()=>{
 const state=render({trafficRegister:[ticket(1,{name:'甲',paid:'12000',frame:{}}),
  ticket(2,{name:'乙',paid:20_000}),ticket(3,{name:'丙'})],statutes:[]});
 assert.match(state.flat,/#1 · 甲 · .*缴款状态待核验 · 60 元/);
 assert.match(state.flat,/#2 · 乙 · .*已缴清 · 60 元/);
 assert.match(state.flat,/#3 · 丙 · .*待缴 · 60 元/);
 assert.match(state.flat,/固定机位画面暂无法读取/);
 assert.match(state.flat,/旧记录未留存固定机位画面/);
 assert.match(state.flat,/条文状态待核验/);
 assert.equal(state.pay.length,0);
 assert.deepEqual(state.calls,[]);
});

test('unknown list is not shown as clean; no history or explicit inactive statute keeps original behavior',()=>{
 assert.match(render({tickets:{unexpected:true}}).flat,/罚单列表暂无法核验/);
 assert.doesNotMatch(render({tickets:{unexpected:true}}).flat,/待缴 0 笔/);
 const empty=render({statutes:[{id:'redLight',enabled:false}]});
 assert.match(empty.flat,/待缴 0 笔 · 0 元/);
 assert.match(empty.flat,/条文已停用，保留历史记录/);
 assert.equal(empty.pay.length,0);
});

test('desk agrees with the existing official journal projection for stored payment receipts',()=>{
 const labels={pending:'待缴',paid:'已缴清',recorded:'缴款状态待核验'};
 for(const paid of [undefined,10_000,20_000,0,null,false,true,'12000',9_999,20_001]){
  const record=ticket(19,{paid});
  const [entry]=personalTrafficHistory({tickets:[record]},20_000);
  const state=render({tickets:[record]});
  assert.ok(state.flat.includes('闯红灯 · #19 · '+labels[entry.outcome]),String(paid));
  assert.equal(state.pay.length,entry.outcome==='pending'?1:0,String(paid));
 }
});
