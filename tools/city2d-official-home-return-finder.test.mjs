import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {apartment,wards} from '../site/city2d-atlas.js';
import {streetRow,streetTop} from '../site/city2d-grid.js';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {contains,overlaps} from '../site/city2d-rebuild-block.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {civicDestination} from '../site/city2d-destination-search.js';
import {activeHousing as verifiedHousing,matchesHomeAddress} from '../site/city2d-housing-return.js';
import {housingSlots} from '../site/city2d-rebuild-housing.js';
import {homeLeaseTiming} from '../site/city2d-world-calendar.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {currentHomeReturnIntent} from '../site/city2d-society.js';
const compact=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-home-return-moved.json',import.meta.url)));
const signedFile=process.env.XILE_ACTUAL_YX_DISTRICT;
const raw=signedFile?readFileSync(signedFile):null;
const source=raw?JSON.parse(raw):null;
if(raw){
 assert.equal(createHash('sha256').update(raw).digest('hex'),compact.sourceDigest);
 for(const p of compact.places){
  const found=source.places.find(x=>x.id===p.id);assert.ok(found);
  for(const r of p.blocks)assert.deepEqual(found.blocks.find(x=>x[0]===r[0]&&x[1]===r[1]),r);
 }
 for(const key of ['legacy','specs'])for(let i=0;i<compact[key].length;i++)if(compact[key][i])assert.deepEqual(compact[key][i],source[key][i]);
}
const blocks=compact.places.flatMap(p=>p.blocks.map(r=>readBlock(compact,p,r)));
const district=source?openDistrict(source):{locate:id=>blocks.flatMap(b=>b.lots).find(q=>q.id===id)??null};
const area=source?combineRebuildDistricts([district]):{districts:new Set([compact.district]),around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{gates:new Map(),links:[],lines:[],yards:[]},footways:{roads:[],bridges:[],transfers:[]},passages:[]};
const native=expand(region(simulate(0)),0,()=>{}),legacy=new Set((source??compact).legacy.filter(Boolean).map(q=>q[0]));
const retained=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(native),ground=streetGround(area,retained);
const world=Object.assign(Object.create(retained),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile},venues:new Map()});
const oldAccess=(target,w=world)=>civicDestination({...target,kind:'rented-apartment'},{lookup:(i,j)=>w.at(i*840,streetTop(j)),walkable:(x,y)=>!blocker('street',x,y,w,true),streetPlace:(x,y)=>pedestrianRoadPlace(w.at(x,y),x,y)});
const pin={revision:'xl-map-02-abaac880d253f4eb34be3271',manifestDigest:'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee',minor:0};
const actualSource=readFileSync(process.env.XILE_HOME_CITY_UI||new URL('../site/city2d.js',import.meta.url),'utf8');
const oldCity=process.env.XILE_HOME_CITY_OLD_UI?readFileSync(process.env.XILE_HOME_CITY_OLD_UI,'utf8'):null;
function snapshot(unit=0,{scope='a'.repeat(64),cid='isolated-home-A',generation=1,expired=false}={}){
 const home=apartment(unit);return {preview:false,tick:1,paused:false,visualReturnScope:scope,trafficClock:{worldMs:(expired?3:1)*shiftMs,rate:50,paused:false},me:{cid,generation,lease:{unit,city:home.city,until:3,door:home.id,home:home.id+'#101',floor:1,room:'101'}}};
}
function host(initial,{src=actualSource,measured=true,missing=false}={}){
 const a=src.indexOf('function formalHomeDestinationRecord(){'),b=src.indexOf('// Birth registration',a);
 const ca=src.indexOf("  if(inDetention()){tell('当前在羁押区。');return}\n  if(",src.indexOf('society=connect((target,navigate,source)=>')),cb=src.indexOf('  bridgeRide=null;',ca);
 assert.ok(a>0&&b>a&&ca>0&&cb>ca);
 return Function('env',`
 const {initial,world,pin,district,wards,apartment,verifiedHousing,matchesHomeAddress,housingSlots,homeLeaseTiming,currentHomeReturnIntent,oldAccess}=env;
 let data=initial,visualScope=initial.visualReturnScope,availablePin=pin,blocked=false;
 const world63OwnerPlay=true,societyModule={currentHomeReturnIntent},society={live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>visualScope,tradeSnapshot:()=>data};
 const map={view:()=>({districtFor:id=>!env.missing&&district.locate(id)?env.districtId:null}),pin:()=>availablePin};
 const session={pin,map,destination:async id=>env.missing?null:district.locate(id)};
 const rebuilt=env.measured?{session,measuredKey:key=>!env.missing&&!!district.locate(key.slice(5))}:null;
 const residentialUnits=()=>[],calls=[],tell=text=>calls.push({tell:text}),inDetention=()=>blocked;
 const openDestinationFinder=(first,term)=>calls.push({finder:term,first});
 const openCivicRoute=target=>calls.push({legacy:oldAccess(target,env.measured?world:env.native)});
 ${src.slice(a,b)}
 const click=(target,navigate,source)=>{${src.slice(ca,cb)}};
 return {click,calls,change:q=>{data=q;visualScope=q.visualReturnScope},block:()=>blocked=true,changePin:()=>availablePin={...pin,minor:1},
  resolve:()=>{const home=formalHomeDestinationRecord();return home?resolveOfficialResidenceDoor(session,home,()=>formalHomeDestinationRecord()?.stamp===home.stamp,()=>Promise.resolve({housingSlots})):null}};
 `)({initial,world,native,pin,district,wards,apartment,verifiedHousing,matchesHomeAddress,housingSlots,homeLeaseTiming,currentHomeReturnIntent,oldAccess,measured,missing,districtId:compact.district});
}
test('actual signed moved apartment retains stable ID but the legacy market lookup is null; real current tile carries exact new entrance',()=>{
 for(const unit of [0,1]){
  const home=apartment(unit),lot=district.locate(home.id);assert.ok(lot&&lot.spec.kind==='housing');assert.equal(oldAccess(home),null);
  const current=world.at(...lot.point);assert.deepEqual(current.stops[home.id].slice(0,2),lot.point);
  assert.notEqual(Math.floor(lot.point[0]/840)+','+streetRow(lot.point[1]),home.i+','+home.j);
  assert.ok(housingSlots(lot.spec,1).some(q=>q.room==='101'));
  assert.equal(oldAccess(home,native).id,home.id);
 }
 if(oldCity){
  const old=host(snapshot(),{src:oldCity});old.click({...apartment(0),kind:'rented-apartment'},false);assert.deepEqual(old.calls,[{legacy:null}]);
 }
});
test('new existing Finder source opens only the current same-right formal alias and resolves the signed relocated exact door/room',async()=>{
 const data=snapshot(),intent=currentHomeReturnIntent(data,0);assert.ok(intent);const h=host(data);
 h.click(intent,false,'official-residence');assert.deepEqual(h.calls,[{finder:'我的住所',first:null}]);const lot=await h.resolve();assert.equal(lot.id,intent.door);assert.deepEqual(lot.point,district.locate(intent.door).point);
 const pending=h.resolve();h.changePin();assert.equal(await pending,null,'old in-flight map pin cannot authorize a different revision');
});
test('confirmed original old map keeps its actual legal apartment entry, while missing measured entry never falls back to a stale legacy address',()=>{
 const data=snapshot(),intent=currentHomeReturnIntent(data,0),legacy=host(data,{measured:false}),noDoor=host(data,{missing:true});
 legacy.click(intent,false,'official-residence');assert.equal(legacy.calls[0].legacy.id,apartment(0).id);
 noDoor.click(intent,false,'official-residence');assert.match(noDoor.calls[0].tell,/现役门牌/);assert.equal(noDoor.calls.length,1);
});
test('changed original CID/lease/expiry or detention cannot use a stale housing click or measured resolution',async()=>{
 const data=snapshot(),intent=currentHomeReturnIntent(data,0),h=host(data);
 const waiting=h.resolve();h.change(snapshot(1,{scope:'b'.repeat(64),cid:'isolated-home-B',generation:2}));assert.equal(await waiting,null);
 h.click(intent,false,'official-residence');assert.match(h.calls[0].tell,/权利或角色/);
 h.change(snapshot(0,{expired:true}));assert.equal(currentHomeReturnIntent(snapshot(0,{expired:true}),0),null);h.click(intent,false,'official-residence');assert.match(h.calls[1].tell,/权利或角色/);
 const custody=host(data);custody.block();custody.click(intent,false,'official-residence');assert.deepEqual(custody.calls,[{tell:'当前在羁押区。'}]);
});
