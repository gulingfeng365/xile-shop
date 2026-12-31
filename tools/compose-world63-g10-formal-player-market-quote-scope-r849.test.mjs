import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {capturePlayerOffer} from './compose-world63-g10-formal-player-market-quote-scope.mjs';
import {composePlayerMarketScopeR849 as composePlayerMarketScope,hostHashR849 as hostHash} from './compose-world63-g10-formal-player-market-quote-scope-r849.mjs';
const host=readFileSync(process.env.XILE_MARKET_HOST,'utf8'),owner={"reprice":"case\"repriceOffer\":{Y(c.offer&&n.sale===c.offer.id&&n.previousPrice===c.offer.price,\"\\u6302\\u5355\\u6216\\u62A5\\u4EF7\\u5DF2\\u53D8\\u66F4\\uFF0C\\u8BF7\\u5237\\u65B0\\u540E\\u518D\\u8BD5\"),Y(p1(n.price)&&n.price!==c.offer.price,\"\\u8BF7\\u8F93\\u5165\\u4E0D\\u540C\\u4E14\\u53EF\\u7CBE\\u786E\\u8BB0\\u8D26\\u7684\\u6B63\\u6574\\u6570\\u4EF7\\u683C\"),c.offer.price=n.price,delete c.offer.bids,delete c.offer.acceptedBid,w=\"\\u6302\\u5355\\u5DF2\\u6539\\u4EF7 \\xB7 \"+n.price;break}","bids":"function Ts(e,t,n,r){let o=pe(e,n.sale);r(o&&o[0]!==t,\"\\u6302\\u5355\\u5DF2\\u7ED3\\u675F\");let i=o[1].offer;r(i.price===n.previousPrice,\"\\u6302\\u5355\\u6216\\u62A5\\u4EF7\\u5DF2\\u53D8\\u66F4\\uFF0C\\u8BF7\\u5237\\u65B0\\u540E\\u518D\\u8BD5\"),r(p1(n.price)&&n.price<i.price,\"\\u8BF7\\u8F93\\u5165\\u4F4E\\u4E8E\\u6302\\u724C\\u4EF7\\u7684\\u6B63\\u6574\\u6570\");let s=(i.bidSequence??0)+1,a=e.now+2*F;r(Number.isSafeInteger(s)&&Number.isSafeInteger(a),\"\\u6682\\u65F6\\u65E0\\u6CD5\\u767B\\u8BB0\\u65B0\\u8FD8\\u4EF7\");let A=e7(i,e.now),l=A.find(f=>f.buyer===t),c=A.filter(f=>f.buyer!==t);return r(c.length<8,\"\\u6B64\\u6302\\u5355\\u5DF2\\u6709\\u591A\\u4EFD\\u8FD8\\u4EF7\\uFF0C\\u7B49\\u5356\\u5BB6\\u5904\\u7406\\u540E\\u53EF\\u518D\\u8BD5\"),l?.id===i.acceptedBid&&delete i.acceptedBid,i.bidSequence=s,i.bids=[...c,{id:s,buyer:t,price:n.price,base:i.price,until:a}],\"\\u5DF2\\u63D0\\u4EA4\\u8FD8\\u4EF7\\uFF0C\\u672A\\u6263\\u6B3E\"}function Rs(e,t,n,r){let o=t.offer;r(o&&o.id===n.sale&&o.price===n.previousPrice,\"\\u6302\\u5355\\u6216\\u62A5\\u4EF7\\u5DF2\\u53D8\\u66F4\\uFF0C\\u8BF7\\u5237\\u65B0\\u540E\\u518D\\u8BD5\");let i=e7(o,e.now).find(s=>s.id===n.bid);return r(i&&i.price===n.price,\"\\u8FD8\\u4EF7\\u5DF2\\u64A4\\u56DE\\u3001\\u8FC7\\u671F\\u6216\\u53D8\\u5316\"),o.acceptedBid=i.id,\"\\u5DF2\\u540C\\u610F\\u8FD9\\u4E2A\\u8FD8\\u4EF7\\uFF0C\\u7B49\\u4E70\\u5BB6\\u786E\\u8BA4\\uFF1B\\u76EE\\u524D\\u6CA1\\u6709\\u6263\\u6B3E\"}function js(e,t,n,r,o){if(n.bid===void 0)return o(p1(e.price)&&n.price===e.price,\"\\u62A5\\u4EF7\\u4E0D\\u5339\\u914D\"),e.price;let i=e7(e,r).find(s=>s.buyer===t&&s.id===n.bid&&e.acceptedBid===n.bid);return o(i&&i.price===n.price&&p1(i.price),\"\\u8FD9\\u4EFD\\u8BAE\\u4EF7\\u5DF2\\u5931\\u6548\\u6216\\u4E0D\\u5C5E\\u4E8E\\u4F60\"),i.price}"};
const sha=s=>createHash('sha256').update(s).digest('hex');assert.equal(sha(host),hostHash);
assert.equal(sha(owner.reprice),'f08907aecd957ffb1eda232bef11a69f25a2dde35edd504b3b19845948eefe75');
assert.equal(sha(owner.bids),'40b1562a8d7805888392d3bc7a0e154971c9e8f93613b313f8cd07f0f55b223c');
const candidate=composePlayerMarketScope(host);
// Full module parsing catches the lexical collision that passed original VM slices.
new vm.SourceTextModule(host);new vm.SourceTextModule(candidate.output);
const role=host.slice(host.indexOf(' const volunteerScope='),host.indexOf(' const volunteerPending='));
const action=host.slice(host.indexOf(' const action=(root,label,type,args={},disabled=false)=>{'),host.indexOf(' const incident=incidentDialog'));
const start=host.indexOf(' async function sync(command){'),end=host.indexOf('  if(busy)return;',start);
const syncPrefix=host.slice(start,end)+'if(busy)return;requests.push(command);return {ok:true}}';
const block=(src,modern)=>{const a=src.indexOf(modern?'   const marketRole=volunteerScope()':'   for(const [item,count] of Object.entries(me.bag||{}))if(count){'),b=src.indexOf("   el(body,'h3',towns[city]+'商铺');",a);assert.ok(a>=0&&b>a);return src.slice(a,b)};
const seller=()=>({id:5,item:6,price:100,mine:true,bids:[{id:1,price:80,accepted:false}]}),buyer=()=>({id:5,item:6,price:100,mine:false,myBid:{id:1,price:80,accepted:true}});
function setup(modern,{offer=seller(),busy=false,bag={},formal=true}={}){
 const requests=[],commandQueue=[],controls=[],inputs=[],scope='a'.repeat(64),me={cid:'fixture-cid',generation:2,bag,offer:null,stall:false};
 const data={me,paused:false,bargaining:true,offers:[offer]};
 const box={requests,commandQueue,controls,inputs,me,data,world63OwnerPlay:formal,world63ReadOnly:false,busy,tab:5,city:0,
 visualReturnScope:scope,sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,dialog:{open:true},document:{hidden:false,body:{hasAttribute:()=>false}},roleGeneration:d=>d?.me?.generation,
 towns:Array(63).fill('测试城'),industries:Array.from({length:12},(_,i)=>({product:'物资'+i})),isMarketStock:()=>false,body:{},notice:{},
 card:()=>({isConnected:true}),el:(root,tag)=>{const i={value:'',setAttribute(_k,v){this.label=v},get valueAsNumber(){return Number(this.value)},reportValidity(){return Number(this.value)>0}};if(tag==='input')inputs.push(i);return i},
 button:(root,label,fn,disabled=false)=>{const b={root,label,fn,disabled};controls.push(b);return b},counter:()=>{}
 };
 vm.createContext(box);vm.runInContext(role+'\n'+action+'\n'+syncPrefix+'\n'+block(modern?candidate.output:host,modern),box);
 return {box,offer,button:label=>controls.find(b=>b.label===label),input:label=>inputs.find(i=>i.label?.includes(label))};
}
const check=(v,msg)=>{if(!v)throw Error(msg)},p1=v=>Number.isSafeInteger(v)&&v>=1;
const reprice=new Function('c','n','Y','p1','let w;switch(n.type){'+owner.reprice+'}return w');
const bidOwner=vm.runInNewContext('var p1=e=>Number.isSafeInteger(e)&&e>=1,F=14400000;var pe=(e,t)=>Number.isSafeInteger(t)&&t>0?Object.entries(e.people).find(([,n])=>n.offer?.id===t):void 0,e7=(e,t)=>(e.bids??[]).filter(n=>n.until>t&&n.base===e.price);'+owner.bids+';({Ts,Rs,js})');
test('actual R849 old displayed 100 price, mutated to 120 before callback, bypasses exact formal previousPrice owner check; new gate rejects',async()=>{
 const old=setup(false);old.offer.price=120;old.input('新单价').value=110;await old.button('保存新价格').fn();
 assert.equal(old.box.requests[0].previousPrice,120);
 const formal={offer:{id:5,price:120,bids:[{id:1}],acceptedBid:1}};reprice(formal,old.box.requests[0],check,p1);assert.equal(formal.offer.price,110);assert.equal(formal.offer.acceptedBid,undefined);
 const fresh=setup(true);fresh.offer.price=120;fresh.input('新单价').value=110;assert.equal(fresh.button('保存新价格').fn(),false);assert.equal(fresh.box.requests.length,0);
 const current=setup(true,{offer:{...seller(),price:120}});current.input('新单价').value=110;await current.button('保存新价格').fn();
 assert.equal(current.box.requests[0].previousPrice,120);const x={offer:{id:5,price:120}};reprice(x,current.box.requests[0],check,p1);assert.equal(x.offer.price,110);
});
test('actual old queued duplicate offerBargain can revoke seller acceptance; new busy control never queues and accepted bid frame is checked',async()=>{
 const old=setup(false,{offer:{id:5,item:6,price:100,mine:false},busy:true});old.input('还价单价').value=80;old.button('提交还价').fn();
 assert.equal(old.box.commandQueue.length,1);
 const s={now:100000,people:{seller:{offer:{id:5,item:6,price:100}},buyer:{}}};const cmd=old.box.commandQueue[0].command;
 bidOwner.Ts(s,'buyer',cmd,check);const a=s.people.seller.offer.bids[0];bidOwner.Rs(s,s.people.seller,{sale:5,previousPrice:100,price:80,bid:a.id},check);assert.equal(s.people.seller.offer.acceptedBid,a.id);
 bidOwner.Ts(s,'buyer',cmd,check);assert.equal(s.people.seller.offer.acceptedBid,undefined);assert.notEqual(s.people.seller.offer.bids[0].id,a.id);
 const next=setup(true,{offer:{id:5,item:6,price:100,mine:false},busy:true});next.input('还价单价').value=80;
 assert.equal(next.button('提交还价').fn(),false);assert.equal(next.box.commandQueue.length,0);assert.match(next.box.notice.textContent,/正在同步挂单/);
 next.box.busy=false;await next.button('提交还价').fn();assert.equal(next.box.requests[0].previousPrice,100);assert.equal(next.box.requests[0].price,80);
 const stale=setup(true,{offer:buyer()});stale.offer.myBid.accepted=false;
 assert.equal(stale.button('按议价 80 联邦币买下').fn(),false);assert.equal(stale.box.requests.length,0);
});
test('old role and stale object/price/bid/duplicate sale records never issue formal market commands',()=>{
 const changes=[t=>{t.box.data={...t.box.data,me:{...t.box.data.me,cid:'new'}}},t=>{t.box.data.me.generation=3},t=>{t.box.visualReturnScope='b'.repeat(64)},t=>{t.box.document.hidden=true},t=>{t.box.sessionRejected=true},t=>{t.box.tab=3},t=>{t.box.city=1},t=>{t.offer.bids[0].price=79},t=>{t.offer.bids[0].accepted=true},t=>{t.box.data.offers.push({...t.offer})},t=>{t.button('同意 80 联邦币还价').root.isConnected=false}];
 for(const change of changes){const t=setup(true);change(t);assert.equal(t.button('同意 80 联邦币还价').fn(),false);assert.equal(t.box.requests.length,0)}
});
test('current legitimate market actions retain the existing exact original owner API; listing count/role guards, preview unchanged',async()=>{
 const t=setup(true,{bag:{6:2}});t.input('挂单单价').value=20;await t.button('上架一份').fn();assert.equal(t.box.requests[0].type,'sell');assert.equal(t.box.requests[0].item,6);
 const stale=setup(true,{bag:{6:2}});stale.box.me.bag[6]=1;assert.equal(stale.button('上架一份').fn(),false);
 const s=setup(true);await s.button('同意 80 联邦币还价').fn();assert.equal(s.box.requests[0].bid,1);assert.equal(s.box.requests[0].previousPrice,100);
 const p=setup(true,{offer:buyer()});await p.button('按议价 80 联邦币买下').fn();assert.equal(p.box.requests[0].price,80);assert.equal(p.box.requests[0].bid,1);
 const actual={price:100,bids:[{id:1,buyer:'buyer',price:80,base:100,until:1000}],acceptedBid:1};assert.equal(bidOwner.js(actual,'buyer',p.box.requests[0],100,check),80);
 const preview=setup(true,{formal:false});preview.offer.price=120;preview.input('新单价').value=110;await preview.button('保存新价格').fn();assert.equal(preview.box.requests[0].previousPrice,120);
});
test('exact R849 source pin, no common sync/shop/farm/stall/owner changes',()=>{
 assert.equal(candidate.after,'3a72e6bc9f3f087c5e8078784406ebacb43f60958a5da75ce02ec34526d18d95');assert.throws(()=>composePlayerMarketScope(host+'\n'));
 const oldSync=host.slice(host.indexOf(' async function sync(command){'),host.indexOf(' function open(c,k,index,section=1'));assert.ok(candidate.output.includes(oldSync));
 for(const anchor of ["action(box,'购买 · '+f.price+' 联邦币','shop',{firm:i,price:f.price},!f.stock)","return counter('open',{item:+item,amount:amount.valueAsNumber,price:price.valueAsNumber})"]){assert.ok(candidate.output.includes(anchor))}
 assert.equal(capturePlayerOffer({...seller(),bids:[{id:1,price:80,accepted:false},{id:1,price:60,accepted:false}]}),null);
});
