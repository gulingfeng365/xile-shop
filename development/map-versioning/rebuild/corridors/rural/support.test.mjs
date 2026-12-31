import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pad,nearCells,availableCell} from './land.mjs';
import {supportSummary} from './support.mjs';
import {overlaps,verge} from '../../../../../site/city2d-rebuild-block.js';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {junction} from '../rural-roads.mjs';

test('a bounded surface pad leaves all streets open and the fifth bay unassigned',()=>{
  const s=pad(502,548),[x,y,w,h]=s.cell;
  assert.equal(s.grossM2,1050);assert.equal(s.padM2,300);
  assert.equal(s.capacity,4);assert.equal(s.bays.length,5);
  for(const [i,b] of s.bays.entries()){
    const [a,d,l,k]=b;
    assert(a>=x+verge&&d>=y+verge+8*24&&a+l<=x+w-verge&&d+k<=y+h-verge);
    assert(!s.bays.slice(i+1).some(c=>overlaps(b,c)));
    for(const fleet of ['v-port','v-taxibus']){
      const m=ruralModel(fleet);
      assert(l>m.halfWidth*2&&k>m.halfLength*2);
    }
  }
  const cells=[...nearCells(junction([502,548]),5)].map(q=>q.join('/'));
  assert.equal(cells.length,100);assert.equal(new Set(cells).size,100);
  const land={shapes:new Map([['name',{}]]),eligible:()=>true};
  const old={at:()=>({rebuild:true})};
  assert.equal(availableCell({land,original:old},'name',502,548),null);
  assert.equal(availableCell({land,original:old},'other',502,548),null);
});
test('gross cost, round mileage and rights do not multiply with shared construction cells',()=>{
  const base=pad(502,548);
  const lot={...base,assignments:[{group:'a',vehicle:'a1'},{group:'a',vehicle:'a2'},{group:'b',vehicle:'b1'}]};
  const a={paths:[{ids:['a1','a2'],roundM:100}],missing:[]};
  const b={paths:[{ids:['b1'],roundM:50}],missing:['b2']};
  const summary=supportSummary([lot],[a,b],[]);
  assert.equal(summary.grossM2,1050);assert.equal(summary.candidateRoundKm,.25);
  assert.equal(summary.assigned,3);assert.equal(summary.missing,1);assert.equal(summary.sharedLots,1);
  assert.equal(summary.authorizedLots,0);assert.equal(summary.maintenanceM,null);
  assert.equal(summary.depotTransferM,null);
  assert.throws(()=>supportSummary([{...lot,assignments:lot.assignments.slice(0,2)}],[a,b],[]));
});

import {combinePads,measureBand} from './pool-sites.mjs';
test('proposed sharing cannot vacate its receiving pad or require an unverified move',()=>{
  const site=(i,g)=>({...pad(i,555),district:'D',entryDir:0,assignments:[{group:g,vehicle:g+'1'}]});
  const a=site(1,'a'),b=site(2,'b'),c=site(3,'c'),d=site(4,'d');
  const sites=[a,b,c,d];
  const assignments=new Map(sites.map(s=>[s.assignments[0].group,{paths:[{i:s.i,j:s.j,
    ids:[s.assignments[0].vehicle],roundM:100,roundMs:10000}]}]));
  const offer=(donor,receiver)=>({donor,receiver,g:{key:donor.assignments[0].group,district:'D'}});
  const offers=[offer(a,b),offer(b,c),offer(c,b),offer(d,a),offer(d,b)];
  const drives=(to,g)=>g.key==='d'?null:{dir:0,roundMs:91000,roundM:900,
    steps:[{m:100},{m:800}]};
  const moves=combinePads(sites,assignments,offers,drives);
  assert.deepEqual(moves.map(q=>q.group),['a','c']);
  const proof={sites,summary:{grossM2:4200,padM2:1200,candidateRoundKm:.4}};
  assert.equal(measureBand(proof,moves,500).sites,4);
  const after=measureBand(proof,moves,1000);
  assert.equal(after.sites,2);assert.equal(after.landM2,2100);assert.equal(after.totalKm,2);
  assert.throws(()=>measureBand(proof,[...moves,...moves],1000));
});

import {fillMissing} from './pool-sites.mjs';
test('vacant frontage places first use unmet demand without double booking or closing its receiver',()=>{
  const site=(i,g)=>({...pad(i,555),district:'D',entryDir:0,assignments:[{group:g,vehicle:g+'1'}]});
  const a=site(3,'a'),b=site(5,'b'),c=site(7,'c'),sites=[a,b,c];
  const duties=new Map(sites.map(s=>[s.assignments[0].group,{paths:[{i:s.i,j:s.j,
    ids:[s.assignments[0].vehicle],roundM:100,roundMs:10000}],missing:[]}]));
  const waiting={key:'x',district:'D',vehicles:['x1','x2','x3','x4'],
    stations:[{axisPoint:[a.inner[0]+a.inner[2]/2,a.inner[1]]}]};
  duties.set('x',{paths:[],missing:waiting.vehicles});
  const road=s=>s===c?null:{dir:0,roundMs:8000,roundM:s===a?1000:4200,
    steps:[{m:500},{m:s===a?500:3700}]};
  const found=fillMissing(sites,new Map([['x',waiting]]),duties,road);
  assert.deepEqual(found.map(t=>t.ids),[['x1','x2','x3'],['x4']]);
  const options=[{donor:a,receiver:b,g:{key:'a',district:'D'}},
    {donor:c,receiver:a,g:{key:'c',district:'D'}}];
  assert.deepEqual(combinePads(sites,duties,options,road,found),[]);
  const proof={sites,groups:[...duties.values()],summary:{grossM2:3150,padM2:900,candidateRoundKm:.3}};
  const close=measureBand(proof,[],3000,found),wider=measureBand(proof,[],5000,found);
  assert.equal(close.missing,1);assert.equal(close.supplementalKm,3);
  assert.equal(wider.missing,0);assert.equal(wider.totalKm,7.5);
  assert.throws(()=>measureBand(proof,[],5000,[...found,...found]));
  const beyond=fillMissing(sites,new Map([['x',waiting]]),duties,
    ()=>({dir:0,steps:[{m:4000},{m:8100}]}));
  assert.equal(beyond.length,0);
});
