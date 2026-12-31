import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentPeerMarketAction} from '../../site/city2d-society.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {shiftMs,industries} from '../../site/city2d-jobs.js';
const api='/api/world/world63/society',host='https://isolated-player-listings.invalid';
const ids={A:{scope:'a'.repeat(64),cid:'fixture-offer-A',generation:1},B:{scope:'b'.repeat(64),cid:'fixture-offer-B',generation:1},S:{scope:'c'.repeat(64),cid:'fixture-offer-seller',generation:1}};
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:ids[key].scope,me:{...q.me,cid:ids[key].cid,generation:ids[key].generation}});
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());const users={};for(const key of Object.keys(ids))users[key]=await guest(env.db,1000);
 const now=shiftMs*1000,clock={worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(now);for(const [key,u] of Object.entries(users))s.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));const app=world63OwnerEntry({});let serial=0;
 const request=(key,body)=>app.fetch(new Request(host+api,{method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,command,requestId='isolated-player-market-'+(++serial))=>{const r=await request(key,{...command,request:requestId}),q=await r.json();if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key);};
 const read=async key=>{const r=await request(key);assert.equal(r.status,200);return wrap(await r.json(),key);};
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id).deposit;
 const ledger=key=>env.db.prepare("SELECT delta,command FROM society_receipts WHERE actor=? AND (command='sale' OR json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='purchase') ORDER BY rowid").all(users[key].id).map(q=>[q.delta,q.command==='sale'?'sale':'purchase']);
 const stock=async(key,count=1)=>{for(let i=0;i<count;i++){const q=await read(key);await send(key,{type:'shop',firm:6,price:q.firms[6].price});}return read(key);};
 const sell=async(key,price=125)=>{await stock(key);return send(key,{type:'sell',item:6,price});};
 return {env,users,bank,ledger,read,send,stock,sell};
}
const source=readFileSync(process.env.XILE_PEER_MARKET_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const oldSource=process.env.XILE_PEER_MARKET_OLD_UI?readFileSync(process.env.XILE_PEER_MARKET_OLD_UI,'utf8'):null;
function panel(initial,{send,read,src=source,loss=false}={}){
 const guarded=src.includes('const peerMarketTicket=');
 const gateA=src.indexOf(' const peerMarketViewCurrent='),gateB=src.indexOf(' const homeMarketViewCurrent=',gateA);
 const start=src.indexOf(guarded?'   const peerMarketTicket=':'   for(const [item,count] of Object.entries(me.bag||{}))if(count){'),end=src.indexOf("   el(body,'h3',towns[city]+'商铺');",start);assert.ok(start>0&&end>start);if(guarded)assert.ok(gateA>0&&gateB>gateA);
 const make=Function('env',`
 const {initial,send,read,industries,createCityShopCheckout,currentPeerMarketAction}=env;
 const world63OwnerPlay=true,world63ReadOnly=false,document={hidden:false},dialog={open:true},notice={},body={children:[],contains:node=>node.isConnected};
 const visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,tab=5,commandQueue=[],mapScopeReadState='confirmed';
 let data=initial,city=0,busy=false,visualReturnScope=initial.visualReturnScope,controls=[],cards=[],currentLoss=env.loss,gateBlock=null,started=null;
 const calls=[],reads=[];
 const roleGeneration=q=>q?.me?.generation;
 const volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const volunteerCurrent=t=>t.scope===visualReturnScope&&t.cid===data.me.cid&&t.generation===roleGeneration(data)&&dialog.open&&!document.hidden;
 const cityShopRoleCurrent=t=>volunteerCurrent(t)&&data.visualReturnScope===t.scope;
 const sync=async args=>{if(args){calls.push(args);const result=await send(data.me.cid,args);if(currentLoss){currentLoss=false;throw Error('isolated response loss after real original commit');}data=result;return result;}reads.push('GET');data=await read(data.me.cid);visualReturnScope=data.visualReturnScope;render();return data;};
 const node=(tag,text)=>({tag,text,isConnected:true,children:[],value:'',get valueAsNumber(){return Number(this.value)},reportValidity(){const n=Number(this.value);return Number.isSafeInteger(n)&&n>=1&&(!this.max||n<=this.max)},setAttribute(k,v){this[k]=v;}});
 const el=(parent,tag,text)=>{const item=node(tag,text);parent.children.push(item);return item;};
 const card=(title,description)=>{const item=node('card',title);item.description=description;cards.push(item);return item;};
 const button=(parent,label,callback,disabled=false)=>{const item={label,callback,disabled,isConnected:true,parent};parent.children.push(item);controls.push(item);return item;};
 const action=(root,label,type,args={},disabled=false)=>button(root,label,()=>sync({type,...args}),disabled||data.paused);
 const towns=['original city'],isMarketStock=()=>false,stallBlocked=true,counter=()=>{throw Error('unrelated')};
 ${guarded?src.slice(gateA,gateB):''}
 function render(){for(const node of [...cards,...controls])node.isConnected=false;cards=[];controls=[];const me=data.me,marketCity=city,row=card('market','');
 ${src.slice(start,end)}
 }
 render();
 return {render,call:label=>{const b=controls.find(x=>x.label===label);if(!b)throw Error('missing '+label);return b;},setInput:(label,value)=>{const item=cards.flatMap(q=>q.children).find(n=>n['aria-label']===label);if(!item)throw Error('missing input '+label);item.value=String(value);},scope(snapshot){data=snapshot;visualReturnScope=snapshot.visualReturnScope;render()},view:()=>data,calls,reads,notice,phase:${guarded?'()=>peerMarketCheckout.phase({...volunteerScope(),snapshot:data,city,anchor:cards[0]})':'()=>null'},busy:v=>busy=v};
 `);
 return make({initial,send,read,industries,createCityShopCheckout,currentPeerMarketAction,loss});
}
const who=cid=>Object.keys(ids).find(k=>ids[k].cid===cid);
const ui=(f,s,options={})=>panel(s,{send:(cid,args)=>f.send(who(cid),args),read:cid=>f.read(who(cid)),...options});
const offer=q=>q.offers.find(o=>o.mine===true)??q.offers[0];

test('actual original A page cannot charge current B after identity/snapshot changes; current B manual choice still works',async t=>{
 const f=await fixture(t),listed=await f.sell('S'),sale=listed.me.offer.id,initial=await f.read('A');const h=ui(f,initial),button=h.call('买下');const startS=f.bank('S');h.scope(await f.read('B'));assert.equal(await button.callback(),false);assert.equal(h.calls.length,0);assert.equal(f.bank('B'),1000);assert.equal(f.bank('A'),1000);assert.equal(f.bank('S'),startS);
 const reply=await h.call('买下').callback();assert.equal(reply.me.bag[6],1);assert.equal(f.bank('B'),875);assert.equal(f.bank('S'),startS+125);assert.deepEqual(f.ledger('B'),[[-125,'purchase']]);assert.deepEqual(f.ledger('S'),[[125,'sale']]);assert.equal((await f.read('B')).offers.some(o=>o.id===sale),false);
});
test('same role a rapid second purchase while original owner transfer is in flight produces only one real receipt',async t=>{
 const f=await fixture(t);await f.sell('S');const s=await f.read('A'),startS=f.bank('S');let release;const gate=new Promise(r=>release=r);const h=ui(f,s,{send:async(cid,args)=>{await gate;return f.send(who(cid),args);}}),b=h.call('买下');const first=b.callback();assert.equal(h.phase(),'busy');assert.equal(await b.callback(),false);assert.equal(h.calls.length,1);release();await first;assert.equal(f.bank('A'),875);assert.equal(f.bank('S'),startS+125);assert.deepEqual(f.ledger('A'),[[-125,'purchase']]);
});
test('lost original paid purchase response blocks other actions until one read-only recovery, without repeating debit',async t=>{
 const f=await fixture(t);await f.sell('S');const s=await f.read('A'),startS=f.bank('S'),h=ui(f,s,{loss:true});await h.call('买下').callback();assert.equal(h.phase(),'verify');assert.equal(f.bank('A'),875);assert.equal(f.bank('S'),startS+125);assert.equal(await h.call('买下').callback(),false);assert.equal(h.calls.length,1);await h.call('只读刷新玩家挂单账目').callback();assert.deepEqual(h.reads,['GET']);assert.equal(h.calls.length,1);assert.equal(h.phase(),'ready');assert.equal(h.view().me.bag[6],1);assert.deepEqual(f.ledger('A'),[[-125,'purchase']]);
});
test('all original UI player listing and counteroffer actions use the same guarded owner and settle actual agreed amount',async t=>{
 const f=await fixture(t);const original=await f.stock('S',2),startS=f.bank('S'),seller=ui(f,original);seller.setInput('挂单单价',125);await seller.call('上架一份').callback();const listed=seller.view(),sale=listed.me.offer.id;assert.equal(listed.me.bag[6],1);seller.setInput('挂单 '+sale+' 的新单价',127);await seller.call('保存新价格').callback();assert.equal(offer(seller.view()).price,127);
 const buyer=ui(f,await f.read('A'));buyer.setInput('挂单 '+sale+' 的还价单价',83);await buyer.call('提交还价').callback();assert.equal(f.bank('A'),1000);assert.equal(buyer.view().offers[0].myBid.accepted,false);
 seller.scope(await f.read('S'));await seller.call('同意 83 联邦币还价').callback();assert.equal(f.bank('S'),startS);buyer.scope(await f.read('A'));assert.equal(buyer.view().offers[0].myBid.accepted,true);await buyer.call('按议价 83 联邦币买下').callback();assert.equal(f.bank('A'),917);assert.equal(f.bank('S'),startS+83);assert.deepEqual(f.ledger('A'),[[-83,'purchase']]);assert.deepEqual(f.ledger('S'),[[83,'sale']]);assert.equal(buyer.view().me.bag[6],1);
 seller.scope(await f.read('S'));seller.setInput('挂单单价',99);await seller.call('上架一份').callback();assert.equal(seller.view().me.bag[6],0);await seller.call('撤单').callback();assert.equal(seller.view().me.bag[6],1);assert.equal(seller.view().me.offer,undefined);assert.equal(f.bank('S'),startS+83);
});
test('original quote, owner, eligible bid, available bag and balance remain exact prerequisites; no misleading city restriction',async t=>{
 const f=await fixture(t),s=await f.sell('S'),sale=s.me.offer.id,a=await f.read('A');assert.equal(currentPeerMarketAction(a,62,{type:'purchase',sale,price:125}),true,'same original nationwide listing outside selected city remains eligible');
 for(const args of [{type:'purchase',sale,price:124},{type:'purchase',sale,price:125,bid:1},{type:'purchase',sale:sale+1,price:125},{type:'withdrawOffer',sale,price:125},{type:'repriceOffer',sale,previousPrice:125,price:120},{type:'acceptBargain',sale,previousPrice:125,price:80,bid:1},{type:'sell',item:6,price:125},{type:'offerBargain',sale,previousPrice:125,price:125}])assert.equal(currentPeerMarketAction(a,0,args),false);
 assert.equal(currentPeerMarketAction({...a,account:{...a.account,deposit:20}},0,{type:'purchase',sale,price:125}),false);assert.equal(currentPeerMarketAction({...a,account:{...a.account,frozen:1}},0,{type:'purchase',sale,price:125}),false);assert.equal(currentPeerMarketAction(s,0,{type:'purchase',sale,price:125}),false);assert.equal(currentPeerMarketAction(s,0,{type:'withdrawOffer',sale,price:125}),true);assert.equal(currentPeerMarketAction(s,0,{type:'repriceOffer',sale,previousPrice:120,price:130}),false);assert.equal(f.bank('A'),1000);
});
test('detached original selling, reprice, bid and buy callbacks cannot submit another role or old snapshot; generic unrelated sync untouched',async t=>{
 const f=await fixture(t),s=await f.stock('A'),a=ui(f,s);a.setInput('挂单单价',125);const old=a.call('上架一份');const b=await f.stock('B');a.scope(b);assert.equal(await old.callback(),false);assert.equal(a.calls.length,0);assert.equal((await f.read('B')).me.offer,undefined);assert.equal((await f.read('B')).me.bag[6],1);
 const posted=await f.send('A',{type:'sell',item:6,price:125});const buyer=ui(f,await f.read('B'));buyer.setInput('挂单 '+posted.me.offer.id+' 的还价单价',80);const bid=buyer.call('提交还价');buyer.scope(await f.read('B'));assert.equal(await bid.callback(),false);assert.equal(buyer.calls.length,0);assert.equal(f.bank('B'),b.account.deposit);
 const seller=ui(f,posted);seller.setInput('挂单 '+posted.me.offer.id+' 的新单价',120);const reprice=seller.call('保存新价格');seller.scope(await f.read('A'));assert.equal(await reprice.callback(),false);assert.equal(seller.calls.length,0);assert.equal((await f.read('A')).me.offer.price,125);
});
if(oldSource)test('actual original detached A button submits the currently authenticated B original purchase and debits B in SQLite fixture only',async t=>{
 const f=await fixture(t);await f.sell('S');const seller=f.bank('S'),h=ui(f,await f.read('A'),{src:oldSource});const b=h.call('买下');h.scope(await f.read('B'));await b.callback();assert.equal(h.calls.length,1);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),875);assert.equal(f.bank('S'),seller+125);assert.deepEqual(f.ledger('B'),[[-125,'purchase']]);
});

test('the price printed on a listing survives in-place updates until a new explicit choice',async t=>{
 const f=await fixture(t),s=await f.sell('S'),sale=s.me.offer.id;
 const seller=ui(f,s),a=await f.read('A'),buyer=ui(f,a);
 seller.setInput('挂单 '+sale+' 的新单价',130);
 buyer.setInput('挂单 '+sale+' 的还价单价',99);
 // Both current objects now satisfy the new base price. Neither button
 // was rendered at that price, even though the role and snapshot match.
 offer(s).price=s.me.offer.price=127;offer(a).price=127;
 await seller.call('保存新价格').callback();await buyer.call('提交还价').callback();
 for(const panel of [seller,buyer]){
  assert.deepEqual(panel.calls,[]);assert.match(panel.notice.textContent,/未提交/);
 }
 seller.scope(await f.read('S'));seller.setInput('挂单 '+sale+' 的新单价',130);
 await seller.call('保存新价格').callback();
 assert.deepEqual(seller.calls,[{type:'repriceOffer',sale,previousPrice:125,price:130}]);
});

test('a new accepted bid, a duplicate ID or changed inventory invalidates only the displayed controls',async t=>{
 const f=await fixture(t),s=await f.sell('S'),sale=s.me.offer.id;
 await f.send('A',{type:'offerBargain',sale,previousPrice:125,price:80});
 const a=await f.read('A'),buyer=ui(f,a),b=await f.read('B'),other=ui(f,b);
 buyer.setInput('挂单 '+sale+' 的还价单价',75);
 offer(a).myBid.accepted=true;
 await buyer.call('提交还价').callback();
 b.offers.push({...offer(b)});await other.call('买下').callback();
 const sellerState=await f.read('S'),seller=ui(f,sellerState);
 offer(sellerState).bids.push({...offer(sellerState).bids[0]});
 await seller.call('同意 80 联邦币还价').callback();
 const stock=await f.stock('B',2),owner=ui(f,stock);stock.me.bag[6]--;
 await owner.call('上架一份').callback();
 for(const view of [buyer,other,seller,owner]){
  assert.deepEqual(view.calls,[]);assert.match(view.notice.textContent,/未提交/);
 }
});

test('a removed or disabled button cannot submit from an attached card, even with the original quote',async t=>{
 const f=await fixture(t);await f.sell('S');
 const snapshot=await f.read('A'),buyer=ui(f,snapshot),control=buyer.call('买下');
 control.isConnected=false;assert.equal(control.parent.isConnected,true);
 await control.callback();control.isConnected=true;control.disabled=true;await control.callback();
 assert.deepEqual(buyer.calls,[]);
 snapshot.offers.push({...offer(snapshot)});buyer.render();
 assert.throws(()=>buyer.call('买下'),/missing/);
 snapshot.offers.pop();buyer.render();await buyer.call('买下').callback();
 assert.equal(buyer.calls.length,1);
});

test('official POST without overview scope requires a same-role GET and no second command',async t=>{
 const f=await fixture(t),s=await f.sell('S');
 const seller=ui(f,s,{send:async(cid,args)=>{
  const d=await f.send(who(cid),args);delete d.visualReturnScope;return d;
 }});
 await seller.call('撤单').callback();
 assert.equal(seller.calls.length,1);assert.deepEqual(seller.reads,['GET']);
 assert.equal(seller.phase(),'ready');assert.equal(seller.view().me.bag[6],1);
});
test('an unscoped reply cannot adopt another role or bypass a failed follow-up read',async t=>{
 const f=await fixture(t),s=await f.sell('S');
 const seller=ui(f,s,{send:async(cid,args)=>{
  const d=await f.send(who(cid),args);delete d.visualReturnScope;return d;
 },read:async()=>{throw Error('overview unavailable')}});
 await seller.call('撤单').callback();
 assert.equal(seller.calls.length,1);assert.deepEqual(seller.reads,['GET']);assert.equal(seller.phase(),'verify');
 seller.scope(await f.read('S'));seller.busy(true);seller.render();seller.busy(false);
 assert.equal(seller.call('只读刷新玩家挂单账目').disabled,false);
 assert.equal(seller.calls.length,1);
});
test('a new role on the confirmation GET gets its own controls without adopting the previous receipt',async t=>{
 const f=await fixture(t),s=await f.sell('S');
 const seller=ui(f,s,{send:async(cid,args)=>{
  const d=await f.send(who(cid),args);delete d.visualReturnScope;return d;
 },read:()=>f.read('A')});
 await seller.call('撤单').callback();
 assert.equal(seller.view().me.cid,ids.A.cid);assert.equal(seller.calls.length,1);
 assert.equal(seller.phase(),'ready');assert.equal(seller.notice.textContent,undefined);
 seller.scope(await f.read('S'));assert.equal(seller.phase(),'verify');
});
