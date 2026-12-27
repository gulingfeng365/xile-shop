import test from 'node:test';
import assert from 'node:assert/strict';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {throughCandidates} from '../site/city2d-through-service.js';
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,hub:'站点'+id+'站',legs:[]}
});
const network=crosstown({list},new Map());
test('presidential entrance route survives truncation in the nearby list',()=>{
 const from={x:7845380,y:8347164},to={x:7890300,y:8343720};
 assert.equal(network.boardingStops(from.x,from.y).length,4);
 const routes=throughCandidates(network,from,to,72000);
 assert(routes.some(r=>r.line.route.startsWith('ct329/0|1/1/')&&r.legs.length===3))
});
test('remote access and exit candidates in each surveyed city stay on one directed run',()=>{
 const cities=new Set();
 for(const e of network.book.list){
  if(cities.has(e.city)||!e.stops)continue;
  const start=network.point(e.stops[0]),end=network.point(e.stops[e.legs.length/2]);
  const from={...start,y:start.y+42000},to={...end,y:end.y+48000};
  const routes=throughCandidates(network,from,to,72000);
  assert(routes.length,e.id);
  for(const r of routes){
   assert(r.lower<Math.hypot(from.x-to.x,from.y-to.y));
   for(const [i,l] of r.legs.entries()){
    assert.equal(network.book.byKey.get(l.line.route),network.book.byKey.get(r.line.route));
    if(i)assert.equal(r.legs[i-1].to,l.from)
   }
  }
  cities.add(e.city)
 }
 assert.equal(cities.size,63)
})
