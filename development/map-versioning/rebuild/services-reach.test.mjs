import assert from 'node:assert/strict';
import test from 'node:test';
import {metre} from '../../../site/city2d-grid.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {metroLine} from './metro-plan.mjs';
import {districtIndex} from './settlement-audit.mjs';
import {platforms,verifyPlatforms} from './services-coverage.mjs';
import {retailGates,serviceCohorts} from './services-reach.mjs';

function sample(){
  const p={id:'TEST/town/1',name:'试验镇',blocks:[]};
  for(const i of [1,2,3,10,11,12,17])p.blocks.push([i,30,1,1,0,[i===12||i===17?1:0],[],p.blocks.length+1]);
  const size={frontage:288,depth:192};
  const shard={district:'d',places:[p],specs:[{...size,kind:'housing',units:1},
    {...size,kind:'service',use:'retail'}],legacy:[]};
  const {view,places}=districtIndex(shard),ground=streetGround(view);
  const lots=places[0].doors,byId=new Map(lots.map(d=>[d.id,d]));
  const door=(lot,id)=>({id,name:id,plotId:lot.id,point:lot.point,shaft:[lot.point[0],lot.point[1]+54]});
  const line=metroLine('xlr-test','Test','d',[door(lots[1],'a'),door(lots[3],'b')],{shortShuttle:true});
  const gates=platforms([line],byId,{both:true});
  return {places,ground,lots,gates};
}

test('service scope partitions actual missing and historic long or uncertain residential doors',()=>{
  const {places,lots:[a,b,,,,shop]}=sample();
  const rural={id:'hamlet',doors:[{...a,id:'rural'}]};
  const retail={over:[[a.id,...a.point,1,shop.id,850]],unresolved:[[b.id,...b.point,1,null,null]]};
  const scope=()=>serviceCohorts([...places,rural],[{id:places[0].id,retail}]);
  assert.deepEqual(scope().map(g=>[g.kind,g.homes[0].id]),[['over',a.id],['unresolved',b.id],['rural','rural']]);
  retail.over[0][1]++;
  assert.throws(scope,/changed or duplicate/);
  retail.over[0][1]--;
  retail.unresolved.push([a.id,...a.point,1,null,null]);
  assert.throws(scope,/changed or duplicate/);
  retail.unresolved.pop();
  retail.over[0][4]=b.id;
  assert.throws(scope,/incorrect previous/);
});

test('a new shuttle proves both last miles with separate physical stops and priced shafts',()=>{
  const {lots,gates,ground}=sample();
  assert.equal(gates[0].line.returnTrack,null);
  const water=()=>null;
  const [home,,,,,shop,disconnected]=lots;
  const [useful]=retailGates(gates,ground,water,[shop]);
  assert.equal(useful.id,'a');assert.equal(useful.best.shop,shop.id);
  const distance=ground.walk(gates[1].point,shop.point).distanceM;
  assert.ok(Math.abs(useful.best.exitM-distance-gates[1].accessM)<.006);
  const walks=verifyPlatforms(ground,water,[home],[useful]);
  assert.equal(walks.get(home.id)[4],'a');
  assert.ok(Math.abs(walks.get(home.id)[5]-ground.walk(home.point,gates[0].point).distanceM-gates[0].accessM)<.006);
  assert.ok(Math.hypot(...disconnected.point.map((x,i)=>x-gates[1].point[i]))/metre<800);
  assert.deepEqual(retailGates(gates,ground,water,[disconnected]),[]);
  assert.deepEqual(retailGates([gates[1]],ground,water,[shop]),[]);
  assert.deepEqual(retailGates([gates[0],{...gates[1],accessM:800-distance+.0001}],ground,water,[shop]),[]);
  assert.equal(retailGates([gates[0],{...gates[1],accessM:800-distance}],ground,water,[shop]).length,1);
});
