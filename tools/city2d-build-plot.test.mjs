import test from 'node:test';
import assert from 'node:assert/strict';
import {plotTemplate,plotError,plotEntry,plotContains,plotQuote,brush,paintFloor,
 floorWalk,floorStops,drawPlot,grid} from '../site/city2d-build-plot.js';

const lot={id:'test',x:48,y:72,w:288,h:288};
function two(){
 const plan=plotTemplate(),next=structuredClone(plan.floors[0]);
 next.fixtures=next.fixtures.filter(f=>f.kind!=='entry');
 plan.floors.push(next);
 return plan
}
test('templates, concave footprint and world units',()=>{
 for(const type of ['ell','court','box'])assert.equal(plotError(plotTemplate(type)),'');
 const plan=plotTemplate();
 assert.equal(plotQuote(lot,plan).area,48);
 assert.equal(plotContains(lot,plan,48+8*24,72+4*24),false);
 assert.equal(plotContains(lot,plan,48+8*24,72+6*24),true);
 assert.deepEqual(plotEntry(lot,plan),{x:180,y:326});
 assert.equal(plotContains(lot,plan,180,326),false);
 const quote=plotQuote(lot,plan);
 plan.roof='garden';
 assert.ok(plotQuote(lot,plan).budget>quote.budget)
});
test('independent plans and synchronized vertical circulation',()=>{
 const plan=two();
 brush(plan,1,32,'paint');
 assert.ok(plotError(plan).includes('连接'));
 brush(plan,1,32,'erase');
 brush(plan,1,81,'erase');
 assert.equal(plotQuote(lot,plan).area,95);
 brush(plan,0,52,'lift');
 assert.equal(plotError(plan),'');
 for(const index of [0,1]){
  const stops=floorStops(plan,index);
  assert.equal(!!stops.exit,index===0);
  assert.ok(stops.lift&&stops.stairs);
  for(const [x,y] of Object.values(stops))assert.ok(floorWalk(plan,index,x,y));
  assert.equal(floorWalk(plan,index,30,25),false)
 }
 assert.equal(floorWalk(plan,0,630,301),true);
 assert.equal(floorWalk(plan,1,630,301),false);
 brush(plan,1,52,'erase');
 assert.match(plotError(plan),/对齐/);
 brush(plan,0,52,'clear');
 assert.equal(plotError(plan),'')
});
test('invalid and enclosed entrances cannot be built',()=>{
 for(const data of [null,{},[],{version:1,roof:'tile',floors:[null]}])assert.ok(plotError(data));
 const plan=plotTemplate();
 plan.floors[0]={cells:grid.filter(i=>i!==65),fixtures:[{kind:'entry',cell:64,side:'E'}]};
 assert.match(plotError(plan),/内院/);
 brush(plan,0,132,'entry',['S']);
 assert.equal(plotError(plan),'');
 plan.floors[0].cells.push(-1);
 assert.ok(plotError(plan))
});
test('16 views and painted floors keep canvas transforms balanced',()=>{
 let balance=0;
 const point=(...p)=>assert.ok(p.every(Number.isFinite));
 const c={save(){balance++},restore(){balance--},beginPath(){},closePath(){},fill(){},
  fillText(){},rect:point,scale:point,translate:point,rotate:point,lineTo:point,arc:point,fillRect:point};
 const plan=two();
 for(let i=0;i<16;i++)drawPlot(c,lot,plan,i*Math.PI/8);
 paintFloor(c,plan,1);
 assert.equal(balance,0)
});
test('entrance and shaft stops remain independently usable',()=>{
 const plan=two(),before=structuredClone(plan);
 assert.match(brush(plan,1,113,'lift'),/重叠/);
 assert.deepEqual(plan,before);
 for(const f of plan.floors)f.fixtures.find(s=>s.kind==='stairs').cell=113;
 assert.match(brush(plan,0,113,'entry',['S']),/重叠/);
 assert.match(plotError(plan),/重叠/);
});
test('facade choices are per floor and reject unknown materials',()=>{
 const plan=two();
 for(const facade of ['brick','timber','mint','glass','apricot']){
  plan.floors[1].facade=facade;
  assert.equal(plotError(plan),'');
  assert.equal(plan.floors[0].facade,undefined)
 }
 for(const facade of ['unknown','constructor',null,{}]){
  plan.floors[1].facade=facade;
  assert.match(plotError(plan),/外墙材质/)
 }
});

test('a rectangular lot and a setback distinguish ground coverage from total floor area',()=>{
 const plan=two(),upper=plan.floors[1];
 upper.cells=upper.cells.filter(i=>i!==26);
 assert.equal(plotError(plan),'');
 const quote=plotQuote({...lot,w:432,h:144},plan);
 assert.equal(quote.footprint,36);
 assert.deepEqual(quote.floorAreas,[36,35.25]);
 assert.equal(quote.area,71.25)
});

import {accessibleEntry} from '../site/city2d-build-site.js';
test('street access needs a walkable foot outside the entrance, including shallow notches',()=>{
 const plot={plotId:'road-2',u:180,v:490,w:288,footprint:124};
 const tile={x:0,y:0,dy:0,stops:{'road-2':[180,520]},boxes:[[27,366,306,131]]};
 const plan=plotTemplate();
 assert.ok(accessibleEntry(tile,plot,plan));
 // A row of empty cells reaches the perimeter but cannot fit the pedestrian.
 plan.floors[0]={cells:grid.filter(i=>i<60||i>=71),fixtures:[{kind:'entry',cell:53,side:'S'}]};
 assert.equal(plotError(plan),'');
 assert.equal(accessibleEntry(tile,plot,plan),null)
});
