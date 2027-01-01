import {findFootPath,footGait} from '../../site/city2d-journey-guide.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {reachedWorkEntrance} from './world63-family-mobility-activities.mjs';

const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
function walkingMap(map,pose,model){
 const [length,width]=models[fleet[model][4]];
 const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
 const passable=(x,y)=>{
  const dx=x-pose.x,dy=y-pose.y;
  if(Math.abs(dx*c+dy*s)<length+6&&Math.abs(dy*c-dx*s)<width+6)return false;
  const t=map.at(x,y);
  return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',x,y,map,true)&&
   pedestrianRoadPlace(t,x,y)!=='road';
 };
 function edgePassable(x,y,u,v){
  const steps=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
  for(let k=0;k<=steps;k++)if(!passable(x+(u-x)*k/steps,y+(v-y)*k/steps))return false;
  return true;
 }
 return {width:map.w,passable,edgePassable,cell:10,maxNodes:5000};
}

// Only called after an actual stop and legal door exit. A blocked walkway
// does not invalidate a successful park and cannot create an arrival.
export function planLastLeg(map,details,pose){
 const start=details.exit.position,end=details.target.entry;
 const options=walkingMap(map,pose,details.binding.model);
 const raw=details.arrived&&options.passable(...start)&&options.passable(...end)?
   findFootPath(start,end,options):[];
 if(!raw.length)return null;
 const path=[start,...raw,end].filter((p,i,all)=>!i||distance(p,all[i-1])>0);
 if(!path.every((p,i)=>!i||options.edgePassable(...path[i-1],...p)))return null;
 return {pose,path};
}

// Turning back never moves the walker. Retrace only the already walked
// prefix, starting with the exact persisted point (possibly mid-segment).
export function returnPath(row){
 const {pose,path,returning}=JSON.parse(row.route);
 if(returning||row.next<1||row.next>path.length)throw Error('无法再次折返');
 const current=[row.x,row.y];
 const walked=path.slice(0,row.next).reverse();
 if(distance(current,walked[0])===0)walked.shift();
 return {pose,path:[current,...walked],returning:true};
}

export function continueLastLeg(map,row,details,nowMs,hold){
 const {path,pose}=JSON.parse(row.route);
 const {edgePassable}=walkingMap(map,pose,details.binding.model);
 const dt=nowMs-row.real_ms;
 if(dt<1||!hold&&dt<100)throw Error('步行时钟尚未推进');
 // An ordinary advance after a gap renews the existing clock at the exact
 // persisted point. Never backfill motion from an unobserved interval.
 const pace=footGait({formal:true,outside:true}).walking;
 let point=[row.x,row.y],index=row.next,remaining=hold||dt>2000?0:Math.floor(pace*dt/1000);
 while(remaining>0&&index<path.length){
  const next=path[index],length=distance(point,next);
  const to=remaining>=length?next:point.map((v,i)=>Math.round(v+(next[i]-v)*remaining/length));
  if(!edgePassable(...point,...to))throw Error('当前步行路径不可通过');
  point=to;
  if(distance(point,next)===0)index++;
  remaining-=length;
 }
 return {point,index,complete:index===path.length};
}

// Revalidate the real employer at the end of the walk. This is a handoff
// to the ordinary entrance/attendance owner, never a clock-in or wage event.
export function walkView(row,details,state,uid,map){
 const position=[row.x,row.y],route=JSON.parse(row.route);
 const atDoor=distance(position,details.exit.position)===0;
 const reached=!route.returning&&row.next===route.path.length&&distance(position,details.target.entry)===0;
 const atEntrance=reached&&(details.purpose!=='work'||reachedWorkEntrance(state,uid,map,details,position));
 return {position,sequence:row.seq,atDoor,returning:route.returning===true,atEntrance,site:atEntrance?details.target.site:null,purpose:details.purpose};
}
