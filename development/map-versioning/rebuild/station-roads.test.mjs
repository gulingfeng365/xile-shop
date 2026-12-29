import test from 'node:test';
import assert from 'node:assert/strict';
import {national,metre,across} from '../../../site/city2d-grid.js';
import {mapFormat,newBuildingId,routeMetres} from '../../../site/city2d-map-contract.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {certifySettlementLinks} from './settlement-plan.mjs';
import {hydrography,verifyWalkLimit} from './settlement-audit.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {shortBranches,walkBounds} from './station-roads-groups.mjs';
import {clearNativeJunction,sweptTurns} from './station-roads-land.mjs';
import {stationRoads,auditStationRoads,withStationRoads,stationRoadUnion} from './station-roads.mjs';

function catchment(){
  const district='TEST',town='TEST/town/1',village='TEST/village/1';
  const h=n=>newBuildingId(town,n),v=n=>newBuildingId(village,n);
  const size={frontage:288,depth:192,levels:1,grossM2:96,usableM2:74,freeM2:65,walkableM2:52};
  const specs=[{...size,kind:'housing',use:'residential',type:'detached',units:1,people:2},
    {...size,kind:'service',use:'retail',type:'shop',capacity:{amount:30,unit:'people'}}];
  const places=[{id:town,name:'南镇',blocks:[[6,6,3,2,0,[0,0,0],[1,1],1]],highWater:5},
    {id:village,name:'上村',blocks:[[6,12,2,2,0,[0,0],[],1,1]],highWater:2}];
  const local='xlr-local-test',rural='xlr-rural-test';
  const metro={lines:[local,rural].map(id=>({id,lengthM:999,stations:[
    {id:'a',platform:[0,0],trackIndex:0},{id:'b',platform:[999*metre,0],trackIndex:1}]})),regional:[
    {kind:'local',line:local,settlement:town,sourceDoor:h(1),targetDoor:h(4)},
    {kind:'rural',line:rural,settlement:village,sourceDoor:v(1),targetDoor:h(4)}],
    access:[{settlement:village,mode:'metro',line:local}]};
  const shopping={routes:[[local,'a','b',h(4)],[local,'b','a',h(5)]],doors:[[h(1),0],[h(2),1]]};
  const shard={format:mapFormat,city:'city',state:'state',district,places,metro,specs,legacy:[],shopping};
  const proof=[{district,place:town,kind:'local',walk:[[h(3),h(4)]],rail:[[h(1),0],[h(2),1]],
    pending:[],transfers:[],passages:[[h(1),'gallery']]},
    {district,place:village,kind:'rural',walk:[],rail:[[v(1),-1],[v(2),-1]],pending:[],transfers:[]}];
  return {shard,proof,h,v,local,rural};
}

test('branch membership counts every dwelling once, including secondary destinations and rural slots',()=>{
  const {shard,proof,h,v,local,rural}=catchment();
  const [first,second]=shortBranches(shard,proof);
  assert.deepEqual(first.homes.map(u=>u.id),[h(1),h(2)]);
  assert.equal(first.shop.id,h(4));
  assert.deepEqual(first.shops.map(u=>u.id),[h(5)]);
  assert.deepEqual(second.homes.map(u=>u.id),[v(1),v(2)]);
  assert.equal(second.blocked,false);
  proof[1].rail.pop();
  assert.throws(()=>shortBranches(shard,proof),/unreported homes/);
  proof[1].transfers.push([v(2),h(4),[local,rural]]);
  assert.ok(shortBranches(shard,proof).every(b=>b.blocked));
  proof[0].rail[1][1]=0;
  assert.throws(()=>shortBranches(shard,proof),/incorrect service membership/);
  proof[0].rail[1][1]=1;
  const [a,b]=shard.metro.lines[0].stations;
  a.exits=[{id:b.id,platform:a.platform,point:[200,200]}];
  assert.throws(()=>shortBranches(shard,proof),/invalid branch/);
  a.exits=[];
  b.trackIndex=0;
  assert.throws(()=>shortBranches(shard,proof),/invalid branch/);
  b.trackIndex=1;
  shard.metro.lines[0].lengthM=1000;
  assert.deepEqual(shortBranches(shard,proof).map(b=>b.line.id),[rural]);
});

test('the 800 metre lower bound includes distant doors on both sides of a shop',()=>{
  const origins=[[-3600,16000],[800,460],[19200,0],[-12000,-6200]].map(point=>({point}));
  const lower=walkBounds(origins);
  for(const point of [[0,0],[600,300],[-3.5,1208],[9900,12300]]){
    const expected=Math.max(...origins.map(({point:[x,y]})=>Math.abs(point[0]-x)+Math.abs(point[1]-y)))/metre;
    assert.equal(lower({point}),expected);
  }
});

// Repeatable both before and after adoption: use the pinned buildings, and
// remove only the proposed test segments in a private copy of the roads.
let source;
function real(district,addresses,store,edges){
  source??=surveyInput();
  const {artifact,boundaries,constraints,original}=source;
  const shard=artifact.district(district),keys=new Set(edges.map(e=>e.join(',')));
  if(shard.footways){
    const f=shard.footways;
    shard.footways={...f,roads:f.roads.filter(e=>!keys.has(e.join(','))),
      bridges:f.bridges.filter(b=>!keys.has(b.edge.join(',')))};
  }
  const view=openDistrict(shard);
  return {shard,homes:addresses.map(h=>view.locate(h)),shop:view.locate(store),original,constraints,
    boundary:boundaries.get(district)};
}
const wet=[[13398,9785,1],[13398,9786,1]];
function floatingBridge(){
  const prefix='xlb-yd-jh-02-village-0068-';
  return real('YD-JH-02-D02','2b 3k 3l 3m 3n 3o 3p 62 63 64 65 66'.split(' ').map(k=>prefix+k),
    prefix+'36',wet);
}

function verify(input,plan){
  const {shard,homes,shop,boundary,constraints,original}=input;
  assert.equal(auditStationRoads(input,plan),true);
  const next=withStationRoads(shard,plan);
  assert.deepEqual(next.metro,shard.metro);
  assert.deepEqual(next.places,shard.places);
  assert.deepEqual(next.shopping,shard.shopping);
  assert.equal(certifySettlementLinks(next,{boundary},constraints).settlementRoads,
    (shard.footways?.roads.length??0)+plan.roads.length);
  const view=openDistrict(next),water=hydrography();
  for(const base of [null,original]){
    const g=streetGround(view,base);
    const evidence=verifyWalkLimit(g,homes,[shop],{water,radius:800,exact:true});
    assert.equal(evidence.recovered.length,homes.length);
    for(const [i,h] of homes.entries()){
      assert.equal(plan.walks[i].home,h.id);
      for(const [a,b,k] of [[h,shop,'outM'],[shop,h,'backM']]){
        const route=g.walk(a.point,b.point,{limit:12000});
        assert.ok(route&&route.distanceM<=800);
        assert.equal(route.distanceM,routeMetres(route.points));
        if(!base)assert.equal(route.distanceM,plan.walks[i][k]);
        assert.deepEqual(route.points[0],a.point);
        assert.deepEqual(route.points.at(-1),b.point);
        for(let j=1;j<route.points.length;j++)assert.ok(g.clear(route.points[j-1],route.points[j]));
      }
    }
  }
}

test('a 60 m surveyed bridge replaces the 806–982 m detour for all twelve floating-bridge doors',{skip:!national},()=>{
  const input=floatingBridge(),{shard,homes,shop}=input;
  const before=streetGround(openDistrict(shard),input.original);
  const prior=homes.map(h=>before.walk(h.point,shop.point,{limit:12000})?.distanceM);
  assert.ok(Math.min(...prior)>805&&Math.max(...prior)<983);
  assert.equal(verifyWalkLimit(before,homes,[shop],{water:hydrography(),radius:800,exact:true}).recovered.length,0);
  const original=structuredClone(shard.footways),plan=stationRoads(input);
  assert.deepEqual(shard.footways,original);
  assert.deepEqual(plan.roads,wet);
  assert.equal(plan.shop,shop.id);
  assert.equal(plan.lengthM,60);
  assert.equal(plan.bridges.length,2);
  assert.ok(plan.bridges.every(b=>b.water==='霁川5支流'));
  assert.ok(plan.walks.every(w=>w.outM<275&&w.backM<275));
  verify(input,plan);
  const road=streetGround(openDistrict(withStationRoads(shard,plan)));
  const edge=wet.find(e=>road.segment(...e).turns.some(t=>t.turn!=='straight'));
  assert.ok(edge&&sweptTurns(road,edge)>0);
  // A false positive based only on centreline clearance would miss this
  // obstruction on the turning arc.
  const straightOnly={...road,clear:(a,b,r)=>(a[0]===b[0]||a[1]===b[1])&&road.clear(a,b,r)};
  assert.equal(sweptTurns(straightOnly,edge),0);
  assert.equal(stationRoads({...input,maxRoads:1}),null);
  const existing=stationRoads({...input,shard:withStationRoads(shard,plan),maxRoads:0});
  assert.deepEqual(existing.roads,[]);
  assert.deepEqual(existing.walks,plan.walks);
});

test('a dry connector preserves an old storefront and needs no bridge or alternate',{skip:!national},()=>{
  const roads=[[15371,8726,1],[15371,8727,1],[15371,8728,1],[15371,8729,1]];
  const input=real('YD-BC-02-D04',['xlb-yd-bc-02-town-0012-4n'],'road-727450164',roads);
  const plan=stationRoads(input);
  assert.equal(plan.shop,input.shop.id);
  assert.deepEqual(plan.roads,roads);
  assert.deepEqual(plan.bridges,[]);
  assert.equal(plan.lengthM,120);
  verify(input,plan);
});

test('off-map, duplicate, altered or conflicting evidence never certifies an addition',{skip:!national},()=>{
  const input=floatingBridge(),plan=stationRoads(input);
  assert.deepEqual(stationRoadUnion([plan,plan]).roads,wet);
  const bad=structuredClone(plan);bad.bridges[0].channel[0][0]++;
  assert.throws(()=>stationRoadUnion([plan,bad]),/conflicting/);
  assert.throws(()=>stationRoadUnion([{roads:[],bridges:bad.bridges}]),/orphan/);
  for(const change of [p=>p.walks.pop(),p=>p.walks[0].backM--,p=>p.shop=input.homes[0].id,
    p=>p.lengthM--,p=>p.bridges.pop(),p=>p.bridges[0].water='other',p=>p.roads.reverse(),
    p=>p.roads.push(wet[0]),p=>p.roads[0]=[across+1,0,1],p=>p.roads[0][2]=2]){
    const trial=structuredClone(plan);change(trial);
    assert.equal(auditStationRoads(input,trial),false);
  }
  assert.equal(auditStationRoads(input,bad),false);
  assert.equal(stationRoads({...input,homes:[input.homes[0],input.homes[0]]}),null);
  assert.equal(stationRoads({...input,homes:[{...input.homes[0],point:input.shop.point}]}),null);
  assert.equal(stationRoads({...input,shop:input.homes[0]}),null);
  assert.equal(stationRoads({...input,line:'xlr-unknown'}),null);
  assert.equal(stationRoads({...input,boundary:{type:'Polygon',
    coordinates:[[[0,0],[2,0],[2,2],[0,2],[0,0]]]}}),null);
});

test('a road cannot displace an active parcel, reserved stop or works site',{skip:!national},()=>{
  const input=floatingBridge(),plan=stationRoads(input);
  const t=input.original.at(streetX(13398),streetY(9786));
  assert.ok(clearNativeJunction(t));
  for(const change of [v=>v.lots[0].site='funded',v=>v.lots[0].title='retained',v=>v.lots[2].firm=0,
    v=>v.lots[0].lease='leased',v=>v.roadWorks=true,v=>v.roadTier=0,v=>v.avenue={},
    v=>v.stops['stop'+t.key][2]='专用车站',v=>v.stops.platform=[]]){
    const tile={...t,lots:t.lots.map(l=>({...l})),stops:structuredClone(t.stops)};
    change(tile);
    assert.equal(clearNativeJunction(tile),false);
    const original={at:(x,y)=>x===streetX(13398)&&y===streetY(9786)?tile:input.original.at(x,y)};
    assert.equal(auditStationRoads({...input,original},plan),false);
  }
});
