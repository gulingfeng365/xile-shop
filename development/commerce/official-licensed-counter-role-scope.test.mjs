import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLicensedShopViewGuard,shopCounter} from '../../site/city2d-enterprise.js';
import {byDoor} from '../../site/city2d-development.js';
import {enterprise,enterpriseView,processDeliveries} from '../society/enterprise.mjs';

const aScope='a'.repeat(64),bScope='b'.repeat(64),a='isolated-license-owner',b='isolated-license-customer';
const parcel=byDoor.values().next().value;assert.ok(parcel);
const door=parcel.id,spot={room:door+':1',x:420,y:250},check=(ok,msg)=>assert.ok(ok,msg);
function originalShop(){
 const s={development:{[door]:{phase:'open',kind:1}},now:1000,firms:[],treasury:0};
 s.firms[parcel.city*12+6]={city:parcel.city,sector:6,open:true,stock:8,cash:0,name:'isolated supplier'};
 s.firms[parcel.city*12+8]={city:parcel.city,sector:8,open:true,cash:0,name:'isolated carrier'};
 const people={[a]:{energy:40},[b]:{energy:40}},balances={[a]:80,[b]:80},sent=[];
 enterprise(s,a,people[a],{id:door,op:'register'},spot,check);
 enterprise(s,a,people[a],{id:door,op:'order'},spot,check);
 assert.equal(processDeliveries(s,s.enterprises[door].delivery.due),true);
 enterprise(s,a,people[a],{id:door,op:'open'},spot,check);
 const snapshot=(actor,scope)=>({preview:false,visualReturnScope:scope,me:{cid:actor,generation:1,history:['已确认']},
  account:{deposit:balances[actor]},enterprises:enterpriseView(s,actor)});
 function pay(actor,scope,command){sent.push({actor,command});const [delta]=enterprise(s,actor,people[actor],command,spot,check);
  balances[actor]+=delta;return snapshot(actor,scope)}
 return {s,snapshot,pay,sent,balances};
}
function fields(){
 const actions={children:[],contains(b){return this.children.includes(b)},replaceChildren(...xs){this.children=xs},append(b){this.children.push(b)},
  get firstElementChild(){return this.children[0]}};
 const title={},body={textContent:'',prepend(node){this.textContent=node.textContent+this.textContent}};
 const modal=new EventTarget();modal.open=true;modal.close=()=>{modal.open=false;modal.dispatchEvent(new Event('close'))};
 const button=(label,click)=>({label,click,disabled:false});
 const find=re=>{const q=actions.children.find(x=>re.test(x.label));assert.ok(q,String(re));return q};
 return {actions,title,body,modal,button,find};
}
test('opening exact original role permits only its own accepted snapshot, transient read hides data, different role or room invalidates permanently',()=>{
 const f=originalShop();let at=true,scope=aScope,state='confirmed',snapshot=f.snapshot(a,aScope);
 const guard=createLicensedShopViewGuard({at:()=>at,read:()=>({scope,state,snapshot,rejected:false,hidden:false})});
 assert.equal(guard.status(),'ready');assert.equal(guard.snapshot(),snapshot);
 state='transient';scope=null;
 assert.equal(guard.status(),'wait');assert.equal(guard.snapshot(),null);
 state='confirmed';scope=aScope;assert.equal(guard.status(),'ready');
 const next=f.snapshot(a,aScope);next.me.generation=2;snapshot=next;
 assert.equal(guard.status(),'denied');
 snapshot=f.snapshot(a,aScope);assert.equal(guard.status(),'denied');
 const later=createLicensedShopViewGuard({at:()=>at,read:()=>({scope,state,snapshot,rejected:false,hidden:false})});
 at=false;assert.equal(later.status(),'denied');at=true;assert.equal(later.status(),'denied');
 const rejected=createLicensedShopViewGuard({at:()=>at,read:()=>({scope,state,snapshot,rejected:false,hidden:false})});
 state='rejected';assert.equal(rejected.status(),'denied');state='confirmed';assert.equal(rejected.status(),'denied');
});
test('actual original old counter role changes hide private owner balance and disable the previous role button before or after async position confirmation',async()=>{
 const f=originalShop(),ui=fields(),window=new EventTarget(),document=new EventTarget();
 document.hidden=false;document.createTextNode=text=>({textContent:text});
 let scope=aScope,actor=a,state='confirmed',data=f.snapshot(a,aScope),hold=null,positionCalls=[];
 const society={visualReturnScope:()=>scope,mapScopeReadState:()=>state,sessionRejected:()=>state==='rejected',
  live:()=>true,tradeSnapshot:()=>data,compete:async command=>{if(command)data=f.pay(actor,scope,command);return data}};
 const room={},loc=door+':1',lot={plotId:door},fieldsById={title:ui.title,body:ui.body,rides:ui.actions};
 const online={confirmCurrentPosition:identity=>{positionCalls.push(identity);if(hold)return new Promise(resolve=>{hold.resolve=resolve});return Promise.resolve(true)},refresh:async()=>true};
 const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf("  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){");
 const end=source.indexOf('\n  if(world63OwnerPlay&&national&&lot.sector===1',start);
 assert.ok(start>=0&&end>start);
 let open;
 const injected={lot,development:f.s.development,floor:1,society,room,roomKey:()=>loc,here:()=>door,near:()=> 'service',
  indoor:()=>true,path:[],modal:ui.modal,window,document,world63OwnerPlay:true,$:id=>fieldsById[id],button:ui.button,shopCounter,createLicensedShopViewGuard,
  online,add:(_label,click)=>{open=click}};
 const keys=Object.keys(injected);
 new Function(...keys,'let licensedCounterCleanup=null;\n'+source.slice(start,end))(...keys.map(k=>injected[k]));
 open();assert.match(ui.body.textContent,/企业余额/);assert.match(ui.body.textContent,/个人存款 80/);
 await ui.find(/购买简餐/).click();assert.equal(f.sent.length,1);assert.equal(f.sent[0].actor,a);assert.equal(f.balances[a],62);
 const stale=ui.find(/购买简餐/);hold={};
 const inflight=stale.click();assert.equal(positionCalls.at(-1).cid,a);
 actor=b;scope=bScope;data=f.snapshot(b,bScope);window.dispatchEvent(new Event('xile-npc-communication-scope'));
 assert.doesNotMatch(ui.body.textContent,/企业余额|个人存款|累计成交/);
 assert.equal(ui.actions.children.length,0);
 hold.resolve(true);await inflight;await stale.click();
 assert.equal(f.sent.length,1);assert.equal(f.balances[b],80);
 assert.equal(f.s.enterprises[door].sales,1);
});
test('uncertain original paid operation survives temporary scope loss as same-role readonly recovery; distinct role sees no private balance or receipt state',async()=>{
 const f=originalShop(),ui=fields();
 let scope=aScope,actor=a,state='confirmed',snapshot=f.snapshot(a,aScope),hold;
 const read=()=>({scope,state,snapshot,rejected:false,hidden:false});
 const make=()=>{
  const guard=createLicensedShopViewGuard({at:()=>ui.modal.open,read});
  return shopCounter({...ui,id:door,kind:1,viewGuard:guard,society:{tradeSnapshot:()=>guard.snapshot(),
   compete:command=>{
    if(!command){snapshot=f.snapshot(actor,scope);return Promise.resolve(snapshot)}
    const result=f.pay(actor,scope,command);
    return new Promise(resolve=>{hold=()=>resolve(result)});
   }}});
 };
 let controller=make();
 const buy=ui.find(/购买简餐/),inflight=buy.click();assert.equal(f.balances[a],62);
 state='transient';scope=null;assert.equal(controller.recheck(),false);
 assert.doesNotMatch(ui.body.textContent,/个人存款|企业余额/);
 hold();await inflight;assert.equal(f.sent.length,1);
 scope=bScope;actor=b;state='confirmed';snapshot=f.snapshot(b,bScope);controller=make();
 assert.doesNotMatch(ui.body.textContent,/企业余额/);assert.ok(ui.find(/购买简餐/));
 await ui.find(/刷新账目/).click();
 actor=a;scope=aScope;snapshot=f.snapshot(a,aScope);controller=make();
 assert.ok(!ui.actions.children.some(x=>/购买简餐/.test(x.label)),'only original role must reconcile its old unresolved receipt');
 await ui.find(/刷新账目/).click();
 assert.ok(ui.find(/购买简餐/));assert.equal(f.sent.length,1);assert.equal(f.balances[a],62);assert.equal(f.balances[b],80);
});
