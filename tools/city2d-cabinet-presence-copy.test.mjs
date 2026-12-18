import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d-everyday.js',import.meta.url),'utf8');
const labels=readFileSync(new URL('../site/city2d-jobs.js',import.meta.url),'utf8');
const declaration=labels.match(/export const counters=(\[[\s\S]*?\]);/)?.[1];
const opening=source.match(/\n function counter\(restricted=false,back\)\{[\s\S]*?(?=\n function add|\n  function add)/)?.[0];
assert.ok(declaration&&opening);
const counters=Function('return '+declaration)();
const bakery=(state,official=true)=> {
 const calls=[];
 const render=Function('location','state','counters','publicCabinetTools','cabinetTools','menu','loanItemName',opening+'\n }return counter();');
 render(()=>({firm:6}),()=>({firms:{6:{name:'面包房',sector:6,onShelf:2,...state}},me:{counterTrust:0}}),
   counters,official,[],(...args)=>calls.push(args),()=>'烤盘');
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],'面包房 · 烘焙台');
 assert.match(calls[0][1],/烤盘 × 2/);
 return calls[0][1];
};
test('同一真实面包房柜台营业时不把店员模板当作目击',()=>{
 assert.match(bakery({open:true,sealed:0}),/^柜台营业 · 在场人员请以现场为准/);
 assert.doesNotMatch(bakery({open:true,sealed:0,crew:[{id:'civic-31',index:31}]}),/在岗|civic-31/);
});
test('已有正式停业/查封不再显示店员在岗，缺资料不编造',()=>{
 for(const state of [{open:false,sealed:0},{open:true,sealed:3}]){
  assert.match(bakery(state),/^柜台暂时关闭/);
  assert.doesNotMatch(bakery(state),/在岗/);
 }
 for(const state of [{},{open:true},{open:true,sealed:'unknown'}])
  assert.match(bakery(state),/^柜台营业状态待确认/);
});
test('试玩用面包房旧字样，岗位称呼保留原定义',()=>{
 assert.match(bakery({open:true,sealed:0},false),/^店员在岗/);
 const prior=source.match(/const \[name,item,host\]=counters\[f\.sector\]/);
 assert.ok(prior);
});
