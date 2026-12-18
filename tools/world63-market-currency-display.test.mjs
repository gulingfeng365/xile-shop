import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const line=(anchor)=>{
 const found=source.split('\n').filter(l=>l.includes(anchor));
 assert.equal(found.length,1,anchor);
 return found[0];
};
function market(ownerMode){
 const labels=[],requests=[];
 const snap={industry:'营养餐'};
 const own=Object.freeze({item:0,price:12,left:4,sold:2,till:23});
 const f=Object.freeze({price:18,stock:9,lastReceipt:Object.freeze({name:'街坊甲',price:16})});
 const q=Object.freeze({number:7,id:'q1',price:9,left:3});
 const o=Object.freeze({item:0,id:'list1',price:11,mine:false});
 const mine=Object.freeze({id:'m1',price:8,accepted:true});
 const env={document:{body:{hasAttribute:k=>ownerMode&&k==='data-world63-owner-play'}},own,f,q,o,mine,
  box:{},r:{},i:6,work:null,data:{paused:false},industries:[{product:snap.industry}],
  card(...strings){labels.push(...strings);return {}},
  el(_box,_tag,label){labels.push(label)},
  action(_box,label,type,payload){labels.push(label);requests.push({type,...payload})},
  button(_row,label,fn,disabled){labels.push(label);assert.equal(disabled,false);fn()},
  counter(type,payload){requests.push({type,...payload})}
 };
 const anchors=['const world63OwnerPlay=','const marketMoneyUnit=',"'我的街摊 · '","'当面买一份 · '",
  "'挂单 '+o.id+(o.mine?", "'有人还价 '","'同意 '+q.price", "'按议价 '+mine.price","'我的还价 '",
  "'购买 · '+f.price+","if(f.lastReceipt)el(r,'p','最近到店 · '"];
 const code=anchors.map((key,i)=>{
  let row=line(key).trim();
  if(i===2||i===4)row=row.replace(/^const (?:r|box)=/,'');
  if(i===8)row=row.replace(/^else if/,'if');
  return row;
 }).join('\n');
 runInNewContext(code,env);
 return {labels,requests};
}
test('official market labels use federation coins, traditional market output and actual numeric commands remain unchanged',()=>{
 const official=market(true),legacy=market(false);
 assert.deepEqual(official.labels,legacy.labels.map(s=>s.replaceAll(' 元',' 联邦币')));
 assert.deepEqual(official.requests,legacy.requests);
 assert.deepEqual(official.requests,[
  {type:'buy',number:7,price:9},
  {type:'acceptBargain',sale:'list1',previousPrice:11,price:9,bid:'q1'},
  {type:'purchase',sale:'list1',price:8,bid:'m1'},
  {type:'shop',firm:6,price:18}
 ]);
 assert.ok(official.labels.includes('单价 12 联邦币 · 余 4 份 · 已售 2 份 · 待收 23 联邦币'));
 assert.ok(official.labels.includes('最近到店 · 街坊甲 支付 16 联邦币'));
 assert.match(source,/七个游戏日 60 元，预付后不自动续租/);
});
