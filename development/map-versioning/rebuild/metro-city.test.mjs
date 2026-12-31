import assert from 'node:assert/strict';
import test from 'node:test';
import {metre,pixelsPerKm} from '../../../site/city2d-grid.js';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {cityEntrance,cityLobby,cityLobbyEligible} from '../../../site/city2d-rebuild-metro-city.js';
import {compileMetroLine,metroTrainAt,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {auditCityMetro,planCityMetro} from './metro-city.mjs';
import {auditCityJourneys} from './metro-city-audit.mjs';

const pin={...mapFormat,revision:'city-rail',manifestDigest:'9'.repeat(64)};
const dry={terrainClear:()=>true};

function example(){
  const id='TEST/main/1',district='YD-TEST-CITY-01',blocks=[];
  const source={id,name:'试验市',kind:'main',districtId:district,center:[21,19],facilities:{metro:16}};
  const specs=[
    housingDesign({type:'midrise',levels:5,perFloor:2,grade:2,householdSize:3}),
    designService('office',{levels:4}),designService('shop',{levels:3})
  ];
  const place={id,name:source.name,blocks,highWater:0};
  for(let i=560;i<640;i+=4)for(let j=600;j<680;j+=4){
    blocks.push([i,j,4,4,Number((i+j)%8===0),[0,1],[2,0],place.highWater+1]);
    place.highWater+=4;
  }
  const boundary={type:'Polygon',coordinates:[[[17,17],[26,17],[26,22],[17,22],[17,17]]]};
  const input={settlements:[source],boundary},summary={streets:{}};
  const shard={format:mapFormat,district,city:'test',state:'test',specs,legacy:[],places:[place]};
  return {shard,input,summary};
}

test('city lines preserve the building ledger and use actual service lobbies on dry land',()=>{
  const map=example(),{input,shard,summary}=map;
  const before=structuredClone(shard);
  const stats=planCityMetro(map,input,dry);
  assert.equal(stats.stations,16);
  assert.equal(stats.transfers,4);
  assert.equal(summary.streets.stationLifts,stats.stations+stats.transfers);
  assert.deepEqual(stats,auditCityMetro(shard,input,dry));
  const {metro,...unchanged}=shard;
  assert.deepEqual(unchanged,before);
  const view=openDistrict(shard);
  for(const hub of metro.city.stations){
    const lot=view.locate(hub.plotId),home=view.locate(hub.home.door);
    assert.equal(cityLobby(home),null);
    assert.ok(!cityLobbyEligible({...lot,source:{officeCode:'government'}}));
    assert.ok(!cityLobbyEligible({...lot,source:{terminalMode:'高铁'}}));
    assert.ok(cityLobby(lot));
    for(const id of hub.lines){
      const line=metro.lines.find(l=>l.id===id),s=line.stations.find(q=>q.hub===hub.id);
      const gate=cityEntrance(view,id,s.id);
      assert.deepEqual(gate.point,lot.point);
      assert.deepEqual(gate.access.slice(0,-2),cityLobby(lot).path);
      assert.ok(gate.depthM+routeMetres(gate.access)+hub.home.walkM<=800);
      assert.ok([30,42].includes(gate.depthM));assert.equal(gate.depthM-gate.galleryDepthM,6);
    }
  }
  assert.throws(()=>planCityMetro(map,input,dry),/duplicate/);
  const gate=metro.lines[0].stations[0];
  gate.access[2][1]+=4;
  assert.equal(cityEntrance(view,metro.lines[0].id,gate.id),null);
  assert.throws(()=>auditCityMetro(shard,input,dry),/mismatch/);
});

test('intermediate trains stop at both island faces and real transfers use the shared lobby',()=>{
  const map=example();
  planCityMetro(map,map.input,dry);
  for(const raw of map.shard.metro.lines){
    const line=compileMetroLine(raw);
    for(const s of line.stations.slice(1,-1)){
      const k=s.trackIndex,offset=1-raw.axis;
      const spacing=line.returnTrack[k][offset]-line.track[k][offset];
      assert.ok(Math.abs(spacing/metre-5.6)<1e-7);
      for(const target of [line.stations[0],line.stations.at(-1)]){
        const d=nextMetroDeparture(line,s.id,target.id,1000000);
        const train=metroTrainAt(line,Math.max(1000000,d.openMs),d.vehicleId);
        assert.equal(train.atStop,s.id);assert.ok(train.canBoard);
        assert.ok(routeMetres([train.door,s.platform])<44/metre);
      }
    }
  }
  const stats=auditCityJourneys({pin,shards:[map.shard]});
  assert.equal(stats.walks,32);
  assert.equal(stats.transferJourneys,8);
  assert.ok(stats.intermediateArrivals>0&&stats.intermediateBoardings===stats.intermediateArrivals);
});

test('the compiler rejects unavailable public land and a district boundary through the tracks',()=>{
  const blocked=example();
  assert.throws(()=>planCityMetro(blocked,blocked.input,{terrainClear:()=>false}),/no physical interchange/);
  assert.equal(blocked.shard.metro,undefined);
  const split=example(),x=600*840/pixelsPerKm;
  split.input.boundary.coordinates.push([[x,17.1],[x+.01,17.1],[x+.01,21],[x,21],[x,17.1]]);
  assert.throws(()=>planCityMetro(split,split.input,dry),/boundary|no physical interchange/);
  assert.equal(split.shard.metro,undefined);
});

test('verified common shafts keep distinct platforms and both timed lift stages at each city hub',()=>{
  const map=example();
  planCityMetro(map,map.input,dry);
  const {metro}=map.shard;
  for(const h of metro.city.stations.filter(q=>q.lines.length===2)){
    const pair=h.lines.map(id=>metro.lines.find(l=>l.id===id));
    for(const [a,b] of [pair,pair.toReversed()]){
      const s=a.stations.find(s=>s.hub===h.id),t=b.stations.find(s=>s.hub===h.id);
      s.transfers=[{lineId:b.id,lineName:b.name,stationId:t.id,stationName:t.name,viaM:12,shaft:t.shaft}];
    }
  }
  const routes=[];
  const stats=auditCityJourneys({pin,shards:[map.shard],routes});
  assert.equal(stats.transferJourneys,8);
  const legs=routes.flatMap(q=>q.legs.filter(l=>l.kind==='transfer'&&l.actionId));
  assert(legs.length>=8);
  assert(legs.every(l=>l.liftM===48&&l.segments.filter(s=>s.kind==='lift').length===4));
});
