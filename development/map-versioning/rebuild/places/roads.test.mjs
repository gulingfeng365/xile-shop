// CITY_NATIONAL=1 node --test development/map-versioning/rebuild/places/roads.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {streetId,createStreetNetwork} from '../../../../site/city2d-rebuild-streets.js';
import {streetX,streetY,walkLine} from '../../../../site/city2d-rebuild-block.js';
import {coreI,coreJ} from '../../../../site/city2d-grid.js';
import {addressOf,roadAt,roadSection,streetIntervals} from '../../../../site/city2d-rebuild-place-roads.js';
import {describePlace,searchPlaces} from '../../../../site/city2d-rebuild-place-directory.js';
const root=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));
const getSnapshot=()=>openMapSnapshot({pin,acceptCandidate:true,read:name=>readFileSync(join(root,name))});

test('one street may consist of multiple surveyed segments and retained native signs',()=>{
  const first=streetId(coreI-2,coreJ,0),next=streetId(coreI-1,coreJ,0);
  const a=roadSection(first),b=roadSection(next);
  assert.equal(a.street,'银杏路');
  assert.equal(a.roadId,b.roadId);
  assert.notEqual(a.segmentId,b.segmentId);
  assert.equal(roadSection(streetId(coreI+1,coreJ,0)).street,'大学路');
  assert.equal(roadSection(streetId(coreI+55,coreJ-5,0)).street,'联邦大道');
  assert.equal(roadSection(streetId(9405,11602,1)).street,'学林路');
  assert.equal(roadSection('street/junction-10000/junction-10003'),null);
  const point=[streetX(coreI)+304,streetY(coreJ)+80];
  const tile={x:coreI*840,y:coreJ*720,dy:0,place:{street:'溪湾老街'}};
  assert.equal(roadAt({at:()=>tile},point).street,'溪湾老街');
  assert.equal(roadAt({at:()=>tile,ready:()=>false},point),null);
});

test('current doors round-trip without exposing rooms or replacing names',async()=>{
  const view=await getSnapshot(),home=await view.locate('home');
  const area=await view.district(home.district,pin),net=createStreetNetwork(area);
  const directions=new Set(),cases=[];
  for(const b of area.blocks()){
    for(const lot of b.lots)if(!directions.has(lot.facing)){
      directions.add(lot.facing);
      cases.push(lot);
    }
    if(directions.size===4)break;
  }
  assert.equal(directions.size,4);
  for(const lot of [...cases,home,await view.locate('district-0-0')]){
    const a=addressOf(lot);
    assert.equal(a.number%2,+['S','W'].includes(lot.facing));
    const match=streetIntervals(lot.district,a.address).find(r=>
      r.from<=lot.point[r.axis]&&r.to>lot.point[r.axis]&&Math.abs(lot.sidewalk[1-r.axis]-r.normal)===walkLine);
    assert(match);
    assert.equal(roadSection(a.segmentId).label,a.label);
    const [row]=await searchPlaces(view,a.fullAddress,{point:home.point});
    assert.equal(row.id,lot.id);
    assert.equal(row.name,lot.name);
    assert.deepEqual(row.point,lot.point);
    assert.equal(row.place.fullAddress,a.fullAddress);
    assert.equal(JSON.stringify(row).includes('source'),false);
    assert(!('units' in row||'spec' in row||'room' in row||'household' in row));
    assert(net.walk(row.point,lot.sidewalk));
    assert.equal((await searchPlaces(view,a.address,{point:lot.point}))[0].id,lot.id);
    assert.equal((await searchPlaces(view,a.address.replace('号',' 号'),{point:lot.point}))[0].id,lot.id);
  }
  const info=describePlace(home,pin);
  assert.equal((await searchPlaces(view,info.street,{point:home.point,limit:1}))[0].id,'home');
  for(const s of [info.address+'101室',info.address+'#101','租户','产权人','云埠市'+info.fullAddress,'*',''.padStart(81,'街')])
    assert.deepEqual(await searchPlaces(view,s,{point:home.point}),[]);
  assert.equal(addressOf({...home,point:[home.point[0]+1,home.point[1]+1]}),null);
  const poisoned={...view,locate:async()=>({...home,point:[0,0]})};
  await assert.rejects(searchPlaces(poisoned,info.fullAddress,{point:home.point}),/inconsistent/);
});
