import assert from 'node:assert/strict';
import test from 'node:test';
import {metre} from '../../../site/city2d-grid.js';
import {readBlock,sideLift} from '../../../site/city2d-rebuild-district.js';
import {passageGeometry} from '../../../site/city2d-rebuild-passage.js';
import {createStreetNetwork} from '../../../site/city2d-rebuild-streets.js';
import {passageWalks} from './services-passages.mjs';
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
    {...size,kind:'service',type:'shop',use:'retail'}],legacy:[]};
  const {view,places}=districtIndex(shard),ground=streetGround(view);
  const lots=places[0].doors,byId=new Map(lots.map(d=>[d.id,d]));
  const door=(lot,id)=>({id,name:id,plotId:lot.id,point:lot.point,shaft:[lot.point[0],lot.point[1]+54]});
  const line=metroLine('xlr-test','Test','d',[door(lots[1],'a'),door(lots[3],'b')],{shortShuttle:true});
  const gates=platforms([line],byId,{both:true});
  return {places,ground,lots,gates,shard,view};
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


test('a static district road catalogue cannot shadow the protected entrance callback',()=>{
  const {view,lots}=sample();
  const [a,b]=lots;
  const net=createStreetNetwork({...view,footways:{roads:[],bridges:[]}});
  assert.ok(net.walk(a.point,b.point));
  const barred=createStreetNetwork({...view,footways:()=>[]});
  assert.equal(barred.walk(a.point,b.point),null);
});

test('two real pedestrian underpasses join three isolated blocks only within the exact budget',()=>{
  const {shard,ground,lots}=sample();
  const p=shard.places[0];
  function pair(i,j){
    const from=lots[i].id,to=lots[j].id;
    const ends=[i,j].map((k,n)=>{
      const block=readBlock(shard,p,p.blocks[k]);
      return sideLift(block,block.lots[0],'xlp-'+from+'-'+to+(n?'-b':'-a'),'入口');
    });
    return passageGeometry({district:'d',settlement:p.id,name:'地下通道',from,to,ends});
  }
  const links=[pair(2,3),pair(5,6)],home=lots[0],shop=lots.at(-1);
  const reach=(paths,cap)=>passageWalks(ground,()=>null,[home],[shop],paths,cap).get(home.id);
  assert.equal(reach(links.slice(0,1)),undefined);
  assert.equal(reach(links.slice(1)),undefined);
  const best=reach(links,1100);
  assert.equal(best.target,shop.id);
  assert.deepEqual(best.via,links.map(p=>p.ends[0].id));
  const walk=(a,b)=>ground.walk(a.point,b.point).distanceM;
  const measured=walk(home,links[0].ends[0])+links[0].distanceM+
    walk(links[0].ends[1],links[1].ends[0])+links[1].distanceM+walk(links[1].ends[1],shop);
  assert.ok(Math.abs(best.m-measured)<1e-6);
  assert.equal(reach(links,measured-.00001),undefined);
  assert.ok(reach(links,measured+.00001));
  assert.throws(()=>reach([{...links[0],distanceM:1}]),/changed pedestrian/);
});
