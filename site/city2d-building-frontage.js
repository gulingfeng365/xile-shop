import {blocker} from './city2d-geometry.js';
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
