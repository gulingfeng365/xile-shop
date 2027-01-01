(() => {
 'use strict';
 // Keep navigation aligned with the active Three.js world. The compatibility
 // map used to clamp routes to the original 60 m strip, so the grid follows
 // the bounds supplied by the current scene instead.
 const step=1;
 let bounds={left:-33,right:33,south:-15,north:45};
 let cols=65,rows=59,size=cols*rows;
 const setBounds=next=>{
  const b=next&&Number.isFinite(next.left)&&Number.isFinite(next.right)&&
   Number.isFinite(next.south)&&Number.isFinite(next.north)?next:null;
  bounds={left:b?.left??-33,right:b?.right??33,south:b?.south??-15,north:b?.north??45};
  cols=Math.max(2,Math.ceil((bounds.right-bounds.left)/step)-1);
  rows=Math.max(2,Math.ceil((bounds.north-bounds.south)/step)-1);
  size=cols*rows;
 };
 const point=i=>({x:bounds.left+step+i%cols*step,z:bounds.south+step+Math.floor(i/cols)*step});
 const index=(x,z)=>z*cols+x;
 const limit=(n,l,h)=>Math.max(l,Math.min(h,n));
 let goal=null,route=[],mesh=null,used=[],last={x:0,z:0},lastPlan=0,done=false;
 const panels=()=>({label:document.getElementById('exp-waypoint-label'),cancel:document.getElementById('exp-clear-waypoint'),line:document.getElementById('exp-map-guideline')});
 function bestNode(q,mask){
  const cx=limit(Math.round(q.x)-bounds.left-1,0,cols-1),cz=limit(Math.round(q.z)-bounds.south-1,0,rows-1);
  let result=-1,dist=Infinity;
  for(let rz=Math.max(0,cz-5);rz<=Math.min(rows-1,cz+5);rz++)for(let rx=Math.max(0,cx-5);rx<=Math.min(cols-1,cx+5);rx++){
   const i=index(rx,rz);if(!mask[i])continue;const q2=point(i),d=Math.hypot(q.x-q2.x,q.z-q2.z);
   if(d<dist){dist=d;result=i;}
  }
  return result;
 }
 function pass(a,b,walkable){
  const k=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.05);
  for(let i=1;i<=k;i++)if(!walkable(a.x+(b.x-a.x)*i/k,a.z+(b.z-a.z)*i/k))return false;
  return true;
 }
 function squash(path,walkable){
  if(path.length<3)return path;
  const out=[path[0]];
  let i=0;
  while(i<path.length-1){
   let j=i+1;
   while(j+1<path.length&&j-i<13&&pass(path[i],path[j+1],walkable))j++;
   out.push(path[j]);i=j;
  }
  return out;
 }
 function pathfind(start,finish,walkable){
  const valid=new Uint8Array(size);for(let i=0;i<size;i++){const p=point(i);valid[i]=walkable(p.x,p.z)?1:0;}
  const origin=bestNode(start,valid),target=bestNode(finish,valid);
  if(origin<0||target<0)return [];
  const queue=[origin],prev=new Int32Array(size).fill(-1);prev[origin]=origin;
  let head=0;
  while(head<queue.length){
   const id=queue[head++];if(id===target)break;
   const x=id%cols,z=Math.floor(id/cols),a=point(id);
   for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){
    if(x+dx<0||x+dx>=cols||z+dz<0||z+dz>=rows)continue;
    const next=index(x+dx,z+dz);
    if(!valid[next]||prev[next]!==-1||!walkable(a.x+dx*.5,a.z+dz*.5))continue;
    prev[next]=id;queue.push(next);
   }
  }
  if(prev[target]===-1)return [];
  const path=[];let i=target;while(i!==origin){path.push(point(i));i=prev[i];}path.push(point(origin));path.reverse();
  if(pass(start,path[0],walkable))path.unshift(start);
  if(walkable(finish.x,finish.z)&&pass(path.at(-1),finish,walkable))path.push(finish);
  return squash(path,walkable);
 }
 // South extends the viewBox. The original street keeps its scale and origin.
 const mapX=x=>40+(x+33)*10;
 const mapY=z=>41+(45-z)*8;
 function line(){
  const p=panels();if(p.line)p.line.setAttribute('points',used.map(o=>mapX(o.x)+','+mapY(o.z)).join(' '));
 }
 function reflect(txt,at=false){
  const p=panels();
  if(p.label){p.label.textContent=txt;p.label.dataset.arrived=at?'true':'false';}
  if(p.cancel)p.cancel.hidden=!goal;
 }
 function reset(){
  goal=null;route=[];used=[];done=false;line();reflect('未设置步行目的地。');
 }
 function find(from,now){
  if(!mesh||!goal)return;
  const target=mesh.resolve(goal.href,goal);
  if(!target){reset();return;}
  route=pathfind(from,target,mesh.walkable);used=route.slice();last={x:from.x,z:from.z};lastPlan=now;done=false;line();
 }
 function travel(from,angle,now){
  if(!goal||!mesh)return;
  const target=mesh.resolve(goal.href,goal);
  if(!target){reset();return;}
  const near=Math.hypot(from.x-target.x,from.z-target.z)<2.35;
  if(near&&(!mesh.canArrive||mesh.canArrive(goal.href))){
   if(!done){done=true;used=[];line();reflect('已到 '+goal.name+' 门口。',true);}return;
  }
  if(near&&mesh.canArrive&&Math.hypot(from.x-target.x,from.z-target.z)<.7){
   reflect(goal.name+'就在附近。转向正门，等「进门」出现。');return;
  }
  if(done||(!route.length&&now-lastPlan>900)||(now-lastPlan>1700&&Math.hypot(from.x-last.x,from.z-last.z)>3.2))find(from,now);
  if(!route.length){reflect('暂时没有步行路线，可从街图直接进入。');return;}
  while(route.length>1&&Math.hypot(route[0].x-from.x,route[0].z-from.z)<1.18)route.shift();
  used=[from,...route];
  const next=route[0], dir=Math.atan2(next.x-from.x,next.z-from.z)-angle;
  const sign=Math.atan2(Math.sin(dir),Math.cos(dir));
  const arrow=Math.abs(sign)<.46?'↑':Math.abs(sign)>2.42?'↓':sign>0?'↱':'↰';
  const distance=used.reduce((n,v,i)=>i?n+Math.hypot(v.x-used[i-1].x,v.z-used[i-1].z):0,0);
  reflect(arrow+' '+goal.name+' · 约 '+Math.max(1,Math.round(distance))+' 米');
 }
 window.XileWaypoints=Object.freeze({mapX,mapY,
  configure:opts=>{mesh=opts;setBounds(opts?.bounds);},set:(target,from)=>{if(!mesh||!target||!target.href.startsWith('/'))return false;goal=target;find(from,0);return true;},
  reset,travel,pathfind,refreshLine:line,route:()=>used.map(x=>({...x})),goal:()=>goal&&{...goal}
 });
})();
