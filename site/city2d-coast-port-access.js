// The two original registered coast stops retain their identity, terminal,
// deck foot and water berth. Only their physically marked land approach
// and the small platform widths change.
import {land} from './city2d-nation-data.js';
import {inland,project,streetPoint} from './city2d-nation.js';
const [northEast,northWest]=land[2][0];
const coastKm=lon=>northWest[1]+(lon-northWest[0])*(northEast[1]-northWest[1])/(northEast[0]-northWest[0]);
const anchors=[['晓港北湾海港码头',556.94,43600180],['晓港东湾海港码头',557.0968,43600185]];
export const coastShoreY=x=>streetPoint(x/24000,coastKm(x/24000))[1];
export const coastPortLand=(x,y)=>inland(...project(x,y));
export const coastFerryStops=Object.freeze(anchors.map(([name,lon,tileKey])=>{
 const [x,y]=streetPoint(lon,coastKm(lon)).map(Math.round);
 return Object.freeze({name,x,y,landY:y+130,endY:y-115,berthY:y-145,tileKey});
}));
const port=name=>coastFerryStops.find(s=>s.name===name);
const east=s=>s===coastFerryStops[1];
// Both pieces of the northern L-shaped marking cross existing traffic
// axes. The first joins the original terminal to the shore; its second
// crosses the short inland spur to the original dry southwest shoulder.
export function coastPortCrossings(s){
 const {x,y}=s;
 return east(s)?[[x-30,y+46,44,184,'vertical']]:
  [[x-16,y-2,32,190,'vertical'],[x-154,y+156,170,32,'horizontal']];
}
const inside=(rect,x,y)=>x>=rect[0]&&x<=rect[0]+rect[2]&&y>=rect[1]&&y<=rect[1]+rect[3];
export function coastCrossingTile(tile){
 if(tile?.key!==43600180&&tile?.key!==43600185)return null;
 if(!tile.rural||tile.rebuild||tile.avenue||tile.fourLane||tile.network||tile.lake)return null;
 return coastFerryStops.find(s=>s.tileKey===tile.key)??null;
}
export function coastCrossingAt(tile,x,y){
 const s=coastCrossingTile(tile);
 return !!s&&coastPortCrossings(s).some(r=>inside(r,x,y))&&coastPortLand(x,y);
}
// Painted only over the actual retained carriageway, using the same
// crossing rectangles as the traffic and pedestrian classification.
// Small clipping steps follow the real carriageway edge without paving
// a neighbouring building/field or painting white bands over the sea.
export function paintCoastCrossings(ctx,tile,onRoad){
 const s=coastCrossingTile(tile);if(!s)return;
 ctx.save();
 // The east deck's offset ramp connects to the first crosswalk through
 // the verified dry verge. Pave that 16-unit strip only where the
 // original surface is land and not a traffic lane.
 if(east(s)){
  ctx.fillStyle='#d8c7a3';
  for(let y=s.y+16;y<s.y+60;y+=2)for(let x=s.x-22;x<s.x-6;x+=2)
   if(coastPortLand(x+1,y+1)&&!onRoad(tile,x+1,y+1))ctx.fillRect(x-tile.x,y-tile.y,2,2);
 }
 ctx.fillStyle='#f9efd0';
 for(const [x,y,w,h,axis] of coastPortCrossings(s)){
  const stripe=(a,b)=>axis==='vertical'?(b-y)%12<6:(a-x)%12<6;
  for(let v=y;v<y+h;v+=2){
   let start=null;
   const end=(u)=>{
    if(start!==null){ctx.fillRect(start-tile.x,v-tile.y,u-start,Math.min(2,y+h-v));start=null}
   };
   for(let u=x;u<x+w;u+=2){
    const hit=stripe(u,v)&&coastPortLand(u+1,v+1)&&onRoad(tile,u+1,v+1);
    if(hit&&start===null)start=u;
    if(!hit)end(u);
   }
   end(x+w);
  }
 }
 ctx.restore();
}
export function coastPortDeckRects(s){
 const {x,y,endY}=s,min=endY-10;
 // The eastern bank has a real right-hand wall. Taper the final dry ramp
 // to the left rather than draw through the wall. The original offshore
 // deck and berth foot remain at their original centre and height.
 return east(s)?[[x-32,min,48,y-1-min],[x-32,y-1,28,17]]:
  [[x-16,min,32,y+16-min]];
}
export const coastDeck=(x,y)=>coastFerryStops.some(s=>coastPortDeckRects(s).some(r=>inside(r,x,y)));
export function coastPortAccess(name){
 const s=port(name);if(!s)return null;
 const {x,y,landY,endY}=s;
 return east(s)?[[x,landY],[x-14,y+60],[x-14,y+8],[x-14,y-24],[x,y-40],[x,endY]]:
  [[x,landY],[x,y+12],[x,endY]];
}
export function coastPortApproach(name){
 const s=port(name);if(!s)return null;
 const {x,y,landY}=s;
 return east(s)?[[x+211,y+685],[x+206,y+670],[x+206,y+360],[x+16,y+360],[x+16,y+220],[x-14,y+220],[x-14,y+130],[x,landY]]:
  [[x-166,y+188],[x-154,y+172],[x,y+172],[x,landY]];
}

// These are existing, surveyed graph corners, not artificial stops. The
// eastern route follows the original clear service alley around the wall
// and into the next junction, instead of forcing a direct diagonal.
export function coastPortFootway(p){
 if(!Array.isArray(p)||p.length!==2)return null;
 const s=coastFerryStops.find(q=>p[0]===q.x&&p[1]===q.landY||
   p[0]===q.x+(east(q)?211:-166)&&p[1]===q.y+(east(q)?685:188));
 if(!s)return null;
 const approach=coastPortApproach(s.name),corner=east(s)?[15917,2093,-1,-1]:[15912,2092,-1,1];
 return {stop:s,corner,path:p[0]===s.x&&p[1]===s.landY?approach.reverse():[approach[0]]};
}
