import {districtAtKm as before} from './city2d-district-infill-geography.js';
import {districtAtKm as after} from './candidate-geography.js';
import {districtScenePolygons as polygons} from './city2d-district-infill-polygons.js?v=districtInfill692-8e069f14';
import {streetRect} from './city2d-rebuild-block.js';
import {pixelsPerKm} from './city2d-grid.js';
export const corpus=shards=>{
 const points=[],tags=new Map();
 const add=(name,p)=>{points.push(p);tags.set(name,(tags.get(name)??0)+1)};
 let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity;
 for(const [,,type,coords] of polygons)for(const part of (type==='Polygon'?[coords]:coords))for(const ring of part){
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [x,y]=ring[i],from=ring[j],mid=[(x+from[0])/2,(y+from[1])/2];
   loX=Math.min(loX,x);loY=Math.min(loY,y);hiX=Math.max(hiX,x);hiY=Math.max(hiY,y);
   for(const p of [[x,y],mid])for(const dx of [-1e-7,0,1e-7])for(const dy of [-1e-7,0,1e-7])add('boundaries',[p[0]+dx,p[1]+dy])
  }
 }
 // Dense two-kilometre mesh, also exercising all 32-km bucket seams.
 for(let y=Math.floor(loY)-2;y<=hiY+2;y+=2)for(let x=Math.floor(loX)-2;x<=hiX+2;x+=2)add('national-grid',[x,y]);
 for(let y=Math.floor(loY/32)*32;y<=hiY+32;y+=32)for(let x=Math.floor(loX/32)*32;x<=hiX+32;x+=32){
  for(const dx of [-1e-9,0,1e-9])for(const dy of [-1e-9,0,1e-9])add('bucket-seams',[x+dx,y+dy]);
 }
 for(const d of shards){
  for(const place of d.places)for(const [i,j,w,h] of place.blocks){
   const [x,y,u,v]=streetRect(i,j,w,h);
   for(const p of [[x,y],[x+u/2,y+v/2],[x+u,y+v]])add('signed-block',p.map(x=>x/pixelsPerKm));
  }
  for(const line of d.metro.lines)for(const p of line.track??[]){if(p.length===2&&p.every(Number.isFinite))add('signed-metro',p.map(x=>x/pixelsPerKm));}
 }
 for(const v of [[Infinity,0],[0,-Infinity],[NaN,0],[Number.MAX_VALUE,1],[-Number.MAX_VALUE,-1],null,[],[0],[0,0,0],[,],[,,],[undefined,undefined],['1','2'],[1e-300,1e-300],[-0,+0]])add('invalid/extreme',v);
 return {points,tags:Object.fromEntries(tags)};
};
export async function check(shards){
 const {points,tags}=corpus(shards);let matches=0,found=0,nulls=0;
 for(const p of points){
  const a=before(p),b=after(p);if(a!==b)throw Error(JSON.stringify({p,a,b}));a===null?nulls++:found++;matches++;
 }
 const sums={found,nulls};const bench=fn=>{const start=performance.now();let hits=0;for(const p of points)if(fn(p)!==null)hits++;return {ms:+(performance.now()-start).toFixed(2),hits};};
 const samples=[];for(let i=0;i<4;i++)for(const [name,fn] of (i%2===0?[['old',before],['new',after]]:[['new',after],['old',before]])){
  const v=bench(fn);if(v.hits!==found)throw Error('different benchmark result');samples.push({name,...v});
 }
 return {matches,tags,sums,samples};
}
