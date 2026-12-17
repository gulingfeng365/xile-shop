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
export function surveyLotFrontage(world,tile,lot,side){
 if(!tile?.key||tile.lake||tile.harbor||tile.avenue||tile.water||!lot?.use||
    lot.site||lot.tower||lot.terminal||lot.original)return null;
 const geometry=lotDoorGeometry(lot,side);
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
 for(let d=20;d<=30;d++)if(!walkable(wall[0]+dx*d,wall[1]+dy*d))return null;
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
