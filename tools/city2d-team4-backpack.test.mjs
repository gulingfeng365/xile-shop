import assert from 'node:assert/strict';
import test from 'node:test';
import {bindOfficialBackpackView,createOfficialBackpackUse} from '../site/city2d-official-backpack.js';
const a='a'.repeat(64),b='b'.repeat(64);
const deferred=()=>{
 let done;
 const work=new Promise(resolve=>done=resolve);
 return {work,done}
};
function backpack(){
 const doc=new EventTarget(),win=new EventTarget(),sheet=new EventTarget();
 const events=[],reads=[];
 let scope=a;
 sheet.close=()=>{sheet.open=false;sheet.dispatchEvent(new Event('close'))};
 const view=bindOfficialBackpackView({doc,win,sheet,identity:()=>scope,
  clear:()=>events.push('清空'),suspend:()=>events.push('收起'),
  refresh:()=>events.push('刷新'),renew:()=>{
   const read=deferred();reads.push(read);return read.work
  }});
 return {events,reads,view,sheet,scope:value=>scope=value,open(){sheet.open=true;view.open();return view.token()},
  hidden(value){doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'))},
  back(){win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}))},
  away(){win.dispatchEvent(new Event('pagehide'))}}
}
test('正式背包关闭后立即重开，延迟的关闭事件及原按钮回调不得清空或装备新页面',()=>{
 const p=backpack(),old=p.open();
 assert.equal(p.view.current(old),true);
 p.sheet.close();
 const current=p.open();
 p.sheet.dispatchEvent(new Event('close'));
 assert.equal(p.view.current(old),false);assert.equal(p.view.current(current),true);
 assert.equal(p.events.at(-1),'刷新');
 p.scope(b);p.view.reconcile();
 assert.equal(p.sheet.open,false);assert.equal(p.view.current(current),false);
 assert.equal(p.events.at(-1),'清空')
});
test('后台慢回复不覆盖新页面，跨页面恢复同角色才刷新，旧角色库存不能带入',async()=>{
 const p=backpack(),initial=p.open();
 p.hidden(true);assert.equal(p.view.current(initial),false);assert.equal(p.events.at(-1),'清空');
 p.hidden(false);p.back();assert.equal(p.reads.length,1);
 const renewal=p.view.token();assert.equal(p.view.current(renewal),false);
 p.away();p.back();assert.equal(p.reads.length,2);
 p.reads[0].done({visualReturnScope:a});await Promise.resolve();
 assert.equal(p.events.at(-1),'清空');
 p.reads[1].done({visualReturnScope:a});await Promise.resolve();
 assert.equal(p.events.at(-1),'刷新');assert.equal(p.view.current(p.view.token()),true);
 p.hidden(true);p.hidden(false);
 p.reads[2].done({visualReturnScope:b});await Promise.resolve();
 assert.equal(p.events.at(-1),'清空');assert.equal(p.sheet.open,false);
});
test('官网消耗在两个角色间不串单，切回原角色仍沿用未确认的请求编号',async()=>{
 const requests=[];
 const use=createOfficialBackpackUse({makeId:()=>'request-'+requests.length,
  fetcher:async(url,options)=>{
   const op=JSON.parse(options.body);requests.push(op);
   if(requests.length===1)throw Error('连接中断');
   return Response.json({status:{satiation:42,thirst:56,updatedAt:null},
    replayed:requests.length>2,consumption:{...op,kind:'food'}})
  }});
 const eat=(scope,retry=false)=>use.use({scope,productId:'apple',kind:'food',allowed:true,retry});
 assert.equal((await eat(a)).state,'ambiguous');
 assert.equal((await eat(b,true)).state,'unavailable');
 assert.equal((await eat(b)).state,'used');
 assert.equal(use.pending(b),null);assert.equal((await eat(a)).state,'ambiguous');
 assert.equal(requests.length,2);
 assert.equal((await eat(a,true)).state,'used');
 assert.deepEqual(requests[0],requests[2]);assert.notEqual(requests[0].requestId,requests[1].requestId);
 assert.equal(use.pending(a),null)
});

test('在首次角色快照前打开背包，拿到角色后重新读取并保留面板',()=>{
 const p=backpack();p.scope(null);
 const waiting=p.open();
 p.scope(a);p.view.reconcile();
 assert.ok(p.sheet.open);assert.equal(p.view.current(waiting),false);
 assert.ok(p.view.current(p.view.token()));
 assert.deepEqual(p.events,['清空','刷新','清空','刷新']);
});
