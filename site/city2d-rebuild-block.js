// The same measured lots feed the offline allocator, both cameras, the walk
// graph and the spatial index. The original non-uniform Ginkgo row is kept.
import {metre,localLane,streetInset,streetTop} from './city2d-grid.js';

export const streetX = i => i*840+420;
export const streetY = j => streetTop(j)+streetInset(j)+280;
export const streetRect = (i,j,cols,rows) =>
  [streetX(i),streetY(j),cols*840,streetY(j+rows)-streetY(j)];

// Dimensions are in game units. Two three-metre driving lanes. At each
// frontage, parallel parking is outside the lane and inside the footway.
export const lane = localLane;
export const parkingDepth = 2.5*metre;
export const parkingLength = 5.5*metre;
export const pavement = 2*metre;
export const verge = lane+parkingDepth+pavement;
export const walkLine = verge-pavement/2;
export const frontSetback = verge+1.5*metre;
export const sideSetback = verge+metre;
export const rearGap = metre;
export const crossingWidth = 2*metre;
export const directions = Object.freeze({N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]});
export const pitch = spec => Math.max(2*(parkingLength+metre),spec.frontage+metre);
export const rowDepth = spec => frontSetback+spec.depth+rearGap;

export function overlaps(a,b,margin=0) {
  return a[0] < b[0]+b[2]+margin && a[0]+a[2]+margin > b[0] &&
         a[1] < b[1]+b[3]+margin && a[1]+a[3]+margin > b[1];
}
export function contains(rect,x,y,r=0) {
  return x>=rect[0]+r && y>=rect[1]+r && x<=rect[0]+rect[2]-r && y<=rect[1]+rect[3]-r;
}

// Work along one frontage, from west to east or north to south. The second
// coordinate measures depth inward from that side's road centreline.
function frame([x,y,w,h],face) {
  const across = face==='E'||face==='W', high = face==='S'||face==='E';
  const length = across?h:w, depth = across?w:h;
  const point = (a,b) => {
    const z=high?depth-b:b;
    return across?[x+z,y+a]:[x+a,y+z];
  };
  const rect = (a,b,l,d) => [...point(a,high?b+d:b),...(across?[d,l]:[l,d])];
  return {length,depth,point,rect};
}

// Doors retain their source id even if a new street or a change of frontage
// moves the physical marker. A visitor approaches only through the clear
// paved strip, never through a bay or the adjoining property's plot.
function frontRow(envelope,face,buildings,limit) {
  if(!buildings.length)return [];
  const {length,point,rect}=frame(envelope,face);
  const spare=length-2*sideSetback-buildings.reduce((s,b)=>s+pitch(b.spec),0);
  if(spare<0)throw Error('frontage overbooked');
  let start=sideSetback;
  return buildings.map((building,index)=>{
    const {spec}=building;
    if(rowDepth(spec)>limit)throw Error('opposing parcels overlap');
    const span=pitch(spec)+Math.floor(spare*(index+1)/buildings.length)-Math.floor(spare*index/buildings.length);
    const mid=start+span/2;
    const footprint=rect(mid-spec.frontage/2,frontSetback,spec.frontage,spec.depth);
    const parcel=rect(start,verge,span,limit-verge);
    const threshold=point(mid,frontSetback);
    const door=point(mid,frontSetback-metre);
    const sidewalk=point(mid,walkLine);
    const approach=rect(mid-metre,verge,2*metre,frontSetback-verge);
    const bays=[];
    for(let d=metre; d+parkingLength<=span/2; d+=parkingLength+metre/2) {
      bays.push(rect(mid+d,lane,parkingLength,parkingDepth),
                rect(mid-d-parkingLength,lane,parkingLength,parkingDepth));
    }
    // Nearest corner is shared with the next frontage and its marked crossing.
    const corner=point(mid<length/2?walkLine:length-walkLine,walkLine);
    start+=span;
    return {...building,plotId:building.id,facing:face,rect:footprint,parcel,
      point:door,threshold,sidewalk,corner,approach,bays};
  });
}

export function layoutBlock(envelope,vertical,first,second) {
  const [x,y,w,h]=envelope;
  const sides=vertical?['W','E']:['N','S'];
  const depth=vertical?w:h;
  const need=row=>row.reduce((d,b)=>Math.max(d,rowDepth(b.spec)),sideSetback);
  const a=need(first),b=need(second);
  if(!first.length&&!second.length || a+b>depth)throw Error('invalid block depth');
  const split=a+Math.floor((depth-a-b)/2);
  const lots=[...frontRow(envelope,sides[0],first,split),
              ...frontRow(envelope,sides[1],second,depth-split)];
  const roads=[],walks=[],crossings=[],aprons=[];
  for(const face of ['N','S','W','E']) {
    const {length,rect}=frame(envelope,face);
    roads.push(rect(0,0,length,lane));
    walks.push(rect(walkLine-pavement/2,lane+parkingDepth,length-2*walkLine+pavement,pavement));
    // Extend the sidewalk across the parking strip at both corners. A
    // neighbouring block or existing street supplies the opposite half.
    for(const offset of [walkLine,length-walkLine]){
      crossings.push(rect(offset-crossingWidth/2,0,crossingWidth,lane));
      aprons.push(rect(offset-crossingWidth/2,lane,crossingWidth,parkingDepth));
    }
  }
  return {envelope:[x,y,w,h],vertical,lots,roads,walks,crossings,aprons};
}

// All plan interiors use a south-facing local frame. The exterior and indoor
// views share the same threshold, including east/west footprint rotations.
export function fromFloor({facing,rect:[x,y,w,h]},[u,v]){
  switch(facing) {
    case 'S':return [x+u,y+v];
    case 'N':return [x+w-u,y+h-v];
    case 'E':return [x+v,y+h-u];
    case 'W':return [x+w-v,y+u];
    default:throw Error('invalid street facing');
  }
}

export function toFloor({facing,rect:[x,y,w,h]},[u,v]){
  switch(facing) {
    case 'S':return [u-x,v-y];
    case 'N':return [x+w-u,y+h-v];
    case 'E':return [y+h-v,u-x];
    case 'W':return [v-y,x+w-u];
    default:throw Error('invalid street facing');
  }
}
