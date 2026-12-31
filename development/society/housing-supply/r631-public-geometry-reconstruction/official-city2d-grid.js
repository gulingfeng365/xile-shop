import {seats} from './city2d-nation-data.js?v=w63owner2-r149-pr71';
// Coordinates stay in world pixels. A kilometre at the posted speed of
// 99 km/h takes 3600/99 real seconds at 660 world pixels per second.
export const national=typeof document==='undefined'
 ?globalThis.process?.env?.CITY_NATIONAL==='1':document.documentElement.dataset.nation==='63';
export const west=10080,north=national?0:3930,across=national?20829:west,deep=national?22901:7830;

export const speed=660,cruiseKmh=99,pixelsPerKm=speed*3600/cruiseKmh;
export const metre=pixelsPerKm/1000;
// Ambient street traffic used to crawl one 35 m block per 10 s signal cycle
// (12.6 km/h), matching a running pedestrian. Pace the shared motion clock so
// neighbourhood cars average a realistic street speed while signals stay in
// step with the same accelerated phase.
export const streetTrafficPace=2.5;
export const streetMotionMs=t=>Number.isFinite(t)?t*streetTrafficPace:t;
// Free-flow tunnels use the same sampled clock, with a faster road cadence.
export const expressTrafficPace=2.4;
export const localLane=3*metre;
export const kilometres=units=>units/pixelsPerKm;
export const metresFor=units=>kilometres(units)*1000;
export const kmh=perSecond=>kilometres(perSecond)*3600;
// One nationwide NW origin. Prefab coordinates are consumed only when
// constructing static catalogue entries. No second street address space.
export const anchors=seats.map(({center:[x,y]})=>[
 Math.round((x*pixelsPerKm-300)/840),Math.round((y*pixelsPerKm-200)/720)
]);
const templateCenters=[[60,4],[424,174],[210,81]];
export function placeBlock(city,i,j){
 if(!national)return [i,j];
 const [a,b]=templateCenters[city],[u,v]=anchors[city];
 return [u+i-a,v+j-b]
}
export const [coreI,coreJ]=placeBlock(0,0,0);
export const coreX=coreI*840,coreY=coreJ*720;
export const streetRow=y=>Math.floor((y+(y<coreY?0:160))/720);
export const streetTop=j=>j*720-(j>coreJ?160:0);
export const streetInset=j=>j===coreJ?0:160;

const oldWidth=3360,oldSouth=2610,oldNorth=1310;
const split=10000+oldWidth*(oldNorth+oldSouth);
export function legacyBlock(i,j){
 return !national&&i<oldWidth&&j>=-oldNorth&&j<oldSouth
}
// Reserve the entire original rectangle, including every negative row.
// Extended keys occupy a separate range so old addresses never move.
export function blockKey(i,j){
 if(national)return 10000+j*across+i;
 if(legacyBlock(i,j))return 10000+(j<0?oldSouth-1-j:j)*oldWidth+i;
 return split+(j+north)*west+i
}
export function blockCoords(key){
 if(!Number.isSafeInteger(key)||key<10000)return;
 if(national){
  const n=key-10000;
  if(n<across*deep)return {i:n%across,j:Math.floor(n/across)};
  return
 }
 if(key<split){
  const n=key-10000,r=Math.floor(n/oldWidth);
  return {i:n%oldWidth,j:r>=oldSouth?oldSouth-1-r:r}
 }
 const n=key-split,i=n%west,j=Math.floor(n/west)-north;
 if(j<7830&&!legacyBlock(i,j))return {i,j}
}
