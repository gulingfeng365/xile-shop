import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {housingSlots} from '../site/city2d-rebuild-housing.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {destinationDistanceLabel} from '../site/city2d-destination-search.js';
import {metresFor} from '../site/city2d-grid.js';
import {residentialUnits} from '../site/city2d-residential-units.js';

const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const read=path=>JSON.parse(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+path,import.meta.url),'utf8'));
const pin=read('pin.json'),districtId='YD-XL-XLC-YX',door='plot-ginkgo-003';
const district=openDistrict(read('districts/'+districtId+'.json'));
const lot=district.locate(door);
const original=expand(region(simulate(0)),0,()=>{}).at(7844110,8347160);
const sourceDoor=original.stops[door];
assert.deepEqual(sourceDoor.slice(0,2),[7844110,8347160]);
assert.deepEqual(lot.point,[7875612,8339055]);
assert.ok([...residentialUnits(original.lots.find(l=>l.plotId===door))].some(u=>u.home===door+'#101'));

const birth={door,home:door+'#101',room:'101',floor:1,x:7844110,y:8347160};
const loadSlots=async()=>({housingSlots});
const start=host.indexOf('async function mappedBirthDoor('),end=host.indexOf('// Only the public rescue branch',start);
assert.ok(start>=0&&end>start);
function fixture({initial=birth,directory=true}={}){
 let record=initial,scope='qa-current',rejected=false,now=pin,lookups=0,probe=0;
 const scopeAtOpen='qa-current';
 const society={visualReturnScope:()=>scope,sessionRejected:()=>rejected,tradeSnapshot:()=>({me:{birthHome:record}})};
 const map={view:()=>({districtFor:id=>directory&&id===door?districtId:null}),pin:()=>now};
 const session={pin,map,destination:async id=>{lookups++;return id===door?lot:null}};
 const rebuilt={session,measuredKey:key=>directory&&key==='door:'+door};
 const world={venues:new Map(),at:()=>{probe++;return {stops:{},lots:[]}}};
 const funcs=new Function('world63OwnerPlay','visualScope','society','rebuilt','world','book','residentialUnits','walkable',
  host.slice(start,end)+';return {birthLandmark,mappedBirthDoor}');
 return {society,session,...funcs(true,scopeAtOpen,society,rebuilt,world,{},residentialUnits,()=>true),
  current:()=>!rejected&&scope===scopeAtOpen&&record===initial,lookups:()=>lookups,probe:()=>probe,
  changeScope:()=>{scope='other';},changeRecord:()=>{record={...initial,room:'102',home:door+'#102'}},
  changePin:()=>{now={...pin,revision:pin.revision+'-next'}},reject:()=>{rejected=true}};
}

test('actual original birth door moved but retains exact room identity; offer mapped navigation without probing old tile',async()=>{
 const f=fixture(),entry=f.birthLandmark();
 assert.equal(entry.key,'birth:entrance');assert.equal(entry.measured,door);
 assert.equal(entry.near,null);assert.equal(entry.point(),null);assert.equal(f.probe(),0);
 assert.ok(entry.aliases.includes('出生住宅')&&entry.aliases.includes('回家'));
 const resolved=await f.mappedBirthDoor(f.session,birth,entry.current,loadSlots);
 assert.deepEqual(resolved.point,lot.point);assert.equal(resolved.id,door);
 assert.equal(f.lookups(),1);assert.equal(f.probe(),0);
});
test('unmapped old address, absent exact room, changed identity and changed pin never select a substitute door',async()=>{
 const no=fixture({directory:false});assert.equal(no.birthLandmark(),null);
 assert.equal(await no.mappedBirthDoor(no.session,birth,no.current,loadSlots),null);
 assert.equal(no.lookups(),0);
 const wrong={...birth,floor:3,room:'301',home:door+'#301'},f=fixture({initial:wrong});
 assert.equal(await f.mappedBirthDoor(f.session,wrong,f.current,loadSlots),null);
 const scope=fixture(),entry=scope.birthLandmark();scope.changeScope();
 assert.equal(await scope.mappedBirthDoor(scope.session,birth,entry.current,loadSlots),null);
 const changed=fixture(),other=changed.birthLandmark();changed.changeRecord();
 assert.equal(await changed.mappedBirthDoor(changed.session,birth,other.current,loadSlots),null);
 const revision=fixture();revision.changePin();
 assert.equal(await revision.mappedBirthDoor(revision.session,birth,revision.current,loadSlots),null);
});
test('actual finder branch validates mapped birth room before invoking ordinary navigation',async()=>{
 const a=host.indexOf(' const select=entry=>{'),b=host.indexOf('  if(entry.ruralVisitPhysical',a);
 assert.ok(a>=0&&b>a);
 const make=new Function('blockIndoorFinderRoute','rebuilt','serial','formalFinderMode','$','allowedFormalFinderRoad','count',
   host.slice(a,b)+'};return select');
 for(const valid of [true,false]){
   const f=fixture(),entry=f.birthLandmark(),calls=[],count={textContent:''};
   const select=make(()=>false,{navigate:async(id,mode,current)=>{calls.push([id,mode,current()]);return true}},4,
     ()=> 'walkTrip',()=>({open:true}),()=>true,count);
   const query=valid?birth:{...birth,floor:9,room:'901',home:door+'#901'};
   select({...entry,resolveMeasured:()=>f.mappedBirthDoor(f.session,query,entry.current,loadSlots)});
   await new Promise(resolve=>setImmediate(resolve));
   assert.deepEqual(calls,valid?[[door,'walkTrip',true]]:[]);
   if(!valid)assert.match(count.textContent,/原门牌及房号/);
 }
});

test('real finder labels pending personal landmark without fictitious distance or suppressing a public door',()=>{
 const f=fixture(),entry=f.birthLandmark(),at=[7844110,8347160];
 const start=host.indexOf('function distinguishMapDoors('),end=host.indexOf('// Read-only graph index.',start);
 assert.ok(start>=0&&end>start);
 const distinguish=new Function('destinationDistanceLabel','metresFor',host.slice(start,end)+';return distinguishMapDoors')(destinationDistanceLabel,metresFor);
 const pub={key:'door:'+door,name:'桂香里',near:[...lot.point,'门口'],detail:'公开入口'};
 const namesake={key:'door:namesake',name:pub.name,near:[lot.point[0]+240,lot.point[1],'门口'],detail:'同名入口'};
 const pending=distinguish([entry,pub,namesake],at);
 assert.equal(pending[0],entry);
 assert.equal(pending.length,3);
 assert.equal(pending[1].detail.includes('公里'),true);
 assert.equal(pending[2].detail.includes('公里'),true);
 const loaded={...entry,name:pub.name,near:[...lot.point]};
 const exact=distinguish([loaded,pub,namesake],at);
 assert.deepEqual(exact.map(q=>q.key),[entry.key,namesake.key]);
 assert.match(exact[0].detail,/公里/);
 for(const near of [null,[],[NaN,0],[1,Infinity]])assert.equal(distinguish([{...entry,near}],at)[0].detail,entry.detail);
 assert.deepEqual(distinguish([entry,pub],null),[entry,pub]);
});
