import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentCompanyManagement} from '../../site/city2d-society.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {processWorld} from '../society/worker.mjs';
import {readState,writeState} from '../society/storage.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {industries,towns,address,shiftMs} from '../../site/city2d-jobs.js';
const host='https://isolated-original-company-reopen.invalid',api='/api/world/world63/society';
const ids={A:{scope:'a'.repeat(64),cid:'fixture-reopen-A',generation:1},B:{scope:'b'.repeat(64),cid:'fixture-reopen-B',generation:1},S:{scope:'c'.repeat(64),cid:'fixture-reopen-S',generation:1}};
const who=cid=>Object.keys(ids).find(k=>ids[k].cid===cid);
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:ids[key].scope,me:{...q.me,cid:ids[key].cid,generation:ids[key].generation}});
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());const users={};for(const k of Object.keys(ids))users[k]=await guest(env.db,3000);
 const now=shiftMs*1000,clock={worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);for(const [key,u] of Object.entries(users))state.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));const app=world63OwnerEntry({});let serial=0;
 const req=(key,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,args,request='isolated-company-reopen-'+(++serial))=>{const r=await req(key,api,{...args,request}),q=await r.json();if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key);};
 const read=async key=>{const r=await req(key,api);assert.equal(r.status,200);return wrap(await r.json(),key);};
 const presence=async(key,room,x,y)=>{const r=await req(key,api+'/presence',{room,x,y,vehicle:false});return r.status===200;};
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id).deposit;
 const receipts=(key,action)=>env.db.prepare("SELECT delta,json_extract(command,'$.type') kind FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')=? ORDER BY rowid").all(users[key].id,action).map(q=>q.delta);
 const found=async(name)=>{const q=await send('S',{type:'found',city:0,sector:6,name});const firm=q.firms.findIndex(x=>x.name===name);assert.ok(firm>=towns.length*12&&q.firms[firm].mine);return firm;};
 // Synthetic post-bankruptcy fixture, using a real original founding and loan first.
 // Existing repository succession tests likewise seed a settled closed business and worker votes.
 const closed=async(name,cooperative=false)=>{
  const firm=await found(name);await send('S',{type:'loan',firm});const {state:s,version,previous}=await readState(env.XILE_DB),f=s.firms[firm];
  for(let n=firm*5;n<firm*5+5;n++){if(cooperative){const v=s.npcs[n];const amount=Math.max(0,80-v.funds);assert.ok(f.cash>=amount);f.cash-=amount;v.funds+=amount;v.trust=Math.max(v.trust,65);}}
  s.treasury+=f.cash;f.cash=0;f.open=false;f.hiring=false;f.closedAt=s.tick;
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,version+1,previous));
  const q=await read('A');assert.ok(q.firms[firm].succession&&!q.firms[firm].succession.waiting);return firm;
 };
 const freight=async(name)=>{
  const firm=await found(name),supplier=12+industries[6].input;await send('S',{type:'contract',firm,source:supplier});let q=await read('S');
  for(let i=0;i<5&&!q.firms[firm].freight;i++){clock.worldMs+=shiftMs;clock.motionMs=Math.floor(clock.worldMs/50);await processWorld(env);q=await read('S');}
  assert.ok(q.firms[firm].freight&&q.firms[firm].freight.carrier!==8&&q.weather[0].pass);return firm;
 };
 const employee=async key=>{
  // Pass the original simulated job assessment, not a fabricated role or certificate.
  const answers={'哪项属于本岗职责？':'运输麦粮','三角形内角和是多少度？':'180','3x + 2 = 17，x 是多少？':'5','一项支出从 80 增至 100，涨幅是？':'25%','两个独立事件概率各为一半，同时发生的概率是？':'1/4','比较教学方法时，哪项最能减少分组偏差？':'随机分组','采集到与假设相反的数据，应该怎样处理？':'保留并解释'};
  let exam=await send(key,{type:'exam',op:'begin',firm:8,role:1});
  while(exam.me.exam){const q=exam.me.exam.question,answer=q.choices.indexOf(answers[q.title]);assert.ok(answer>=0);exam=await send(key,{type:'exam',op:'answer',firm:8,role:1,ticket:q.ticket,answer});}
  assert.equal(exam.me.certificates['8-1'],true);
  const role=await send(key,{type:'apply',firm:8,role:1});assert.equal(role.me.firm,8);
  assert.equal(await presence(key,address(0,8).id+':1',420,250),true);
  await send(key,{type:'start'});const done=await send(key,{type:'duty'});assert.equal(done.me.work.done,true);return done;
 };
 return {env,users,read,send,req,bank,receipts,found,closed,freight,employee};
}
const source=readFileSync(process.env.XILE_REOPEN_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const oldSource=process.env.XILE_REOPEN_OLD_UI?readFileSync(process.env.XILE_REOPEN_OLD_UI,'utf8'):null;
function panel(initial,firmIndex,{send,read,src=source,loss=false}={}){
 const guarded=src.includes('companyAction(box,\'接手经营 '),ga=src.indexOf(' const companyViewCurrent='),gb=src.indexOf(' const stallOtherModal=',ga);
 const ta=src.indexOf('    const companyTicket='),tb=src.indexOf("    el(r,'p','公司资金 '",ta),aa=src.indexOf('    if(f.succession){',tb),ab=src.indexOf('    if(f.mine&&f.open){',aa);assert.ok(ga>0&&gb>ga&&ta>0&&tb>ta&&aa>0&&ab>aa);
 return Function('env',`
 const {initial,firmIndex,send,read,createCityShopCheckout,currentCompanyManagement}=env;
 const world63OwnerPlay=true,world63ReadOnly=false,document={hidden:false},dialog={open:true},notice={},body={contains:r=>r.isConnected};
 let data=initial,city=0,sector=6,firm=firmIndex,tab=2,busy=false,visualReturnScope=initial.visualReturnScope,mapScopeReadState='confirmed',currentLoss=env.loss,controls=[],cards=[];
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const roleGeneration=q=>q?.me?.generation,volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&t.cid===data.me.cid&&t.generation===roleGeneration(data)&&dialog.open&&!document.hidden;
 const calls=[],reads=[];
 const sync=async args=>{if(args){calls.push(args);const q=await send(data.me.cid,args);if(currentLoss){currentLoss=false;throw Error('lost response after original commit')};data=q;return q;}reads.push('GET');data=await read(data.me.cid);return data;};
 const node=(tag,text)=>({tag,text,isConnected:true,children:[]}),el=(root,tag,text)=>{const item=node(tag,text);root.children.push(item);return item},card=(name,detail)=>{const item=node('card',name);item.detail=detail;cards.push(item);return item};
 const button=(host,label,callback,disabled=false)=>{const item={label,callback,disabled,isConnected:true};host.children.push(item);controls.push(item);return item};
 const action=(host,label,type,args={},disabled=false)=>button(host,label,()=>sync({type,...args}),disabled||data.paused);
 ${src.slice(ga,gb)}
 function render(){for(const q of [...cards,...controls])q.isConnected=false;cards=[];controls=[];const f=data.firms[firm],me=data.me,work=me.work,employer=data.firms[me.firm],r=card('company','');
 ${src.slice(ta,tb)}
 ${src.slice(aa,ab)}
 }
 render();return {call:label=>{const b=controls.find(q=>q.label===label);if(!b)throw Error('missing '+label+' among '+controls.map(q=>q.label));return b;},find:label=>controls.find(q=>q.label===label),scope:q=>{data=q;visualReturnScope=q.visualReturnScope;render();},view:()=>data,phase:()=>companyCheckout.phase({...volunteerScope(),snapshot:data,city,sector,firm,anchor:cards[0]}),calls,reads,notice,guarded:${guarded}};
 `)({initial,firmIndex,send,read,createCityShopCheckout,currentCompanyManagement,loss});
}
const ui=(f,q,i,options={})=>panel(q,i,{send:(cid,args)=>f.send(who(cid),args),read:cid=>f.read(who(cid)),...options});
const takeoverLabel=(price,modern=true)=>'接手经营 '+price+(modern?' 联邦币':'');
const rescueLabel=price=>'资助合作社 '+price+' 联邦币';
const rerouteLabel='改道 · 公司支付 5 联邦币';

test('actual closed original company cannot be acquired via detached A screen under current B; verified B manual choice transfers ownership once',async t=>{
 const f=await fixture(t),firm=await f.closed('隔离重开接手'),s=await f.read('A'),price=s.firms[firm].succession.price,h=ui(f,s,firm),old=h.call(takeoverLabel(price)),bankBefore=s.firms[3].cash;h.scope(await f.read('B'));await old.callback();assert.equal(h.calls.length,0);assert.equal(f.bank('A'),3000);assert.equal(f.bank('B'),3000);assert.equal((await f.read('S')).firms[firm].open,false);await h.call(takeoverLabel(price)).callback();assert.equal(h.calls.length,1);const final=await f.read('B');assert.equal(final.firms[firm].mine,true);assert.equal(final.firms[firm].open,true);assert.equal(final.firms[firm].debt,0);assert.equal(f.bank('B'),3000-price);assert.equal(final.firms[3].cash,bankBefore+550);assert.deepEqual(f.receipts('B','takeover'),[-price]);assert.equal((await f.read('S')).firms[firm].mine,false);
});
test('original takeover committed but reply lost: stale restart controls stay blocked until explicit read-only owner/debt verification',async t=>{
 const f=await fixture(t),firm=await f.closed('隔离未知复业'),s=await f.read('A'),price=s.firms[firm].succession.price,h=ui(f,s,firm,{loss:true});await h.call(takeoverLabel(price)).callback();assert.equal(h.phase(),'verify');assert.equal(f.bank('A'),3000-price);assert.equal(h.call(takeoverLabel(price)).disabled,true);await h.call(takeoverLabel(price)).callback();assert.equal(h.calls.length,1);await h.call('只读刷新经营账目').callback();assert.deepEqual(h.reads,['GET']);assert.equal(h.phase(),'ready');assert.equal(h.view().firms[firm].mine,true);assert.equal(h.view().firms[firm].debt,0);assert.deepEqual(f.receipts('A','takeover'),[-price]);
});
test('original eligible rescue uses actual worker vote contribution, clears debt and never grants donor ownership',async t=>{
 const f=await fixture(t),firm=await f.closed('隔离合作社复业',true),s=await f.read('A'),p=s.firms[firm].succession,h=ui(f,s,firm);assert.equal(p.votes,5);assert.equal(p.eligible,true);let release;const g=new Promise(r=>release=r),x=ui(f,s,firm,{send:async(cid,args)=>{await g;return f.send(who(cid),args)}}),b=x.call(rescueLabel(p.relief));const pending=b.callback();await b.callback();assert.equal(x.calls.length,1);release();await pending;const result=await f.read('A');assert.equal(result.firms[firm].collective,true);assert.equal(result.firms[firm].mine,false);assert.equal(result.firms[firm].debt,0);assert.equal(result.firms[firm].open,true);assert.equal(f.bank('A'),3000-p.relief);assert.deepEqual(f.receipts('A','rescue'),[-p.relief]);
});
test('real original company cross-city contract dispatch and local reroute move only original 5 company funds, not player bank',async t=>{
 const f=await fixture(t),firm=await f.freight('隔离原货运改道'),s=await f.read('S'),bank=f.bank('S'),cash=s.firms[firm].cash,carrier=s.firms[8].cash,h=ui(f,s,firm);assert.notEqual(s.firms[firm].freight.carrier,8);await h.call(rerouteLabel).callback();const result=h.view();assert.equal(h.calls.length,1);assert.equal(result.firms[firm].freight.carrier,8);assert.equal(result.firms[firm].cash,cash-5);assert.equal(result.firms[8].cash,carrier+5);assert.equal(f.bank('S'),bank);assert.deepEqual(f.receipts('S','reroute'),[0]);
});
test('old company card cannot spend when role becomes actual eligible logistics worker; present original worker may deliberately reroute once',async t=>{
 const f=await fixture(t),firm=await f.freight('隔离原物流角色'),owner=await f.read('S'),h=ui(f,owner,firm),old=h.call(rerouteLabel),q=await f.employee('B');assert.equal(q.me.firm,8);assert.equal(q.me.work.done,true);const cash=q.firms[firm].cash,carrier=q.firms[8].cash;h.scope(q);await old.callback();assert.equal(h.calls.length,0);assert.equal((await f.read('B')).firms[firm].cash,cash);await h.call(rerouteLabel).callback();assert.equal(h.view().me.work.rerouted,true);assert.equal(h.view().firms[firm].cash,cash-5);assert.equal(h.view().firms[8].cash,carrier+5);const b=h.find(rerouteLabel);if(b)assert.equal(b.disabled,true);assert.equal(h.calls.length,1);assert.deepEqual(f.receipts('B','reroute'),[0]);
});
test('existing original plan, round, waiting, votes, wallet and original logistics conditions reject stale or unauthorized attempts without changing any rule',async t=>{
 const f=await fixture(t),i=await f.closed('隔离复业原报价'),s=await f.read('A'),p=s.firms[i].succession,v=cmd=>currentCompanyManagement(s,0,6,i,cmd);assert.equal(v({type:'takeover',firm:i,price:p.price,round:p.round}),true);assert.equal(v({type:'takeover',firm:i,price:p.price+1,round:p.round}),false);assert.equal(v({type:'takeover',firm:i,price:p.price,round:p.round+1}),false);assert.equal(v({type:'rescue',firm:i,price:p.relief,round:p.round}),false);assert.equal(currentCompanyManagement({...s,account:{deposit:1,frozen:0}},0,6,i,{type:'takeover',firm:i,price:p.price,round:p.round}),false);const j=await f.freight('隔离货运条件'),owner=await f.read('S'),other=await f.read('A');assert.equal(currentCompanyManagement(owner,0,6,j,{type:'reroute',firm:j}),true);assert.equal(currentCompanyManagement(other,0,6,j,{type:'reroute',firm:j}),false);const noMoney=structuredClone(owner);noMoney.firms[j].cash=4;assert.equal(currentCompanyManagement(noMoney,0,6,j,{type:'reroute',firm:j}),false);const noRoad=structuredClone(owner);noRoad.weather[0].pass=false;assert.equal(currentCompanyManagement(noRoad,0,6,j,{type:'reroute',firm:j}),false);assert.equal(f.bank('A'),3000);
});
test('detached A cooperative rescue cannot debit current B; explicitly current B original rescue retains no donor ownership',async t=>{
 const f=await fixture(t),firm=await f.closed('隔离陈旧合作社卡',true),s=await f.read('A'),p=s.firms[firm].succession,h=ui(f,s,firm),old=h.call(rescueLabel(p.relief));h.scope(await f.read('B'));await old.callback();assert.equal(h.calls.length,0);assert.equal(f.bank('B'),3000);assert.equal(f.bank('A'),3000);await h.call(rescueLabel(p.relief)).callback();assert.equal(h.view().firms[firm].collective,true);assert.equal(h.view().firms[firm].mine,false);assert.equal(f.bank('B'),3000-p.relief);assert.deepEqual(f.receipts('B','rescue'),[-p.relief]);
});
if(oldSource)test('actual original detached owner reroute button consumes later legal logistics B authority and moves company funds',async t=>{
 const f=await fixture(t),firm=await f.freight('隔离旧源货运'),h=ui(f,await f.read('S'),firm,{src:oldSource}),old=h.call('改道 · 公司支付 5'),q=await f.employee('B'),cash=q.firms[firm].cash,carrier=q.firms[8].cash,bank=f.bank('B');h.scope(q);await old.callback();assert.equal(h.calls.length,1);assert.equal(h.view().me.work.rerouted,true);assert.equal(h.view().firms[firm].cash,cash-5);assert.equal(h.view().firms[8].cash,carrier+5);assert.equal(f.bank('B'),bank);assert.deepEqual(f.receipts('B','reroute'),[0]);
});
if(oldSource)test('actual original detached takeover action acquires old company using current B money and ownership in isolated original ledger only',async t=>{
 const f=await fixture(t),firm=await f.closed('隔离旧源错误'),s=await f.read('A'),price=s.firms[firm].succession.price,h=ui(f,s,firm,{src:oldSource}),old=h.call(takeoverLabel(price,false));h.scope(await f.read('B'));await old.callback();assert.equal(h.calls.length,1);assert.equal(f.bank('A'),3000);assert.equal(f.bank('B'),3000-price);assert.equal((await f.read('B')).firms[firm].mine,true);assert.deepEqual(f.receipts('B','takeover'),[-price]);
});
