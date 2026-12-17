// One already-enrolled adult learner's afternoon visit to an existing campus.
// These are surveyed walk points, not new roads, home entitlements or students.
import {national} from './city2d-grid.js';
import {column,row,width,originY} from './city2d-region.js';
import {schools} from './city2d-schools.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';

export const campusPilot=Object.freeze({index:181,firm:36,school:54,home:'road-1057768298:1',arrival:56700000,leave:57900000});
const points=[[0,0],[-155.5,64],[-171.5,96],[-211.5,408],[-451.5,408],[-451.5,552],[-211.5,552],[-195.5,1128],
 [212.5,1120],[212.5,1104],[364.5,1104],[380.5,1128],[404.5,1272],[588.5,1272],[596.5,1520],[628.5,1520],
 [660.5,1848],[1036.5,1840],[1036.5,1824],[1188.5,1824],[1212.5,1856],[1228.5,1992],[1452.5,1992],[1476.5,2016],
 [1492.5,2040],[1524.5,2512],[1524.5,2568],[1844.5,2560],[1844.5,2544],[1996.5,2544],[2020.5,2576],
 [2036.5,2712],[2308.5,2712],[2332.5,2808],[2332.5,2936],[2324.5,3288],[2612.5,3288],[2628.5,3456],
 [2812.5,3456],[2820.5,3432],[3084.5,3432],[3612.5,3464],[3668.5,3432],[3924.5,3432],
 [3924.5,3720],[3940.5,3720],[4036.5,4000],[4175.5,4000]];
const day=86400000;
const homePoint=[6652147.5,9140920],walkPace=32; // 24 map units per metre
const cache=new WeakMap();
const room=()=>schools[campusPilot.school]?.id+':1';
export function campusRosterEnrollment(index,student){
 return national&&index===campusPilot.index&&student?.school===campusPilot.school&&!student.finished&&!student.graduated?
  student.school:undefined
}
export function campusProximity(tile){
 if(!national||!tile||tile.lake)return false;
 const school=schools[campusPilot.school];
 const i=column(tile.x),j=row(tile.y);
 return !!school&&i>=column(homePoint[0]-500)&&i<=school.i&&j>=row(homePoint[1])&&j<=school.j;
}
const local=t=>((t+28800000)%day+day)%day;
export function campusPilotWindow(now){
 // The surveyed 369m walk fits a 6-minute buffer at ordinary walking pace.
 const clock=local(now);
 return clock>=campusPilot.arrival-360000&&clock<=campusPilot.leave+360000;
}
function route(map,home){
 if(home?.room!==campusPilot.home||home.at[0]!==homePoint[0]||home.at[1]!==homePoint[1])return null;
 const old=cache.get(map),revision=map.busGroundRevision?.()??0;
 if(old?.revision===revision)return old.route;
 const school=schools[campusPilot.school],tile=map.at(school.i*width,originY(school.j));
 const gate=tile?.stops?.[school.id],paths=points.map(([x,y])=>[x+homePoint[0],y+homePoint[1]]),end=paths.at(-1),sizes=[0];
 let good=!!gate&&gate[0]===end[0]&&gate[1]===end[1]&&tile.lots.some(l=>l.plotId===school.id&&l.use==='education');
 const safe=(u,v)=>{
  u=Math.round(u*1e6)/1e6;v=Math.round(v*1e6)/1e6;
  if(blocker('street',u,v,map,true))return false;
  const ground=map.at(u,v);
  return ground&&!ground.lake&&(pedestrianRoadPlace(ground,u,v)!=='road'||
   [[-4,0],[4,0],[0,-4],[0,4]].some(([x,y])=>pedestrianRoadPlace(ground,u+x,v+y)==='zebra'));
 };
 for(let i=1;i<paths.length&&good;i++){
  const [x,y]=paths[i-1],[u,v]=paths[i],length=Math.hypot(u-x,v-y);
  sizes.push(sizes.at(-1)+length);
  const steps=Math.ceil(length/1);
  for(let k=0;k<=steps&&good;k++)good=safe(x+(u-x)*k/steps,y+(v-y)*k/steps);
 }
 const checked=good?{paths,sizes,length:sizes.at(-1),school}:null;
 cache.set(map,{revision,route:checked});
 return checked;
}
export function campusPilotPose(map,p,home,now){
 if(!national||p.index!==campusPilot.index||!campusPilotWindow(now))return null;
 const trail=route(map,home);
 if(!trail)return null;
 const time=local(now),walkMs=trail.length/walkPace*1000,{arrival,leave}=campusPilot;
 if(time<arrival-walkMs||time>=leave+walkMs)return null;
 const {school,paths,sizes,length}=trail,door=paths.at(-1);
 if(time>=arrival&&time<leave)return {...p,x:356,y:245,room:room(),entrance:room(),door,step:0,dir:1,
  activity:'在校进修',destination:school.name,greeting:'我在教室进修，晚点回家。',campusPilotOnsite:school.index};
 const returning=time>=leave,d=returning?length-(time-leave)*walkPace/1000:length-(arrival-time)*walkPace/1000;
 let k=1;
 while(k<sizes.length-1&&sizes[k]<d)k++;
 const [x,y]=paths[k-1],[u,v]=paths[k],f=(d-sizes[k-1])/(sizes[k]-sizes[k-1]);
 return {...p,x:x+(u-x)*f,y:y+(v-y)*f,room:'street',entrance:returning?home.room:room(),door:returning?home.at:door,
  activity:returning?'课后步行回家':'步行去学校进修',destination:returning?'回家':school.name,
  greeting:returning?'今天的进修结束了，我正步行回家。':'我要去学校进修。',step:Math.sin(d/4)*2.2,dir:(Math.sign(u-x)||1)*(returning?-1:1)};
}
