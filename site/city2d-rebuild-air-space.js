// A surveyed, convex flight corridor for each pair of public landing
// sites. Lateral travel below the protected altitude stays above the pad.
import {metre as m,pixelsPerKm,across,deep} from './city2d-grid.js';
import {clip} from './city2d-rebuild-physics.js';
import {airGrid,airHeights} from './city2d-rebuild-air-grid.js';
import {airSite,helicopterSites} from './city2d-rebuild-air-sites.js';
import {airGap,rotorcraft,padRadiusM} from './city2d-rebuild-air-geometry.js';

const {cellKm,cols,lines,stepM,skylineM}=airGrid;
const cell=cellKm*pixelsPerKm;
if(airHeights.length!==cols*lines||m!==24)throw Error('incorrect aviation grid');
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const gridHeight=(i,j)=>i>=0&&j>=0&&i<cols&&j<lines?
  airHeights.charCodeAt(j*cols+i)*stepM:0;
const withinWorld=(p,r)=>valid(p)&&p[0]>r&&p[1]>r&&p[0]<across*840-r&&p[1]<deep*720-160-r;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

export const maxRotorM=85000;
export const padDriftM=padRadiusM-rotorcraft.tailM-.75;
export const vectorBearing=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
export const offsetM=(p,h,d)=>[p[0]+Math.cos(h)*d*m,p[1]+Math.sin(h)*d*m];
export const wrapHeading=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const compass=h=>((Math.round(h*180/Math.PI)+90)%360+360)%360;
export const terrainCell=p=>gridHeight(Math.floor(p[0]/cell),Math.floor(p[1]/cell));

// Inclusive rectangle intersection. Looking at the endpoints alone would
// miss mountain cells reached between two samples or during a manual turn.
export function terrainEnvelope(a,b,radiusM){
  const r=radiusM*m;
  if(!Number.isFinite(r)||r<0||!withinWorld(a,r)||!withinWorld(b,r))
    throw Error('route outside national air grid');
  const lower=k=>Math.max(0,Math.floor((Math.min(a[k],b[k])-r)/cell)-1);
  const upper=k=>Math.floor((Math.max(a[k],b[k])+r)/cell);
  const bottom=Math.min(lines-1,upper(1)),right=Math.min(cols-1,upper(0));
  let peakM=0;
  for(let j=lower(1);j<=bottom;j++)for(let i=lower(0);i<=right;i++){
    if(clip([i*cell,j*cell,cell,cell],a,b,r))peakM=Math.max(peakM,gridHeight(i,j));
  }
  return peakM;
}

export function corridorLevel(a,b,radiusM,minGroundM=0){
  const ground=Math.max(minGroundM,terrainEnvelope(a,b,radiusM));
  return Math.ceil((ground+skylineM+60)/25)*25;
}
export function rotorPlan(fromId,toId){
  const from=airSite(fromId),to=airSite(toId);
  if(!from||!to)return null;
  const lengthM=airGap(from.center,to.center);
  if(lengthM>maxRotorM)return null;
  const radiusM=from===to?250:500;
  const levelM=corridorLevel(from.center,to.center,radiusM+rotorcraft.tailM,Math.max(from.groundM,to.groundM));
  return Object.freeze({from,to,lengthM,radiusM,levelM,local:from===to,
    maxM:levelM+400,heading:lengthM?vectorBearing(from.center,to.center):from.heading});
}
export function reachableSites(fromId){
  const from=airSite(fromId);
  if(!from)return [];
  return helicopterSites.filter(t=>t!==from).map(site=>({site,distanceM:airGap(from.center,site.center)}))
    .filter(q=>q.distanceM<=maxRotorM).sort((a,b)=>a.distanceM-b.distanceM);
}
export function crossTrackM({from,to},p){
  const a=from.center,b=to.center;
  const x=b[0]-a[0],y=b[1]-a[1],square=x*x+y*y;
  if(!square)return airGap(a,p);
  const t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/square,0,1);
  return airGap(p,[a[0]+t*x,a[1]+t*y]);
}
export function padBelow(plan,p){
  for(const site of [plan.from,plan.to])if(airGap(site.center,p)<=padDriftM+1e-7)return site;
  return null;
}
export function flightClear(plan,p,z){
  if(!valid(p)||!Number.isFinite(z)||z>plan.maxM+1e-7)return false;
  if(z>=plan.levelM-1e-7)return crossTrackM(plan,p)<=plan.radiusM+1e-7;
  const site=padBelow(plan,p);
  return !!site&&z>=site.topM-1e-7;
}

// A capsule is convex. Starting inside it, one ray can leave it only
// once. Stop before the boundary, never skip ahead to a distant endpoint.
export function rayMetres(plan,p,heading){
  if(!valid(p)||!Number.isFinite(heading)||crossTrackM(plan,p)>plan.radiusM+1e-7)
    throw Error('invalid flight ray');
  let lo=0,hi=plan.lengthM+2*plan.radiusM+1;
  for(let i=0;i<45;i++){
    const mid=(lo+hi)/2;
    if(crossTrackM(plan,offsetM(p,heading,mid))<=plan.radiusM)lo=mid;
    else hi=mid;
  }
  return Math.max(0,lo-.01);
}
