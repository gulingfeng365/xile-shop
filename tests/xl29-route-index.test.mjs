import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {lines,stops}=await import('../site/city2d-transit.js');
const {nearestSeat}=await import('../site/city2d-nation.js');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const build=Function(src.slice(src.indexOf('function* indexPlanningRoutes'),src.indexOf('function routeIndexPanel'))+';return indexPlanningRoutes')();
function index(lines,stops){
 const it=build(lines,stops,63,nearestSeat);
 let step;do{step=it.next()}while(!step.done);
 return step.value
}
const data=index(lines,stops);
test('full graph keeps all typed records and their order without claiming service',()=>{
 assert.equal(data.invalid,0);assert.equal(data.rows.reduce((n,g)=>n+g.count,0),lines.length);
 assert.ok(data.rows.length<lines.length);
 assert.equal(new Set(data.rows.flatMap(g=>g.regions)).size,63);
 for(const g of data.rows){
  assert.ok(!('operating' in g));assert.ok(g.path.length>1);
  assert.ok(g.aliases.size>=1);
 }
});
test('opposite directions keep their own numbers and both cities',()=>{
 const g=data.rows.find(g=>g.aliases.has('城际 T0086'));
 assert.ok(g.forward.has('城际 T0086'));assert.ok(g.reverse.has('城际 T0211'));
 assert.deepEqual(g.regions,[0,2]);assert.deepEqual(g.path,['喜乐市政厅','松泽湖畔'])
});
test('different train modes on the same alignment remain distinct',()=>{
 assert.notEqual(data.rows.find(g=>g.aliases.has('G102')),data.rows.find(g=>g.aliases.has('K102')))
});
test('same endpoints do not collapse different intermediate stops',()=>{
 const path=['喜乐市政厅','松泽湖畔'];
 const g=index([path,[path[0],'银杏路',path[1]],path].map((p,i)=>({mode:'大巴',name:String(i),path:p})),stops);
 assert.equal(g.rows.length,2);assert.equal(g.rows[0].forward.size,2);assert.equal(g.rows[0].reverse.size,0)
});
test('unmapped stops excluded',()=>{
 assert.equal(index([{mode:'大巴',name:'test',path:['喜乐市政厅','unknown']}],stops).invalid,1)
});
test('large catalogs yield without modifying registered direction',()=>{
 const before=JSON.stringify(lines[0]);const it=build(lines,stops,63,nearestSeat);assert.equal(it.next().value,400);assert.equal(JSON.stringify(lines[0]),before)
});
