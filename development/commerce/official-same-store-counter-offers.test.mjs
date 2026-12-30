import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {createRebuildCounter,openRebuildCounter} from '../../site/city2d-rebuild-counter.js';
import {createFloorVisit} from '../../site/city2d-rebuild-floor.js';
import {isRetailStore} from '../../site/city2d-rebuild-services.js';
import {metre} from '../../site/city2d-grid.js';
import {stacks} from '../../site/city2d-reading.js';
import {shopDoorNotice} from '../../site/city2d-enterprise.js';
import {byDoor} from '../../site/city2d-development.js';
import {currentRetailShopOffer,renderCityShopOffers,createCityShopCheckout,currentCityShopPurchase} from '../../site/city2d-society.js';
import {walk} from '../map-versioning/rebuild/interior-visit-audit.mjs';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create,act} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';

const fixture=JSON.parse(readFileSync(new URL('../../tools/fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url)));
const root=process.env.XILE_ACTUAL_CIVIC_MAP;
const pin=fixture.pin;
let b;
if(root){
 const raw=readFileSync(join(root,'districts',fixture.district+'.json'));assert.equal(createHash('sha256').update(raw).digest('hex'),fixture.sourceDigest);
 const view=await openMapSnapshot({pin,read:p=>readFileSync(join(root,p)),acceptCandidate:true});
 b=await view.locate('district-0-6',pin);assert.equal(b.id,'district-0-6');assert.equal(b.spec.type,'food-retail-production');
}
const citySource=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const societySource=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const counterOld=process.env.XILE_RETAIL_COUNTER_OLD_UI?readFileSync(process.env.XILE_RETAIL_COUNTER_OLD_UI,'utf8'):null;
const oldCounter=counterOld?Function('env',`
 const {isRetailStore,metre,stacks}=env,homeLabels={};
 ${counterOld.slice(counterOld.indexOf('const openCounterViews=' )).replace('export function openRebuildCounter','function openRebuildCounter')}
 return openRebuildCounter
 `)({isRetailStore,metre,stacks}):null;
const start=citySource.indexOf('function officialRetailDesk('),end=citySource.indexOf('let licensedCounterCleanup',start);
const desk=Function('byDoor',citySource.slice(start,end)+'\nreturn officialRetailDesk')(byDoor);
async function owner(t,key){
 const env=sandbox();t.after(()=>env.db.close());const user=await guest(env.db,100),now=0;
 const clock={worldMs:now,motionMs:0,rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);state.people[user.id]={...newBlankPlayer(),cid:'fixture-shop-'+key,generation:1};
 const base=state.firms[6];base.stock=4;base.cash=500;
 const other=state.firms.length;assert.equal(act(state,user.id,{type:'found',city:0,sector:6,name:'隔离同品另一店'}),-500);state.firms[other].stock=16;state.firms[other].cash=6500;
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),host='https://isolated-shop.invalid',path='/api/world/world63/society';
 async function request(command){
  const response=await app.fetch(new Request(host+path,{method:command?'POST':'GET',headers:{Cookie:'__Host-xile_session='+user.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(command?{body:JSON.stringify(command)}:{})}),env);
  const q=await response.json();assert.equal(response.status,200,q.error);return q
 }
 return {other,read:()=>request(),send:(cmd,id)=>request({...cmd,request:id}),
  delta:()=>env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='shop' ORDER BY rowid").all(user.id).map(q=>q.delta),
  balance:()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit};
}
function actualMarket(initial,owner){
 let data=initial,city=0,open=false,viewState='confirmed',focused=null;const calls=[],buttons=[],cards=[];
 const body={querySelector:s=>cards.find(q=>s==='[data-city-shop-firm="'+q.dataset.cityShopFirm+'"]')};
 const ticket=()=>({scope:data.visualReturnScope,cid:data.me.cid,generation:data.me.generation,snapshot:data,city});
 const checkout=createCityShopCheckout({current:t=>open&&data===t.snapshot&&city===t.city,isBusy:()=>false,
  send:async cmd=>{await owner.send(cmd,'isolated-counter-customer-original-001');return data=await owner.read()},refresh:async()=>data=await owner.read(),
  confirmed:(t,q)=>q===data&&q.visualReturnScope===t.scope&&q.me.cid===t.cid&&q.me.generation===t.generation});
 function show(c,k,i,section){
  calls.push([c,k,i,section]);city=c;open=true;cards.length=buttons.length=0;
  renderCityShopOffers(data.firms,city,{body,card:(name,text)=>{const q={name,text,dataset:{},scrollIntoView(){focused=q.dataset.cityShopFirm}};cards.push(q);return q},
   el:()=>{},action:(box,label,_type,args)=>buttons.push({box,label,args,click:()=>checkout.purchase(ticket(),args)})});
 }
 const a=societySource.indexOf(' const shopOfferReady=intent=>'),e=societySource.indexOf(' towns.forEach((name,i)=>el(citySelect',a);
 assert.ok(a>0&&e>a);
 const adapter=Function('env',`
 const {openMenu,body,currentRetailShopOffer,initial}=env;
 let data=initial,visualReturnScope=initial.visualReturnScope,mapScopeReadState='confirmed',sessionRejected=false,visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const world63OwnerPlay=true,world63ReadOnly=false,dialog={open:false},document={hidden:false};
 const open=(...args)=>{dialog.open=true;openMenu(...args)};
 ${societySource.slice(a,e)}
 return {shopOfferReady,openShopOffers,replace:q=>{data=q;visualReturnScope=q.visualReturnScope},unavailable:()=>mapScopeReadState='transient'};
 `)({initial,body,currentRetailShopOffer,openMenu:show});
 return {...adapter,calls,buttons,cards,get focused(){return focused},update:q=>{data=q;adapter.replace(q)}};
}
function measuredCounter(lot,initial,market,{old=false,mixed=false}={}){
 const scope=initial.visualReturnScope,venue={...lot.source,plotId:lot.id,name:lot.name,use:lot.spec.use,measured:lot};
 let snapshot=initial,identity=scope;
 const visit=createFloorVisit({lot,level:1});let saved;
 const session={scope,pin,floor:()=>visit,lot:()=>lot,scene:()=>'floor',locked:()=>false,map:{pin:()=>pin},saved:()=>saved,
  async confirm(){const {x,y,level}=visit.pose();saved={pin,district:lot.district,seq:(saved?.seq??0)+1,scene:'indoor',door:lot.id,level,point:[x,y]};return {scope,pose:{...saved},units:[]}}};
 const actions={children:[],contains:q=>actions.children.includes(q),replaceChildren(...a){this.children=a},append(q){this.children.push(q)}};
 const fields={rides:actions,title:{},body:{},visit:{removeAttribute(k){delete this[k]}}};
 const modal={ownerDocument:{getElementById:k=>fields[k]},open:false,showModal(){this.open=true},close(){this.open=false}};
 const routes=[];
 const ui={modal,button:(label,click)=>({label,click}),clearInput(){},walk:()=>{},dialogAt:()=>{},directoryPanel:()=>{},
  society:(...args)=>routes.push(args),retail:lot=>desk(lot,1,true,{},snapshot,shopDoorNotice)};
 if(!mixed){ui.shopOfferReady=market.shopOfferReady;ui.shopOffers=market.openShopOffers}
 const counter=createRebuildCounter({session,identity:()=>identity,venue:()=>venue,open:(q,current)=>(old?oldCounter:openRebuildCounter)(q,current,ui)});
 return {fields,routes,actions,modal,async open(){
  const room=visit.pose().plan.rooms.find(q=>['till','checkout','sales','counter','production'].includes(q.kind));assert.ok(room);walk(visit,room.point);
  assert.equal(counter.actions()[0]?.id,'counter-open');assert.equal(await counter.act('counter-open'),true);
 },choose(label){const v=actions.children.find(q=>q.label===label);assert.ok(v,label);v.click()},update:q=>{snapshot=q;market.update(q);identity=q.visualReturnScope}};
}
test('actual current signed food counter formerly offers only enterprise management: explicit existing quote opens exact same shop and real purchase remains a separate manual action',{skip:!root||!oldCounter},async t=>{
 const f=await owner(t,'A'),before=await f.read(),stock=before.firms[6].stock,price=before.firms[6].price;
 assert.equal(stock,4);assert.ok(price>0);assert.equal(f.balance(),100);
 const old=measuredCounter(b,before,actualMarket(before,f),{old:true});await old.open();
 assert.ok(old.actions.children.some(q=>q.label==='查看本店正式经营记录'));assert.ok(!old.actions.children.some(q=>q.label==='查看本店购买报价'));
 old.choose('查看本店正式经营记录');assert.deepEqual(old.routes,[[0,6,6,2]]);assert.deepEqual(f.delta(),[]);
 const market=actualMarket(before,f),newer=measuredCounter(b,before,market);await newer.open();
 assert.match(newer.fields.body.textContent,/库存 4 份/);
 newer.choose('查看本店购买报价');assert.deepEqual(market.calls,[[0,6,6,5]]);assert.equal(market.focused,'6');
 assert.deepEqual(f.delta(),[]);assert.equal(f.balance(),100);
 assert.ok(market.buttons.some(q=>q.args.firm===f.other),'other shop remains a manual alternative');
 assert.ok(market.buttons.find(q=>q.args.firm===f.other).args.price>price);assert.match(market.cards.find(q=>q.dataset.cityShopFirm==="6").text,/最低价/);
 const selected=market.buttons.find(q=>q.args.firm===6);assert.equal(selected.args.price,price);
 await selected.click();const after=await f.read();assert.deepEqual(f.delta(),[-price]);assert.equal(f.balance(),100-price);
 assert.equal(after.firms[6].stock,stock-1);assert.equal(after.firms[f.other].stock,before.firms[f.other].stock);
 assert.equal(after.me.bag[6],(before.me.bag[6]||0)+1);
});
test('actual signed food counter refuses stale role, changed stock or quote and wrong door; mixed cache keeps original read-only management',{skip:!root},async t=>{
 const fa=await owner(t,'A'),fb=await owner(t,'B'),before=await fa.read(),other=await fb.read();
 const mk=actualMarket(before,fa),a=measuredCounter(b,before,mk);await a.open();a.update(other);a.choose('查看本店购买报价');assert.deepEqual(mk.calls,[]);
 const c=measuredCounter(b,before,actualMarket(before,fa));await c.open();const changed=structuredClone(before);changed.firms[6].price++;c.update(changed);c.choose('查看本店购买报价');assert.match(c.fields.body.textContent,/已变化/);assert.equal(c.modal.open,true);
 const sold=structuredClone(before);sold.firms[6].stock=0;const d=measuredCounter(b,sold,actualMarket(sold,fa));await d.open();assert.ok(!d.actions.children.some(q=>q.label==='查看本店购买报价'));
 const mixed=measuredCounter(b,before,actualMarket(before,fa),{mixed:true});await mixed.open();assert.ok(!mixed.actions.children.some(q=>q.label==='查看本店购买报价'));assert.ok(mixed.actions.children.some(q=>q.label==='查看本店正式经营记录'));
 const q=desk({...b.source,plotId:b.id,name:b.name,use:b.spec.use,measured:b},1,true,{},before,shopDoorNotice);assert.ok(currentRetailShopOffer(before,q.offer));assert.equal(currentRetailShopOffer(before,{...q.offer,door:'wrong-door'}),false);assert.equal(currentRetailShopOffer(before,{...q.offer,firm:fa.other}),false);
 assert.deepEqual(fa.delta(),[]);assert.deepEqual(fb.delta(),[]);
});

test('the actual original native desk also opens the same ordinary offer with no automatic purchase, preserving its enterprise menu',async t=>{
 const f=await owner(t,'legacy'),before=await f.read(),market=actualMarket(before,f);
 const lot={plotId:'district-0-6',name:before.firms[6].name,city:0,sector:6,use:'retail'};
 const rides={children:[],append(b){this.children.push(b)},replaceChildren(...v){this.children=v}};
 const fields={title:{},body:{},visit:{},rides},modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const routes=[],society={live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>before.visualReturnScope,tradeSnapshot:()=>before,
  open:(...a)=>routes.push(a),shopOfferReady:market.shopOfferReady,openShopOffers:market.openShopOffers};
 const values={world:{venues:{get:()=>lot}},here:()=>lot.plotId,floor:1,world63OwnerPlay:true,sunnyMallFloor:()=>false,room:{},near:()=>'service',
  '$':id=>fields[id],modal,society,dialogAt:()=>modal.showModal(),button:(label,click)=>({label,click}),officialHomeBuild:null,
  officialHomeBinding:()=>false,cultureAt:()=>false,development:{},document:{hidden:false},shopDoorNotice,byDoor,roomKey:()=>lot.plotId+':1',
  indoor:()=>true,inStore:()=>false,path:[],national:false,book:{credit:0},changeCredit:()=>{},plan:()=>{}};
 const a=citySource.indexOf('// Only same-door verified business data'),z=citySource.indexOf('\nlet race=null,waypoint=null;',a);
 assert.ok(a>0&&z>a);
 Function(...Object.keys(values),citySource.slice(a,z)+'\ndesk();')(...Object.values(values));
 assert.ok(rides.children.find(q=>q.label==='查看本店正式经营记录'));
 const pick=rides.children.find(q=>q.label==='查看本店购买报价');assert.ok(pick);pick.click();
 assert.deepEqual(market.calls,[[0,6,6,5]]);assert.equal(market.focused,'6');assert.deepEqual(f.delta(),[]);assert.deepEqual(routes,[]);
});
