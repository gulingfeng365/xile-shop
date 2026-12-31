import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {address,frontage} from '../site/city2d-jobs.js';
import {streetRow,streetTop} from '../site/city2d-grid.js';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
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
import {finderDoor} from '../site/city2d-rebuild-guide.js';
import {serverDoorSearch} from '../development/map-versioning/rebuild/official/search.mjs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url)));
const fullRoot=process.env.XILE_ACTUAL_CIVIC_MAP;
const bytes=fullRoot?readFileSync(join(fullRoot,'districts',fixture.district+'.json')):null,source=bytes?JSON.parse(bytes):null;
let view=null,index=null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 for(const p of fixture.places){const actual=source.places.find(x=>x.id===p.id);assert.ok(actual);for(const r of p.blocks)assert.deepEqual(actual.blocks.find(x=>x[0]===r[0]&&x[1]===r[1]),r)}
 for(const k of ['legacy','specs'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i])assert.deepEqual(fixture[k][i],source[k][i]);
 // The existing original reader verifies the entire real manifest, national
 // directory and requested district against the published pinned digests.
 view=await openMapSnapshot({pin:fixture.pin,read:p=>readFileSync(join(fullRoot,p)),acceptCandidate:true});
 assert.equal(view.ref(fixture.district).digest,fixture.sourceDigest);await view.district(fixture.district);
 index=serverDoorSearch({view,rows:new Map(),readDistrict:async id=>{assert.equal(id,fixture.district);return source}});
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(r=>readBlock(fixture,p,r)));
const district=source?openDistrict(source):{locate:id=>blocks.flatMap(b=>b.lots).find(q=>q.id===id)??null};
const area=source?combineRebuildDistricts([district]):{districts:new Set([fixture.district]),around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{gates:new Map(),links:[],lines:[],yards:[]},footways:{roads:[],bridges:[],transfers:[]},passages:[]};
const native=expand(region(simulate(0)),0,()=>{}),legacy=new Set((source??fixture).legacy.filter(Boolean).map(q=>q[0]));
const retained=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(native),ground=streetGround(area,retained);
const world=Object.assign(Object.create(retained),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile}});
const cityUI=readFileSync(process.env.XILE_CIVIC_CITY_UI||new URL('../site/city2d.js',import.meta.url),'utf8');
const oldUI=process.env.XILE_CIVIC_CITY_OLD_UI?readFileSync(process.env.XILE_CIVIC_CITY_OLD_UI,'utf8'):null;
function opener(src,{measured=true,groundWorld=world}={}){
 const a=src.indexOf('function openCivicRoute(target,driving=false){'),b=src.indexOf('// Only Finder display/search',a);
 assert.ok(a>0&&b>a);
 const calls=[],lookup=[];
 const method=Function('env',`
 const {world,rebuilt,blocker,pedestrianRoadPlace,civicDestination,streetTop,calls,lookup}=env;
 const width=840,originY=streetTop,walkable=(x,y)=>!blocker('street',x,y,world,true),publicAreaGround=()=>true;
 const tell=text=>calls.push({tell:text}),openDestinationFinder=(shortcut,term='',driving=false)=>calls.push({shortcut,term,driving});
 ${src.slice(a,b)}
 return (target,driving)=>openCivicRoute(target,driving);
 `)({world:Object.assign(Object.create(groundWorld),{at:(x,y)=>{lookup.push([x,y]);return groundWorld.at(x,y)}}),rebuilt:measured?{measuredKey:key=>!!(view?view.districtFor(key.slice(5)):district.locate(key.slice(5)))}:null,
  blocker,pedestrianRoadPlace,civicDestination,streetTop,calls,lookup});
 return {call:method,calls,lookup};
}
test('actual all twelve migrated civic/workplace doors absent at former cells, but original signed door resolver and current tile find the exact same stable ID',async()=>{
 for(let sector=0;sector<12;sector++){
  const original=address(0,sector),lot=district.locate(original.id);assert.ok(lot);
  const previous=world.at(original.i*840,streetTop(original.j));assert.equal(previous?.stops?.[original.id],undefined,original.id);
  const current=world.at(...lot.point);assert.deepEqual(current.stops[original.id].slice(0,2),lot.point);
  const h=opener(cityUI),result=h.call(original,false);assert.equal(result,true);assert.deepEqual(h.calls,[{shortcut:null,term:original.id,driving:false}]);assert.deepEqual(h.lookup,[]);
  if(oldUI){const old=opener(oldUI);old.call(original,false);assert.match(old.calls[0].tell,/未核对到/);assert.ok(old.lookup.length);}
  if(index){
   const actual=await index.search(original.id,{point:[7900000,8330000],limit:12});
   assert.equal(actual.length,1);assert.equal(actual[0].id,original.id);assert.deepEqual(actual[0].point,lot.point);
   const finder=finderDoor(actual[0]);assert.equal(finder.measured,original.id);assert.equal(finder.key,'door:'+original.id);
  }
 }
 assert.match(cityUI,/rebuilt\.navigate\(entry\.measured,mode,current\)/,'the existing user-selected signed route remains the destination authority');
});
test('driving preference is preserved when the existing exact civic door Finder opens; explicit old-map door remains the original legacy route',()=>{
 const original=address(0,6),h=opener(cityUI);assert.equal(h.call(original,true),true);assert.deepEqual(h.calls,[{shortcut:null,term:original.id,driving:true}]);
 assert.match(cityUI,/const restored=\(shortcut\?\.driving\|\|requestedDriving\)\?\$\('motorwayMode'\)/);
 const old=opener(cityUI,{measured:false,groundWorld:native});assert.equal(old.call(original,false),true);
 assert.equal(old.calls[0].shortcut.selected.id,original.id);assert.ok(old.lookup.length);
});
test('unknown public door never fabricates a new Finder ID or claims entry; vehicle delivery opener reports an opened Finder, not arrival',()=>{
 const h=opener(cityUI);assert.equal(h.call({...address(0,6),id:'district-0-199'},false),false);assert.match(h.calls[0].tell,/未核对到/);
 const freight=opener(cityUI);assert.equal(freight.call(address(0,8),false),true);assert.equal(freight.calls[0].term,'district-0-8');
 assert.match(cityUI,/if\(world63OwnerPlay&&source!=='incident'\)return openCivicRoute\(target,navigate\);/);
});
