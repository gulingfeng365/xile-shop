import test from 'node:test';
import assert from 'node:assert/strict';
import {plotTemplate,brush,plotQuote} from '../site/city2d-build-plot-model.js';
import {floorStops,floorWalk} from '../site/city2d-build-plot-art.js';
import {emptySuite,suiteWalk,suiteError,suiteRooms} from '../site/city2d-build-suite.js';

const item=(x,y,kind='chair',id='a')=>({id,x,y,kind,r:0,stored:false});
const wall=(x,y,length,door=null,vertical=true,id='b')=>({id,x,y,length,door,vertical});
function multi(){
 const bp=plotTemplate(),upper=structuredClone(bp.floors[0]);
 upper.fixtures=upper.fixtures.filter(f=>f.kind!=='entry');
 bp.floors.push(upper);
 brush(bp,1,81,'erase');
 brush(bp,0,53,'lift');
 return bp
}

test('empty suites use the correct independent floor mask and actual lot area',()=>{
 const bp=multi(),lot={w:288,h:288};
 const first=emptySuite(bp,0),second=emptySuite(bp,1);
 first.labels['180_112']='客厅';first.items.push(item(605,290));
 assert.deepEqual(second,{v:1,items:[],walls:[],labels:{},floor:0,paper:0,ceiling:0});
 assert.equal(suiteError(bp,0,first),'');
 assert.match(suiteError(bp,1,first),/轮廓/);
 assert.equal(suiteError(bp,1,second),'');
 for(let x=0;x<840;x+=10)for(let y=0;y<560;y+=10)assert.equal(suiteWalk(bp,1,second,x,y),floorWalk(bp,1,x,y));
 const [a]=suiteRooms(bp,0,first,lot),[b]=suiteRooms(bp,1,second,lot);
 assert.equal(a.id,'180_112');assert.equal(a.area,48);assert.equal(b.area,47);
 assert.equal(a.area+b.area,plotQuote(lot,bp).area);
 assert.equal(suiteRooms(bp,0,first)[0].area,210);
 assert.ok(floorWalk(bp,0,a.x,a.y))
});

test('room names and exact interior areas use closed door partitions, movement uses open doors',()=>{
 const bp=plotTemplate(),plan=emptySuite(bp,0);
 plan.walls.push(wall(480,280,168));
 assert.match(suiteError(bp,0,plan),/房间/);
 plan.walls[0].door=80;
 assert.equal(suiteError(bp,0,plan),'');
 assert.ok(suiteWalk(bp,0,plan,484,360));
 assert.ok(!suiteWalk(bp,0,plan,484,310));
 const rooms=suiteRooms(bp,0,plan);
 assert.deepEqual(rooms.map(r=>r.id),['180_112','488_280']);
 assert.deepEqual(rooms.map(r=>r.area),[157.5,50.2]);
 plan.items.push(item(485,358));
 assert.match(suiteError(bp,0,plan),/重叠/);
 plan.items[0].x=490;
 assert.match(suiteError(bp,0,plan),/门洞/);
 plan.items[0].x=535;
 assert.equal(suiteError(bp,0,plan),'')
});

test('whole landing cells and routes are reserved on both floors',()=>{
 const bp=multi();
 for(const index of [0,1]){
  const plan=emptySuite(bp,index);
  for(const [, , , ,[x,y]] of Object.values(floorStops(bp,index))){
   plan.items=[item(x+39,y+20)];
   assert.match(suiteError(bp,index,plan),/占用/);
   plan.items=[];plan.walls=[wall(x,y,8)];
   assert.match(suiteError(bp,index,plan),/占用/);
   plan.walls=[]
  }
  plan.walls=[wall(320,112,336)];
  assert.match(suiteError(bp,index,plan),/通道/)
 }
});

test('concave cutouts, rotated footprints, touching and stored objects',()=>{
 const bp=plotTemplate('court'),plan=emptySuite(bp,0);
 plan.walls.push(wall(260,140,350,null,false));
 assert.match(suiteError(bp,0,plan),/轮廓/);
 plan.walls=[];plan.items.push(item(320,118,'sofa'));
 assert.match(suiteError(bp,0,plan),/轮廓/);
 plan.items[0].r=1;
 assert.equal(suiteError(bp,0,plan),'');
 plan.items.push(item(337,118));
 plan.items[1].id='c';
 assert.match(suiteError(bp,0,plan),/重叠/);
 plan.items[1].stored=true;
 assert.equal(suiteError(bp,0,plan),'');
 assert.equal(suiteWalk(bp,0,plan,368,130),false); // missing floor
 assert.equal(suiteWalk(bp,0,plan,355,130),false); // standing margin
 assert.equal(suiteWalk(bp,0,plan,309,130),true)
});

test('furniture enclosed on every face cannot be used through an obstacle',()=>{
 const bp=plotTemplate(),plan=emptySuite(bp,0);
 plan.items=[item(500,350,'lamp'),item(480,350,'chair','l'),item(516,350,'chair','r'),
  item(490,370,'table','u')];
 plan.walls=[wall(485,342,50,null,false)];
 assert.match(suiteError(bp,0,plan),/落地灯/);
 plan.items[1].stored=true;
 assert.equal(suiteError(bp,0,plan),'')
});

test('malformed data never reaches geometry or mutates a blueprint',()=>{
 const bp=multi(),before=structuredClone(bp),plan=emptySuite(bp,0);
 for(const k of [null,-1,2,1.5,'1'])assert.ok(suiteError(bp,k,plan));
 assert.ok(suiteError(null,0,plan));
 assert.throws(()=>emptySuite(bp,3),RangeError);
 for(const bad of [null,{},[],{floor:4},{labels:{'9_9':'客厅'}},{items:[null]},{items:[item(180,120,'constructor')]},
  {items:[item(180,120),item(230,120)]},{walls:[wall(180,120,110,37)]},{items:[item(Infinity,120)]},
  {items:[{...item(180,120),stored:'yes'}]},{walls:[wall(180,120,Number.MAX_SAFE_INTEGER)]},
  {extra:true},{items:Array(101).fill(null)}])assert.ok(suiteError(bp,0,bad&&Object.keys(bad).length?{...plan,...bad}:bad));
 assert.deepEqual(bp,before)
});
