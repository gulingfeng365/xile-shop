import {districtScenePolygons} from './city2d-district-infill-polygons.js';
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const polygons=districtScenePolygons.map(([id,city,type,coords])=>{
 const parts=type==='Polygon'?[coords]:coords,all=parts.flat(2);
 return {id,city,parts,bb:[Math.min(...all.map(x=>x[0])),Math.min(...all.map(x=>x[1])),Math.max(...all.map(x=>x[0])),Math.max(...all.map(x=>x[1]))]};
});
// The same closed bounding boxes are indexed in each intersecting coarse
// cell. Insertion order and exact polygon/ring tests below remain unchanged.
const kmPerCell=32,cells=new Map();
for(const p of polygons){
 const [a,b,u,v]=p.bb;
 for(let i=Math.floor(a/kmPerCell);i<=Math.floor(u/kmPerCell);i++){
  if(!cells.has(i))cells.set(i,new Map());
  const column=cells.get(i);
  for(let j=Math.floor(b/kmPerCell);j<=Math.floor(v/kmPerCell);j++){
   if(!column.has(j))column.set(j,[]);
   column.get(j).push(p);
  }
 }
}
const insideRing=(ring,[x,y])=>{
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[j],[u,v]=ring[i];if(a===u&&b===v)continue;
  if(Math.abs((x-a)*(v-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,v)-1e-9&&y<=Math.max(b,v)+1e-9)return 0;
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside;
 }
 return inside?1:-1;
};
export function districtAtKm(pt){
 if(!finite(pt))return null;
 const hits=[];
 for(const p of cells.get(Math.floor(pt[0]/kmPerCell))?.get(Math.floor(pt[1]/kmPerCell))??[]){const [a,b,u,v]=p.bb;if(pt[0]<a||pt[0]>u||pt[1]<b||pt[1]>v)continue;
  for(const part of p.parts){const shell=insideRing(part[0],pt);if(!shell)return null;if(shell<0)continue;
   const holes=part.slice(1).map(r=>insideRing(r,pt));if(holes.includes(0))return null;if(holes.includes(1))continue;
   hits.push(p.id);break}
 }
 return hits.length===1?hits[0]:null;
}
