import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {housingSlots} from '../site/city2d-rebuild-housing.js';
import {searchDestinations,destinationDistanceLabel} from '../site/city2d-destination-search.js';
import {metresFor} from '../site/city2d-grid.js';
import {seats} from '../site/city2d-nation-data.js';
import {cityNames} from '../site/city2d-cities.js';

const read=f=>JSON.parse(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+f,import.meta.url),'utf8'));
const pin=read('pin.json'),dirs=new Map(read('directory.json').flatMap(d=>d.doors.map(id=>[id,d.id])));
const expected=[{"id":"road-203880457","district":"YD-CG-02-D04","point":[10398972,1762700],"rect":[10398996,1762536,284,328],"area":323.44444444444446},{"id":"road-597308753","district":"YD-BC-02-D01","point":[12531348,5161080],"rect":[12531040,5160916,284,328],"area":323.44444444444446},{"id":"road-128954805","district":"YD-HT-02-D05","point":[5240148,1114672],"rect":[5239852,1114524,272,296],"area":139.77777777777777},{"id":"road-1433848788","district":"YD-XL2-05-D04","point":[4988148,12390413],"rect":[4987932,12390333,192,160],"area":53.333333333333336},{"id":"road-1433848789","district":"YD-XL2-05-D04","point":[4986852,12390400],"rect":[4986876,12390292,244,216],"area":91.5}];
const oldPoints=[[10399916,1761388],[12530156,5161228],[5240636,1114108],[4986364,12390588],[4986956,12390588]];
const oldAreas=[106.6666666667,106.6666666667,53.33333333,33,33];
const districts=new Map([...new Set(expected.map(q=>q.district))].map(d=>[d,openDistrict(read('districts/'+d+'.json'))]));
const lots=new Map(expected.map(q=>[q.id,districts.get(q.district).locate(q.id)]));
for(const [i,q] of expected.entries()){
 const l=lots.get(q.id);assert.equal(dirs.get(q.id),q.district);
 assert.deepEqual(l.point,q.point);assert.deepEqual(l.rect,q.rect);
 assert.notDeepEqual(l.point,oldPoints[i]);assert.notEqual(l.spec.grossM2,oldAreas[i]);
 assert.equal(l.spec.grossM2,q.area);assert.equal(l.source.rural,true);
 assert.ok(housingSlots(l.spec,1).some(v=>v.room==='101'));
}
const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=host.indexOf(a),j=host.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return host.slice(i,j)};
const makeRural=new Function('metresFor',extract('function verifiedRuralVisitDestinations(','function publicDoorPoint(')+';return verifiedRuralVisitDestinations')(metresFor);
const mappedBirth=new Function(extract('async function mappedBirthDoor(','// The same server snapshot')+';return mappedBirthDoor')();
function fixture({loaded=false,unmapped=new Set(),wrongDistrict=false,wrongLot=null}={}){
 let now=pin,probes=0,lookups=0,scope=1;
 const venues=new Map(loaded?[...lots].map(([id,l])=>[id,{measured:l}]):[]);
 const map={view:()=>({districtFor:id=>unmapped.has(id)?null:(wrongDistrict&&id===expected[0].id?'other-district':dirs.get(id))}),pin:()=>now};
 const session={pin,map,destination:async id=>{lookups++;return wrongLot&&id===expected[0].id?wrongLot:lots.get(id)}};
 const mapClient={session,measuredKey:key=>!!map.view().districtFor(key.slice(5))};
 const oldMap={venues,at:()=>{probes++;return null}};
 const options={owner:true,national:true,seats,cityNames,getMap:()=>oldMap,walkable:()=>true,readDoor:()=>null,mapClient,
  resolveMapped:(s,b,current)=>mappedBirth(s,b,current,async()=>({housingSlots}))};
 return {options,venues,entries:()=>makeRural(options),probes:()=>probes,lookups:()=>lookups,changePin:()=>{now={...pin,revision:pin.revision+'-next'}},changeSession:()=>{mapClient.session={...session}}};
}
test('all five former visitor entrances offer the current exact measured door, not their moved old coordinates or geometry',async()=>{
 const f=fixture(),entries=f.entries();
 assert.equal(entries.length,5);
 for(let i=0;i<entries.length;i++){
  const entry=entries[i],q=expected[i];
  assert.equal(entry.key,'rural-mapped-visit:'+q.id+'#101');
  assert.equal(entry.measured,q.id);assert.equal(entry.ruralVisitPhysical,undefined);
  assert.equal(entry.near,null);assert.equal(entry.point(),null);
  const lot=await entry.resolveMeasured();
  assert.deepEqual(lot.point,q.point);assert.equal(lot.spec.grossM2,q.area);
 }
 assert.equal(f.probes(),0);assert.equal(f.lookups(),5);
});
test('loaded real current building shows exact footprint/gross area; similar aliases keep each public entrance separate',()=>{
 const f=fixture({loaded:true}),rows=f.entries();
 for(let i=0;i<rows.length;i++){
  const entry=rows[i],q=expected[i],l=lots.get(q.id);
  const area=(metresFor(l.rect[2])*metresFor(l.rect[3])).toFixed(1);
  assert.equal(entry.name,l.name);assert.deepEqual(entry.near,q.point);
  assert.ok(entry.detail.includes('占地 '+area+' ㎡'));
  assert.ok(entry.detail.includes('总楼面 '+l.spec.grossM2.toFixed(1)+' ㎡'));
  assert.ok(entry.detail.includes('不代表可入户'));
  const exact=searchDestinations(rows,l.name,l.point,{limit:12})[0];
  assert.equal(exact.key,entry.key);
 }
 const broad=searchDestinations(rows,'青塬区新村12',null,{limit:12});
 assert.ok(broad.some(q=>q.measured===expected[3].id));
 assert.ok(broad.some(q=>q.measured===expected[4].id));
 assert.equal(f.probes(),0);
});
test('unmapped legacy address uses only the original verified visitor path; migrated row never substitutes old location on mismatch',async()=>{
 const id=expected[0].id,unmapped=new Set([id]),f=fixture({unmapped});
 const entries=f.entries();
 assert.equal(entries[0].ruralVisitPhysical,true);
 assert.equal(entries[0].measured,undefined);
 assert.deepEqual(entries[0].near,[oldPoints[0][0],oldPoints[0][1]+24]);
 assert.equal(entries[0].point(),null);assert.equal(f.probes(),1);
 // Compatibility fixture only: if a future directory genuinely has no
 // mapping, the unchanged old visitor gate still requires its exact
 // original feeder, door, landing and venue identity before selection.
 const landing=entries[0].near,source='YD-CG-02/village/0153',lot={plotId:id,ruralSettlement:source};
 const tile={ruralFeeder:{source},stops:{[id]:oldPoints[0]}};
 f.options.getMap=()=>({at:()=>tile,venues:new Map([[id,lot]])});
 f.options.readDoor=()=>({home:id+'#101',lot,streetFoot:landing});
 assert.deepEqual(f.entries()[0].point(),landing);
 tile.stops[id]=[0,0];assert.equal(f.entries()[0].point(),null);
 const wrong=fixture({wrongDistrict:true}),entry=wrong.entries()[0];
 assert.equal(entry.near,null);assert.equal(entry.current(),false);assert.equal(await entry.resolveMeasured(),null);
 assert.equal(wrong.lookups(),0);assert.equal(wrong.probes(),0);
 const untrusted=fixture({wrongLot:{...lots.get(id),source:{rural:false}}});
 assert.equal(await untrusted.entries()[0].resolveMeasured(),null);
 const missing=fixture({wrongLot:{...lots.get(id),id:expected[1].id}});
 assert.equal(await missing.entries()[0].resolveMeasured(),null);
});
test('stale map or replaced session and incomplete measured near cannot fabricate a distance or use a legacy route',async()=>{
 for(const change of ['changePin','changeSession']){
  const f=fixture(),entry=f.entries()[0];f[change]();
  assert.equal(entry.current(),false);assert.equal(await entry.resolveMeasured(),null);assert.equal(f.probes(),0);
 }
 const f=fixture({loaded:true}),id=expected[0].id;
 f.venues.set(id,{measured:{...lots.get(id),point:[NaN,1]}});
 const rows=f.entries();assert.equal(rows[0].near,null);assert.doesNotMatch(rows[0].detail,/总楼面/);
 const distinguish=new Function('destinationDistanceLabel','metresFor',extract('function distinguishMapDoors(','// Read-only graph index.')+';return distinguishMapDoors')(destinationDistanceLabel,metresFor);
 assert.equal(distinguish(rows,expected[0].point)[0].detail,rows[0].detail);
});
test('actual finder uses verified measured building only and no old rural defer/navigation callback',async()=>{
 const a=host.indexOf(' const select=entry=>{'),b=host.indexOf('  if(entry.ruralVisitPhysical',a);assert.ok(a>=0&&b>a);
 const make=new Function('blockIndoorFinderRoute','rebuilt','serial','formalFinderMode','$','allowedFormalFinderRoad','count',
  host.slice(a,b)+'};return select');
 for(const valid of [true,false]){
  const f=fixture(valid?{}:{wrongLot:{...lots.get(expected[0].id),source:{rural:false}}});
  const count={textContent:''},calls=[],entry=f.entries()[0];
  const select=make(()=>false,{navigate:async(id,mode,current)=>{calls.push([id,mode,current()]);return true}},1,()=> 'walkTrip',
    ()=>({open:true}),()=>true,count);
  select(entry);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,valid?[[entry.measured,'walkTrip',true]]:[]);
  assert.equal(f.probes(),0);
  if(!valid)assert.match(count.textContent,/民居的现役楼栋入口/);
 }
});