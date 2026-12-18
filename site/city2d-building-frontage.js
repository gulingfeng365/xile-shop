import {blocker} from './city2d-geometry.js';
import {findFootPath} from './city2d-journey-guide.js';
import {localFootwaySpan,layout,parkingBays,pedestrianRoadPlace,roadCenter} from './city2d-streets.js';

// Orientation is a choice of outer wall, NOT a rotation of the parcel. A
// change must preserve every lot's ground box, official ID and floor IDs.
// Orbit builds its walls S/E/N/W; eye-space builds N/E/S/W.
export const entranceFaces=Object.freeze({
 south:{dx:0,dy:1,orbit:0,eye:2},east:{dx:1,dy:0,orbit:1,eye:1},
 north:{dx:0,dy:-1,orbit:2,eye:0},west:{dx:-1,dy:0,orbit:3,eye:3}
});
for(const face of Object.values(entranceFaces))Object.freeze(face);

export function lotDoorGeometry(lot,side='south',setback=30){
 if(!Object.hasOwn(entranceFaces,side))return null;
 const face=entranceFaces[side],{u,v,w,footprint:d}=lot??{};
 if(![u,v,w,d,setback].every(Number.isFinite)||w<=0||d<=0||setback<20)return null;
 const x=u+face.dx*w/2,y=face.dy===0?v-d/2:v+(side==='north'?-d:0);
 return {side,wall:[x,y],apron:[x+face.dx*setback,y+face.dy*setback],orbitFace:face.orbit,
  eyeFace:face.eye,span:face.dx?d:w};
}

// Only bounds-walk checks in the same tile. Never look through a road, lake,
// rail apron or structure: an attractive façade is not yet an access route.
export function surveyLotFrontage(world,tile,lot,side,setback=30){
 if(!tile?.key||tile.lake||tile.harbor||tile.avenue||tile.water||!lot?.use||
    lot.site||lot.tower||lot.terminal||lot.original)return null;
 const geometry=lotDoorGeometry(lot,side,setback);
 if(!geometry)return null;
 const {dx,dy}=entranceFaces[side],{wall,apron}=geometry;
 const bays=parkingBays(tile);
 function walkable(u,v){
  // Never call map expansion to test a step onto a different tile.
  if(u<0||u>=840||v<0||v>=560+tile.dy)return false;
  const x=tile.x+u,y=tile.y+v;
  return world.at(x,y)===tile&&!blocker('street',x,y,world,true)&&!pedestrianRoadPlace(tile,x,y)&&
   !bays.some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<22)
 }
 // Keep the approach to the outer door pad clear as well as its link.
 for(let d=20;d<=setback;d++)if(!walkable(wall[0]+dx*d,wall[1]+dy*d))return null;
 function tryStrip(vertical,turn){
  const center=vertical?roadCenter(tile,apron[1]):layout(tile).cy;
  const before=vertical?apron[0]:apron[1],along=vertical?apron[1]:apron[0];
  const outward=Math.sign(center-before);
  if(!outward||!turn&&outward!==(dx||dy))return null;
  const axis=vertical?'vertical':'horizontal';
  const span=localFootwaySpan(tile,axis,along,-outward,bays);
  if(!span)return null;
  const near=(span[0]+span[1])/2;
  if(Math.abs(near-before)>230||(near-before)*outward<0)return null;
  const curb=vertical?[near,along]:[along,near],dist=Math.abs(near-before);
  for(let at=0,len=Math.ceil(dist);at<=len;at++){
   const f=len?at/len:0;
   if(!walkable(apron[0]+f*(curb[0]-apron[0]),apron[1]+f*(curb[1]-apron[1])))return null
  }
  // The destination is not a dead dot in the kerb. There must be painted,
  // unobstructed walking strip on both sides, along the same actual road.
  for(const step of [-12,12]){
   const adj=localFootwaySpan(tile,axis,along+step,-outward,bays);
   if(!adj)return null;
   const p=(adj[0]+adj[1])/2;
   if(!walkable(...(vertical?[p,along+step]:[along+step,p])))return null
  }
  return {...geometry,curb,clearDistance:dist,turn};
 }
 // Some north-facing houses sit beside a north-south street. After clearing
 // their north wall a short lateral walk may reach that painted footway
 // without taking one step on a carriageway; don't assume direct approach.
 return tryStrip(!!dx,false)??tryStrip(!dx,true);
}


// Three separately walked ordinary shop/office doors. Points are tile-local;
// no lease, transit access or public-service facility inherits these offsets.
export const ordinaryFrontagePilot=Object.freeze({
 274150473:{id:'road-1096601895',name:'锦田渡口绣坊',use:'retail',side:'east',bend:[781,526],curb:[804,526]},
 69334679:{id:'road-277338719',name:'盐浦渔家盐铺',use:'retail',side:'west',bend:[479,564],curb:[478.62,564]},
 222682643:{id:'road-890730573',name:'潮生公馆',use:'office',side:'north',bend:[636.5,36],curb:[506.000583362,36]}
});
for(const proof of Object.values(ordinaryFrontagePilot)){Object.freeze(proof.bend);Object.freeze(proof.curb);Object.freeze(proof)}

// Published map names only; these are not new properties or travel permissions.
// Resolve geometry from the existing lot on selection, not from a second list of door coordinates.
const finderFrontage=[
 [274150473,10004,13161,4,'明渠市','锦田渡口 · 锦田旧巷','东门'],
 [69334679,5767,3328,9,'潮田市','盐浦渔家 · 盐浦南路','西门'],
 [222682643,10633,10690,1,'云埠市','潮生渔市 · 潮生西路','北门']
];
export function ordinaryFrontageFinderEntries({lookup,width,originY}){
 return finderFrontage.map(([tileKey,i,j,city,cityName,street,direction])=>{
  const {id,name,side}=ordinaryFrontagePilot[tileKey],short=cityName.slice(0,-1),area=street.split(' · ')[0];
  return {key:'door:'+id,name,city,detail:cityName+' · '+street+' · '+direction,
   near:[i*width+420,originY(j)+360],exactDoor:true,
   aliases:[name+direction,short+name,cityName+name,short+name+direction,cityName+name+direction,
    area+name+direction,cityName+area+name+direction],
   point:()=>{
    const tile=lookup(i,j),site=tile?.lots?.find(q=>q.plotId===id),stop=tile?.stops?.[id];
    if(tile?.key!==tileKey||site?.closed||site?.name!==name||site?.frontage?.side!==side||stop?.[2]!==name)return null;
    const apron=site.frontage.apron;
    return Array.isArray(apron)&&Number.isFinite(stop[0])&&Number.isFinite(stop[1])&&stop[0]===tile.x+apron[0]&&stop[1]===tile.y+apron[1]
     ?stop.slice(0,2):null;
   }};
 });
}

export function installOrdinaryFrontage(tile,world) {
 const entry=ordinaryFrontagePilot[tile?.key];
 if(!entry||tile.avenue||tile.terminal||tile.harbor||tile.lake||tile.water||tile.network?.spine)return false;
 const lot=tile.lots.find(l=>l.plotId===entry.id),stop=tile.stops[entry.id];
 if(!stop||lot?.name!==entry.name||lot.use!==entry.use||lot.owner||lot.rebuilt||
    lot.sector!=null||lot.firm!=null||lot.schoolIndex!=null||lot.officeCode||lot.closed||lot.site||
    lot.tower||lot.branch!=null||lot.terminal||lot.original)return false;
 // If a future build/version moved or enlarged the parcel, re-survey instead
 // of silently steering all clients to a no-longer valid door.
 if(stop[0]!==tile.x+lot.u||stop[1]!==tile.y+lot.v+30)return false;
 const geometry=lotDoorGeometry(lot,entry.side,24);
 if(!geometry)return false;
 const {dx,dy}=entranceFaces[entry.side],points=[geometry.wall.map((u,i)=>u+(i?dy:dx)*20),geometry.apron,entry.bend,entry.curb];
 const bays=parkingBays(tile);
 const staysOnFoot=(u,v)=>{
  const x=tile.x+u,y=tile.y+v;
  return u>=0&&u<840&&v>=0&&v<560+tile.dy&&world.at(x,y)===tile&&
   !blocker('street',x,y,world,true)&&!pedestrianRoadPlace(tile,x,y)&&
   !bays.some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<22)
 };
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],[u,v]=points[i];
  if((x-geometry.wall[0])*dx+(y-geometry.wall[1])*dy<20||
      (u-geometry.wall[0])*dx+(v-geometry.wall[1])*dy<20||
      x!==u&&y!==v)return false;
  for(let j=0,n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)));j<=n;j++)
   if(!staysOnFoot(x+(u-x)*j/n,y+(v-y)*j/n))return false;
 }
 const [u,v]=entry.curb;
 const vertical=localFootwaySpan(tile,'vertical',v,Math.sign(u-roadCenter(tile,v)),bays);
 const horizontal=localFootwaySpan(tile,'horizontal',u,Math.sign(v-layout(tile).cy),bays);
 if(!(vertical&&u>=vertical[0]&&u<=vertical[1]||horizontal&&v>=horizontal[0]&&v<=horizontal[1]))return false;
 const [x,y]=[tile.x+geometry.apron[0],tile.y+geometry.apron[1]];
 if(Object.entries(tile.stops).some(([id,other])=>id!==entry.id&&Math.hypot(other[0]-x,other[1]-y)<58))return false;
 lot.frontage={...geometry,curb:entry.curb};
 // Preserve the exact same lot and interior keys, pick box, and label.
 tile.stops[entry.id]=[x,y,...stop.slice(2)];
 return true
}

// Opt-in automatically only at this retired approach to this exact door.
// The other two approaches, arbitrary starting points, and every other
// destination retain the normal planner. The guide's ordinary cancel/manual
// controls own the returned path, not a background or persistent job.
export function preferOldWestShopDetour(world,from,target,{passable,edgePassable}){
 const id='road-277338719',old=[4844915,2396840],door=[4844759,2396748];
 if(Math.hypot(from[0]-old[0],from[1]-old[1])>.1||target.x!==door[0]||target.y!==door[1])return null;
 const tile=world.at(...old),lot=tile?.lots?.find(l=>l.plotId===id);
 if(lot?.frontage?.side!=='west'||tile.stops[id]?.[0]!==door[0]||tile.stops[id]?.[1]!==door[1])return null;
 const bays=parkingBays(tile);
 function onFoot(x,y){
  const u=x-tile.x,v=y-tile.y;
  return u>=0&&u<840&&v>=0&&v<560+tile.dy&&world.at(x,y)===tile&&passable(x,y)&&
   pedestrianRoadPlace(tile,x,y)!=='road'&&
   !bays.some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<22)
 }
 function swept(x,y,u,v){
  if(!edgePassable(x,y,u,v))return false;
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
  for(let a=0;a<=n;a++)if(!onFoot(x+(u-x)*a/n,y+(v-y)*a/n))return false;
  return true
 }
 if(!onFoot(...from)||!onFoot(...door))return {path:null};
 const path=findFootPath(from,door,{width:world.w,cell:6,maxNodes:6000,passable:onFoot,edgePassable:swept});
 if(!path.length||!swept(...path.at(-1),...door))return {path:null};
 return {path:[...path,door]}
}
