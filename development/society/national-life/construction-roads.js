// Initial construction in a separate world. Keep national block and door IDs,
// retain through-streets and stop positions, and connect the entrance to a
// walkable frontage. Every coordinate below uses game units (24 per metre).
import {onRoad,pedestrianRoadPlace} from '../../../site/city2d-streets.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {driveSurface} from '../../../site/city2d-drive-ground.js';
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[1]<b[1]+b[3]&&b[0]<a[0]+a[2]&&b[1]<a[1]+a[3];
const treeBox=([x,y])=>[x-11,y-12,22,16];
const veg=b=>b[2]===22&&b[3]===16&&!b[4];
const routeRect=([a,b],[u,v])=>[Math.min(a,u)-12,Math.min(b,v)-12,Math.abs(a-u)+24,Math.abs(b-v)+24];
export const compass=['E','W','S','N'];
export function canDevelop(t,city){
 return !!t&&t.key>=10000&&t.fourLane&&t.dy===160&&(t.wilderness||t.urbanCity===city)&&
   !t.lake&&!t.water&&!t.harbor&&!t.portBasin&&!t.terminal&&!t.network&&!t.avenue&&!t.roadWorks&&
   !t.busCourt&&!t.place&&!t.districtSettlement&&!t.ruralHousingCandidate&&!t.ruralParcelCandidate&&
   !t.initialHousing&&!t.initialServices&&t.area!=='境外水域'&&t.lots?.length===4&&
   !t.lots.some(l=>l.rebuilt||l.site||l.firm!=null||l.branch!=null||l.schoolIndex!=null||l.officeCode);
}
const bare=(t,n)=>{
 const l=t.lots[n];
 return !l.use&&!l.closed&&l.plotId==='road-'+(t.key*4+n)&&!t.stops[l.plotId]&&
   !['waterfront','wetland'].includes(l.terrain);
};
const bounds={w:232,footprint:208};
// The north frontage has a new pedestrian access lane across the setback,
// joining the existing north-south road. Other sides have direct approaches.
// Never rotate a model without moving the door, walk path and collision box.
function frontage(slot,face){
 const u=slot?714:126,v=face==='N'?282:216;
 const box=[u-125,v-208,250,215];
 const path=face==='N'?[[u,44],[u,18],[574,18]]:face==='S'?[[u,246],[u,286]]:
    face==='E'?[[266,112],[266,112]]:[[574,112],[574,112]];
 const axis=face==='S'?1:0;
 const dir=slot&&face!=='S'?-1:1;
 return {u,v,box,path,axis,dir};
}
function route(t,slot,face){
 const g=frontage(slot,face),{path,axis,dir}=g;
 const curb=path.at(-1).slice();
 const road=([x,y])=>onRoad(t,t.x+x,t.y+y);
 // A tapered street must meet the actual edge, not its nominal width.
 if(road(path[0]))return null;
 for(let d=0;d<110&&!road(curb);d++)curb[axis]+=dir;
 if(!road(curb))return null;
 path.at(-1)[axis]=curb[axis]-dir*10;
 const corner=axis?[420,curb[1]]:[curb[0],440];
 const centre=axis?[curb[0],440]:[420,curb[1]];
 const apron=path.map((p,i)=>routeRect(p,path[i+1]||curb));
 const clear=[g.box,...apron];
 if(t.streetLights?.some(q=>clear.some(r=>overlap(q.base,r)))||
   t.boxes.some(b=>!veg(b)&&clear.some(r=>overlap(b,r))))return null;
 for(const p of Object.values(t.stops)){
   if(!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;
   const point=[p[0]-t.x-8,p[1]-t.y-8,16,16];
   if(overlap(g.box,point))return null;
 }
 return {...g,face,slot,curb,centre,corner,apron};
}
function choices(t,slot){
 // Opposite parcels have different street normals. Alternate corner frontage
 // along the street, always falling back to the adjacent existing road.
 const k=(Math.imul(t.key,0x9e3779b1)>>>29);
 return slot?(k===0||k===4?['N','W','S']:k===3?['S','W','N']:['W','S','N']):
   k===1||k===5||k===6?['S','E']:['E','S'];
}
function accessible(t,g){
 const local={top:0,w:18000000,h:17000000,at:()=>t};
 const road=([x,y])=>onRoad(t,t.x+x,t.y+y);
 const {box,path,curb,centre}=g;
 for(const x of [box[0],box[0]+box[2]])for(const y of [box[1],box[1]+box[3]])
   if(road([x,y]))return false;
 for(let i=0;i<path.length;i++){
   const [ax,ay]=path[i],[bx,by]=path[i+1]??curb;
   const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/4));
   for(let j=0;j<n;j++){
     const x=t.x+ax+(bx-ax)*j/n,y=t.y+ay+(by-ay)*j/n;
     if(blocker('street',x,y,local,true)||pedestrianRoadPlace(t,x,y)==='road'||onRoad(t,x,y))return false;
   }
 }
 // Verify the real road from the footway to the junction and both through
 // axes. Foot traffic stops at the kerb, it does not appear in a traffic lane.
 for(const [a,b] of [[curb,centre],[centre,[420,440]]]){
   const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/12));
   for(let j=0;j<=n;j++){
     const x=t.x+a[0]+(b[0]-a[0])*j/n,y=t.y+a[1]+(b[1]-a[1])*j/n;
     if(driveSurface(t,x,y)!=='paved'||blocker('street',x,y,local))return false;
   }
 }
 return true;
}

// Called once during preparation and again when the map tile is realised.
// "mask" selects the two possible northern plots, never a southern plot
// whose remaining depth on a four-lane street cannot fit the beds.
export function developTile(base,city,mask=3){
 if(!canDevelop(base,city))return null;
 const routes=[];
 for(let n=0;n<2;n++)if(mask&(1<<n)&&bare(base,n)){
   for(const face of choices(base,n)){
     const g=route(base,n,face);
     if(g){routes.push(g);break}
   }
 }
 if(!routes.length)return null;
 const clear=routes.flatMap(g=>[g.box,...g.apron]);
 const removed=new Set();
 const trees=base.trees.filter(p=>{
   const box=treeBox(p);
   if(!clear.some(r=>overlap(r,box)))return true;
   removed.add(box[0]+','+box[1]);return false;
 });
 const boxes=base.boxes.filter(b=>!veg(b)||!removed.has(b[0]+','+b[1]));
 // Copy-on-write. Old maps, player changes and their venue registries stay intact.
 const t={...base,lots:base.lots.slice(),trees,boxes,stops:{...base.stops},initialHousing:routes};
 for(const g of routes){
   boxes.push(g.box);
   const lot=t.lots[g.slot]={...base.lots[g.slot],...bounds,u:g.u,v:g.v,facing:g.face,
     name:'新增住宅',city,use:'residential',levels:1,h:94,initialResidence:true};
   t.stops[lot.plotId]=[t.x+g.path[0][0],t.y+g.path[0][1],lot.name,'住宅入口',
     [t.x+g.box[0],t.y+g.box[1],g.box[2],g.box[3]]];
 }
 if(!routes.every(g=>accessible(t,g)))return null;
 return t;
}
export function checkFrontage(tile,route){
 const {slot,face,path}=route,lot=tile.lots[slot],stop=tile.stops[lot.plotId];
 return lot.facing===face&&lot.u===route.u&&lot.v===route.v&&lot.w===bounds.w&&lot.footprint===bounds.footprint&&
   stop?.[0]===tile.x+path[0][0]&&stop[1]===tile.y+path[0][1]&&accessible(tile,route);
}

// The cross street must lead off the parcel into an existing navigable block.
// The check uses the road surfaces on both sides of the seam. Never change a
// trunk road, a water edge or a neighbouring building to make a test pass.
export function connectedRoad(t,map){
 for(const dir of [1,-1]){
   const x0=t.x+420,y=t.y+440;
   const other=map.at(x0+dir*840,y);
   if(!other||other.water||other.lake||other.harbor||other.portBasin||other.network||other.roadWorks||
     other.dy!==160||other.terminal||other.avenue||other.area==='境外水域')continue;
   let pass=true;
   for(let d=0;d<=840;d+=12){
     const x=x0+dir*d;
     const tile=x>=t.x&&x<t.x+840?t:other;
     if(driveSurface(tile,x,y)!=='paved'||tile.boxes.some(([a,b,w,h])=>
       x>=tile.x+a&&x<=tile.x+a+w&&y>=tile.y+b&&y<=tile.y+b+h)){pass=false;break}
   }
   if(pass)return dir;
 }
 return 0;
}
