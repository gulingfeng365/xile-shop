import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentFirmEntrance} from '../../site/city2d-society.js';
import {address,frontage,industries,shiftMs} from '../../site/city2d-jobs.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
const api='/api/world/world63/society',host='https://isolated-workplace-navigation.invalid';
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());const users={A:await guest(env.db,3000),B:await guest(env.db,3000)},now=shiftMs*1000;
 const clock={worldMs:now,motionMs:Math.floor(now/50),rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);for(const [key,user] of Object.entries(users)){const firm=key==='A'?6:18;state.firms[firm].staff.push(user.id);state.people[user.id]={...newBlankPlayer(),cid:'fixture-workplace-'+key,generation:1,firm,role:0,xp:{[firm]:1}}}
 // Original initialized synthetic DB only, with genuine existing auth scope.
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({});
 async function req(key,command){const r=await app.fetch(new Request(host+api,{method:command?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(command?{body:JSON.stringify(command)}:{})}),env);const q=await r.json();assert.equal(r.status,200,q.error);return q}
 const read=key=>req(key),send=(key,command)=>req(key,command),bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id).deposit;
 const count=key=>env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(users[key].id).n;
 return {read,send,bank,count};
}
const src=readFileSync(process.env.XILE_FIRM_NAV_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const oldSrc=process.env.XILE_FIRM_NAV_OLD_UI?readFileSync(process.env.XILE_FIRM_NAV_OLD_UI,'utf8'):null;
function panel(initial,{source=src,openingTab=3,openingCity=0,openingFirm=initial.me.firm}={}){
 const guarded=source.includes(' function firmNavigationButton('),ga=source.indexOf(' function firmNavigationButton('),gb=source.indexOf(' function visitVehicleDelivery(',ga);
 const a=source.indexOf('   if(f.sites?.length)f.sites.forEach((index,n)=>',source.indexOf('if(tab===1||tab===2){')),b=source.indexOf('   if(tab===1){',a);
 const pa=source.indexOf(guarded?"    firmNavigationButton(box,'去单位'":"    button(box,'去单位'"),pb=source.indexOf('    const careerExitAction=',pa);
 assert.ok(a>0&&b>a&&pa>0&&pb>pa);if(guarded)assert.ok(ga>0&&gb>ga);
 return Function('env',`
 let data=env.initial,city=env.openingCity,tab=env.openingTab,firm=env.openingFirm,sector=data.firms[firm].sector,visualReturnScope=data.visualReturnScope,mapScopeReadState='confirmed',buttons=[];
 const {currentFirmEntrance,address,frontage,industries}=env,world63OwnerPlay=true,document={hidden:false},
 dialog={open:true,close(){this.open=false}},notice={},body={isConnected:true,contains:n=>n.isConnected},visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&dialog.open&&!document.hidden&&t.scope===visualReturnScope&&t.scope===data.visualReturnScope&&t.cid===data.me.cid&&t.generation===data.me.generation;
 const calls=[],el=()=>{},travel=(...args)=>calls.push(args),visit=(c,k)=>{dialog.close();travel(address(c,k))};
 const button=(parent,label,callback,disabled=false)=>{const control={label,callback,disabled,isConnected:true};buttons.push(control);return control};
 ${guarded?source.slice(ga,gb):''}
 function render(){buttons=[];dialog.open=true;
  if(tab===3){const me=data.me,employer=data.firms[me.firm],box={isConnected:true};${source.slice(pa,pb)}}
  else{const f=data.firms[firm],s=industries[sector],r={isConnected:true};${source.slice(a,b)}}
 }
 render();return {calls,call:label=>buttons.find(x=>x.label===label),refresh:q=>{data=q},switch:(q,c,index,t)=>{data=q;visualReturnScope=q.visualReturnScope;city=c;firm=index;sector=data.firms[firm].sector;tab=t},render,readState:v=>mapScopeReadState=v};
 `)({initial,openingTab,openingCity,openingFirm,currentFirmEntrance,address,frontage,industries});
}
test('actual current original employer after harmless read directs its own stable base door; stale former A card cannot direct the new authenticated B workplace',async t=>{
 const f=await fixture(t),a=await f.read('A'),b=await f.read('B'),h=panel(a),old=h.call('去单位');assert.ok(old&&!old.disabled);
 h.refresh(await f.read('A'));old.callback();assert.equal(h.calls.length,1);assert.equal(h.calls[0][0].id,address(0,6).id);
 const p=panel(a),stale=p.call('去单位');p.switch(b,1,18,3);stale.callback();assert.deepEqual(p.calls,[]);
 p.render();p.call('去单位').callback();assert.equal(p.calls[0][0].id,address(1,6).id);assert.equal(f.count('A'),0);assert.equal(f.count('B'),0);assert.equal(f.bank('A'),3000);assert.equal(f.bank('B'),3000);
 if(oldSrc){const oldPanel=panel(a,{source:oldSrc}),oldButton=oldPanel.call('去单位');oldPanel.switch(b,1,18,3);oldButton.callback();assert.equal(oldPanel.calls[0][0].id,address(0,6).id)}
});
test('actual original found enterprise site is chosen by its own signed stable ID, not the new selected city; old public company callback really builds the wrong front ID',async t=>{
 const f=await fixture(t);await f.send('A',{type:'found',city:0,sector:6,name:'隔离原营业入口',request:'isolated-original-founded-civic'});
 const a=await f.read('A'),b=await f.read('B'),index=a.firms.findIndex(x=>x.name==='隔离原营业入口'),firm=a.firms[index],site=firm.sites[0];
 assert.ok(index>=756&&firm.mine&&Number.isSafeInteger(site));const expected=frontage(firm.city,site).id;
 const h=panel(a,{openingTab:1,openingFirm:index}),old=h.call('前往总店');assert.ok(old&&!old.disabled);
 h.switch(b,1,18,1);old.callback();assert.deepEqual(h.calls,[]);
 const current=panel(a,{openingTab:2,openingFirm:index});current.call('前往总店').callback();assert.equal(current.calls[0][0].id,expected);
 assert.equal(f.count('A'),1);assert.equal(f.bank('A'),2500);assert.equal(f.count('B'),0);assert.equal(f.bank('B'),3000);
 if(oldSrc){const original=panel(a,{source:oldSrc,openingTab:1,openingFirm:index}),obsolete=original.call('前往总店');original.switch(b,1,18,1);obsolete.callback();assert.equal(original.calls[0][0].id,frontage(1,site).id);assert.notEqual(original.calls[0][0].id,expected)}
 assert.equal(currentFirmEntrance({...a,firms:a.firms.map((g,i)=>i===index?{...g,sites:[]}:g)},index,undefined),null);
 assert.equal(currentFirmEntrance({...a,firms:a.firms.map((g,i)=>i===index?{...g,sites:null}:g)},index,undefined),null);
 assert.equal(currentFirmEntrance(a,index,site+1),null);
});
test('original scope unavailable or an inapplicable company view cannot start a navigation or move the role',async t=>{
 const f=await fixture(t),a=await f.read('A'),h=panel(a);h.readState('transient');h.call('去单位').callback();assert.deepEqual(h.calls,[]);
 const p=panel(a,{openingTab:1,openingFirm:6});p.switch(a,0,5,1);p.call('前往'+industries[6].place).callback();assert.deepEqual(p.calls,[]);assert.equal(f.count('A'),0);
});
