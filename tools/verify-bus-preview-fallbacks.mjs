// No game account or deployment. Use real route geometry and a controlled
// obstruction at the nearest stop to exercise the asynchronous page planner.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {metre} from '../site/city2d-grid.js';
import {throughCandidates} from '../site/city2d-through-service.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=src.indexOf('function* surveyBoardingWalk('),end=src.indexOf('function previewBusServices(',begin);
assert.ok(begin>=0&&end>begin);
const search=runInNewContext(src.slice(begin,end)+'\nsurveyBusWalks',{findFootPath});
const all=process.argv.includes('--all-stops'),stations=new Map();
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,hub:id+'站',name:id+'路'}
});
const n=crosstown({list},stations);
const platform=name=>n.point(stations.get(name));
const stats={lines:0,checks:0,alternate:0,anotherRoute:0,noRoute:0};
function check(e,base,k,count){
 const a=n.point(e.stops[base+k]),b=n.point(e.stops[base+k+1]),to=n.point(e.stops[base+count]);
 const from={x:a.x+.49*(b.x-a.x),y:a.y};
 const options=throughCandidates(n,from,to,3000*metre);
 const passable=(x,y)=>Math.hypot(x-a.x,y-a.y)>32;
 const it=search(from,to,options,platform,{width:18000000,passable,roadway:()=>0});
 let step;
 do step=it.next();while(!step.done);
 stats.checks++;
 const plan=step.value;
 if(!plan){stats.noRoute++;return}
 assert.ok(plan.walkingDistance<Math.hypot(to.x-from.x,to.y-from.y));
 assert.ok(passable(plan.checkedStart.x,plan.checkedStart.y));
 assert.ok(passable(plan.checkedEnd.x,plan.checkedEnd.y));
 assert.equal(plan.accessProof.points.at(-1)[0],plan.checkedStart.x);
 assert.equal(plan.accessProof.points.at(-1)[1],plan.checkedStart.y);
 assert.equal(n.journey(plan.line.route,plan.to).count,plan.legs.length);
 if(plan.from===e.stops[base+k+1].name&&plan.to===e.stops[base+count].name)stats.alternate++;
 else stats.anotherRoute++;
}
for(const e of n.book.list){
 const count=e.legs.length/2;
 for(const base of [0,count+1]){
  for(let k=0;k<count-1;k+=all?1:count)check(e,base,k,count)
 }
 if(++stats.lines%100===0)console.log(JSON.stringify(stats));
}
console.log(JSON.stringify({...stats,done:true}));
assert.equal(stats.noRoute,0);
