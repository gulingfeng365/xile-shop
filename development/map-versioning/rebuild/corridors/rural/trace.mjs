// Tangent-to-tangent turns in the actual right-hand lanes. Every leg
// starts and ends at rest at the measured door, including the closing leg.
import assert from 'node:assert/strict';
import {metre} from '../../../../../site/city2d-grid.js';
import {ruralModel,ruralDirections} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {junction,orientation,roadPath} from '../rural-roads.mjs';

export const dwellMs=9000;
// Planning assumptions, not guarantees about an existing operator.
export const cruise=10*metre,acceleration=1.1*metre,lateral=1.35*metre;
const delta=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
const step=([x,y],[u,v],m)=>[x+u*m,y+v*m];
const normal=([u,v])=>[-v,u];
const direction=v=>Math.atan2(v[1],v[0]);
const eq=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const reverse=(a,b)=>Math.abs(a-b)===2;

export function linkWaypoints(grid,fleet,from,to,extra={}){
  const width=ruralModel(fleet).halfWidth;
  const path=roadPath(grid,from.next,to.prev,{width,...extra,allowed:(a,b)=>
    (!!a.prev||!reverse(b.dir,from.dir))&&(!eq(b.p,to.prev)||!reverse(b.dir,to.dir))&&
    (!extra.allowed||extra.allowed(a,b))});
  if(path.reason)return {reason:path.reason,detail:path};
  const joints=path.turns,turns=[];
  let dir=from.dir;
  for(let k=0;k<joints.length;k++){
    const next=k+1===joints.length?to.dir:orientation(joints[k],joints[k+1]);
    if(reverse(dir,next)||next===null)return {reason:'reverse-turn'};
    if(next!==dir)turns.push([joints[k],next]);
    dir=next;
  }
  return {turns,examined:path.examined};
}

// Radius is measured from the axle path, not the outside of a kerb.
export function corner(origin,incoming,outgoing){
  const u=ruralDirections[incoming],v=ruralDirections[outgoing];
  const sign=u[0]*v[1]-u[1]*v[0];
  assert.equal(Math.abs(sign),1);
  const crossing=step(step(junction(origin),normal(u),36),normal(v),36);
  const r=sign===1?108:114,centre=step(step(crossing,u,-r),v,r);
  return {start:step(crossing,u,-r),end:step(crossing,v,r),centre,r,u,v,sign,
    speed:Math.min(50,Math.sqrt(lateral*r))};
}

export function trace(from,to,turns){
  const rows=[[0,...from.axisPoint,from.heading,0]];
  let dir=from.dir,t=0,length=0,point=from.axisPoint,speed=0;
  function emit(q,heading,ms){
    const d=delta(point,q);
    if(d<1e-6)return;
    t+=ms;length+=d;rows.push([t,...q,heading,length]);point=q;
  }
  function tangent(goal,endSpeed){
    const start=point,u=ruralDirections[dir],heading=direction(u),length=delta(point,goal);
    assert(length>0&&delta(step(start,u,length),goal)<1e-6,'discontinuous street lane');
    const top=Math.min(cruise,Math.sqrt(acceleration*length+(speed**2+endSpeed**2)/2));
    assert(top>=Math.max(speed,endSpeed)-1e-6,'insufficient tangent');
    const enter=(top**2-speed**2)/(2*acceleration),exit=(top**2-endSpeed**2)/(2*acceleration);
    function ramp(s0,s1,startM){
      const dt=Math.abs(s1-s0)/acceleration,n=Math.ceil(dt/.75);
      for(let k=1;k<=n;k++){
        const sec=dt*k/n;
        const distance=sec*(s0+(s1-s0)*k/n/2);
        emit(step(start,u,startM+distance),heading,dt*1000/n);
      }
    }
    ramp(speed,top,0);
    const flat=length-enter-exit;
    if(flat>1e-6)emit(step(start,u,length-exit),heading,1000*flat/top);
    ramp(top,endSpeed,length-exit);
    assert(delta(point,goal)<1e-5);
    point=goal;rows.at(-1)[1]=goal[0];rows.at(-1)[2]=goal[1];speed=endSpeed;
  }
  for(const [j,next] of turns){
    const c=corner(j,dir,next);
    tangent(c.start,c.speed);
    const n=Math.ceil(c.r*Math.PI/2/6),duration=1000*c.r*Math.PI/2/c.speed;
    for(let k=1;k<=n;k++){
      const a=k/n*Math.PI/2;
      const p=k===n?c.end:step(step(c.centre,c.u,c.r*Math.sin(a)),c.v,-c.r*Math.cos(a));
      const yaw=k===n?direction(c.v):direction(c.u)+c.sign*a;
      emit(p,yaw,duration/n);
    }
    dir=next;
  }
  assert.equal(dir,to.dir);
  tangent(to.axisPoint,0);
  const travel=Math.ceil(t);
  rows.at(-1)[0]=travel;
  return {length,travel,rows};
}
