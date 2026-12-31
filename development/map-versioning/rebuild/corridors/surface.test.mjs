import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approved} from './evidence.mjs';
import {changeSet,exclusions} from './surface-bundle.mjs';
import {walking,offeredPairs,compiler,unchangedWitness} from './surface-cover.mjs';
import {counts,sourceChanges} from './surface-holds.mjs';
import {hash} from '../artifact.mjs';
import {directions,impact} from './surface-summary.mjs';
import {contactAt} from './surface-witness.mjs';
import {railY} from '../../../../site/city2d-corridors.js';
import {selectedCounts,replayProof,checkProtected} from './surface-proofs.mjs';

const stop=(siteId,x,key='old',district='same')=>({siteId,name:siteId,point:[x*24,0],key,district,mode:'bus'});
const a=Object.freeze({...stop('A',0),group:'old'}),b=Object.freeze({...stop('B',125),group:'old'});

test('a moved curb invalidates the walking witness, and both directions need a complete sweep',()=>{
  const runtime={linkApproachGround:g=>g};
  const ground={clear:(p,q)=>p[0]<=q[0]||q[0]!==0||p[0]<350*24,
    walk:(p,q,{limit})=>{
      assert(limit<=512);
      return {mode:'walk',points:[p,q],distanceM:Math.abs(p[0]-q[0])/24,streets:['main']};
    }};
  const walk=walking(runtime,ground,[a,b]);
  const trips=walk(a,b);
  assert.equal(trips.length,2);assert.equal(trips[0].m,125);
  assert.equal(walk(a,stop('B',350)),null);
  assert.equal(walk(a,stop('B',30))[1].m,30);
  assert.equal(walk(a,stop('B',30,'old','other')),null);
  assert.equal(walk(a,stop('B',3000)),null);
});

test('same addresses can resume service only if offered at each end and never by a cross-district match',async()=>{
  const other=[stop('U',0,'new'),stop('V',125,'new')];
  const active=[...other,stop('A',4),stop('B',120),stop('C',0,'new','outside')];
  const offers=offeredPairs(a,b,active);
  assert(offers[0].resumed);assert.equal(offers[0].u.siteId,'A');
  assert(!offers.some(q=>q.u.siteId==='C'||q.v.siteId==='C'||q.u.siteId===q.v.siteId));
  const book={group:key=>({key})},bus={busOptions:(g,id)=>id==='U'?[{to:'V'}]:[],
    busLeg:()=>({origin:{siteId:'U',street:other[0].point},destination:{siteId:'V',street:other[1].point}})};
  const offer=compiler({bus,verifyBusStop:async()=>true},book);
  assert.equal(await offer(...other),null);
});

test('a change of timetable or the loss of either sign invalidates the previous journey',()=>{
  const route={mode:'bus',group:'old',stamp:'original',from:a.siteId,to:b.siteId};
  const book={routes:new Map([['old',{digest:'original'}]])};
  assert(unchangedWitness({route},book,[a,b]));
  assert(!unchangedWitness({route},book,[a]));
  book.routes.set('old',{digest:'new'});
  assert(!unchangedWitness({route},book,[a,b]));
});

test('a protected subset cannot silently reinsert an original conflicting group',()=>{
  const book={anchor:{pin:approved,digest:'proof'},source:'owner',members:new Map([['old',[a,b]]]),
    routes:new Map([['old',{digest:'same',city:0,stops:2,calls:2}]])};
  const held=new Set(['old']);
  assert.throws(()=>changeSet(book,book,held));
  assert.deepEqual(changeSet(book,{...book,routes:new Map()},held).removed,['old']);
  const key=book.routes.get('old');
  assert.deepEqual(changeSet(book,{...book,routes:new Map([['old',{...key,digest:'other'}]])},held).changed,['old']);
  assert.throws(()=>changeSet(book,{...book,source:'other'},held));
  assert.throws(()=>exclusions(book,import.meta.filename,'0'.repeat(64)));
  assert.equal(selectedCounts(book,['old']).directions,2);
  assert.throws(()=>selectedCounts(book,['old','old']));
  const stats={groups:1,stops:2,calls:2,services:1,journeys:2,unavailable:{},shortTurns:0};
  book.stats=stats;
  const proof={digest:'proof',pin:approved,errors:[],unavailable:{},counts:{...stats,replayed:2}};
  assert.equal(replayProof(book,proof).directions,2);
  assert.throws(()=>replayProof(book,{...proof,counts:{...proof.counts,replayed:1}}));
});

test('service recovery, walkability and unsupported directions are kept distinct',()=>{
  const nominal=[{meanMs:5000},{meanMs:6000}],direct=[{m:400,ms:300000},{m:402,ms:302000}];
  const journey={nominal,from:'A',to:'B'};
  const summarize=j=>counts([{key:'old',stops:[a,b],journeys:[{...journey,...j}]}]);
  assert.equal(summarize({}).unknown,2);
  const foot=summarize({direct});
  assert.equal(foot.covered,2);assert.equal(foot.directRide,0);assert.equal(foot.notSlower,0);
  const transit=summarize({direct,route:{mode:'tram',times:[{firstM:40,lastM:60,meanMs:4000},
    {firstM:65,lastM:35,meanMs:7000}]}});
  assert.equal(transit.tram,2);assert.equal(transit.notSlower,1);
  assert.equal(transit.covered,2);assert.equal(transit.rideSigns,2);
  assert.equal(transit.bestWitnessMeanMs,5500);
});

test('only audited, strictly additive pavement repair admits old positive witnesses',()=>{
  const k='site/city2d-rebuild-link-ground.js';
  const base={terrain:'P',[k]:'b39e8fd1d83c5c2a42b9291a3b696ae2b305313345ebb87c5922bd7b7367512c'};
  const more={terrain:'P',[k]:'dc1069c581adf9a516f95c5fdd440a03ec8990c2057d7a32852c826036b4fbc7'};
  assert.equal(sourceChanges(base,hash(base)),false);
  assert.equal(sourceChanges(more,hash(base)),true);
  assert.throws(()=>sourceChanges(base,hash(more)));
  assert.throws(()=>sourceChanges({...more,terrain:'other'},hash(base)));
});

test('a claimed physical contact must agree with the motion clock and both actual body positions',()=>{
  const y=railY(1),tile={x:0,y:0,avenue:{tram:true,city:2,n:4}};
  const g={key:'A',city:2,period:90000,calls:[{service:'S',offset:0,travel:81000}]};
  function sample(d){
    const runtime={original:{at:()=>tile},bus:{busDwellMs:9000,busFleet:()=>({length:140,width:56}),
      busPathSample:()=>[0,631,y+d,0]}};
    const v={id:'A',city:2,period:g.period,witness:{t:0,leg:0,cycle:0,bus:[631,y+d,0],tram:[631,y,1]}};
    return {runtime,v};
  }
  const on=sample(0),off=sample(80);
  assert(contactAt(on.runtime,g,on.v).contact);
  assert(!contactAt(off.runtime,g,off.v).contact);
  assert.throws(()=>contactAt(on.runtime,g,off.v));
  assert.throws(()=>contactAt(on.runtime,{...g,period:90500},on.v));
});

test('a continuous walk can join at a shared former sign, preserving direction, bounds and uniqueness',()=>{
  const foot=m=>({m,ms:m*1000,path:'a'.repeat(64)});
  const nominal=[{meanMs:10000},{meanMs:11000}];
  const group={key:'old',district:'same',stops:[a,b,{...stop('C',200),group:'old'}],journeys:[
    {from:'A',to:'B',nominal,direct:[foot(125),foot(150)]},
    {from:'B',to:'C',nominal,direct:[foot(75),foot(80)]},
    {from:'A',to:'C',nominal,direct:null}
  ]};
  const result=directions(group),q=impact(result);
  assert.equal(result.length,6);assert.equal(q.covered,6);assert.equal(q.walkVia,2);
  assert.equal(q.directRide,0);assert.equal(q.onlyWalk,6);
  assert.deepEqual(result.find(r=>r.from==='C'&&r.to==='A').walkOption,{m:230,ms:230000,via:'B'});
  assert.throws(()=>directions({...group,journeys:group.journeys.slice(1)}));
  assert.throws(()=>directions({...group,journeys:[...group.journeys,group.journeys[0]]}));
  group.journeys[0].direct=[foot(1950),foot(1990)];
  assert.equal(impact(directions(group)).unknown,2);
});

const root=process.env.CORRIDOR_BUS_ROOT;
test('full public package, original 268 holds and 93 new short circuits reconcile individually',
  {skip:!root},()=>{
    const {versions,held}=checkProtected(root);
    assert.deepEqual(versions.map(v=>[v.active.groups,v.active.directions]),[[1447,83602],[1528,85704]]);
    assert.equal(versions[1].newlyOffered.groups,81);
    assert.equal(versions[1].newlyWithheld.groups,12);
    assert.equal(Object.keys(held).length,280);
  });
