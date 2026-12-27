// Exact Worker asset verification + actual JS module timer execution in a
// minimal isolated DOM harness. This is not Chromium or website acceptance.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {setTimeout as pause} from 'node:timers/promises'
import {fixture,localApp} from './xl32-g11-growth-replay.mjs'
const [file,hash,base,baseHash]=process.argv.slice(2);
const sha=x=>createHash('sha256').update(x).digest('hex');
const worker=readFileSync(file,'utf8'),prior=readFileSync(base,'utf8');
assert.equal(sha(worker),hash);assert.equal(sha(prior),baseHash);
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const packed=s=>new Map([...s.matchAll(re)].map(([,n,v])=>[n,v]));
const before=packed(prior),after=packed(worker);
assert.equal(before.size,after.size);assert.equal(re[Symbol.matchAll](worker)?.constructor!=null,true);
assert.deepEqual([...before.keys()].sort(),[...after.keys()].sort());
const changed=[...after.keys()].filter(n=>after.get(n)!==before.get(n)).sort();
assert.deepEqual(changed,['/city2d-enterprise.js','/city2d-society.js','/city2d.js','/open-world.html']);
assert.equal(worker.replace(re,'"$1"'),prior.replace(re,'"$1"'));
const unpack=n=>gunzipSync(Buffer.from(after.get(n),'base64')).toString('utf8');
const app=await localApp(file,hash),f=await fixture(app,'base',100);
const temp=mkdtempSync(join(tmpdir(),'xile-delivery-ui-'));
const header={'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+f.actor.token};
let view=null;
try{
 const index=await app.fetch(new Request('https://growth-proof.invalid/open-world',{headers:header}),f.env)
 assert.equal(index.status,200);assert.ok((await index.text()).includes('-delivery-clock-v1'));
 for(const n of changed.filter(n=>n.endsWith('.js'))){
  const r=await app.fetch(new Request('https://growth-proof.invalid/world63-assets'+n,{headers:header}),f.env);
  assert.equal(r.status,200); assert.equal(sha(await r.text()),sha(unpack(n)));
 }
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.actor.id)?.deposit??(await f.request()).data.account.deposit,100);
 for(const n of after.keys())if(n.endsWith('.js')||n.endsWith('.mjs'))writeFileSync(join(temp,n.slice(1)),unpack(n));
 writeFileSync(join(temp,'package.json'),'{"type":"module"}');
 const {deliveryRemainingText,shopCounter}=await import(pathToFileURL(join(temp,'city2d-enterprise.js')).href);
 const now=1700000000000,id='fixture-enterprise';
 const wire=(rate,ms,revision=1)=>({protocol:'world63-dual-phase-v1',worldMs:ms,motionMs:100000,revision,rate,paused:rate===0});
 const delivery={source:'镇外供货',carrier:'配送公司',km:4,due:now+3000};
 const sample=(rate,ms,age=0,accepted=true,hidden=false)=>({clock:wire(rate,ms),receivedAt:performance.now()-age,accepted,hidden});
 const s=(rate,ms,age=0,accepted=true,hidden=false)=>({clock:wire(rate,ms),receivedAt:100-age,accepted,hidden});
 const labels=[
 [s(1.5,delivery.due-1),100,'预计剩余 1 秒（现实时间）'],
 [s(1.5,delivery.due),100,'已到期，待服务器结算'],
 [s(1.5,delivery.due+1),100,'已到期，待服务器结算'],
 [s(50,now),100,'预计剩余 1 秒（现实时间）'],
 [s(0,now),2100,'世界已暂停 · 剩余 3 游戏秒'],
 [s(1.5,now,0,false),100,'世界时钟待同步，无法核对到货时间'],
 [s(1.5,now,0,true,true),100,'世界时钟待同步，无法核对到货时间'],
 [s(1.5,now,31000),100,'世界时钟待同步，无法核对到货时间'],
 [{...s(1.5,now),clock:{...wire(1.5,now),protocol:'invalid'}},100,'世界时钟待同步，无法核对到货时间'],
 [s(1.5,now),99,'世界时钟待同步，无法核对到货时间']];
 for(const [clock,t,result] of labels)assert.equal(deliveryRemainingText(delivery,clock,t),result);
 const textNode=textContent=>({textContent,isConnected:false});
 const element=()=>({children:[],ownerDocument:{createTextNode:textNode},
  replaceChildren(...nodes){for(const old of this.children)old.isConnected=false;this.children=nodes;for(const n of nodes)n.isConnected=true;},
  append(node){this.children.push(node);node.isConnected=true},
  contains(node){return this.children.includes(node)},
  set textContent(t){this.replaceChildren(textNode(t))},
  get textContent(){return this.children.map(n=>n.textContent).join('')}
 });
 const modal={open:true},title=element(),body=element(),actions=element(),calls=[];
 view=modal;
 let packet={me:{history:['']},now:now-10000000,account:{deposit:0},enterprises:{[id]:{mine:true,open:true,stock:0,cash:72,sales:0,number:'经营许可编号',delivery,journal:[],price:18}}};
 let clock=sample(1.5,now);
 const society={tradeSnapshot:()=>packet,enterpriseDeliveryClock:()=>clock,compete:async command=>{calls.push(command??'GET');return packet}};
 const button=(textContent,onclick)=>({textContent,onclick,disabled:false,isConnected:false});
 shopCounter({id,kind:1,society,button,title,body,actions,modal});
 assert.match(body.textContent,/预计剩余 [12] 秒（现实时间）/);
 assert.match(body.textContent,/库存 0 份/);assert.ok(!actions.children.some(x=>x.textContent.includes('进货')));
 const waitFor=async r=>{for(let i=0;i<24;i++){if(r.test(body.textContent))return;await pause(250)}assert.fail('UI timer missing: '+r)};
 await waitFor(/按最新校时预计已到期，待服务器结算/);
 assert.deepEqual(calls,[]);assert.equal(packet.enterprises[id].stock,0);
 clock=sample(1.5,delivery.due);await waitFor(/km · 已到期，待服务器结算/);
 assert.match(body.textContent,/库存 0 份/);
 clock=sample(0,now);await waitFor(/世界已暂停 · 剩余 3 游戏秒/);
 clock=sample(1.5,now,31000);await waitFor(/世界时钟待同步/);
 packet={...packet,enterprises:{[id]:{...packet.enterprises[id],stock:6,delivery:null}}};await waitFor(/服务器账目已更新，请刷新账目/);
 assert.match(body.textContent,/库存 0 份/);assert.deepEqual(calls,[]);
 await actions.children.find(x=>x.textContent==='刷新账目').onclick();
 assert.match(body.textContent,/库存 6 份/);assert.deepEqual(calls,['GET']);assert.ok(actions.children.some(x=>x.textContent.includes('进货')));
 console.log(JSON.stringify({realWorkerAssetGet:4,changed,unchanged:before.size-changed.length,serverUnchanged:true,realNodeTimer:true,boundaries:labels.length,automaticWrites:0,explicitReadCount:calls.length,postedStockFromFixtureOnly:6,browserExecuted:false}));
}finally{if(view)view.open=false;await pause(550);f.db.close();rmSync(temp,{recursive:true,force:true})}
