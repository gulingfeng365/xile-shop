// Replay the sealed airports and the physical air links against the
// national map, without modifying any candidate shard or airport owner.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {national,metre as m,blockKey,pixelsPerKm} from '../../../../site/city2d-grid.js';
import {terminals,connections} from '../../../../site/city2d-hubs.js';
import {seats} from '../../../../site/city2d-nation-data.js';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {originalTerminal} from '../../../../site/city2d-rebuild-transit-station.js';
import {districtAtKm} from '../../../../site/city2d-district-infill-geography.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {terrainCell} from '../../../../site/city2d-rebuild-air-space.js';
import {deckRect,expandAirport} from '../../../../site/city2d-rebuild-air-airfield.js';
import {readArtifact} from '../artifact.mjs';
import {surface,touches} from '../land.mjs';
import {surveyTiles,retainedWorld} from '../settlement-audit.mjs';
import {deckLand,fieldLift,protectedLand,supportPlan,terminalLift,underground} from './airfield-land.mjs';
import {deckHeight,transferProfile,tunnelCoverM} from './airfield-profile.mjs';

const file=name=>new URL(name,import.meta.url);
const read=name=>JSON.parse(readFileSync(file(name),'utf8'));
const docks=file('../../../../site/city2d-rebuild-air-docks.js');
const stats=file('airfields.json');
const offsets=[0,...Array.from({length:9},(_,k)=>[(k+1)*25,-(k+1)*25]).flat()];

function locateFrame(area,origin,count){
  for(const lengthM of [1000,950,900])for(const shiftM of offsets)for(const side of [1,-1]){
    const center=[origin[0]+shiftM*m,origin[1]];
    const frame={center,lengthM,shiftM,sign:1,side};
    const deck=deckRect(frame),tiles=deckLand(area,deck);
    if(!tiles)continue;
    // The cheaper approach direction is the one requiring the lower
    // protective deck, while preserving the runway anchor on its axis.
    const preferred=[.085,.10,.12].flatMap(grade=>[1,-1].map(sign=>{
      const height=deckHeight({...frame,sign},grade);
      return {grade,sign,height,weight:height+(grade-.085)*900};
    })).sort((a,b)=>a.weight-b.weight)[0];
    frame.sign=preferred.sign;
    const deckM=preferred.height,grade=preferred.grade;
    const lift=fieldLift(area,frame,count);
    if(!lift)continue;
    const supports=supportPlan(tiles,deck,lift.p);
    if(supports.radiusM>48)continue;
    return {frame,lift,deckM,grade,tiles:tiles.length,supports};
  }
  return null;
}

function disjointTunnels(fields){
  for(const a of fields)for(const b of fields)if(a.city<b.city){
    const x=a.tunnel.from,y=a.tunnel.to;
    const c=b.tunnel.from,d=b.tunnel.to;
    const X=Math.min(c[0],d[0])-80*m,Y=Math.min(c[1],d[1])-80*m;
    assert.ok(!touches(x,y,X,Y,Math.max(c[0],d[0])+80*m,Math.max(c[1],d[1])+80*m),
      'airport express overlap '+a.id+' / '+b.id);
  }
}

export function surveyAirfields({progress,verifyDepth=true}={}){
  assert.ok(national&&m===24&&pixelsPerKm===24000,'CITY_NATIONAL=1 required');
  const map=readArtifact(fileURLToPath(file('../rail-map')),airPin);
  const retained=retainedWorld(map),original=Object.assign(Object.create(retained),surveyTiles(retained));
  const boundaries=read('../../../../design/world/administrative-boundaries.geojson').features;
  const {land,busRegions}=protectedLand();
  const sources=terminals.filter(t=>t.mode==='航空').map(t=>{
    const station=originalTerminal(original,'metro-'+blockKey(t.i,t.j));
    assert.equal(station?.name,t.name,'original airport not certified');
    return station;
  });
  const airwayRecords=connections.filter(c=>c.mode==='航空').map(c=>{
    assert.equal(c.path.length,2);
    const pair=c.path.map(name=>sources.find(t=>t.name===name)?.id);
    assert.ok(pair[0]&&pair[1]&&pair[0]!==pair[1]);
    return [c.name,...pair];
  }).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  assert.equal(sources.length,20);
  assert.equal(new Set(airwayRecords.map(r=>r[0])).size,27);
  const area=id=>{
    const shard=map.district(id),view=openDistrict(shard);
    return {shard,view,ground:streetGround(view,original),underground:underground(shard),
      district:surface(boundaries.find(f=>f.id===id).geometry),land};
  };
  const terminalRecords=[],fields=[],samples=[];
  for(const t of sources){
    const orig=area(t.district),marker=orig.shard.metro.terminals.find(s=>s.id===t.id);
    for(const key of Object.keys(t))assert.deepEqual(marker?.[key],t[key]);
    assert.ok(orig.ground.anchors(t.point).length);
    const shaft=terminalLift(t,orig.underground);
    assert.ok(shaft,'no safe terminal lift '+t.name);
    const services=airwayRecords.filter(r=>r.includes(t.id)).map(r=>r[0]);
    const anchor=seats[t.city].air,district=districtAtKm(anchor);
    const actual=district===t.district?orig:area(district),origin=anchor.map(n=>n*pixelsPerKm);
    const choice=locateFrame(actual,origin,services.length);
    assert.ok(choice,'no safe runway '+t.name);
    const {frame,lift,deckM,grade,tiles,supports}=choice;
    const {center,lengthM,sign,side,shiftM}=frame;
    const transfer=transferProfile(shaft,lift.p);
    const row=[t.id,t.city,t.name,t.district,t.point,t.rect,shaft,district,center,
      lengthM,sign,side,lift.p,lift.i,lift.j,lift.key,terrainCell(shaft),terrainCell(lift.p),deckM,...transfer,grade];
    const f=expandAirport(row,services);
    assert.ok(airGap(f.center,origin)<=f.lengthM/2&&f.center[1]===origin[1]);
    terminalRecords.push(row);fields.push(f);
    const sample={city:t.city,name:t.name,designation:f.designator,grade,shiftM,lengthM,tiles,
      bays:f.doors.length,liftM:[f.terminalM-transfer[0],f.deckM-transfer[1]],deckRiseM:deckM-f.fieldM,
      tunnelM:Math.ceil(f.tunnel.distanceM),supports:supports.count,spanRadiusM:supports.radiusM,
      directWalks:actual.underground.reviewed()};
    progress?.(sample);samples.push(sample);
  }
  disjointTunnels(fields);
  let deepestM=0;
  if(verifyDepth){
    for(const {id} of map.manifest.districts){
      const {metro,passages}=map.district(id);
      for(const row of [...metro.lines,...metro.yards,...passages??[]])deepestM=Math.max(deepestM,row.depthM);
    }
    assert.ok(deepestM+12<=tunnelCoverM,'express depth conflict');
  }
  const total=key=>samples.reduce((s,q)=>s+q[key],0);
  const report={revision:airPin.revision,airports:fields.length,airways:airwayRecords.length,
    bays:total('bays'),busRegions,deepestM,tunnelCoverM,expressM:total('tunnelM'),
    crossDistrict:fields.filter(f=>f.district!==f.fieldDistrict).length,samples};
  const table=(name,rows)=>'export const '+name+'=[\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];';
  const code=['// Generated by air/airfield-survey.mjs from the sealed map.',
    table('terminalRecords',terminalRecords),table('airwayRecords',airwayRecords),''].join('\n');
  return {code,report};
}

if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  const write=process.argv[2]==='--write';
  assert.ok(write||process.argv.length===2,'expected --write or no argument');
  const {code,report}=surveyAirfields({progress:process.env.AIR_PROGRESS?console.log:null});
  const proof=JSON.stringify(report,null,2)+'\n';
  if(write){
    writeFileSync(docks,code);
    writeFileSync(stats,proof);
  }else{
    assert.equal(readFileSync(docks,'utf8'),code,'airport geometry changed');
    assert.equal(readFileSync(stats,'utf8'),proof,'airport survey differs');
  }
  console.log(JSON.stringify({...report,samples:undefined}));
}
