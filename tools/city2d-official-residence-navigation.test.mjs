import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {housingSlots} from '../site/city2d-rebuild-housing.js';
import {wards,apartment} from '../site/city2d-atlas.js';
import {activeHousing as verifiedHousing,matchesHomeAddress} from '../site/city2d-housing-return.js';
import {homeLeaseTiming} from '../site/city2d-world-calendar.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {residentialUnits} from '../site/city2d-residential-units.js';

const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const read=path=>JSON.parse(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+path,import.meta.url),'utf8'));
const pin=read('pin.json'),districtId='YD-XL-XLC-YX',directory=new Map(read('directory.json').flatMap(d=>d.doors.map(id=>[id,d.id])));
const district=openDistrict(read('districts/'+districtId+'.json'));
const lots=new Map([0,6].map(index=>[apartment(index).id,district.locate(apartment(index).id)]));
const scope='1'.repeat(64),door=apartment(0).id;
assert.equal(door,'road-964293701');
assert.equal(apartment(6).id,'road-965293493');
assert.ok(housingSlots(lots.get(door).spec,1).some(q=>q.room==='101'));
assert.equal(housingSlots(lots.get(apartment(6).id).spec,1).length,0);
assert.equal(wards.filter((_,i)=>directory.has(apartment(i).id)).length,1890);
const lease={unit:0,city:0,door,home:door+'#101',floor:1,room:'101',until:30};
const liveData={visualReturnScope:scope,tick:2,paused:true,trafficClock:{worldMs:shiftMs*2,paused:true},me:{lease}};
const funcsA=host.indexOf('function formalHomeDestinationRecord('),funcsB=host.indexOf('// Birth registration is a personal landmark',funcsA);
assert.ok(funcsA>=0&&funcsB>funcsA);
function fixture({initial=liveData,mapped=true}={}){
 let data=initial,roleScope=scope,online=true,rejected=false,now=pin,lookups=0;
 const society={live:()=>online,sessionRejected:()=>rejected,visualReturnScope:()=>roleScope,tradeSnapshot:()=>data};
 const map={view:()=>({districtFor:id=>mapped?directory.get(id):null}),pin:()=>now};
 const session={pin,map,destination:async id=>{lookups++;return lots.get(id)??null}};
 const rebuilt={session,measuredKey:key=>mapped&&directory.has(key.slice(5))};
 const world={venues:new Map()};
 const make=new Function('world63OwnerPlay','visualScope','society','verifiedHousing','wards','apartment','homeLeaseTiming','matchesHomeAddress','rebuilt','world','residentialUnits',
  host.slice(funcsA,funcsB)+';return {formalHomeDestinationRecord,officialResidenceLandmark,resolveOfficialResidenceDoor}');
 return {...make(true,scope,society,verifiedHousing,wards,apartment,homeLeaseTiming,matchesHomeAddress,rebuilt,world,residentialUnits),
  session,replace:v=>{data=v},changeRole:()=>{roleScope='2'.repeat(64)},reject:()=>{rejected=true},offline:()=>{online=false},
  changePin:()=>{now={...pin,revision:pin.revision+'-next'}},changeSession:()=>{rebuilt.session={...session}},lookups:()=>lookups};
}
const loadSlots=async()=>({housingSlots});
const withLease=right=>({...liveData,me:{lease:right}});
const resolve=(f,entry)=>f.resolveOfficialResidenceDoor(f.session,f.formalHomeDestinationRecord(),entry.current,loadSlots);
test('1890 existing apartment identifiers retain a real mapped door; active exact lease and valid title select the new exterior',async()=>{
 for(const initial of [liveData,{...liveData,me:{homeTitle:{...lease,serial:5},homeRevision:5}}]){
  const f=fixture({initial}),record=f.formalHomeDestinationRecord(),entry=f.officialResidenceLandmark(record);
  assert.equal(record.address.id,door); assert.equal(record.room,'101');
  assert.equal(entry.key,'home:official');assert.equal(entry.measured,door);assert.equal(entry.near,null);
  assert.ok(entry.aliases.includes('回家'));
  assert.deepEqual((await resolve(f,entry)).point,lots.get(door).point);
  assert.equal(f.lookups(),1);assert.equal(entry.point(),null);
 }
});
test('legacy building-only rental does not invent room; exact absent room or empty floor cannot route as personal residence',async()=>{
 const old=fixture({initial:withLease({unit:0,city:0,until:30})});
 const entry=old.officialResidenceLandmark();assert.equal(old.formalHomeDestinationRecord().room,null);
 assert.equal((await resolve(old,entry)).id,door);
 const absent=fixture({initial:withLease({...lease,floor:3,room:'301',home:door+'#301'})});
 assert.equal(await resolve(absent,absent.officialResidenceLandmark()),null);
 const emptyId=apartment(6).id,empty=fixture({initial:withLease({...lease,unit:6,door:emptyId,home:emptyId+'#101'})});
 assert.equal(await resolve(empty,empty.officialResidenceLandmark()),null);
 const legacyEmpty=fixture({initial:withLease({unit:6,city:0,until:30})});
 assert.equal(await resolve(legacyEmpty,legacyEmpty.officialResidenceLandmark()),null);
});
test('expired lease, wrong room/city, unverified scope or mismatched title do not offer a formal-home shortcut',()=>{
 for(const initial of [
  withLease({...lease,until:2}),withLease({...lease,city:1}),withLease({...lease,room:'102',home:door+'#102'}),
  {...liveData,visualReturnScope:'other'},{...liveData,me:{lease,homeTitle:{...lease,serial:8},homeRevision:7}},
  {...liveData,me:{lease,deceased:true}}, {...liveData,trafficClock:null}
 ]){
  const f=fixture({initial});assert.equal(f.formalHomeDestinationRecord(),null);assert.equal(f.officialResidenceLandmark(),null)
 }
 const f=fixture({mapped:false});assert.ok(f.formalHomeDestinationRecord());assert.equal(f.officialResidenceLandmark(),null)
});
test('current scope, lease, map pin and session are rechecked before navigation; no stale selection survives',async()=>{
 for(const change of ['changeRole','reject','offline','changeSession']){
  const f=fixture(),entry=f.officialResidenceLandmark(),record=f.formalHomeDestinationRecord();f[change]();
  assert.equal(entry.current(),false);assert.equal(await f.resolveOfficialResidenceDoor(f.session,record,entry.current,loadSlots),null);
  assert.equal(f.lookups(),0)
 }
 const f=fixture(),entry=f.officialResidenceLandmark(),record=f.formalHomeDestinationRecord();
 f.replace(withLease({...lease,until:31}));assert.equal(entry.current(),false);
 assert.equal(await f.resolveOfficialResidenceDoor(f.session,record,entry.current,loadSlots),null);
 const g=fixture(),before=g.officialResidenceLandmark();g.changePin();
 assert.equal(await resolve(g,before),null);
});
// Run the complete actual callback. A neighbouring non-residential branch is
// not a reliable end marker for residential navigation, and truncating before
// it omits the same-dialog selection ordering used by real finder taps.
function selectMeasured({onNavigate,count}){
 const a=host.indexOf(' const select=entry=>{'),b=host.indexOf('\n };',a);
 assert.ok(a>=0&&b>a,'current finder selection callback');
 const make=new Function('blockIndoorFinderRoute','rebuilt','serial','formalFinderMode','$','allowedFormalFinderRoad','count',
  'let selectionSerial=0,finderOpenSerial=1;'+host.slice(a,b+4)+';return select');
 return make(()=>false,{navigate:onNavigate},4,()=> 'walkTrip',()=>({open:true}),()=>true,count);
}
test('actual measured-finder selection validates real residence before ordinary navigation',async()=>{
 for(const valid of [true,false]){
  const unit=valid?0:6,id=apartment(unit).id;
  const f=fixture({initial:withLease({...lease,unit,door:id,home:id+'#101'})}),entry=f.officialResidenceLandmark(),calls=[],count={textContent:''};
  const select=selectMeasured({onNavigate:async(id,mode,current)=>{calls.push([id,mode,current()]);return true},count});
  select({...entry,resolveMeasured:()=>resolve(f,entry)});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,valid?[[door,'walkTrip',true]]:[]);
  if(!valid)assert.match(count.textContent,/正式住所的原门牌或房号/);
 }
});

test('late first residence resolution cannot route after a later valid selection',async()=>{
 const f=fixture(),entry=f.officialResidenceLandmark(),calls=[],count={textContent:''};
 const select=selectMeasured({onNavigate:async(id,mode,current)=>{calls.push([id,mode,current()]);return true},count});
 let releaseFirst;
 select({...entry,resolveMeasured:()=>new Promise(resolve=>{releaseFirst=resolve})});
 select({...entry,resolveMeasured:()=>resolve(f,entry)});
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,[[door,'walkTrip',true]]);
 releaseFirst(await resolve(f,entry));await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,[[door,'walkTrip',true]]);
});

test('actual destination catalogue prioritizes the current legal residence and does not treat preview home or birthplace as its substitute',()=>{
 const a=host.indexOf(' const residence=officialResidenceLandmark(home),landmark=birthLandmark(!!home);'),b=host.indexOf(' const descriptors=',a);
 assert.ok(a>=0&&b>a);
 const fill=new Function('officialResidenceLandmark','birthLandmark','home','rows','book','world63OwnerPlay','door','street',
   host.slice(a,b));
 const f=fixture(),home=f.formalHomeDestinationRecord(),birthArgs=[],rows=[],ordinary=[];
 fill(f.officialResidenceLandmark,hasHome=>{birthArgs.push(hasHome);return {key:'birth:entrance'}},home,rows,
  {home:{id:'preview',name:'Preview',x:1,y:2}},true,(...args)=>ordinary.push(args),{});
 assert.deepEqual(birthArgs,[true]);assert.deepEqual(rows.map(q=>q.key),['home:official','birth:entrance']);
 assert.equal(ordinary.length,0);
 const previewRows=[];
 fill(()=>null,()=>null,null,previewRows,{home:{id:'preview',name:'Preview',x:1,y:2}},false,()=>{},{}); 
 assert.equal(previewRows[0].key,'home:registered');
});
