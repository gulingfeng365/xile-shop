// A nearby passenger may see only street motion in this district, not a
// complete vehicle asset. Time is the original oscillator time, including
// dwell, slot staggering, nonzero phase and wrap through the end of a duty.
import {metre,pixelsPerKm} from '../../../../site/city2d-grid.js';
import {districtScenePolygons} from '../../../../site/city2d-district-infill-polygons.js';
import {busDwellMs,busFleet,busSource,clockTag,turnDelta,validBusClock} from '../../../../site/city2d-rebuild-link-bus.js';

const check=ok=>{if(!ok)throw Error('invalid public service window')};
const mix=(a,b,f)=>a+(b-a)*f;
const eps=1e-7;
export const streetHorizon=30000;
export const streetRadius=156;

export function streetScope(view,district,point,rangeM=streetRadius){
  const [x,y]=point,r=rangeM*metre;
  check(district&&view.districtAt(x,y)===district);
  // A concave boundary can go between two in-district samples. Gather the
  // actual local ring edges once, including holes, and split there.
  const data=districtScenePolygons.find(p=>p[0]===district);
  const edges=[];
  if(data)for(const ring of (data[2]==='Polygon'?[data[3]]:data[3]).flat()){
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j][0]*pixelsPerKm,b=ring[j][1]*pixelsPerKm;
      const u=ring[i][0]*pixelsPerKm,v=ring[i][1]*pixelsPerKm;
      if(Math.max(a,u)<x-r||Math.min(a,u)>x+r||Math.max(b,v)<y-r||Math.min(b,v)>y+r)continue;
      if(a!==u||b!==v)edges.push([a,b,u-a,v-b]);
    }
  }
  const within=(a,b)=>Math.hypot(a-x,b-y)<=r+eps&&view.districtAt(a,b)===district;
  function clip(a,b,u,v){
    const dx=u-a,dy=v-b,px=a-x,py=b-y,len=dx*dx+dy*dy;
    if(len<eps)return within(a,b)?[[0,1]]:[];
    const proj=-(px*dx+py*dy)/len;
    const gap=r*r-((px+proj*dx)**2+(py+proj*dy)**2);
    if(gap<=0)return [];
    const q=Math.sqrt(gap/len),lo=Math.max(0,proj-q),hi=Math.min(1,proj+q);
    if(lo>=hi)return [];
    const cuts=[lo,hi];
    for(const [p,t,w,z] of edges){
      const cross=dx*z-dy*w;
      if(Math.abs(cross)<eps)continue;
      const f=((p-a)*z-(t-b)*w)/cross,g=((p-a)*dy-(t-b)*dx)/cross;
      if(f>lo&&f<hi&&g>=-eps&&g<=1+eps)cuts.push(f);
    }
    cuts.sort((a,b)=>a-b);
    const visible=[];
    for(let i=1;i<cuts.length;i++){
      let l=cuts[i-1],h=cuts[i];
      const mid=(l+h)/2;
      if(l>=h||!within(a+dx*mid,b+dy*mid))continue;
      // The map intentionally gives an exact boundary point no owner.
      // Keep both serialized endpoints in the currently authorized district.
      const trim=outer=>{
        let inside=mid;
        if(within(a+dx*outer,b+dy*outer))return outer;
        for(let n=0;n<19;n++){
          const test=(outer+inside)/2;
          if(within(a+dx*test,b+dy*test))inside=test;
          else outer=test;
        }
        return inside;
      };
      l=trim(l);h=trim(h);
      if(l<h)visible.push([l,h]);
    }
    return visible;
  }
  return {district,point,rangeM,within,clip};
}

export function trafficSlice(g,selection,scope,startMs,horizon=streetHorizon){
  const {vehicleIndex,vehicleId,key,tag}=selection;
  const vehicles=g?.vehicles??[g?.vehicleId];
  check(validBusClock(g)&&key===g.key&&clockTag(g)===tag&&Number.isSafeInteger(vehicleIndex)&&
    vehicleId&&vehicleId===vehicles[vehicleIndex]&&busFleet(g.fleet));
  check(Number.isSafeInteger(startMs)&&startMs>=0&&Number.isSafeInteger(horizon)&&horizon>0&&horizon<=streetHorizon);
  const parts=[],period=g.period,shift=vehicleIndex*(period/vehicles.length),first=g.calls[0].offset;
  const start=Math.floor((startMs-shift-first)/period);
  const end=Math.floor((startMs+horizon-shift-first)/period);
  check(Number.isSafeInteger(start)&&end-start<=4);
  for(let k=start;k<=end;k++){
    const epoch=k*period+shift;
    for(const call of g.calls){
      const dock=epoch+call.offset-startMs,leave=dock+busDwellMs;
      if(dock>=horizon||leave+call.travel<=0)continue;
      const station=g.stations[call.from],rows=call.rows;
      let part;
      function push(a,b,t0,t1,stopped=false){
        if(t0>=horizon||t1<=0)return;
        const dt=t1-t0;
        check(dt>0);
        const lo=Math.max(0,-t0/dt),hi=Math.min(1,(horizon-t0)/dt);
        const sample=f=>[Math.max(0,Math.min(horizon,mix(t0,t1,f))),mix(a[1],b[1],f),mix(a[2],b[2],f),
          a[3]+turnDelta(a[3],b[3])*f,mix(a[4],b[4],f)];
        const x=sample(lo),y=sample(hi);
        for(const [p,q] of scope.clip(x[1],x[2],y[1],y[2])){
          const l=sample(mix(lo,hi,p)),r=sample(mix(lo,hi,q));
          if(r[0]-l[0]<eps)continue;
          if(!part||Math.abs(part.rows.at(-1)[0]-l[0])>eps||part.stopped!==stopped){
            part={service:call.service,stopped,rows:[l]};
            if(stopped){
              part.atStop=station.name;part.dock=dock;
              const foot=station.foot??station.street;
              if(scope.within(...station.door)&&scope.within(...foot)){
                part.door=station.door;part.foot=foot;
              }
            }
            parts.push(part);
          }
          part.rows.push(r);
        }
      }
      push(rows[0],rows[0],dock,leave,true);
      // Narrow to the first segment which can actually enter this time
      // slice. Long rural routes should not be traversed from the depot.
      let i=0,j=rows.length-1;
      while(i+1<j){
        const m=(i+j)>>1;
        if(leave+rows[m][0]<=0)i=m;else j=m;
      }
      for(;i+1<rows.length&&leave+rows[i][0]<horizon;i++){
        push(rows[i],rows[i+1],leave+rows[i][0],leave+rows[i+1][0]);
      }
    }
  }
  if(!parts.length)return null;
  return {vehicleId,tag,source:busSource(g.stations[0].siteId),fleet:g.fleet??'v-city',parts};
}
