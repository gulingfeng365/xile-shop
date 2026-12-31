// Run: CITY_NATIONAL=1 node --test tools/city2d-signed-road-contact-episodes.test.mjs
// Existing signed map, existing street fleet and time samples, isolated subject.
// No formal character, movement or injury writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {flows,roadVehicleFootprint,replayRoadLevel,roadVehicleContact,createRoadContactEpisodes} from '../site/city2d-traffic.js';

const dir=process.env.XILE_REAL_WINDOW_MAP??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>fs.readFileSync(path.join(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const pin=JSON.parse(read('pin.json')),manifest=JSON.parse(read('manifest.json')),bytes=read('districts/YD-XL-XLC-YX.json');
assert.equal(hash(bytes),manifest.districts.find(x=>x.id==='YD-XL-XLC-YX').digest);
const snapshot=await openMapSnapshot({pin,read,acceptCandidate:true});
const area=combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),base=nativeProjection(snapshot).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,base);
const world=Object.assign(Object.create(base),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile;}});
// #1386: actually signed road fleet swept bodies, not 104 fabricated enemies.
const contacts=[],used=new Set(),tiles=new Set();
for(const place of JSON.parse(bytes).places){
 for(const row of place.blocks){
  const [i,j]=row,key=i+'/'+j;if(tiles.has(key)||contacts.length>=104)continue;
  tiles.add(key);
  const tile=world.at(streetX(i),streetY(j));if(!tile||tile.lake||tile.network?.tunnel)continue;
  for(let at=580;at<=596;at+=16){
   const candidates=flows(tile,at,null,null,world).filter(v=>!v.bus&&!used.has(v.route)&&Math.abs(Math.sin(v.angle))<.05);
   for(const car of candidates){
    const b={...roadVehicleFootprint(car),route:car.route,kind:'car',level:replayRoadLevel(world,car)};
    if(b.level!=='surface'||snapshot.districtAt(b.x,b.y)!=='YD-XL-XLC-YX'||!Number.isFinite(b.halfLength)||!Number.isFinite(b.halfWidth))continue;
    if(contacts.length&&Math.hypot(b.x-contacts.at(-1).b.x,b.y-contacts.at(-1).b.y)<1500)continue;
    const d=2*b.halfLength+4,from={...b,x:b.x-b.c*d,y:b.y-b.s*d,route:'player'},to={...from,x:from.x+b.c*8,y:from.y+b.s*8};
    if(roadVehicleContact([b],from,to)!==b)continue;
    contacts.push({b,from,to,i,j,at});used.add(b.route);break;
   }
   if(contacts.at(-1)?.i===i&&contacts.at(-1)?.j===j)break;
  }
 }
}
assert.ok(contacts.length>=65,'at least 65 real distinct signed surface contact cases');
test('actual signed district: a bounded local contact list cannot silently exhaust after 64 distinct trips',()=>{
 const tracker=createRoadContactEpisodes();let count=0;
 for(const {b,from,to} of contacts){
  assert.equal(roadVehicleContact([b],from,to),b);
  tracker.observe(from,[b]);count+=Number(tracker.enter(b)===true);
  assert.equal(tracker.enter(b),false,'same contact does not repeat');
 }
 console.log(JSON.stringify({actualSignedContacts:contacts.length,cues:count,district:pin.revision+'/YD-XL-XLC-YX'}));
 assert.equal(count,contacts.length);
});
test('nearby visibility gaps do not rearm; separation and existing reset do',()=>{
 const tracker=createRoadContactEpisodes(),{b,from}=contacts[0];
 assert.equal(tracker.enter(b),true);tracker.observe(from,[]);
 assert.equal(tracker.enter(b),false);
 const away={...from,x:from.x-b.c*200,y:from.y-b.s*200};
 tracker.observe(away,[b]);assert.equal(tracker.enter(b),true);
 tracker.reset();assert.equal(tracker.enter(b),true);
});
test('invalid/missing identity remains anonymous; missing valid pose is conservatively retained until seen separating',()=>{
 const tracker=createRoadContactEpisodes(),{b,from}=contacts[0];
 assert.equal(tracker.enter({}),null);const unmeasured={...b,route:'missing',x:NaN};
 assert.equal(tracker.enter(unmeasured),true);tracker.observe(from,[]);assert.equal(tracker.enter(unmeasured),false);
 tracker.reset();assert.equal(tracker.enter(unmeasured),true);
});
