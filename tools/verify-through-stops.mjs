// Independent route-catalogue check. Run with CITY_NATIONAL=1 in Node.
// --all-pairs includes every downstream destination on both directions.
// This never simulates player accounts, tickets or a live boarding.
import {strict as assert} from 'node:assert';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {metre} from '../site/city2d-grid.js';
import {throughCandidates,rideGroups} from '../site/city2d-through-service.js';

const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 // Only names are synthetic. Stop rows, directions and intervals come
 // from the game's own survey and are constructed by crosstown.
 return {city,number,hub:id+'站',name:id+'路'}
});
const network=crosstown({list},new Map());
const all=process.argv.includes('--all-pairs');
const limit=3000*metre;
const results={lines:0,cases:0,alternate:0,firstFour:0,legs:0};
function check(entry,begin,i,j){
 const a=entry.stops[begin+i],b=entry.stops[begin+i+1],z=entry.stops[begin+j];
 const p=network.point(a),q=network.point(b),to=network.point(z);
 // A lies slightly closer, B is the fallback if A's walkway is blocked.
 const from={x:p.x+.49*(q.x-p.x),y:p.y};
 const options=throughCandidates(network,from,to,limit);
 assert.ok(options.length<=16);
 const ride=options.find(c=>c.from===a.name&&c.to===z.name);
 assert.ok(ride,'lost primary '+a.name+' -> '+z.name);
 assert.equal(ride.legs.length,j-i);
 assert.equal(rideGroups(network.book,ride.legs).length,1);
 const alt=options.findIndex(c=>c.from===b.name&&c.to===z.name);
 if(alt>=0){
  results.alternate++;
  if(alt<4)results.firstFour++;
 }
 for(let k=0;k<options.length;k++){
  const c=options[k];
  assert.ok(!k||c.lower>=options[k-1].lower);
  assert.equal(network.journey(c.line.route,c.to)?.count,c.legs.length);
  assert.equal(c.legs[0].from,c.from);
  assert.equal(c.legs.at(-1).to,c.to);
  results.legs+=c.legs.length;
 }
 results.cases++;
}
for(const entry of network.book.list){
 const n=entry.legs.length/2;
 for(const begin of [0,n+1]){
  for(let i=0;i<n-1;i++){
   for(let j=all?i+2:n;j<=n;j++)check(entry,begin,i,j)
  }
 }
 results.lines++;
 if(results.lines%100===0)console.log(JSON.stringify(results));
}
console.log(JSON.stringify({...results,completed:true}));
