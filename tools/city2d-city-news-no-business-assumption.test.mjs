import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('site/city2d-society.js');
const enterprise=read('development/society/enterprise.mjs');
const model=read('development/society/model.mjs');
const fallback=src=>src.match(/el\(body,'h3','城市消息'\);\n\s+for\(const item of data\.news[\s\S]*?(?=\n\s+return)/)?.[0];
const draw=(src,data)=>{
 const labels=[];
 Function('data','body','el',fallback(src))(data,{},(_,tag,copy)=>labels.push(copy));
 return labels;
};
const entry=enterprise.match(/function entry\(q,text\)\{[\s\S]*?\n\}/)?.[0];
const openClose=enterprise.match(/case 'open':case 'close':[\s\S]+?(?=\n case 'price':)/)?.[0];

test('店铺营业确权与城市消息独立，无消息时不冒称营业',()=>{
 assert.match(model,/cases:\[\],news:\[\]/);
 assert.match(enterprise,/kind,open:false,cash:openingCapital/);
 assert.ok(entry&&openClose);
 const data={news:[],enterprises:{bakery:{open:false,journal:[]}}};
 const q=data.enterprises.bakery;
 const change=Function('q','a','check',entry+'\nswitch(a.op){'+openClose+'}');
 change(q,{op:'open'},assert.ok);assert.equal(q.open,true);
 change(q,{op:'close'},assert.ok);assert.equal(q.open,false);
 assert.equal(q.journal[0],'已暂停营业');assert.deepEqual(data.news,[]);
 assert.deepEqual(draw(source,data),['城市消息','暂无城市消息。可到招聘栏查看岗位。']);
});
test('存在真实城市消息时按原顺序显示，且不开空态',()=>{
 const news=Array.from({length:10},(_,i)=>'已有消息 '+i);
 assert.deepEqual(draw(source,{news}),['城市消息',...news.slice(0,8)]);
});
