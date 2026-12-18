import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {ownerDispatchSummary} from './firm-dispatch-summary.mjs';

const ui=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const model=readFileSync(new URL('./model.mjs',import.meta.url),'utf8');
const viewStart=ui.indexOf('    if(f.mine&&f.dispatchReceipts?.length){');
const viewEnd=ui.indexOf('    if(f.collective)',viewStart);
assert.ok(viewStart>=0&&viewEnd>viewStart);
const render=new Function('f','card','el','industries',ui.slice(viewStart,viewEnd));
assert.match(model,/dispatchSummary:ownerDispatchSummary\(dispatchReceipts,owner,id\)/);
const makeFirm=(mine,dispatchReceipts,dispatchSummary)=>({mine,dispatchReceipts,dispatchSummary});
const owner='fixture-dispatch-owner',visitor='fixture-dispatch-visitor';
const sent={owner,at:100,product:6,units:1,direction:'sent',partner:'A',amount:30};
const received={...sent,at:101,direction:'received',partner:'B',amount:32,output:2};
function collect(f){
 const lines=[];
 render(f,(title,hint)=>{lines.push(title,hint);return{}},(_parent,_tag,text)=>lines.push(text),[]);
 return lines
}

test('owner sees exact income and expense in the existing dispatch card without implying profit',()=>{
 const summary=ownerDispatchSummary([sent,received],owner,owner);
 const lines=collect(makeFirm(true,[sent,received],summary));
 assert.ok(lines.includes('供货收据'));
 assert.ok(lines.includes('最近已确认供货收入/支出（最多8条，不是利润）：收入 30 联邦币 · 支出 32 联邦币'));
 assert.equal(lines.filter(l=>l.includes('公司')).length,2,'individual receipts remain visible');
});

test('no report is rendered for a visitor, missing fields, ambiguity or previous ownership',()=>{
 const real=ownerDispatchSummary([sent],owner,owner);
 assert.equal(ownerDispatchSummary([sent],owner,visitor),undefined);
 assert.equal(ownerDispatchSummary([sent],visitor,visitor),undefined);
 assert.equal(ownerDispatchSummary([sent,{...sent}],owner,owner),undefined);
 assert.deepEqual(collect(makeFirm(false,[sent],real)),[]);
 for(const q of [undefined,{...real,dispatchIncome:null},{...real,receiptCount:9}]){
  const lines=collect(makeFirm(true,[sent],q));
  assert.ok(lines.includes('供货收据'));
  assert.ok(!lines.some(l=>l.includes('最近已确认供货收入/支出')));
 }
});
