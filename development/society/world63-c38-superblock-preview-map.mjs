// On-demand isolated map geometry for a previously surveyed greenfield
// proposal. This is not a production tile mount: it owns a private venue
// map and does not modify world.at, existing roads, titles or population.
import {blockKey,pixelsPerKm} from '../../site/city2d-grid.js';
import {column,row,originY} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {urbanFloorTemplates} from './world63-c38-urban-superblock.mjs';
const px=pixelsPerKm/1000;
const within=(x,y,b)=>x>=b[0]&&x<b[2]&&y>=b[1]&&y<b[3];
const center=(i,j)=>[i*840+420,originY(j)+220];
const segment=(a,b,test,step=6)=>{const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/step));for(let i=0;i<=n;i++)if(!test([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;return true};
export function generateSuperblockPreview(base,proposal){
 if(!proposal||proposal.constructed!==false||proposal.registeredUnits!==0||!proposal.requiresLocalProceduralRoadReconfigurationApproval||
    !proposal.requiresParcelOwnershipAndLandUseApproval||proposal.localRoadGridTilesRequiringReview?.length!==4||proposal.towers?.length!==4)return null;
 const [X,Y,W,H]=proposal.siteInnerWorld,slots=new Map(),cache=new Map(),venues=new Map();
 for(const [index,t] of proposal.towers.entries()){
  const i=proposal.i+index%2,j=proposal.j+Math.floor(index/2),key=blockKey(i,j);
  if(!proposal.localRoadGridTilesRequiringReview.includes(key)||slots.has(key))return null;
  const old=base.at(...center(i,j)),b=t.footprintMeters.map((v,k)=>v*px+(k%2?Y:X));
  if(!old?.wilderness||old.key!==key||old.lots?.some(l=>l.use||l.site||l.rebuilt)||old.roadTier!=null||old.network||old.avenue||old.water||old.lake||old.roadWorks||
   b[0]<old.x||b[2]>old.x+840||b[1]<old.y||b[3]>old.y+560+old.dy)return null;
  slots.set(key,{i,j,key,t,b,oldShape:{plotIds:[...old.plotIds],roadTier:old.roadTier??null}});
 }
 let created=0;
 function tile(key){
  if(cache.has(key))return cache.get(key);const s=slots.get(key);if(!s)return null;
  const old=base.at(...center(s.i,s.j));if(!old?.wilderness||old.lots.some(l=>l.use||l.site||l.rebuilt)||old.roadTier!=null)return null;
  const {t,b}=s,lot={id:key*4,plotId:t.proposalId,use:'residential',name:'拟建街区公寓',u:(b[0]+b[2])/2-old.x,v:b[3]-old.y,w:b[2]-b[0],footprint:b[3]-b[1],
   levels:t.storeys,h:t.storeys*72,tower:{floors:t.storeys,units:0,variant:0,style:0,city:0},units:0,facing:s.i===proposal.i?'E':'W',candidateOnly:true,slotReference:t.proposalId};
  const rect=[b[0]-old.x,b[1]-old.y,b[2]-b[0],b[3]-b[1]],entry=[X+t.approachMeters[0]*px,Y+t.approachMeters[1]*px];
  // Custom interior-only map geometry. Never exposes these as existing
  // formal road-* parcels or real private housing titles.
  const result={key,x:old.x,y:old.y,dy:old.dy,zone:'urban',rural:false,wilderness:false,superblockCandidateOnly:true,oldProceduralRoadReconfigurationPending:true,
   lots:[lot],boxes:[rect],trees:[],stops:{[lot.plotId]:[...entry,lot.name,'拟建入口：未登记',[b[0],b[1],b[2]-b[0],b[3]-b[1]]]},plotIds:[...s.oldShape.plotIds],physicalFootprint:b};
  cache.set(key,result);venues.set(lot.plotId,lot);created++;return result;
 }
 const map={w:base.w,h:base.h,top:base.top,venues,at(x,y){const key=blockKey(column(x),row(y));return within(x,y,proposal.siteInnerWorld)?tile(key):base.at(x,y)}};
 const walkable=(x,y)=>{
  if(within(x,y,proposal.siteInnerWorld))return !blocker('street',x,y,map,true);
  const t=base.at(x,y),p=pedestrianRoadPlace(t,x,y);return !!t&&!t.water&&!t.lake&&!blocker('street',x,y,base,true)&&(p===null||p==='zebra');
 };
 // The existing local road-grid traffic is not silently reused in the
 // candidate courtyard. Shared emergency approach is a proposed route only.
 const roadPolicy=(x,y)=>within(x,y,proposal.siteInnerWorld)?'proposed-pedestrian-courtyard':onRoad(base.at(x,y),x,y)?'existing-road':'existing-nonroad';
 const room=(plot,floor,templateKind)=>{
  const t=proposal.towers.find(v=>v.proposalId===plot),f=urbanFloorTemplates()[templateKind];
  if(!t||!f||!t.dwellingFloors.includes(floor))return null;
  return {...f,rooms:f.units.map(u=>({...u,room:String(floor)+'0'+u.slot,homeReference:plot+'#'+floor+'0'+u.slot,registered:false})),floor,officialHousingRights:false,ownerAccess:null};
 };
 function verify(){
  const routes=[],doors=[];
  for(const t of proposal.towers){const [x,y]=[X+t.approachMeters[0]*px,Y+t.approachMeters[1]*px],v=map.at(x,y);
   if(v?.superblockCandidateOnly!==true||!walkable(x,y))return null;
   const l=map.venues.get(t.proposalId);if(!l||l.units!==0||l.tower.units!==0)return null;
   const b=t.footprintMeters,mid=[X+(b[0]+b[2])/2*px,Y+(b[1]+b[3])/2*px];if(walkable(...mid))return null;
   const pts=[[X+35*px,Y+30*px],[X+35*px,y],[x,y]];
   if(!pts.slice(1).every((q,i)=>segment(pts[i],q,p=>walkable(...p))))return null;
   doors.push({proposalId:t.proposalId,entry:[x,y],widthM:l.w/px,depthM:l.footprint/px,levels:l.levels});
   for(const [kind,f] of Object.entries(urbanFloorTemplates()))for(const floor of t.dwellingFloors){const p=room(t.proposalId,floor,kind);if(!p||p.rooms.length!==f.unitCount||p.rooms.some(u=>u.registered!==false))return null}
   routes.push(pts)
  }
  // Gate access inside the proposed courtyard only. Existing external
  // road path evidence was measured against real R535 map during survey.
  for(const p of Object.values(proposal.plannedInternalCorridors)){
   const pts=p.map(([x,y])=>[X+x*px,Y+Math.min(y,59.9)*px]);
   if(!pts.slice(1).every((q,i)=>segment(pts[i],q,p=>walkable(...p))))return null
  }
  return {doors,routes,generatedTiles:created,registeredUnits:0,officialMapMutated:false};
 }
 return {proposalId:proposal.proposalId,map,walkable,roadPolicy,getTileCount:()=>created,room,verify,registeredUnits:0,constructed:false};
}
