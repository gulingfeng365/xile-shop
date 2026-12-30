import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {wards,apartment} from '../site/city2d-atlas.js';
import {streetRow,streetTop} from '../site/city2d-grid.js';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
import {matchesHomeAddress} from '../site/city2d-housing-return.js';
import {currentHomeReturnIntent} from '../site/city2d-society.js';
import {housingSlots} from '../site/city2d-rebuild-housing.js';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {homeMarketView,settleHome} from '../development/society/home-market.mjs';

const root=process.env.XILE_ACTUAL_CIVIC_MAP;
const compact=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-home-return-moved.json',import.meta.url)));
const districtId=compact.district,pin=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url))).pin;
let district,native,world,view,locate;
if(root){
 const bytes=readFileSync(join(root,'districts',districtId+'.json'));assert.equal(createHash('sha256').update(bytes).digest('hex'),compact.sourceDigest);
 const raw=JSON.parse(bytes);district=openDistrict(raw);
 view=await openMapSnapshot({pin,read:p=>readFileSync(join(root,p)),acceptCandidate:true});
 assert.equal(view.ref(districtId).digest,compact.sourceDigest);await view.district(districtId);
 locate=id=>view.locate(id,pin);
 const area=combineRebuildDistricts([district]),legacy=new Set(raw.legacy.map(q=>q[0]));
 native=expand(region(simulate(0)),0,()=>{});
 const retained=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(native),ground=streetGround(area,retained);
 world=Object.assign(Object.create(retained),{at(u,v){const i=Math.floor(u/840),j=streetRow(v),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile}});
}else{
 const blocks=compact.places.flatMap(p=>p.blocks.map(r=>readBlock(compact,p,r)));
 district={locate:id=>blocks.flatMap(b=>b.lots).find(q=>q.id===id)??null};
 locate=async id=>district.locate(id);
 native=expand(region(simulate(0)),0,()=>{});
 const area={districts:new Set([districtId]),around:r=>blocks.filter(b=>b.envelope[0]<r[0]+r[2]&&b.envelope[1]<r[1]+r[3]&&r[0]<b.envelope[0]+b.envelope[2]&&r[1]<b.envelope[1]+b.envelope[3]),at:()=>null};
 world={at:()=>null}; // compact verifies only independently identified geometry, not the full moved old-cell comparison.
}
const citySource=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const old=process.env.XILE_HOUSING_LISTING_OLD_UI?readFileSync(process.env.XILE_HOUSING_LISTING_OLD_UI,'utf8'):null;
const societySource=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const actor='isolated-market-geometry';
const createState=()=>{const s=create(0);s.people[actor]={...newBlankPlayer(),cid:'test-original',generation:1};return s};
function snapshot(s){return {preview:false,paused:false,tick:s.tick,visualReturnScope:'a'.repeat(64),me:s.people[actor],trafficClock:{worldMs:0,rate:50,paused:false},homeMarket:homeMarketView(s,actor)}}
const resolverStart=citySource.indexOf('async function readMarketHousingGeometry('),resolverEnd=citySource.indexOf('// Birth registration',resolverStart);
assert.ok(resolverStart>0&&resolverEnd>resolverStart);
function host({measured=true,wrong=false}={}){
 let active=true,mapPin=pin,requests=0;
 const session={pin,map:{view:()=>({districtFor:id=>district.locate(id)?districtId:null}),pin:()=>mapPin},
  destination:async id=>{requests++;return locate(wrong?id.replace(/.$/,'9'):id)}};
 const a=citySource.indexOf('},joinWalk,(home,options=null)=>{'),b=citySource.indexOf(',localRegisteredReleaseBlocked);',a);
 assert.ok(a>0&&b>a);
 const result=Function('env',`
 const {session,native,world,residentialUnits,matchesHomeAddress,housingSlots,streetTop,measured}=env;
 const width=840,originY=streetTop,rebuilt=measured?{session}:null;
 ${citySource.slice(resolverStart,resolverEnd).replace("loadSlots=()=>import('./city2d-rebuild-housing.js')","loadSlots=()=>Promise.resolve({housingSlots})")}
 return ${citySource.slice(a+'},joinWalk,'.length,b)}
 `)({session,world:measured?world:native,native,residentialUnits,matchesHomeAddress,housingSlots,streetTop,measured});
 return {read:(home,right=null)=>result(home,{formal:true,right,current:()=>active}),get requests(){return requests},reject:()=>active=false,repin:()=>mapPin={...pin,minor:1}};
}
test('real original quoted apartment and old current signed map location lack the old door; current read returns signed geometry without inventing quote room', {skip:!root},async()=>{
 const s=createState(),before=JSON.stringify(s),quotes=homeMarketView(s,actor).quotes;
 const h=host();for(const unit of [0,1]){
  const home=apartment(unit),q=quotes.find(q=>q[0]===unit);assert.ok(q);assert.equal(q.length,3);
  const oldTile=world.at(home.i*840+420,streetTop(home.j)+280);assert.ok(!oldTile?.lots.some(x=>x.plotId===home.id));
  if(old){
   const a=old.indexOf('},joinWalk,home=>{'),b=old.indexOf(',localRegisteredReleaseBlocked);',a);
   const prev=Function('env',`const {world,streetTop,residentialUnits}=env,width=840,originY=streetTop;return ${old.slice(a+'},joinWalk,'.length,b)}`)({world,streetTop,residentialUnits});
   assert.equal(prev(home),null);
  }
  const geometry=await h.read(home);assert.equal(geometry.capacity,8);assert.equal(geometry.levels,2);
  assert.equal(geometry.minM2,51.833333333333336);assert.equal(geometry.room,undefined);
 }
 assert.equal(h.requests,2);assert.equal(JSON.stringify(s),before,'signed geometry never changes original market/ledger');
});
test('existing owner allocation identifies exact rented room instead of assuming first geometric slot; old map remains available',async()=>{
 const s=createState(),q=homeMarketView(s,actor).quotes.find(q=>q[0]===0);
 const result=settleHome(s,actor,{type:'homeMarket',op:'rent',unit:0,price:q[1],revision:0});
 assert.equal(result[0],-q[1]);const right=s.people[actor].lease,home=apartment(0);assert.equal(right.room,'101');
 const h=host(),geometry=await h.read(home,right);assert.equal(geometry.room,'101');assert.equal(geometry.floor,1);
 assert.equal(geometry.usableM2,51.833333333333336);
 assert.equal(await h.read(home,{...right,home:right.door+'#201'}),null);
 const legacy=host({measured:false});assert.ok((await legacy.read(home)).capacity>0);assert.equal((await legacy.read(home,right)).room,'101');
});
test('the genuine higher-floor original listed apartment resolves the originally registered fourth-floor 401, not a first-floor shop or invented room',{skip:!root},async()=>{
 const s=createState(),q=homeMarketView(s,actor).quotes.find(q=>q[0]===6);assert.ok(q);
 const [delta]=settleHome(s,actor,{type:'homeMarket',op:'rent',unit:6,price:q[1],revision:0});
 assert.equal(delta,-q[1]);const right=s.people[actor].lease;
 assert.equal(right.floor,4);assert.equal(right.room,'401');
 const home=apartment(6),actual=district.locate(home.id);
 assert.ok(actual.spec.levels>=4);assert.equal(housingSlots(actual.spec,1).length,0);
 const g=await host().read(home,right);assert.equal(g.floor,4);assert.equal(g.room,'401');assert.equal(g.usableM2,actual.spec.unitM2);
 const p=panel(snapshot(s),host());p.read(6,right);await new Promise(r=>setTimeout(r,25));assert.match(p.node.textContent,/登记 4楼 401室/);
});
test('missing map door, wrong returned door, stale role or changed pin cannot publish geometry',async()=>{
 const wrong=host({wrong:true});assert.equal(await wrong.read(apartment(0)),null);
 const h=host();const pending=h.read(apartment(0));h.reject();assert.equal(await pending,null);
 const p=host();const pending2=p.read(apartment(0));p.repin();assert.equal(await pending2,null);
 const missing=host();assert.equal(await missing.read({...apartment(0),id:'missing-door'}),null);assert.equal(missing.requests,0);
});
function panel(initial,h){
 let data=initial,active=true;const body={contains:n=>n.isConnected},node={isConnected:true,textContent:''};
 const a=societySource.indexOf('   const roomInfo=(home,node'),b=societySource.indexOf('   const homeReturnButton=',a);assert.ok(a>0&&b>a);
 const open=Function('env',`
 const {initial,node,body,currentHomeReturnIntent,apartment,wards,h}=env;
 let data=initial,active=true,tab=5;
 const world63OwnerPlay=true,visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const volunteerScope=()=>({scope:data.visualReturnScope,cid:data.me.cid,generation:data.me.generation});
 const cityShopRoleCurrent=t=>active&&t.scope===data.visualReturnScope&&t.cid===data.me.cid&&t.generation===data.me.generation;
 const unitAt=(home,options)=>h.read(home,options.right);
 ${societySource.slice(a,b)}
 return {read:(unit,right=null)=>roomInfo(apartment(unit),node,right,unit),replace:q=>data=q,hide:()=>node.isConnected=false}
 `)({initial,node,body,currentHomeReturnIntent,apartment,wards,h});
 return {...open,node};
}
test('actual displayed original quote is read-only, shows building capacity not inventory, and never writes old response into new selection or role',async()=>{
 const s=createState(),initial=snapshot(s),h=host(),p=panel(initial,h);p.read(0);
 assert.match(p.node.textContent,/核对/);await new Promise(r=>setTimeout(r,25));
 assert.match(p.node.textContent,/8 户（非可租库存）/);assert.match(p.node.textContent,/本报价未提供具体房号/);
 assert.match(p.node.textContent,/51.83 m²/);
 const mixed=panel(initial,{read:()=>({name:'旧地图返回第一户',capacity:8,floor:1,room:'101'})});mixed.read(0);await new Promise(r=>setTimeout(r,25));assert.match(mixed.node.textContent,/暂未核实/);assert.doesNotMatch(mixed.node.textContent,/101/);
 const stale=panel(initial,host());stale.read(0);stale.replace({...initial,me:{...initial.me,cid:'other',generation:2}});await new Promise(r=>setTimeout(r,25));assert.doesNotMatch(stale.node.textContent,/51.83/);
 const removed=panel(initial,host());removed.read(0);removed.hide();await new Promise(r=>setTimeout(r,25));assert.doesNotMatch(removed.node.textContent,/51.83/);
 const changed=panel(initial,host());changed.read(0);const update=structuredClone(initial);update.homeMarket.quotes.find(q=>q[0]===0)[1]++;changed.replace(update);await new Promise(r=>setTimeout(r,25));assert.doesNotMatch(changed.node.textContent,/51.83/);
});
