import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {restoreDeliveryClockSources,deliveryClockSourceBase,deliveryClockSourcePins} from './reconcile-world63-delivery-clock-source.mjs';
import {deliveryRemainingText,shopCounter} from '../site/city2d-enterprise.js';

const ref=process.env.XILE_DELIVERY_SOURCE_TEST_REF||deliveryClockSourceBase;
const input=Object.fromEntries(Object.entries({enterprise:'city2d-enterprise.js',society:'city2d-society.js',city:'city2d.js',html:'open-world.html'}).map(([key,file])=>[key,execFileSync('git',['show',ref+':site/'+file],{encoding:'utf8',maxBuffer:2000000})]));
const restored=restoreDeliveryClockSources(input);
test('source restoration has exactly two files, unique inverse, current map adapter and food inventory logic remain',()=>{
 assert.deepEqual(restored.manifest.changed,['site/city2d-enterprise.js','site/city2d-society.js']);
 assert.equal(restored.manifest.reverse,true);
 assert.equal(restored.manifest.output.enterprise,'2bd5d5d58e6a77fb21bab9e7e28425f0e5430882eec3475f9623496978970c94');
 assert.equal(restored.manifest.output.society,'f4166002671355214c0023bc8dbc78307222f8138f77184bd920fdb847aae418');
 for(const k of ['city','html']){assert.equal(restored[k],input[k]);assert.equal(restored.manifest.output[k],deliveryClockSourcePins[k])}
 assert.match(restored.enterprise,/if\(foodShop\)text.push\(retailStockNotice\(shop\)\)/);
 assert.match(restored.enterprise,/if\(foodShop&&shop.delivery\)text.push/);
 assert.doesNotMatch(restored.enterprise,/\(d\.due-data\.now\)\/50000/);
 assert.match(restored.society,/sceneAsleep=true;enterpriseClockAccepted=false/);
 assert.match(restored.society,/enterpriseClockAccepted=effortClockAccepted;/);
 assert.match(restored.society,/tradeSnapshot:\(\)=>data,enterpriseDeliveryClock:\(\)=>\(\{clock:data\?\.trafficClock/);
 // An unrelated upstream change must never silently be overwritten.
 assert.throws(()=>restoreDeliveryClockSources({...input,enterprise:input.enterprise+'\n// upstream edit'}),/baseline mismatch/);
 assert.throws(()=>restoreDeliveryClockSources(restored),/baseline mismatch/);
});
const now=1700000000000,del=Object.freeze({source:'镇外供货',carrier:'配送公司',km:4,due:now+3000});
const wire=(rate,worldMs)=>({protocol:'world63-dual-phase-v1',worldMs,motionMs:100000,revision:1,rate,paused:rate===0});
const sample=(rate,worldMs,age=0,accepted=true,hidden=false)=>({clock:wire(rate,worldMs),receivedAt:100000-age,accepted,hidden});
test('actual restored helper uses 1.5x/50x, pause, stale anchor and pending settlement boundaries',()=>{
 const cases=[
 [sample(1.5,del.due-1),'预计剩余 1 秒（现实时间）'],
 [sample(1.5,del.due),'已到期，待服务器结算'],
 [sample(1.5,del.due+1),'已到期，待服务器结算'],
 [sample(50,now),'预计剩余 1 秒（现实时间）'],
 [sample(0,now,2000),'世界已暂停 · 剩余 3 游戏秒'],
 [sample(1.5,now,0,false),'世界时钟待同步，无法核对到货时间'],
 [sample(1.5,now,0,true,true),'世界时钟待同步，无法核对到货时间'],
 [sample(1.5,now,31000),'世界时钟待同步，无法核对到货时间'],
 [{...sample(1.5,now),clock:{...wire(1.5,now),protocol:'invalid'}},'世界时钟待同步，无法核对到货时间'],
 [sample(1.5,now,-1),'世界时钟待同步，无法核对到货时间'],
 [sample(1.5,now,2500),'按最新校时预计已到期，待服务器结算']
 ];
 for(const [clock,expected] of cases)assert.equal(deliveryRemainingText(del,clock,100000),expected,JSON.stringify(clock));
});
test('actual counter refresh timer is display-only; retains later food stock gate, explicit refresh is sole read',async t=>{
 const modal={open:true};let packet={me:{history:['']},now:now-10000000,account:{deposit:0},
  enterprises:{shop:{mine:true,open:true,stock:0,cash:72,sales:0,number:'许可编号',delivery:del,journal:[],price:18}}};
 let clock={clock:wire(1.5,now),receivedAt:performance.now(),accepted:true,hidden:false};
 const ctx={calls:[]},society={tradeSnapshot:()=>packet,enterpriseDeliveryClock:()=>clock,compete:async cmd=>{ctx.calls.push(cmd??'GET');return packet}};
 const title={textContent:''},actions={children:[],replaceChildren(...n){this.children=n},append(n){this.children.push(n)},contains(n){return this.children.includes(n)}};
 const body={children:[],ownerDocument:{createTextNode(textContent){return{textContent,isConnected:false}}},
  replaceChildren(...n){for(const c of this.children)c.isConnected=false;this.children=n;for(const c of n)c.isConnected=true},
  get textContent(){return this.children.map(c=>c.textContent).join('')},
  set textContent(value){this.replaceChildren(this.ownerDocument.createTextNode(value))}};
 const button=(label,click)=>({label,click,disabled:false});
 t.after(()=>{modal.open=false;body.replaceChildren()});
 shopCounter({id:'shop',kind:1,society,button,title,body,actions,modal});
 assert.match(body.textContent,/预计剩余 [12] 秒（现实时间）/);assert.match(body.textContent,/当前已售罄|库存 0 份/);
 assert.equal(actions.children.filter(n=>n.label.includes('进货')).length,0);
 clock={clock:wire(1.5,del.due),receivedAt:performance.now(),accepted:true,hidden:false};
 await new Promise(r=>setTimeout(r,560));
 assert.match(body.textContent,/已到期，待服务器结算/);assert.deepEqual(ctx.calls,[]);assert.equal(packet.enterprises.shop.stock,0);
 packet={...packet,enterprises:{shop:{...packet.enterprises.shop,stock:6,delivery:null}}};
 await new Promise(r=>setTimeout(r,560));assert.match(body.textContent,/服务器账目已更新，请刷新账目/);
 assert.deepEqual(ctx.calls,[]);assert.match(body.textContent,/库存 0 份/);
 await actions.children.find(n=>n.label==='刷新账目').click();
 assert.deepEqual(ctx.calls,['GET']);assert.match(body.textContent,/库存 6 份/);
 assert.equal(actions.children.filter(n=>n.label.includes('进货')).length,1);
 assert.doesNotMatch(body.textContent,/待服务器结算/);
});
