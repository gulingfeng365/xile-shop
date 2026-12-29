import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {metroLine} from './metro-plan.mjs';
import {districtIndex} from './settlement-audit.mjs';
import {allServiceDistrict,finalDistrict,emptyReach,emptyExposure} from './services-final.mjs';
import {verifyServiceCount} from './services-national.mjs';
import {planFootway} from '../../../site/city2d-rebuild-itinerary.js';
import {passageGeometry} from '../../../site/city2d-rebuild-passage.js';
import {accessMetres,replay} from './itinerary-audit.mjs';

const pin={...mapFormat,revision:'final-test',manifestDigest:'d'.repeat(64)};
test('the final door check follows the advertised settlement route and accounts for every listed dwelling',()=>{
  const size={frontage:288,depth:192};
  const groups=(name,first,n=1)=>({id:'TEST/town/'+name,name,blocks:
    Array.from({length:n},(_,i)=>[first+i,30,1,1,0,[0],[],i+1])});
  const home=groups('1',1,3),centre=groups('2',41,3);
  centre.blocks[2][5][0]=1;
  const shard={district:'test',places:[home,centre],legacy:[],
    specs:[{...size,kind:'housing',units:2},{...size,kind:'service',type:'shop',use:'retail'}],
    shopping:{routes:[],doors:[]}};
  const {places}=districtIndex(shard);
  const [a,b]=places[0].doors,[c,d,store]=places[1].doors;
  const gate=(lot,id)=>({id,name:id,point:lot.point,plotId:lot.id,shaft:[lot.point[0],lot.point[1]+54]});
  const line=metroLine('xlr-test','试验线',shard.district,[gate(b,'start'),gate(c,'end')]);
  shard.metro={lines:[line],regional:[{kind:'rural',line:line.id,sourceDoor:a.id,settlement:home.id,targetDoor:store.id}]};
  const cases=[{id:centre.id,retail:{unresolved:[[d.id,...d.point,d.units,null,null]],over:[]}}];
  const stats=emptyReach();
  const results=finalDistrict(shard,cases,pin,()=>null,null,stats);
  assert.equal(results[0].rail.length,3);
  assert.equal(results[1].walk[0][1],store.id);
  assert.equal(stats.rural.units,6);assert.equal(stats.rural.rail,3);
  assert.equal(stats.unresolved.walk,1);
  const all=allServiceDistrict(shard,pin,()=>null,null);
  const reference={id:'test',summary:{housing:{buildings:5,units:10},streets:{ruralRoutes:1,shoppingDoors:0}}};
  const total=verifyServiceCount(all,reference);
  assert.equal(total.walk,2);
  assert.equal(total.rail,3);
  assert.equal(total.pending,0);
  const bad=structuredClone(all);
  bad.rows[1].walk[1][0]=bad.rows[1].walk[0][0];
  assert.throws(()=>verifyServiceCount(bad,reference),/duplicate origin/);
  const wrong=structuredClone(reference);
  wrong.summary.housing.units++;
  assert.throws(()=>verifyServiceCount(all,wrong),/missing residential units/);
  shard.specs[1].type='lodging';
  assert.throws(()=>finalDistrict(shard,cases,pin,()=>null,null,emptyReach()),/no real store near reclassified venue/);
  shard.specs[1].type='shop';
  shard.metro.regional[0].targetDoor=d.id;
  assert.throws(()=>finalDistrict(shard,cases,pin,()=>null,null,emptyReach()),/missing real store/);
});

test('the host verifies a continuous public passage in both directions within one walk limit',()=>{
  const foot=(x,id)=>({id,point:[x,-54]});
  const [a,b]=[0,2400].map((x,i)=>({...foot(x,'xlp-a-b-'+(i?'b':'a')),
    name:'入口',plotId:i?'b':'a',shaft:[x,0],district:'d',facing:'S',rect:[x-60,-24,120,48]}));
  const path=passageGeometry({district:'d',settlement:'test',name:'过街地道',from:'a',to:'b',ends:[a,b]});
  const ground={passages:[path],walk:(p,q)=>Math.abs(p[0]-q[0])===120?
    {points:[p,q],streets:['road'],distanceM:5}:null};
  for(const [from,to] of [[foot(-120,'h'),foot(2520,'s')],[foot(2520,'s'),foot(-120,'h')]]){
    const plan=planFootway({pin,ground,from,to});
    assert.deepEqual(accessMetres(plan),[126.5]);
    replay(plan,[],ground);
  }
});

test('reclassification also measures nearby doors absent from the original threshold list',()=>{
  const place={id:'TEST/town/1',name:'镇',blocks:[0,1,2].map(i=>[i+1,30,1,1,0,[i],[],i+1])};
  const size={frontage:288,depth:192};
  const shard={district:'test',places:[place],legacy:[],specs:[
    {...size,kind:'housing',units:2},{...size,kind:'service',type:'lodging',use:'retail'},
    {...size,kind:'service',type:'shop',use:'retail'}],
    shopping:{routes:[],doors:[]},metro:{lines:[],regional:[]}};
  const exposure=emptyExposure();
  finalDistrict(shard,[],pin,()=>null,null,emptyReach(),exposure);
  assert.equal(exposure.excludedDoors,1);
  assert.equal(exposure.homes,1);
  assert.equal(exposure.walk,1);
  assert.ok(exposure.maxWalkM>70);
  shard.specs[2].type='lodging';
  assert.throws(()=>finalDistrict(shard,[],pin,()=>null,null,emptyReach()),/no real store/);
});
