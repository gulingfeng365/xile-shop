// Running lines for the ten playable cities. Offset controls (km) are
// measured to the right of each station chord at equal longitudinal steps.
// Structures are chainage ranges in km, measured on the curve, not the chord.
// These are local route designs, independent of the proposed national atlas.
import {pixelsPerKm as km} from './city2d-grid.js';

export const trackSpacing=5*km/1000;
export function runningPoint(line,s,direction){
 const p=line.at(s),offset=direction*trackSpacing/2;
 return {...p,x:p.x-offset*p.dy,y:p.y+offset*p.dx}
}
const plans={
 // Windmill plain, the orchard belt, and the west bank of Songze Lake.
 G102:[[0,.30,.48,.19,-.07,0],[[3.08,3.95,'松溪河谷']]],
 G121:[[0,-.21,-.54,-.37,.18,.21,0],[[3.74,4.87,'南湾入海口']]],
 // The express bypass passes north of the Songze local route.
 G101:[[0,-.55,-1.28,-1.43,-.88,-.32,-.15,0],[[3.32,4.15,'喜乐东环'],[9.17,10.63,'南湾干渠']]],
 G113:[[0,.78,1.38,.54,-.92,-1.28,-.46,.43,0],[[2.1,4.6,'港区水道'],[36,37.7,'暖泉谷']]],
 G134:[[0,-1.42,-2.03,-1.28,.98,1.92,.63,-1.36,-1.18,.42,0],[[3.8,5.6,'冰镜湾'],[47,47.95,'农渠'],[70.15,72.8,'明渠运河']]],
 G145:[[0,.87,1.46,.5,-.96,-1.43,-.33,1.06,.81,0],[[2.32,3.75,'双湾运河'],[28.7,30.1,'盐田水道']]],
 G156:[[0,-.58,-1.35,-.73,1.44,1.84,.73,-.52,-1.3,-.76,0],[[14.7,16.6,'珊瑚湾'],[55,57.7,'海棠河口']]],
 G167:[[0,1.68,2.62,.83,-1.04,-1.86,-.15,1.68,1.31,-.7,-1.58,-.4,0],[[1.51,3.9,'海棠外港'],[38.1,39.5,'滩涂湿地'],[84,87,'锦湾口']]],
 G178:[[0,-.79,-1.98,-1.42,.62,1.72,.85,-1.18,-1.96,-.75,0],[[8.2,9.7,'海堤河'],[33.6,36.1,'长桥港'],[63.1,64.7,'鹭港支线']]],
 G189:[[0,1.24,1.84,.53,-1.29,-2.45,-1.11,.3,1.98,2.31,.91,-.55,0],[[5.2,6.7,'港桥'],[50,52.5,'潮汐河'],[88,89.4,'东岸水道']]]
};

// Natural cubic interpolation. Continuous first and second derivatives
// avoid a change of yaw or curvature when crossing an interior control.
function spline(offsets){
 const n=offsets.length-1,z=Array(n+1).fill(0),d=[0];
 for(let i=1;i<n;i++){
  const rhs=6*(offsets[i-1]-2*offsets[i]+offsets[i+1]);
  d[i]=1/(4-d[i-1]);z[i]=(rhs-z[i-1])*d[i]
 }
 for(let i=n-1;i>0;i--)z[i]-=d[i]*z[i+1];
 return t=>{
  const i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,v=1-u;
  return km*(offsets[i]*v+offsets[i+1]*u+((v**3-v)*z[i]+(u**3-u)*z[i+1])/6)
 }
}

export function makeAlignment(name,from,x,y,endX,endY){
 const [controls,structures]=plans[name],lateral=spline(controls);
 const chord=Math.hypot(endX-x,endY-y),ux=(endX-x)/chord,uy=(endY-y)/chord;
 // ~10 m chords. Endpoints are exact; both directions share one arc table.
 const n=Math.ceil(chord/240),step=chord/n;
 const offsets=new Float64Array(n+1),arc=new Float64Array(n+1);
 for(let j=1;j<=n;j++){
  offsets[j]=lateral(j/n);
  arc[j]=arc[j-1]+Math.hypot(step,offsets[j]-offsets[j-1])
 }
 const length=arc[n],maxOffset=controls.reduce((m,v)=>Math.max(m,Math.abs(v)),0)*km*1.5;
 const bridges=structures.map(([a,b,label])=>({start:a*km,end:b*km,label}));
 function point(i,t){
  const along=step*(i+t),cross=offsets[i]+(offsets[i+1]-offsets[i])*t;
  const slope=(offsets[i+1]-offsets[i])/step;
  const scale=1/Math.hypot(1,slope);
  const dx=(ux-uy*slope)*scale,dy=(uy+ux*slope)*scale;
  return {x:x+along*ux-cross*uy,y:y+along*uy+cross*ux,dx,dy,axis:Math.atan2(dy,dx)}
 }
 function at(s){
  let lo=0,hi=n;
  while(hi-lo>1){
   const mid=(hi+lo)>>1;
   if(arc[mid]<=s)lo=mid;else hi=mid
  }
  return point(lo,(s-arc[lo])/(arc[hi]-arc[lo]))
 }
 // Start at the longitudinal projection and refine to the closest segment.
 // This is constant-time for on-corridor queries, independent of line length.
 function project(px,py){
  const u=(px-x)*ux+(py-y)*uy,v=(py-y)*ux-(px-x)*uy;
  let k=Math.min(n-1,Math.max(0,Math.floor(u/step))),t;
  for(let j=0;j<6;j++){
   const b=offsets[k+1]-offsets[k];
   t=((u-k*step)*step+(v-offsets[k])*b)/(step*step+b*b);
   const next=Math.min(n-1,Math.max(0,k+Math.floor(t)));
   if(next===k||j===5)break;
   k=next
  }
  const p=point(k,t);
  p.at=arc[k]+t*(arc[k+1]-arc[k]);
  p.cross=(px-p.x)*p.dy-(py-p.y)*p.dx;
  return p
 }
 function near(px,py,margin){
  const u=(px-x)*ux+(py-y)*uy,v=(py-y)*ux-(px-x)*uy;
  if(u< -margin||u>chord+margin||Math.abs(v)>maxOffset+margin)return false;
  const i=Math.min(n,Math.max(0,Math.round(u/step)));
  return Math.abs(v-offsets[i])<margin*1.2+step
 }
 function grade(s){
  for(const b of bridges){
   const distance=Math.max(b.start-s,s-b.end);
   if(distance<=0)return {type:'bridge',rise:1,label:b.label};
   if(distance<.48*km){
    const t=1-distance/(.48*km);
    return {type:'approach',rise:t*t*(3-2*t),label:b.label}
   }
  }
  return {type:'ground',rise:0,label:''}
 }
 return {name,from,x,y,endX,endY,length,chord,bridges,grade,at,near,project}
}

export function trainPosition(line,from,fraction,focus,pitch){
 const direction=from===line.from?1:-1;
 const head=direction===1?line.length*fraction:line.length*(1-fraction);
 const at=head-direction*focus*pitch,player=runningPoint(line,head,direction),camera=runningPoint(line,at,direction);
 return {alignment:line,at,direction,playerX:player.x,playerY:player.y,
  x:camera.x,y:camera.y,axis:camera.axis+(direction<0?Math.PI:0),distance:at*direction}
}
