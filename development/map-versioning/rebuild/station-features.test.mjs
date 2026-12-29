import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {metre} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {shoppingFrom,stationExits} from '../../../site/city2d-rebuild-guide.js';
import {physicalNetwork,parentPin,classify} from './station-scan.mjs';
import {policy,select,compare,rejection} from './station-policy.mjs';
import {removeLifts} from './station-edit.mjs';

const parent=readArtifact(fileURLToPath(new URL('./candidate',import.meta.url)),parentPin);
function simple(id,start=0,end=300){
  return {id,district:'D',track:[[start*metre,0],[end*metre,0]],
    stations:[{id:id+'a',trackIndex:0},{id:id+'b',trackIndex:1}]};
}
test('the distance screen uses physical stop nodes, coalesces transfer platforms and excludes extra exits',()=>{
  const a=simple('A',0,999.99),b=simple('B',0,-1000);
  a.stations[0].hub=b.stations[0].hub='H';
  a.stations[0].exits=[{id:'H2',point:[10,0]}];
  const n=physicalNetwork([a,b]);
  assert.equal(metre,24);
  assert.equal(n.stats.physicalStations,3);
  assert.equal(n.stats.platformCalls,4);
  assert.equal(n.stats.publicEntrances,4);
  assert.equal(n.stats.interchanges,1);
  assert.equal(n.stats.nearPairs,1);
  assert.deepEqual(n.stats.multipleExitStations,['H']);
  assert.equal(classify(a,n,'local',[{}],false).reason,'transfer');
  assert(!n.groups.has('H2'));
  assert.equal(physicalNetwork([simple('C',0,1000)]).stats.nearPairs,0);
});
test('neighbouring lines with different distant destinations are not substitutes',()=>{
  const a=simple('A',100,2000),b=simple('B',105,-2000),n=physicalNetwork([a,b]);
  assert.equal(n.stats.nearPairs,1);
  assert.equal(classify(a,n,'rural',[{}],false).reason,'distinct-corridor');
  const c=simple('C',140,2030),parallel=physicalNetwork([a,b,c]);
  assert.deepEqual(classify(a,parallel,'rural',[{}],false).parallel,['C']);
  assert.equal(classify(a,parallel,'rural',[{}],true).reason,'transfer');
  assert.equal(classify(a,parallel,'rural',[{}],false,new Set(['A'])).reason,'in-progress');
});
const sample=(line,m)=>({line,district:'D',units:10,localUnits:100,localTrips:150,vehicles:1,
  homes:2,separationM:m,headwayMs:180000,reason:null});
const direction=(ms,m=150)=>({expectedMs:ms,entryM:m,exitM:0});
const household=(id,weight,ms,back=ms)=>({id,weight,before:[direction(200000),direction(200000)],
  after:[direction(ms),direction(back)]});
test('two-way costs weight dwellings, protect the worst direction, and cannot hide a loss behind a gain',()=>{
  const row=sample('A',200),a=household('a',1,0),b=household('b',9,300000);
  const c=compare(row,[a,b]);
  assert.equal(c.meanDelayMs,70000);assert.equal(c.maxDelayMs,100000);
  assert.equal(c.passengerMinutes,22.5);
  assert.equal(rejection(row,c),null);
  assert.equal(rejection({...row,reason:'multiple-entrances'},c),'multiple-entrances');
  assert.equal(rejection(row,{...c,maxEntryM:801}),'access');
  assert.equal(rejection(row,{...c,maxDelayMs:180001}),'isolated-delay');
  assert.equal(rejection(row,{...c,meanDelayMs:90001}),'mean-delay');
  assert.equal(rejection(row,{...c,passengerMinutes:60.001}),'demand');
  assert.equal(rejection(row,{...c,maxExitM:NaN}),'insufficient-evidence');
  assert.throws(()=>compare(row,[a]));
  assert.throws(()=>compare(row,[a,a]));
  assert.throws(()=>compare(row,[a,{...b,after:[direction(10)]}]));
  assert.throws(()=>compare(row,[a,{...b,after:[direction(10),direction(10,800.001)]}]));
  assert.equal(policy.maxLegM,800);
});
test('mutual closures, fallback, frozen services and dependent replacements cannot leave an orphan',()=>{
  const a=sample('A',180),b=sample('B',200),c=sample('C',400);
  const cost=compare(a,[household('a',1,10000),household('b',9,10000)]);
  const alt=line=>({service:{line},cost,originalShop:true});
  const rows=[b,c,a],options=new Map([['A',[alt('B')]],['B',[alt('A')]],['C',[alt('A'),alt('B')]]]);
  const {selected,refused}=select(rows,options);
  assert.deepEqual([...selected.keys()],['A','C']);
  assert.equal(selected.get('C').service.line,'B');
  assert.equal(refused.get('B'),'replacement-service');
  assert.throws(()=>select(rows,new Map([['C',[alt('C')]]])));
  assert.throws(()=>select(rows,new Map([['A',[alt('unknown')]]])));
});
test('remove only the two identified unnumbered lifts, keeping markers, housing, parking and neighbouring gates',()=>{
  const row=(...q)=>[1,2,1,1,0,[1],[1],9,0,...q];
  const line=simple('xlr-branch');
  const [a,b]=line.stations.map((s,i)=>[-1-i,s.id,s.id]);
  const records=[row([a,[-2,'other','preserved']]),row(b)];
  removeLifts({places:[{blocks:records}]},[line]);
  assert.deepEqual(records,[row([-2,'other','preserved']),row().slice(0,8)]);
  assert.throws(()=>removeLifts({places:[{blocks:[row([0,a[1],a[2]]),row(b)]}]},[line]));
  assert.throws(()=>removeLifts({places:[]},[line]));
  line.stations[0].exits=[{id:'second'}];
  assert.throws(()=>removeLifts({places:[]},[line]));
});
test('replacement walk advertises its original shop and does not suggest a train',()=>{
  const p=[10,20],lot={spec:{kind:'housing'},id:'home',point:p};
  const area={at:()=>({lots:[lot]}),shops:new Map([['home',{destination:'store',lineId:null}]])};
  assert.deepEqual(shoppingFrom(area,p),{destination:'store',lineId:null,label:'步行去商店',from:'home'});
  area.shops.clear();
  area.metro={regional:[{kind:'rural',line:'retained',entryId:'b',exitId:'a',targetDoor:'store'}]};
  const direction=shoppingFrom(area,p);
  assert.equal(direction.entryId,'b');assert.equal(direction.exitId,'a');
});
for(const id of ['YD-XL-04-D04','YD-YJ-05-D02'])test(id+' allows both station exits with independent surface routes and labels',()=>{
  const shard=parent.district(id),view=openDistrict(shard),ground=streetGround(view);
  const line=shard.metro.lines.find(l=>l.stations.some(s=>s.exits?.length));
  const station=line.stations.find(s=>s.exits?.length);
  const gates=new Map([[station.id,{station,line,lineId:line.id}]]);
  const session={pin:parent.pin,world:{area:()=>({metro:{gates}}),ground:()=>ground}};
  const p={stage:'platform',lineId:line.id,stationId:station.id};
  assert.equal(stationExits(session,{...p,stage:'ride'},null),null);
  assert.equal(stationExits(session,{...p,lineId:'unknown'},null),null);
  const all=stationExits(session,p,null);
  assert.equal(all.best,null);
  assert.deepEqual([...all.directions.values()],['西北','东南']);
  for(const [i,gate] of [station,...station.exits].entries()){
    const target=view.locate(gate.plotId);
    const {best}=stationExits(session,p,target);
    assert.equal(best.id,i?'exit:'+gate.id:'exit');
    assert.equal(best.number,i+1);
    assert.equal(best.surfaceM,ground.walk(gate.point,target.point,{limit:6000}).distanceM);
    assert(best.durationMs>best.surfaceM/1.4*1000+gate.depthM/2*1000);
  }
  assert.equal(stationExits(session,p,{id:'far',point:[0,0]}).best,null);
});
