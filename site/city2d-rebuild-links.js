// A surveyed feeder uses the same two 3 m lanes, kerbs and 2 m sidewalks
// as an ordinary street. The river source supplies an axis, not a measured
// width. Reserve a 4 m wet channel inside the 20 m protected planning strip.
// Keep both deck edges and the water beyond them solid to walking avatars.
import {metre,blockKey,streetTop,streetInset} from './city2d-grid.js';
import {streetX,streetY,streetRect,verge,contains} from './city2d-rebuild-block.js';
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
