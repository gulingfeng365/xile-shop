// Dispatch conflicts must be ruled out through the entire infinite repeat,
// not just at each stop or on the first lap. Never reassign an existing
// bus operating envelope or the two running rails of a tram.
import assert from 'node:assert/strict';
import {stations,rail} from '../../../../../site/city2d-corridors.js';
import {originY} from '../../../../../site/city2d-region.js';
import {apricotBus,silverRightBus} from '../../../../../site/city2d-physical-bus.js';
import {stationaryRoadOverlap,vehicleFollowingGap} from '../../../../../site/city2d-traffic.js';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {originalRegionalOpening} from '../../transit-sources.mjs';
import {envelope} from './ground.mjs';
import {dwellMs} from './trace.mjs';

const tick=1000;
const cutoff=500;
const gcd=(a,b)=>b?gcd(b,a%b):a;
const box=(a,b)=>a.left<=b.right&&b.left<=a.right&&a.top<=b.bottom&&b.top<=a.bottom;
function limits(body){
  const {x,y,s,c,halfWidth:w,halfLength:l}=body;
  const dx=Math.abs(s*w)+Math.abs(c*l),dy=Math.abs(c*w)+Math.abs(s*l);
  return {left:x-dx,right:x+dx,top:y-dy,bottom:y+dy};
}
export function reserveOwners(){
  const trams=stations.filter(s=>s.index===0).map(s=>{
    const left=(s.i-4)*840,mid=originY(s.j)+rail.mid;
    return {left,right:left+72*840,top:mid-rail.clear,bottom:mid+rail.clear,kind:'tram',id:s.city};
  });
  const groups=[apricotBus,silverRightBus,...originalRegionalOpening()];
  assert.equal(trams.length,63);assert.equal(groups.length,1810);
  const bus=groups.map(s=>{
    const {west,east,north,south}=s.bounds;
    assert([west,east,north,south].every(Number.isFinite));
    return {left:west-2400,right:east+2400,top:north-2400,bottom:south+2400,kind:'bus',id:s.key};
  });
  return [...trams,...bus];
}

export function pathLimits(group){
  const b={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
  for(const c of group.calls)for(const [,x,y] of c.rows){
    b.left=Math.min(x-150,b.left);b.right=Math.max(x+150,b.right);
    b.top=Math.min(y-150,b.top);b.bottom=Math.max(y+150,b.bottom);
  }
  return b;
}
export function* sweeps(group){
  const m=ruralModel(group.fleet),interval=group.period/group.vehicles.length;
  function piece(a,b,t0,t1){
    const body=envelope(a,b,m);
    body.halfLength+=vehicleFollowingGap/2;
    return {body,t0,t1,interval,key:group.key,...limits(body)};
  }
  for(const c of group.calls){
    yield piece(c.rows[0],c.rows[0],c.offset,c.offset+dwellMs);
    for(let k=1;k<c.rows.length;k++){
      const a=c.rows[k-1],b=c.rows[k],n=Math.max(1,Math.ceil((b[4]-a[4])/256));
      let p=a;
      for(let j=1;j<=n;j++){
        const q=j===n?b:a.map((v,i)=>v+(b[i]-v)*j/n);
        yield piece(p,q,c.offset+dwellMs+p[0],c.offset+dwellMs+q[0]);
        p=q;
      }
    }
  }
}

function mapBins(q,visit){
  const l=Math.floor(q.left/576),r=Math.floor(q.right/576);
  const t=Math.floor(q.top/576),b=Math.floor(q.bottom/576);
  for(let i=l;i<=r;i++)for(let j=t;j<=b;j++)visit(i+j*40000);
}
function add(index,q){
  mapBins(q,k=>{
    if(!index.has(k))index.set(k,[]);
    index.get(k).push(q);
  });
}
let checked=0;
function contacts(index,q,visit){
  const serial=++checked;
  mapBins(q,k=>{
    for(const p of index.get(k)??[]){
      if(!box(q,p)||p.tested===serial)continue;
      p.tested=serial;
      if(stationaryRoadOverlap(q.body,p.body))visit(p);
    }
  });
}

// There are integers i,j with overlapping operating intervals iff some
// multiple of gcd(headwayA,headwayB) lies between these two differences.
export function conflictingTime(a,b,delay=0){
  const h=gcd(a.interval,b.interval);
  const lower=b.t0-a.t1-delay-cutoff,upper=b.t1-a.t0-delay+cutoff;
  return Math.ceil(lower/h)<=Math.floor(upper/h);
}
function sameGroup(a,b,count){
  const h=a.interval;
  const lo=Math.max(1,Math.ceil((a.t0-b.t1-cutoff)/h));
  const hi=Math.min(count-1,Math.floor((a.t1-b.t0+cutoff)/h));
  return lo<=hi;
}

export function intersectionPlan(owners,{phaseLimit=60_000}={}){
  const index=new Map(),known=new Set();
  let blocks=0,pairs=0;
  function find(group,phases){
    assert(!known.has(group.key));
    const h=group.period/group.vehicles.length;
    assert(Number.isSafeInteger(h)&&h%tick===0);
    const options=phases??Array.from({length:Math.min(h,phaseLimit)/tick},(_,i)=>i*tick);
    assert(options.length&&options.every(p=>Number.isSafeInteger(p)&&p>=0&&p<h));
    const clear=new Set(options),seen=new Map(),path=pathLimits(group);
    const exempt=owners.filter(b=>box(path,b));
    let reason,contact;
    for(const q of sweeps(group)){
      const owner=exempt.find(p=>box(q,p));
      if(owner)return {reason:'protected-'+owner.kind,owner:owner.id};
      if(group.vehicles.length>1){
        contacts(seen,q,p=>{if(sameGroup(q,p,group.vehicles.length))reason='own-traffic'});
        if(reason)return {reason};
        add(seen,q);
      }
      contacts(index,q,p=>{
        pairs++;
        for(const delay of clear)if(conflictingTime(q,p,delay)){
          clear.delete(delay);contact=p.key;
        }
      });
      if(!clear.size)return {reason:'shared-road-time',contact};
    }
    return {phaseMs:clear.values().next().value};
  }
  function commit(group){
    assert(!known.has(group.key));known.add(group.key);
    for(const q of sweeps(group)){add(index,q);blocks++}
  }
  return {find,commit,stats:()=>({groups:known.size,blocks,pairs})};
}
