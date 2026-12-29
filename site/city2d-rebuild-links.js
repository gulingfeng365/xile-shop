// A surveyed feeder uses the same two 3 m lanes, kerbs and 2 m sidewalks
// as an ordinary street. The river source supplies an axis, not a measured
// width. Reserve a 4 m wet channel inside the 20 m protected planning strip.
// Keep both deck edges and the water beyond them solid to walking avatars.
import {metre,pixelsPerKm,blockKey,streetTop,streetInset} from './city2d-grid.js';
import {streetX,streetY,streetRect,verge,contains} from './city2d-rebuild-block.js';
import {terrainClear} from './city2d-rebuild-physics.js';
import {streetId} from './city2d-rebuild-streets.js';

export const channelHalf=2*metre;
const rail=6;

export function bridgeDeckRect([i,j,axis]){
  const [x,y,w,h]=streetRect(i,j,1-axis,axis);
  return [x-verge,y-verge,w+2*verge,h+2*verge];
}

export function bridgeRails([i,j,axis]) {
  const x=streetX(i),y=streetY(j),span=axis?streetY(j+1)-y:840;
  // Leave both end aprons free, including the entire marked crossing.
  return [-verge,verge-rail].map(offset=>axis?
    [x+offset,y+verge,rail,span-2*verge]:
    [x+verge,y+offset,span-2*verge,rail]);
}

function subtract([x,y,w,h],[a,b,c,d]){
  const l=Math.max(x,a),t=Math.max(y,b),r=Math.min(x+w,a+c),s=Math.min(y+h,b+d);
  if(l>=r||t>=s)return [[x,y,w,h]];
  return [[x,y,w,t-y],[x,s,w,y+h-s],[x,t,l-x,s-t],[r,t,x+w-r,s-t]].filter(q=>q[2]>0&&q[3]>0);
}

// Conservative 0.5 m strips in world coordinates. The two adjacent tiles
// clip a common strip definition. No collision is inferred from a texture.
function wetBands(bounds,[[a,b],[c,d]]){
  const swap=Math.abs(d-b)>Math.abs(c-a);
  const [u,v,w,h]=swap?[bounds[1],bounds[0],bounds[3],bounds[2]]:bounds;
  const x=swap?b:a,y=swap?a:b,end=swap?d:c,slope=((swap?c:d)-y)/(end-x);
  const half=channelHalf*Math.hypot(1,slope),step=metre/2;
  const from=Math.max(u,Math.min(x,end)-channelHalf),to=Math.min(u+w,Math.max(x,end)+channelHalf);
  const bands=[];
  for(let k=Math.floor(from/step)*step;k<to;k+=step){
    const start=Math.max(k,from),stop=Math.min(k+step,to);
    const p=y+(k-x)*slope,q=p+step*slope;
    const top=Math.max(v,Math.min(p,q)-half),bottom=Math.min(v+h,Math.max(p,q)+half);
    if(bottom<=top||start>=stop)continue;
    bands.push(swap?[top,start,bottom-top,stop-start]:[start,top,stop-start,bottom-top]);
  }
  return bands;
}

export function settlementStreets(footways) {
  const roads=new Map(),junctions=new Set(),water=new Map(),tiles=new Map();
  function ends([i,j,axis]){
    const dx=1-axis;
    return [[i,j],[i+dx,j+axis]];
  }
  for(const edge of footways?.roads??[]){
    const id=streetId(...edge);
    if(roads.has(id))throw Error('duplicate local road');
    roads.set(id,{connector:true});
    for(const p of ends(edge))junctions.add(blockKey(...p));
  }
  for(const bridge of footways?.bridges??[]){
    const info=roads.get(streetId(...bridge.edge));
    if(!info||info.bridge||!bridge.water||bridge.channel?.length!==2||
       bridge.channel.some(p=>p?.length!==2||!p.every(Number.isFinite))||
       bridge.channel[0].every((v,k)=>v===bridge.channel[1][k]))throw Error('invalid local bridge');
    info.bridge=bridge;
    for(const p of ends(bridge.edge)){
      const key=blockKey(...p);
      if(!water.has(key))water.set(key,[]);
      water.get(key).push(bridge);
    }
  }
  function surface(i,j){
    const key=blockKey(i,j),bridges=water.get(key);
    if(!bridges)return null;
    if(tiles.has(key))return tiles.get(key);
    const bounds=[i*840,streetTop(j),840,560+streetInset(j)];
    const decks=bridges.map(b=>bridgeDeckRect(b.edge));
    const channels=new Map(bridges.map(b=>[b.channel.flat().join(','),b.channel]));
    let wet=[...channels.values()].flatMap(line=>wetBands(bounds,line));
    for(const deck of decks)wet=wet.flatMap(rect=>subtract(rect,deck));
    const rails=bridges.flatMap(b=>bridgeRails(b.edge));
    const result={decks,wet,rails,solids:[...wet,...rails]};
    tiles.set(key,result);
    return result;
  }
  function over(i,j,a,b){
    return !!surface(i,j)?.decks.some(d=>contains(d,...a)&&contains(d,...b));
  }
  return {roads,junctions,water,surface,over};
}

// XY in the same kilometre frame as design/world/hydrology.json.
export const riverAxes=[
  [[201.154079,507.176282],[171.054381,446.990385],[147.561934,377.262821],[162.244713,308.269231],[171.78852,236.339744],[126.271903,179.823718],[90.299094,130.647436],[85.48002731960375,80.4389510017976]],
  [[143.33256893861306,486.3886725917225],[154.191381,461.990385],[171.054381,446.990385]],
  [[181.141934,423.262821],[166.030934,392.262821],[147.561934,377.262821]],
  [[125.74471299999999,354.269231],[142.169713,323.269231],[162.244713,308.269231]],
  [[211.20852000000002,282.339744],[193.46952000000002,251.339744],[171.78852,236.339744]],
  [[83.931903,225.823718],[102.984903,194.823718],[126.271903,179.823718]],
  [[135.559094,176.647436],[115.192094,145.647436],[90.299094,130.647436]],
  [[410.383686,608.464744],[393.498489,543.141026],[360.462236,477.083333],[321.55287,419.099359],[334.033233,349.371795],[350.18429,281.112179],[372.942598,207.714744],[339.172205,133.583333],[287.782477,46.974359],[278.12381500894446,4.28247943592841]],
  [[424.15848900000003,589.141026],[410.361489,558.141026],[393.498489,543.141026]],
  [[326.88223600000003,523.083333],[341.993236,492.083333],[360.462236,477.083333]],
  [[358.05287,465.099359],[341.62787,434.099359],[321.55287,419.099359]],
  [[294.613233,395.371795],[312.352233,364.371795],[334.033233,349.371795]],
  [[392.52428999999995,327.112179],[373.47128999999995,296.112179],[350.18429,281.112179]],
  [[327.682598,253.714744],[348.04959799999995,222.714744],[372.942598,207.714744]],
  [[384.432205,179.583333],[364.065205,148.583333],[339.172205,133.583333]],
  [[242.52247699999998,92.97435899999999],[262.88947699999994,61.974359],[287.782477,46.974359]],
  [[582.172205,648.833333],[598.323263,580.573718],[618.145015,515.983974],[552.072508,441.852564],[502.151057,366.253205],[473.519637,290.653846],[499.94864,215.788462],[492.607251,155.602564],[501.416918,86.608974],[500.24545284644614,63.51955017776541]],
  [[567.663263,626.573718],[581.4602629999999,595.573718],[598.323263,580.573718]],
  [[651.725015,561.983974],[636.614015,530.983974],[618.145015,515.983974]],
  [[515.572508,487.852564],[531.9975079999999,456.852564],[552.072508,441.852564]],
  [[541.571057,412.253205],[523.832057,381.253205],[502.151057,366.253205]],
  [[431.179637,336.653846],[450.232637,305.653846],[473.519637,290.653846]],
  [[545.2086400000001,261.788462],[524.84164,230.788462],[499.94864,215.788462]],
  [[447.347251,201.602564],[467.714251,170.602564],[492.607251,155.602564]],
  [[546.676918,132.608974],[526.309918,101.608974],[501.416918,86.608974]],
  [[691.558912,486.625],[647.510574,397.814103],[634.296073,320.012821],[592.450151,227.532051],[608.601208,157.804487],[615.9410710874665,61.99998722073264]],
  [[678.170574,443.814103],[664.3735740000001,412.814103],[647.510574,397.814103]],
  [[600.7160729999999,366.012821],[615.8270729999999,335.012821],[634.296073,320.012821]],
  [[628.950151,273.532051],[612.525151,242.532051],[592.450151,227.532051]],
  [[569.1812080000001,203.804487],[586.920208,172.804487],[608.601208,157.804487]]
];
export const lakeSurfaces=[[510.226586,374.326923,11.746224,5.871795],[289.250755,319.278846,4.404834,2.935897],[540.326284,178.355769,2.202417,1.467949],[275.302115,470.477564,3.670695,1.467949],[368.537764,222.394231,5.873112,2.201923]];

// Index the source axes once, in 8 km squares. The static browser module
// cannot read the design files. Offline replay and tests verify every point
// against hydrology.json, including the non-navigable tributaries.
const cell=8*pixelsPerKm;
const index=(i,j)=>i+1024*j;
const bucket=x=>Math.floor(x/cell);
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
let catchments;
function makeWaterIndex(){
  const bins=new Map();
  function insert(segment){
    const {l,r,t,b}=segment;
    for(let i=bucket(l);i<=bucket(r);i++)for(let j=bucket(t);j<=bucket(b);j++){
      const key=index(i,j);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(segment);
    }
  }
  for(const line of riverAxes){
    const p=line.map(([x,y])=>[x*pixelsPerKm,y*pixelsPerKm]);
    for(let k=1;k<p.length;k++){
      const u=p[k-1],v=p[k];
      insert({l:Math.min(u[0],v[0]),r:Math.max(u[0],v[0]),t:Math.min(u[1],v[1]),b:Math.max(u[1],v[1]),u,v});
    }
  }
  for(const ellipse of lakeSurfaces){
    const [x,y,w,h]=ellipse.map(v=>v*pixelsPerKm);
    insert({l:x-w,r:x+w,t:y-h,b:y+h,lake:{water:[{ellipse:[x,y,w,h]}]}});
  }
  return bins;
}

export function crossesWater(a,b){
  catchments??=makeWaterIndex();
  const l=Math.min(a[0],b[0]),r=Math.max(a[0],b[0]),t=Math.min(a[1],b[1]),d=Math.max(a[1],b[1]);
  for(let i=bucket(l);i<=bucket(r);i++)for(let j=bucket(t);j<=bucket(d);j++){
    const group=catchments.get(index(i,j));
    if(!group)continue;
    for(const q of group){
      if(l>q.r||r<q.l||t>q.b||d<q.t)continue;
      if(q.lake){
        if(!terrainClear(q.lake,a,b,{radius:8}))return true;
      }else if(cross(a,b,q.u)*cross(a,b,q.v)<=0&&cross(q.u,q.v,a)*cross(q.u,q.v,b)<=0)return true;
    }
  }
  return false;
}
