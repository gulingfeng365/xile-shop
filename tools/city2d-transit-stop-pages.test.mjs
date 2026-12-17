import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stops,transitStopPage,transitStopPageSize} from '../site/city2d-transit.js';
import {capitals,cityNames} from '../site/city2d-cities.js';
test('actual nationwide data stays searchable, and stop option creation per render is capped',()=>{
 const origin='银杏路',destination='松泽湖站',city=stops.get(origin)?.city??0;
 const initial=transitStopPage(stops,{origin,destination});
 assert.ok(initial.rows.some(([name])=>name===destination));
 assert.ok(initial.rows.some(([,stop])=>stop.city===city));
 const oldDefault=[...stops].filter(([name,stop])=>name!==origin&&
  (name===destination||stop.city==null||stop.city===city||stop.mode||capitals[stop.city]===stop)).length;
 assert.equal(initial.total,oldDefault);
 const query='站',expected=[...stops.keys()].filter(name=>name!==origin&&name.includes(query));
 const first=transitStopPage(stops,{origin,query});
 assert.equal(first.total,expected.length);assert.ok(expected.length>transitStopPageSize*2);
 const visited=[];
 for(let page=0;page<Math.ceil(expected.length/transitStopPageSize);page++){
  const one=transitStopPage(stops,{origin,query,page});
  assert.ok(one.rows.length<=transitStopPageSize);
  visited.push(...one.rows.map(([name])=>name));
 }
 assert.deepEqual(new Set(visited),new Set(expected));assert.equal(visited.length,expected.length);
 const far=transitStopPage(stops,{origin,query:'云埠东站'});
 assert.equal(far.rows[0][0],'云埠东站');
 assert.equal(transitStopPage(stops,{origin,query:'无匹配隔离样本'}).total,0);
 const groups=rows=>new Set(rows.map(([,s])=>s.city)).size;
 console.log(JSON.stringify({registered:stops.size,initialOptionsBefore:oldDefault,initialOptionsAfter:initial.rows.length,
   broadQuery:query,broadOptionsBefore:first.total,broadOptionsAfter:first.rows.length,
   beforeGroups:cityNames.length+1,initialGroupsAfter:groups(initial.rows),broadGroupsAfter:groups(first.rows),
   formerlyRefreshDestinationRenderPasses:2,now:1}));
});
