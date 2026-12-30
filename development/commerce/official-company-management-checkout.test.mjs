import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentCompanyManagement} from '../../site/city2d-society.js';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {industries,towns} from '../../site/city2d-jobs.js';

const scope='a'.repeat(64),cid='isolated-company-owner',city=0,sector=6;
const wrap=(q,identity=cid,generation=1)=>({...q,preview:false,visualReturnScope:scope,me:{...q.me,cid:identity,generation}});
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50,paused:false});
 const {id}=await guest(env.db,3000);
 const founded=await processWorld(env,id,{type:'found',city,sector,name:'隔离经营验收店',request:'isolated-company-founded-001'});
 const firm=founded.firms.findIndex(q=>q.mine);
 assert.ok(firm>=0);let serial=0;
 return {firm,read:async()=>wrap(await processWorld(env,id)),send:async cmd=>wrap(await processWorld(env,id,{...cmd,request:'isolated-company-command-'+(++serial)})),
  deposit:()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,
  receipts:()=>env.db.prepare("SELECT json_extract(command,'$.type') type,delta FROM society_receipts WHERE actor=? ORDER BY rowid").all(id)};
}
const source=readFileSync(process.env.XILE_COMPANY_CHECKOUT_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
function between(a,b,start=0){const i=source.indexOf(a,start),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i,{a,b});return source.slice(i,j)}
const gateStart=source.indexOf(' const companyViewCurrent=');
const gateBlock=gateStart>=0?between(' const companyViewCurrent=',source.includes(' const stallOtherModal=')?' const stallOtherModal=':" dialog.addEventListener('close',()=>overviewGrace.clear());"):'';
const uiStart=source.indexOf('    const companyTicket=');
const ticketBlock=uiStart>=0?between('    const companyTicket=',"    el(r,'p','公司资金 "):'';
const actionsBlock=between('    if(f.mine&&f.open){','    if(sector>=3&&f.open){',source.indexOf("el(r,'p','公司资金 "));
const foundBlock=between("     const box=card('在'+towns[city]+'创办'","    }else el(body,'p','切换至金融",source.indexOf("el(r,'p','公司资金 "));
function dom(root,tag,text=''){
 const node={tag,text,disabled:false,children:[],parent:root,
  get isConnected(){return this.tag==='root'||!!this.parent?.isConnected},append(...items){for(const n of items){n.parent=this;this.children.push(n)}},
  replaceChildren(){this.children.forEach(n=>n.parent=null);this.children=[]},
  contains(n){return this===n||this.children.some(c=>c.contains(n))}};
 if(root)root.append(node);return node;
}
function actualPanel(initial,firmIndex,{send,read}){
 const app=Function('env',`
 const {initial,firmIndex,send,read,scope,industries,towns,dom,createCityShopCheckout,currentCompanyManagement}=env;
 const body=dom(null,'root'),document={hidden:false},dialog={open:true},notice={};
 const world63OwnerPlay=true,world63ReadOnly=false;
 let data=initial,city=0,sector=6,firm=firmIndex,tab=2,mapScopeReadState='confirmed',visualReturnScope=scope,busy=false;
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const roleGeneration=q=>q?.me?.generation;
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&
  t.cid===data.me.cid&&t.generation===data.me.generation&&dialog.open&&!document.hidden;
 const el=(p,tag,text='')=>dom(p,tag,text),card=(title,detail)=>{const n=el(body,'article',title);el(n,'p',detail);return n},
  button=(p,label,fn,disabled=false)=>{const b=el(p,'button',label);b.onclick=fn;b.disabled=disabled;return b},
  action=(p,label,type,args={},disabled=false)=>button(p,label,()=>sync({type,...args}),disabled||data.paused);
 const sync=async command=>{const q=await(command?send(command):read());if(q&&!q.error)data=q;return q};
 `+gateBlock+`
 function render(){body.replaceChildren();const f=data.firms[firm],firms=data.firms,s=industries[sector],r=card('company','');`+
 ticketBlock+actionsBlock+foundBlock+`}
 return {render,body,notice,update:x=>data=x,busy:b=>busy=b,role:x=>data=x,readState:x=>mapScopeReadState=x,tab:x=>tab=x,
   firm:x=>firm=x,latest:()=>data};
 `);
 return app({initial,firmIndex,send,read,scope,industries,towns,dom,createCityShopCheckout,currentCompanyManagement});
}
function input(n){if(n.tag==='input')return n;for(const q of n.children){const r=input(q);if(r)return r}return null}
function find(n,label){if(n.tag==='button'&&n.text.startsWith(label))return n;for(const q of n.children){const r=find(q,label);if(r)return r}return null}
const button=(p,label)=>find(p.body,label);
async function wait(condition){for(let i=0;i<80&&!condition();i++)await new Promise(r=>setTimeout(r,5));assert.ok(condition())}
test('actual enterprise UI refuses a single click when unrelated shared operation is busy, transient or old role/firm',async t=>{
 const f=await fixture(t),initial=await f.read(),requests=[];
 const p=actualPanel(initial,f.firm,{send:async cmd=>{requests.push(cmd);return initial},read:f.read});p.render();
 const control=button(p,'注资 100');assert.ok(control&&!control.disabled);
 p.busy(true);await control.onclick();assert.equal(requests.length,0);
 p.busy(false);p.render();const stale=button(p,'注资 100');p.readState('transient');await stale.onclick();assert.equal(requests.length,0);
 p.readState('confirmed');p.render();const old=button(p,'注资 100');p.role(wrap(initial,cid,2));await old.onclick();assert.equal(requests.length,0);
 p.role(initial);p.render();const oldFirm=button(p,'注资 100');p.firm(0);await oldFirm.onclick();assert.equal(requests.length,0);
 assert.equal(f.deposit(),2500);assert.deepEqual(f.receipts().map(q=>q.type),['found']);
});
test('actual original owner SQLite invest lost response is paid once; old buttons and draw are blocked until explicit current read',async t=>{
 const f=await fixture(t),initial=await f.read(),requests=[];
 let release,reads=0;const p=actualPanel(initial,f.firm,{send:cmd=>{requests.push(cmd);return new Promise((resolve,reject)=>{release=async()=>{
  await f.send(cmd);reject(Error('lost reply after original company credit'))}})},read:async()=>{reads++;return f.read()}});
 p.render();const invest=button(p,'注资 100'),draw=button(p,'分红 50');
 const first=invest.onclick();await invest.onclick();await draw.onclick();assert.deepEqual(requests,[{type:'invest',firm:f.firm}]);assert.equal(reads,0);
 await release();await first;
 assert.equal(f.deposit(),2400);
 assert.ok(button(p,'只读刷新经营账目'));
 assert.equal(button(p,'注资 100').disabled,true);await button(p,'注资 100').onclick();assert.equal(requests.length,1);
 await button(p,'只读刷新经营账目').onclick();assert.equal(reads,1);
 assert.equal(button(p,'只读刷新经营账目'),null);
 assert.equal(p.latest().firms[f.firm].cash,initial.firms[f.firm].cash+100);assert.equal(requests.length,1);
 assert.deepEqual(f.receipts().map(q=>[q.type,q.delta]),[['found',-500],['invest',-100]]);
});
test('original legitimate employment switch and company dividend each send once, with no stale inversion or duplicate account credit',async t=>{
 const f=await fixture(t),initial=await f.read(),requests=[];
 let release;const p=actualPanel(initial,f.firm,{send:cmd=>{requests.push(cmd);return new Promise(resolve=>{release=async()=>resolve(await f.send(cmd))})},read:f.read});
 p.render();const prior=initial.firms[f.firm].hiring,c=button(p,prior?'停止招聘':'开放招聘');assert.ok(c);
 const first=c.onclick();await c.onclick();await release();await first;
 assert.equal(p.latest().firms[f.firm].hiring,!prior);assert.equal(requests.length,1);
 await c.onclick();assert.equal(requests.length,1,'previous original button is detached');
 const draw=button(p,'分红 50');assert.ok(draw&&!draw.disabled);
 const next=draw.onclick();await draw.onclick();await release();await next;
 assert.equal(f.deposit(),2550);assert.deepEqual(f.receipts().map(q=>[q.type,q.delta]),[['found',-500],['hiring',0],['draw',50]]);
});
test('original firm loan/branch/contract/found quotes remain authoritative, while unrelated role/unknown material budget is not an eligible UI transaction',async t=>{
 const f=await fixture(t),initial=await f.read(),i=f.firm;
 const valid=args=>currentCompanyManagement(initial,city,sector,i,args);
 assert.equal(valid({type:'loan',firm:i}),true);
 assert.equal(valid({type:'expand',firm:i}),true);
 const supplier=initial.firms.findIndex(q=>q.city===city&&q.sector===industries[sector].input&&q.open);
 assert.ok(supplier>=0);assert.equal(valid({type:'contract',firm:i,source:supplier}),true);
 assert.equal(valid({type:'found',name:'新隔离经营店',city,sector}),true);
 assert.equal(valid({type:'found',name:'隔离经营验收店',city,sector}),false);
 assert.equal(valid({type:'invest',firm:0}),false);
 const changed=structuredClone(initial);changed.firms[i].mine=false;
 assert.equal(currentCompanyManagement(changed,city,sector,i,{type:'draw',firm:i}),false);
});

test('actual original company management UI can still select supplier, loan, branch and a new named registration, each via one legitimate original transaction',async t=>{
 const f=await fixture(t),initial=await f.read(),requests=[];
 let p;const send=async cmd=>{requests.push(cmd);return f.send(cmd)};
 p=actualPanel(initial,f.firm,{send,read:f.read});p.render();
 const supplier=initial.firms.findIndex(q=>q.city===city&&q.sector===industries[sector].input&&q.open&&initial.firms[f.firm].contract!==initial.firms.indexOf(q));
 assert.ok(supplier>=0);const contract=button(p,'签约 '+initial.firms[supplier].name);assert.ok(contract&&!contract.disabled);
 await contract.onclick();assert.equal(p.latest().firms[f.firm].contract,supplier);
 const loan=button(p,'贷款 500');assert.ok(loan&&!loan.disabled);
 await loan.onclick();assert.equal(p.latest().firms[f.firm].debt,550);
 const prior=p.latest().firms[f.firm].branches;
 const expand=button(p,'增设网点 350');assert.ok(expand&&!expand.disabled);
 await expand.onclick();assert.equal(p.latest().firms[f.firm].branches,prior+1);
 const registration=input(p.body);assert.ok(registration);registration.value='原登记另店';
 const register=button(p,'登记开业');assert.ok(register&&!register.disabled);
 await register.onclick();assert.ok(p.latest().firms.some(q=>q.name==='原登记另店'&&q.mine));
 assert.equal(f.deposit(),2000);assert.deepEqual(requests.map(q=>q.type),['contract','loan','expand','found']);
 assert.deepEqual(f.receipts().map(q=>[q.type,q.delta]),[['found',-500],['contract',0],['loan',0],['expand',0],['found',-500]]);
});
test('actual owner-side company cash race rejects stale dividend, does not credit bank again, and only a read restores current disabled control',async t=>{
 const f=await fixture(t),initial=await f.read(),requests=[];let reads=0;
 const p=actualPanel(initial,f.firm,{send:async cmd=>{requests.push(cmd);return f.send(cmd)},read:async()=>{reads++;return f.read()}});
 p.render();const draw=button(p,'分红 50');assert.ok(draw&&!draw.disabled);
 // Independently exercised original lawful dividends exhaust this isolated
 // company's original cash eligibility after the displayed quote was read.
 let actual=initial;while(actual.firms[f.firm].cash>=250)actual=await f.send({type:'draw',firm:f.firm});
 const balance=f.deposit(),receiptCount=f.receipts().length;
 assert.ok(actual.firms[f.firm].cash<250);
 await draw.onclick();assert.equal(requests.length,1);assert.ok(button(p,'只读刷新经营账目'));
 assert.equal(f.deposit(),balance);assert.equal(f.receipts().length,receiptCount);
 assert.equal(button(p,'分红 50').disabled,true);await button(p,'只读刷新经营账目').onclick();
 assert.equal(reads,1);assert.equal(button(p,'只读刷新经营账目'),null);assert.equal(button(p,'分红 50').disabled,true);
 assert.equal(f.deposit(),balance);assert.equal(requests.length,1);
});
