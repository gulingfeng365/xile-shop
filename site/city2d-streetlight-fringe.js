// Visual spill only. The reader must be non-generating and may return null
// for an unavailable tile. Keep world.at (which can register/evict sites),
// actor lists, collision, traffic, fixtures and simulation outside this helper.
import {groundPitch} from './city2d-projection.js';
import {streetLightPoints} from './city2d-streets.js';

const MAX_POST_HEIGHT=64; // largest height admitted by installStreetLights
const MAX_POOL_RADIUS=125;
const BULB_RADIUS=33;
const padFor=angle=>Math.ceil(Math.max(MAX_POOL_RADIUS,
 Math.hypot((MAX_POST_HEIGHT-4.5)/(angle?groundPitch:1),12)+BULB_RADIUS));

function viewRectangle(camera,w,h){
 const first=camera.point(0,0),endX=camera.point(w,0),endY=camera.point(0,h);
 const dx=[endX[0]-first[0],endX[1]-first[1]],dy=[endY[0]-first[0],endY[1]-first[1]];
 const wide=Math.hypot(...dx),high=Math.hypot(...dy);
 if(!(wide>0&&high>0&&Number.isFinite(wide)&&Number.isFinite(high)))return null;
 return ([x,y],radius)=>{
  x-=first[0];y-=first[1];
  const u=(x*dx[0]+y*dx[1])/wide,v=(x*dy[0]+y*dy[1])/high;
  return Math.hypot(Math.max(0,-u,u-wide),Math.max(0,-v,v-high))<radius
 };
}

// `readTile(i,j)` returns an immutable, already available geometry record.
// Existing in-view tiles remain the caller's responsibility, so lights
// processed by the original pass are never emitted twice.
export function streetLightFringe({camera,w,h,nightMix,grid,readTile}){
 if(!(nightMix>0)||!(w>0&&h>0)||typeof readTile!=='function')return [];
 const {left,right,top,bottom,a}=camera;
 if(![left,right,top,bottom,a].every(Number.isFinite))return [];
 const intersects=viewRectangle(camera,w,h);
 if(!intersects)return [];
 const {column,row,minColumn,maxColumn,minRow,maxRow}=grid;
 const pad=padFor(a),l=column(left),r=column(right),t=row(top),b=row(bottom);
 const result=[];
 for(let j=Math.max(minRow,row(top-pad));j<=Math.min(maxRow,row(bottom+pad));j++){
  for(let i=Math.max(minColumn,column(left-pad));i<=Math.min(maxColumn,column(right+pad));i++){
   if(i>=l&&i<=r&&j>=t&&j<=b)continue;
   const tile=readTile(i,j);
   for(const fixture of tile?.streetLights??[]){
    const {ground,bulb}=streetLightPoints(fixture,tile.x+fixture.x,tile.y+fixture.y,a);
    if(intersects(ground,fixture.reach))result.push({kind:'ground',center:ground,radius:fixture.reach});
    if(intersects(bulb,BULB_RADIUS))result.push({kind:'bulb',center:bulb,radius:BULB_RADIUS});
   }
  }
 }
 return result
}
