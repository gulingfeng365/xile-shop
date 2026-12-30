import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {create,act,view} from '../society/model.mjs';
import {simulate,region,width,height,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {frontage} from '../../site/city2d-jobs.js';
import {blocker} from '../../site/city2d-geometry.js';
import {shopDoorNotice,similarShopDestinations,nearbyShopChoices} from '../../site/city2d-enterprise.js';
import {walkingConnectionDistance} from '../../site/city2d-traffic-clock.js';
import {createRebuildWorld} from '../../site/city2d-rebuild-world.js';
import {openDistrict} from '../../site/city2d-rebuild-district.js';

const signedSha='8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4';
const districtFile=process.env.XILE_PHYSICAL_SHOP_DISTRICT,pinFile=process.env.XILE_PHYSICAL_SHOP_PIN;
const owner='isolated-physical-shop-fixture',scope='a'.repeat(64);
async function fixture({signed=false,branch=false}={}){
 const state=create(0);
 for(let i=0;i<6;i++){
  assert.equal(act(state,owner,{type:'found',city:0,sector:6,name:'隔离营养餐店'+i}),-500);
  const f=state.firms.at(-1);f.stock=i===5?15:2;f.cash=i===5?7000:500;
 }
 const origin=state.firms.length-6,cheap=origin+5;
 state.firms[origin].open=false;state.firms[6].open=false;
 if(branch)assert.equal(act(state,owner,{type:'expand',firm:cheap}),0);
 const snapshot=()=>({...view(state,owner,[0]),preview:false,visualReturnScope:scope,me:{cid:'isolated-verifiable-role',generation:1}});
 let packet=snapshot(),native=region(simulate(0));expand(native,0,()=>{});native.syncFronts(packet.firms);
 let world=native,scene=null;
 if(signed){
  const bytes=readFileSync(districtFile),raw=JSON.parse(bytes),pin=JSON.parse(readFileSync(pinFile));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),signedSha);
  const legacy=new Set(raw.legacy.map(q=>q[0])),district=openDistrict(raw),viewMap={manifest:{directory:{digest:pin.manifestDigest}},isLegacy:id=>legacy.has(id)};
  const map={view:()=>viewMap,pin:()=>pin,subscribe(){},district:async(id,revision)=>{
   assert.equal(id,district.district);assert.deepEqual(revision,pin);return district}};
  scene=createRebuildWorld(map);world=scene.install(native,()=>{});
  const q=frontage(0,0);assert.equal(await scene.ensure(q.i*width,originY(q.j)),true);assert.deepEqual(scene.districtIds(),['YD-XL-XLC-YX']);
 }
 const locate=({i,j,id})=>{
  const tile=world.at(i*width,originY(j)),point=tile?.stops[id];
  return point?{lot:world.venues.get(id),point}:null;
 };
 const src=frontage(0,0),q=locate(src);assert.ok(q);
 const [x,y]=q.point;
 const walkable=(u,v)=>!blocker('street',u,v,world,true);
 const source=()=>shopDoorNotice(locate(src).lot,src.id,packet.firms);
 const args=()=>({x,y,locate,walkable});
 return {state,origin,cheap,world,scene,src,x,y,locate,walkable,source,args,
  read:()=>packet,update(){packet=snapshot();native.syncFronts(packet.firms);return packet}};
}
test('actual original enterprises and native streetfronts keep three nearest and add cheaper same-product current quote',async()=>{
 const f=await fixture({branch:true}),before=JSON.stringify(f.state),firms=f.read().firms;
 const original=similarShopDestinations(f.source(),firms,f.args()).filter(q=>q.distance<=4800&&f.walkable(q.x,q.y)).slice(0,3);
 assert.deepEqual(original.map(q=>q.price),[33,33,33]);
 const options=nearbyShopChoices(f.source(),firms,f.args());
 assert.deepEqual(options.slice(0,3).map(q=>q.id),original.map(q=>q.id));
 assert.equal(options.length,4);assert.equal(options[3].index,f.cheap);
 assert.equal(options[3].price,24);assert.equal(options[3].lowestKnown,true);assert.equal(options[3].sharedInventory,true);
 assert.ok(options.slice(0,3).every(q=>!q.lowestKnown));
 assert.equal(JSON.stringify(f.state),before,'recommendation never changes real owner ledger/stock');
 // Actual world never treats a different sector or city as this same product.
 const mismatch=structuredClone(firms);mismatch[f.cheap].sector=7;
 assert.ok(!nearbyShopChoices(f.source(),mismatch,f.args()).some(q=>q.index===f.cheap));
});
test('unknown quote, ambiguous stock or missing actual door is never marked cheapest',async()=>{
 const f=await fixture(),firms=structuredClone(f.read().firms),first=f.origin+1;
 firms[first].price=null;firms[f.cheap].price=null;
 const options=nearbyShopChoices(f.source(),firms,f.args());
 assert.equal(options.find(q=>q.index===first).price,null);
 assert.equal(options.find(q=>q.index===first).lowestKnown,false);
 assert.ok(options.filter(q=>q.lowestKnown).every(q=>q.price===33));
 firms[f.cheap].price=24;firms[f.cheap].stock=0;
 assert.ok(!nearbyShopChoices(f.source(),firms,f.args()).some(q=>q.index===f.cheap));
 firms[f.cheap].stock=15;const oldLocate=f.locate;
 assert.ok(!nearbyShopChoices(f.source(),firms,{...f.args(),locate:e=>e.id==='front-0-5'?null:oldLocate(e)}).some(q=>q.index===f.cheap));
 firms.forEach(q=>{if(q.city===0&&q.sector===6)q.price=null});
 assert.ok(nearbyShopChoices(f.source(),firms,f.args()).every(q=>!q.lowestKnown));
});
const sourceText=readFileSync(process.env.XILE_CLOSED_SHOP_UI||new URL('../../site/city2d.js',import.meta.url),'utf8');
const begin=sourceText.indexOf('function showClosedShopNotice(id){'),end=sourceText.indexOf('\nimport {titleLabel,rescueMotionPlan}',begin);assert.ok(begin>0&&end>begin);
const modalSource=sourceText.slice(begin,end);
function actualNotice(f){
 const rides={children:[],replaceChildren(){this.children=[]},append(q){this.children.push(q)}},body={textContent:'',append(s){this.textContent+=s}},title={},visit={};
 const fields={rides,body,title,visit},calls=[];
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const document={hidden:false,createElement:()=>({textContent:''})};
 let role='isolated-verifiable-role',generation=1,readState='confirmed',nearId=f.src.id;
 const society={visualReturnScope:()=>scope,tradeSnapshot:()=>({...f.read(),me:{cid:role,generation}}),
  mapScopeReadState:()=>readState,live:()=>true,sessionRejected:()=>false};
 const button=(name,click)=>({name,click,children:[],append(q){this.children.push(q)},remove(){rides.children=rides.children.filter(q=>q!==this)}});
 const show=Function('env',`
 const {society,world,x,y,width,height,originY,walkable,shopDoorNotice,similarShopDestinations,nearbyShopChoices,walkingConnectionDistance,document,modal,fields,button,calls,near}=env;
 const $=key=>fields[key],canPlanAtFeet=()=>true,coastRide=false,trainRide=false,autoTrip=false,cancelAutoTrip=()=>true,
  tell=text=>calls.push(['tell',text]),metresFor=d=>d/24,destinationDistanceLabel=d=>d.toFixed(1)+'m',
  guideWalkingDestination=(...args)=>calls.push(['walk',...args]);
 `+modalSource+'\nreturn showClosedShopNotice;')
 ({society,world:f.world,x:f.x,y:f.y,width,height,originY,walkable:f.walkable,shopDoorNotice,similarShopDestinations,nearbyShopChoices,
  walkingConnectionDistance,document,modal,fields,button,calls,near:()=>nearId});
 return {show:()=>show(f.src.id),fields,calls,modal,role:(q,g)=>{role=q;generation=g},readState:s=>readState=s,
  choose:name=>{const q=rides.children.find(q=>q.name.includes(name));assert.ok(q,name);q.click()}};
}
test('actual closed-door menu keeps manually selectable alternatives and never starts navigation until explicit selection',async()=>{
 const f=await fixture(),p=actualNotice(f);
 assert.equal(p.show(),true);assert.deepEqual(p.calls,[]);
 assert.equal(p.fields.rides.children.length,4);
 assert.match(p.fields.body.textContent,/附近已核同品有货最低报价 24 联邦币/);
 const cheap=p.fields.rides.children.find(q=>q.name.includes('店5'));
 assert.match(cheap.children[0].textContent,/24 联邦币.*附近已核最低报价/);
 p.choose('店1');assert.equal(p.calls.length,1);assert.equal(p.calls[0][0],'walk');assert.match(p.calls[0][1],/店1/);
 // A manually selected price is not quietly replaced if the original
 // quote changes between rendering and clicking.
 const stale=actualNotice(f);assert.equal(stale.show(),true);
 f.state.firms[f.cheap].stock=2;f.update();stale.choose('店5');
 assert.deepEqual(stale.calls,[]);assert.match(stale.fields.body.textContent,/报价已变化/);
 const switched=actualNotice(f);assert.equal(switched.show(),true);switched.role('other-role',2);switched.choose('店1');
 assert.deepEqual(switched.calls,[]);
});
test('actual retained original registered shop fronts on the exact signed YX shard still verify the cheaper path when manually chosen',
 {skip:!districtFile||!pinFile},async()=>{
 const f=await fixture({signed:true});
 const options=nearbyShopChoices(f.source(),f.read().firms,f.args()),cheap=options.find(q=>q.lowestKnown);
 assert.equal(cheap.id,'front-0-5');assert.equal(cheap.distance,2140);
 const length=walkingConnectionDistance({x:f.x,y:f.y},cheap,{width:f.world.w,walkable:f.walkable});
 assert.equal(length,2140);assert.equal(cheap.price,24);
 const p=actualNotice(f);assert.equal(p.show(),true);assert.deepEqual(p.calls,[]);
 p.choose('店5');assert.deepEqual(p.calls,[['walk',cheap.name,cheap.x,cheap.y]]);
});
