// CITY_NATIONAL=1 node corridors/choices.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {hash,readArtifact} from '../artifact.mjs';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {metro2Dwell} from '../../../../site/city2d-corridors.js';
import {approved,corridorSource,reviewedScreen} from './evidence.mjs';
import {ridership} from './ridership.mjs';
import {equivalent} from './markets.mjs';
import {extensionClear,clearAtDepth} from './dual-cover.mjs';
import {singleTrain} from './mixed.mjs';
import {classOf} from './mixed-review.mjs';
import {pairShape} from './dual-gate.mjs';
import {readMixed,checkSelected} from './mixed-audit.mjs';

test('projected households, reserve flats, fitted capacity and empty projections stay separate',()=>{
  const line={homes:2,people:2,units:4,capacity:6,tripScenarios:{projected:3,quota:6,allBeds:9}};
  const homes=new Map([['a',{people:2,units:1,capacity:3}],['b',{people:0,units:3,capacity:3}]]);
  function pair(id,weight,out,back){
    const visit=ms=>({expectedMs:100000+ms});
    return {id,weight,before:[visit(0),visit(0)],after:[visit(out),visit(back)]};
  }
  const trips=[pair('a',1,30000,-50000),pair('b',3,60000,60000)];
  const q=ridership(line,homes,trips);
  assert.equal(q.projected.meanMs,-10000);
  assert.equal(q.projected.netMinutes,-.5);assert.equal(q.projected.delayMinutes,.75);
  assert.equal(q.quota.meanMs,42500);assert.equal(q.allBeds.meanMs,25000);
  assert.equal(q.slowerEitherDirection,2);
  assert.throws(()=>ridership(line,homes,[trips[1],trips[1]]));
  const empty=ridership({...line,homes:1,people:0,units:3,capacity:3,
    tripScenarios:{...line.tripScenarios,projected:0}},homes,[trips[1]]);
  assert.equal(empty.projected.meanMs,null);assert.equal(empty.allBeds.meanMs,60000);
});

test('a different retailer cannot replace the original by zoning alone',()=>{
  const make=(id,type='shop',amount=20,settlementId='s')=>({id,district:'d',settlementId,
    spec:{kind:'service',use:'retail',type,capacity:{unit:'visitor-places',amount}}});
  const shop=make('s');
  assert(equivalent(shop,make('b')));
  assert(!equivalent(shop,shop));assert(!equivalent(shop,make('b','lodging')));
  assert(!equivalent(shop,make('b','shop',19)));assert(!equivalent(shop,make('b','shop',24,'t')));
  assert(!equivalent(shop,make('b','supermarket',200)));
});

test('a vertical extension cannot pass through a protected running tunnel',()=>{
  const a=[0,0],b=[2400,0],corridor={parts:[[[900,-20],[900,20]]],pad:10,z:30};
  assert(!clearAtDepth(a,b,30,[],[corridor]));
  assert(!clearAtDepth(a,b,41,[],[corridor]));
  assert(clearAtDepth(a,b,42,[],[corridor]));
  assert(!clearAtDepth(a,b,42,[[600,0]],[corridor]));
  assert(!extensionClear([900,0],18,54,[corridor]));
  assert(!extensionClear([900,0],18,30,[{...corridor,z:41}]));
  assert(extensionClear([900,0],18,30,[{...corridor,z:42}]));
});
test('physical interchanges, slow original mouths and slow residents count separately',()=>{
  const base={eligible:true,removedM:100,savedKmH:2,fare:1,delayMs:-4000,
    oldGateMs:70000,worstMs:50000,streetMeanMs:63000,eachMeanMs:-2};
  assert.equal(classOf(base),'both-faster');
  assert.equal(classOf({...base,eachMeanMs:10}),'mixed');
  assert.equal(classOf({...base,streetMeanMs:91000}),'street-delay');
  assert.equal(classOf({...base,worstMs:78000}),'resident-delay');
  assert.equal(classOf({...base,eligible:false}),'out-of-bounds');
  assert.equal(classOf({...base,fare:2}),'out-of-bounds');
  assert.equal(classOf({...base,delayMs:1}),'slower');
});

test('immutable wells stay fixed, operating holds survive, no transfer line is taken',()=>{
  const data=readArtifact(resolve(import.meta.dirname,'../rail-map'),approved);
  const shard=data.district('YD-XL2-02-D01');
  const lines=shard.metro.lines.filter(l=>/satellite-0001-(1wn|1zl)$/.test(l.id));
  assert.equal(lines.length,2);
  const [a,b]=lines;
  const old=hash(lines),area={lines:new Map(lines.map(l=>[l.id,l]))};
  const screen={index:new Map(lines.map(l=>[l.id,{protect:[]}]))};
  const option={mode:'metro',lines:[b.id],entry:b.stations[0].id,exit:b.stations[1].id};
  const shape=pairShape(area,screen,a,option);
  const next=compileMetroLine(singleTrain({...shape.line,headwayMs:600000}));
  assert.equal(next.vehicles.length,1);
  const [p,q]=next.stations.map(s=>s.id);
  const cycle=nextMetroDeparture(next,p,q,0).rideMs+nextMetroDeparture(next,q,p,0).rideMs+2*metro2Dwell/50;
  assert.equal(next.headwayMs,cycle);assert.equal(next.cycleMs,cycle);
  assert.deepEqual(next.stations.map(s=>s.exits[0].point),a.stations.map(s=>s.point));
  screen.index.get(b.id).protect.push('transfer');
  assert.equal(pairShape(area,screen,a,option).reason,'protected-target');
  assert.equal(hash(lines),old);
});

const env=process.env;
test('rebuild the three measured comparisons, each with both street pairs and each assigned household',
  {skip:!env.CORRIDOR_MIXED},async()=>{
    const source=corridorSource(env.CORRIDOR_DOORS,env.CORRIDOR_PAIRS),screen=reviewedScreen(env.CORRIDOR_SCREEN);
    const r=await checkSelected(source,screen,readMixed(env.CORRIDOR_MIXED));
    assert.equal(r.rows.length,3);
    for(const {audit,summary,preflight} of r.rows){
      assert.equal(audit.hostTrips,4*(summary.homes+2));
      assert.equal(preflight.status,'not-run');
    }
    assert.equal(r.activation,false);
  });
