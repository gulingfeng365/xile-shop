import assert from 'node:assert/strict';
import test from 'node:test';
import {metre,pixelsPerKm} from '../../../site/city2d-grid.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {districtIndex} from './settlement-audit.mjs';
import {groupLocal} from './services-local.mjs';
import {feederGraph,nearestIndex,selectRuralDestinations} from './services-rural-audit.mjs';

test('nearest measured door is an exact spatial lower bound even across cell boundaries and ties',()=>{
  const seeds=Array.from({length:121},(_,i)=>({id:'key-'+i,point:[(i*523)%3233,(i*1161)%5011]}));
  seeds.push({id:'earlier',point:[0,0]});
  const index=nearestIndex(seeds);
  for(let k=0;k<29;k++){
    const p=[(k*311)%5101,(k*614)%2167];
    const distance=({point:[x,y]})=>Math.hypot(x-p[0],y-p[1])/metre;
    for(const accept of [()=>true,q=>q.point[0]>1100]){
      const expected=seeds.filter(accept).sort((a,b)=>distance(a)-distance(b)||(a.id<b.id?-1:1))[0];
      const found=index(p,accept);
      assert.equal(found.id,expected.id);
      assert.ok(Math.abs(distance(expected)-found.lowerM)<=.00051);
    }
  }
  assert.equal(index([0,0],()=>false),null);
});

test('geographic links stay directed and preserve path length and the true district root',()=>{
  const nodes=new Map(['a','b','c'].map((id,i)=>[id,{id,district:'test',point:[i*pixelsPerKm,0]}]));
  const path=[[0,0],[.5,.25],[1,0]];
  const links=[{id:'F/a',origin:'a',destination:'b',path,km:Math.hypot(1,.5)},
    {id:'F/b',origin:'b',destination:'c',path:[[1,0],[2,0]],km:1}];
  const hubs=new Map([['test','c']]);
  const chain=feederGraph(nodes,links,hubs);
  assert.deepEqual(chain('c'),[]);
  assert.deepEqual(chain('a').map(q=>q.id),['F/a','F/b']);
  assert.ok(chain('a')[0].lengthM>1000);
  assert.throws(()=>feederGraph(nodes,[{...links[0],km:1}],hubs));
  assert.throws(()=>feederGraph(nodes,[links[0]],hubs)('a'));
  assert.throws(()=>feederGraph(nodes,[links[0],{...links[0],origin:'b',destination:'a',
    path:path.toReversed()}],hubs)('a'),/cycle/);
});

test('a geometric shop candidate alone cannot claim a verified train or direct walk',()=>{
  const door={id:'home',point:[240,120]};
  const report={rows:[{district:'d',id:'p',housing:1,central:door,
    districtShops:[{destination:'other',retailDoor:'shop',lowerM:10}]}]};
  const [q]=selectRuralDestinations(report);
  assert.equal(q.checked,false);
  assert.equal(q.direct,null);assert.deepEqual(q.existingLines,[]);
  const [s]=selectRuralDestinations(report,[{place:'p',district:'d',homes:1,direct:[],
    rail:[{id:'home',line:'branch'}]}]);
  assert.equal(s.checked,true);assert.deepEqual(s.existingLines,['branch']);
  assert.throws(()=>selectRuralDestinations(report,[]));
});

test('nearby homes on separate footways cannot share a cluster through the gap',()=>{
  const p={id:'TEST/town/1',name:'试验镇',blocks:[]};
  for(const i of [1,2,3,8,9,10,11])p.blocks.push([i,30,1,1,0,[i===11?1:0],[],p.blocks.length+1]);
  const size={frontage:288,depth:192};
  const district={district:'d',places:[p],specs:[{...size,kind:'housing',units:1},
    {...size,kind:'service',type:'shop',use:'retail'}],legacy:[]};
  const {view,places}=districtIndex(district),ground=streetGround(view),lots=places[0].doors;
  const shop=lots.at(-1),homes=lots.slice(0,-1).map(d=>({...d,witness:shop.id,upperM:900}));
  const groups=groupLocal(ground,()=>null,homes,[shop]);
  assert.equal(groups.length,2);
  assert.equal(new Set(groups.flatMap(g=>g.members.map(([id])=>id))).size,6);
  for(const group of groups){
    const source=homes.find(q=>q.id===group.sourceDoor);
    assert.equal(group.members.length,3);
    assert.deepEqual(group.goals,[shop.id]);
    for(const [id,m] of group.members){
      const other=homes.find(q=>q.id===id);
      assert.equal(m,ground.walk(source.point,other.point).distanceM);
      assert.ok(m<=500);
    }
  }
});
