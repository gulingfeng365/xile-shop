import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createCityShopCheckout,currentProduceMarketAction,produceMarketNeedsFooting} from '../../site/city2d-society.js';
import {marketCard,counters,isMarketFruit,cartAgent,cartBay} from '../../site/city2d-market.js';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {processWorld} from '../society/worker.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
const api='/api/world/world63/society',host='https://isolated-npc-produce-owner.invalid';
const ids={A:{scope:'a'.repeat(64),cid:'fixture-produce-A',generation:1},B:{scope:'b'.repeat(64),cid:'fixture-produce-B',generation:1}};
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:ids[key].scope,me:{...q.me,cid:ids[key].cid,generation:ids[key].generation}});
const who=cid=>Object.keys(ids).find(k=>ids[k].cid===cid);
const point=index=>({room:address(0,10).id+':1',x:counters[index].x,y:counters[index].y,vehicle:false});
async function fixture(t,tick=1000){
 const env=sandbox();t.after(()=>env.db.close());const users={A:await guest(env.db,1000),B:await guest(env.db,1000)};
 const now=shiftMs*tick,clock={worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);for(const [key,u] of Object.entries(users))state.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));const app=world63OwnerEntry({});let serial=0;
 const req=(key,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,args,request='isolated-produce-'+(++serial))=>{const r=await req(key,api,{...args,request}),q=await r.json();if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key);};
 const read=async key=>{const r=await req(key,api);assert.equal(r.status,200);return wrap(await r.json(),key);};
 const presence=async(key,p)=>{const r=await req(key,api+'/presence',p);return r.status===200;};
 const buy=async(key,row)=>{assert.equal(await presence(key,point(row.index)),true);return send(key,{type:'produce',op:'buy',city:row.city,index:row.index,item:row.item,price:row.price});};
 const leave=async key=>presence(key,{leave:true});
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id).deposit;
 const receipts=key=>env.db.prepare("SELECT delta,json_extract(command,'$.op') op FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')='produce' ORDER BY rowid").all(users[key].id).map(q=>[q.op,q.delta]);
 const seen=key=>env.db.prepare('SELECT seen FROM society_presence WHERE actor=?').get(users[key].id)?.seen??0;
 return {env,users,read,send,req,presence,buy,leave,bank,receipts,seen,advance:async()=>{clock.worldMs+=shiftMs;clock.motionMs=Math.floor(clock.worldMs/50);await processWorld(env);}};
}
const source=readFileSync(process.env.XILE_PRODUCE_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const oldSource=process.env.XILE_PRODUCE_OLD_UI?readFileSync(process.env.XILE_PRODUCE_OLD_UI,'utf8'):null;
function panel(initial,{send,read,refresh,src=source,loss=false,footing=true}={}){
 const guarded=src.includes('const produceMarketViewCurrent='),ga=src.indexOf(' const produceMarketViewCurrent='),gb=src.indexOf(' const trafficTime=',ga);
 const ca=src.indexOf(guarded?'   const counter=async(op,params,type=\'stall\')': '   let marketPending=false;'),cb=src.indexOf('   if(towns.length>3){',ca);
 const ma=src.indexOf(guarded?'   const produceMarketTicket=':'   marketCard({city,data,button,card,el,dialog,travel,counter,selected:selectedStand});'),mb=src.indexOf('\n   const roomInfo=',ma);assert.ok(ca>0&&cb>ca&&ma>0&&mb>ma);if(guarded)assert.ok(ga>0&&gb>ga);
 return Function('env',`
 const {initial,send,read,refresh,createCityShopCheckout,currentProduceMarketAction,produceMarketNeedsFooting}=env;
 let lastFlight;const marketCard=opts=>env.marketCard({...opts,counter:(...args)=>lastFlight=opts.counter(...args)});
 const world63OwnerPlay=true,world63ReadOnly=false,document=Object.assign(new EventTarget(),{hidden:false,querySelectorAll:()=>[]}),window=new EventTarget(),dialog=Object.assign(new EventTarget(),{open:true,close(){this.open=false;this.dispatchEvent(new Event('close'));}}),notice={},body={contains:r=>r.isConnected};
 let data=initial,city=0,tab=5,busy=false,visualReturnScope=data.visualReturnScope,mapScopeReadState='confirmed',currentLoss=env.loss,hasFooting=env.footing,pending=null;
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,selectedStand=undefined,stallOtherModal=()=>false;
 const roleGeneration=q=>q?.me?.generation,volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&t.cid===data.me.cid&&t.generation===roleGeneration(data)&&dialog.open&&!document.hidden;
 const calls=[],reads=[],positions=[],move=[];let cards=[],controls=[];
 const online={refresh:async()=>{positions.push('presence');return refresh(data.me.cid)},confirmedFooting:()=>hasFooting};
 const sync=async cmd=>{if(cmd){calls.push(cmd);const key=JSON.stringify(cmd);if(pending?.key!==key)pending={key,id:crypto.randomUUID()};const reply=await send(data.me.cid,cmd,pending.id);if(currentLoss){currentLoss=false;throw Error('response lost after actual original commit')};pending=null;data=reply;return reply;}reads.push('GET');data=await read(data.me.cid);return data};
 const node=(tag,text)=>({tag,text,isConnected:true,children:[],selectedIndex:0,_value:'',get value(){return tag==='select'?this.children[this.selectedIndex]?.value??'':this._value},set value(v){this._value=v},setAttribute(k,v){this[k]=v}});
 const el=(root,tag,text)=>{const n=node(tag,text);root.children.push(n);return n};
 const card=(title,detail)=>{const n=node('card',title);n.detail=detail;cards.push(n);return n};
 const button=(root,label,callback,disabled=false)=>{const n={label,callback,disabled,isConnected:true};root.children.push(n);controls.push(n);return n};
 const travel=x=>move.push(x),streetStallCheckout={purchase(){throw Error('not under test')}};
 ${guarded?src.slice(ga,gb):''}
 function render(){for(const n of [...cards,...controls])n.isConnected=false;cards=[];controls=[];const row=card('market',''),marketCity=city,marketScope=visualReturnScope,marketActor=data.me.cid,marketGeneration=roleGeneration(data),streetStallTicket={};
 ${src.slice(ca,cb)}
 ${src.slice(ma,mb)}
 }
 render();
 return {call:label=>{const found=controls.find(x=>x.label===label);if(!found)throw Error('missing '+label+' among '+controls.map(x=>x.label));return found},select:(label,value)=>{const holder=cards.flatMap(q=>q.children).find(q=>q.text===label+' '),select=holder?.children[0];if(!select)throw Error('missing selection '+label);select.selectedIndex=select.children.findIndex(q=>q.value===value);select.onchange?.();},render,lastFlight:()=>lastFlight,view:()=>data,calls,reads,positions,move,notice,setFooting:v=>hasFooting=v,scope:q=>{data=q;visualReturnScope=q.visualReturnScope;render()},phase:${guarded?'()=>produceMarketCheckout.phase({...volunteerScope(),snapshot:data,city,anchor:cards[0]})':'()=>null'}};
 `)({initial,send,read,refresh,createCityShopCheckout,currentProduceMarketAction,produceMarketNeedsFooting,marketCard,loss,footing});
}
const ui=(f,s,options={})=>panel(s,{send:(cid,args,requestId)=>f.send(who(cid),args,requestId),read:cid=>f.read(who(cid)),refresh:cid=>f.presence(who(cid),point(0)),...options});
const buyLabel=row=>'买一份'+row.item;

test('original paid NPC stall response loss holds every other produce action until an explicit read-only reconciliation',async t=>{
 const f=await fixture(t),s=await f.read('A'),[a,b]=s.bazaars[0].filter(q=>q.available);let currentPoint=point(a.index);const h=ui(f,s,{loss:true,refresh:cid=>f.presence(who(cid),currentPoint)});await h.call(buyLabel(a)).callback();assert.equal(f.bank('A'),1000-a.price);assert.equal(h.phase(),'verify');assert.equal(h.call(buyLabel(b)).disabled,true);currentPoint=point(b.index);assert.equal(await h.call(buyLabel(b)).callback(),false);assert.equal(h.calls.length,1);assert.deepEqual(h.positions,['presence']);await h.call('只读刷新菜市场账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);assert.equal(h.view().me.basket[a.item],1);assert.equal(f.bank('A'),1000-a.price);assert.deepEqual(f.receipts('A'),[['buy',-a.price]]);await h.call(buyLabel(b)).callback();assert.equal(f.bank('A'),1000-a.price-b.price);assert.deepEqual(f.receipts('A'),[['buy',-a.price],['buy',-b.price]]);
});
test('actual original footpoint remains required for NPC stall purchase: absent refresh sends nothing; wrong original counter rejected by owner',async t=>{
 const f=await fixture(t),s=await f.read('A'),row=s.bazaars[0][0];const no=ui(f,s,{refresh:async()=>false,footing:false});await no.call(buyLabel(row)).callback();assert.equal(no.calls.length,0);assert.equal(f.bank('A'),1000);const wrong=ui(f,s,{refresh:cid=>f.presence(who(cid),point(3))});await wrong.call(buyLabel(row)).callback();assert.equal(wrong.calls.length,1);assert.equal(f.bank('A'),1000);assert.deepEqual(f.receipts('A'),[]);const ok=ui(f,await f.read('A'),{refresh:cid=>f.presence(who(cid),point(row.index))});await ok.call(buyLabel(row)).callback();assert.equal(f.bank('A'),1000-row.price);assert.equal(ok.view().me.basket[row.item],1);
});
test('original location-free fruit and chosen meal function with real pantry stock even when unrelated position refresh would fail',async t=>{
 const f=await fixture(t),s=await f.read('A'),fruit=s.bazaars[0].find(q=>isMarketFruit(q.item)),goods=s.bazaars[0].filter(q=>!isMarketFruit(q.item)).slice(0,2);await f.buy('A',fruit);for(const q of goods)await f.buy('A',q);await f.leave('A');assert.equal(f.seen('A'),0);const paid=f.bank('A'),before=await f.read('A');assert.equal(before.me.basket[fruit.item],1);const h=ui(f,before,{refresh:async()=>{throw Error('no unnecessary position transport');}});await h.call('吃一份'+fruit.item).callback();assert.deepEqual(h.positions,[]);assert.equal(h.view().me.basket[fruit.item],0);assert.equal(h.view().me.energy,Math.min(100,before.me.energy+5));h.select('食材一',goods[0].item);h.select('食材二',goods[1].item);h.call('做一份营养餐').callback();await h.lastFlight();assert.deepEqual(h.positions,[]);assert.equal(h.view().me.bag[6],1);assert.equal(h.view().me.basket[goods[0].item],0);assert.equal(h.view().me.basket[goods[1].item],0);assert.equal(f.bank('A'),paid);assert.deepEqual(f.receipts('A').slice(-2),[['eatFruit',0],['cook',0]]);
});
test('role changes while original location preflight waits cannot submit a paid operation to current B; busy duplicate also blocked',async t=>{
 const f=await fixture(t),s=await f.read('A'),row=s.bazaars[0][0];let release;const gate=new Promise(r=>release=r);const h=ui(f,s,{refresh:async cid=>{await gate;return f.presence(who(cid),point(row.index));}}),b=h.call(buyLabel(row));const one=b.callback();assert.equal(await b.callback(),false);h.scope(await f.read('B'));release();assert.equal(await one,false);assert.equal(h.calls.length,0);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000);
});
test('actual produce validator preserves original current quote, stock and basket-count rules with no invented location or payment',async t=>{
 const f=await fixture(t),s=await f.read('A'),row=s.bazaars[0][0],cmd={type:'produce',op:'buy',city:0,index:row.index,item:row.item,price:row.price};assert.equal(currentProduceMarketAction(s,0,cmd),true);assert.equal(currentProduceMarketAction(s,0,{...cmd,price:row.price+1}),false);assert.equal(currentProduceMarketAction(s,1,cmd),false);assert.equal(currentProduceMarketAction({...s,account:{deposit:0,frozen:0}},0,cmd),false);assert.equal(currentProduceMarketAction(s,0,{type:'produce',op:'cook',ingredients:['苹果','苹果']}),false);assert.equal(produceMarketNeedsFooting('cook'),false);assert.equal(produceMarketNeedsFooting('eatFruit'),false);for(const op of ['buy','mediate','partner'])assert.equal(produceMarketNeedsFooting(op),true);
});
test('actual original pantry and market cards disable transaction controls during unknown receipt but retain navigation',async t=>{
 const f=await fixture(t),s=await f.read('A'),row=s.bazaars[0][0],fruit=s.bazaars[0].find(q=>isMarketFruit(q.item));await f.buy('A',fruit);await f.buy('A',row);const h=ui(f,await f.read('A'),{loss:true,refresh:cid=>f.presence(who(cid),point(row.index))});await h.call(buyLabel(row)).callback();assert.equal(h.call(buyLabel(row)).disabled,true);assert.equal(h.call('吃一份'+fruit.item).disabled,true);assert.equal(h.call('做一份营养餐').disabled,true);assert.equal(h.call('去菜市场').disabled,false);h.call('去菜市场').callback();assert.equal(h.move.length,1);
});
test('original NPC joint order: real on-site trust, wheat stall and stock required, exactly 12 game coins paid and one unit added',async t=>{
 const f=await fixture(t),s=await f.read('A');await f.send('A',{type:'shop',firm:10,price:s.firms[10].price});const [x,y]=streetStops.home;assert.equal(await f.presence('A',{room:'street',x,y,vehicle:false}),true);await f.send('A',{type:'stall',op:'open',item:10,amount:1,price:500});let initial=await f.read('A');const row=initial.bazaars[0][0];assert.equal(initial.me.stall.city,0);await f.buy('A',row);await f.buy('A',row);initial=await f.read('A');assert.equal(initial.me.marketBonds[row.index],2);assert.equal(initial.me.stall.left,1);const bank=f.bank('A'),h=ui(f,initial,{refresh:cid=>f.presence(who(cid),point(row.index))});await h.call('商量拼单').callback();assert.equal(h.view().me.stall.left,2);assert.equal(f.bank('A'),bank-12);assert.deepEqual(f.receipts('A').at(-1),['partner',-12]);assert.equal(await h.call('商量拼单').callback(),false);assert.equal(h.calls.length,1);assert.equal(f.bank('A'),bank-12);
});
test('original on-site vendor conflict mediation uses actual timed stall event and never charges bank',async t=>{
 const f=await fixture(t),s=await f.read('A');await f.send('A',{type:'shop',firm:10,price:s.firms[10].price});const [x,y]=streetStops.home;assert.equal(await f.presence('A',{room:'street',x,y,vehicle:false}),true);await f.send('A',{type:'stall',op:'open',item:10,amount:1,price:500});let q=await f.read('A');for(let i=0;i<14&&q.me.stall.event!=='conflict';i++){await f.advance();q=await f.read('A');}assert.equal(q.me.stall.event,'conflict','original timed vendor event produced conflict without fabricating outcome');const row=q.bazaars[0].find(v=>v.index===q.me.stall.vendor);assert.equal(row.available,true);const bank=f.bank('A'),h=ui(f,q,{refresh:cid=>f.presence(who(cid),point(row.index))});await h.call('协调摊位').callback();assert.equal(h.view().me.stall.event,'peace');assert.equal(f.bank('A'),bank);assert.deepEqual(f.receipts('A').at(-1),['mediate',0]);
});
if(oldSource)test('actual original source falsely blocks real location-free pantry action when position network fails',async t=>{
 const f=await fixture(t),s=await f.read('A'),fruit=s.bazaars[0].find(q=>isMarketFruit(q.item));await f.buy('A',fruit);await f.leave('A');const h=ui(f,await f.read('A'),{src:oldSource,refresh:async()=>{throw Error('simulated irrelevant position failure')}});await h.call('吃一份'+fruit.item).callback();assert.deepEqual(h.positions,['presence']);assert.equal(h.calls.length,0);assert.equal((await f.read('A')).me.basket[fruit.item],1);
});
if(oldSource)test('actual old market permits different original new paid purchase while prior original receipt is unknown',async t=>{
 const f=await fixture(t),s=await f.read('A'),[a,b]=s.bazaars[0].filter(q=>q.available);let currentPoint=point(a.index);const h=ui(f,s,{src:oldSource,loss:true,refresh:cid=>f.presence(who(cid),currentPoint)});await h.call(buyLabel(a)).callback();assert.equal(f.bank('A'),1000-a.price);currentPoint=point(b.index);await h.call(buyLabel(b)).callback();assert.equal(h.calls.length,2);assert.equal(h.reads.length,0);assert.equal(f.bank('A'),1000-a.price-b.price);assert.deepEqual(f.receipts('A'),[['buy',-a.price],['buy',-b.price]]);
});

const currencyOldPath=process.env.XILE_MARKET_CURRENCY_OLD;
const oldCurrency=currencyOldPath?await import(pathToFileURL(currencyOldPath).href):null;
function quoteCard(snapshot,cardImplementation=marketCard){
 const cards=[],text=[],buttons=[];const node=()=>({children:[],selectedIndex:0});
 cardImplementation({city:0,data:snapshot,button:(root,label,callback,disabled)=>{const q={label,callback,disabled};buttons.push(q);return q},
  card:(name,detail)=>{cards.push({name,detail});return node()},el:(_root,tag,value)=>{if(typeof value==='string')text.push(value);return node()},
  dialog:{close(){}},travel(){},counter(){throw Error('formatting must not submit a transaction')},selected:1});
 return {cards,text,buttons};
}
test('same real original indoor offer and current street-cart seller show the same actual federal-coin quote; both owners pay that exact amount once',async t=>{
 const f=await fixture(t,1),a=await f.read('A'),b=await f.read('B'),row=a.bazaars[0].find(q=>q.cart);assert.ok(row?.available);assert.equal(row.item,'苹果');
 assert.equal(b.bazaars[0].find(q=>q.index===row.index).price,row.price);
 const shown=quoteCard(a).cards.find(q=>q.name.includes(row.name)),greeting=cartAgent(row).greeting;
 assert.ok(shown);assert.ok(shown.detail.includes(row.item+' · '+row.price+' 联邦币 / 份'));assert.ok(greeting.includes('一份 '+row.price+' 联邦币。'));
 if(oldCurrency){const previous=quoteCard(a,oldCurrency.marketCard).cards.find(q=>q.name.includes(row.name)),oldSeller=oldCurrency.cartAgent(row);assert.ok(previous.detail.includes(row.price+' 元 / 份'));assert.ok(oldSeller.greeting.includes('一份 '+row.price+' 元。'));assert.equal(shown.detail,previous.detail.replace(row.price+' 元 / 份',row.price+' 联邦币 / 份'));assert.deepEqual(cartAgent(row),{...oldSeller,greeting:oldSeller.greeting.replace(row.price+' 元。',row.price+' 联邦币。')});}
 const indoor=ui(f,a,{refresh:cid=>f.presence(who(cid),point(row.index))}),first=indoor.call(buyLabel(row));await first.callback();await first.callback();
 const bay=cartBay(0),outdoor=ui(f,b,{refresh:cid=>f.presence(who(cid),{room:'street',x:bay.x,y:bay.y,vehicle:false})}),second=outdoor.call(buyLabel(row));await second.callback();await second.callback();
 assert.equal((await f.read('A')).me.basket[row.item],1);assert.equal((await f.read('B')).me.basket[row.item],1);
 assert.equal(f.bank('A'),1000-row.price);assert.equal(f.bank('B'),1000-row.price);assert.deepEqual(f.receipts('A'),[['buy',-row.price]]);assert.deepEqual(f.receipts('B'),[['buy',-row.price]]);
 assert.deepEqual(indoor.calls.map(q=>q.price),[row.price]);assert.deepEqual(outdoor.calls.map(q=>q.price),[row.price]);
});
