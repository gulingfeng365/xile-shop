import {rect,wallRects,walk} from './city2d-build-model.js';

// A route terminates on the same 10-unit grid as city2d.route. A candidate
// must see a face of the item, not just a corner through a thin partition.
function clearFace([x,y,w,h],u,v,obstacles,inside){
 let line;
 if(u>=x&&u<x+w&&Math.abs(v-y-h/2)<h/2+24)
  line=[u,Math.min(v,y+h),1,v<y?y-v:v-y-h];
 else if(v>=y&&v<y+h&&Math.abs(u-x-w/2)<w/2+24)
  line=[Math.min(u,x+w),v,u<x?x-u:u-x-w,1];
 if(!line||!inside(line))return false;
 const [a,b,c,d]=line;
 return !obstacles.some(([i,j,k,l])=>a<i+k&&i<a+c&&b<j+l&&j<b+d)
}

// A chair and a table in a narrow aisle can compete for the same valid stop.
// Assign each its own point, moving an earlier assignment only if necessary.
export function matchStops(items,points,obstacles,portals,inside=()=>true){
 const reserved=new Set(portals.map(([x,y])=>Math.round(y/10)*84+Math.round(x/10)));
 const choices=new Map();
 for(const item of items){
  if(item.stored)continue;
  const box=rect(item),[x,y,w,h]=box;
  const candidates=[];
  for(const [u,v] of points){
   const key=v/10*84+u/10;
   if(reserved.has(key)||!clearFace(box,u,v,obstacles,inside))continue;
   candidates.push({key,score:Math.hypot(u-x-w/2,v-y-h/2)-(v>y+h?12:0)})
  }
  choices.set(item.id,candidates.sort((a,b)=>a.score-b.score))
 }
 const occupied=new Map();
 function assign(id,seen){
  for(const {key} of choices.get(id)){
   if(seen.has(key))continue;
   seen.add(key);
   if(!occupied.has(key)||assign(occupied.get(key),seen)){
    occupied.set(key,id);return true
   }
  }
  return false
 }
 for(const id of choices.keys())assign(id,new Set());
 return new Map([...occupied].map(([key,id])=>[id,[key%84*10,Math.floor(key/84)*10]]))
}

export function homeFootPoints(plan){
 const points=[],queue=[49*84+42],seen=new Set(queue);
 for(const p of queue){
  points.push([p%84*10,Math.floor(p/84)*10]);
  for(const n of [p-1,p+1,p-84,p+84]){
   if(seen.has(n))continue;
   seen.add(n);
   if(walk(plan,n%84*10,Math.floor(n/84)*10))queue.push(n)
  }
 }
 return points
}
export function homeStops(plan,portals=[[420,490]],points=homeFootPoints(plan)){
 const boxes=[...plan.walls.flatMap(wallRects),...plan.items.filter(i=>!i.stored).map(rect)];
 return matchStops(plan.items,points,boxes,portals)
}
export function homeAccessError(plan){
 return homeStops(plan).size===plan.items.filter(i=>!i.stored).length?'':'请为每件家具保留可到达的独立使用位置'
}
