// Coordinates stay in world pixels. A kilometre at the posted speed of
// 99 km/h takes 3600/99 real seconds at 660 world pixels per second.
export const national=typeof document==='undefined'
 ?globalThis.process?.env?.CITY_NATIONAL==='1':document.documentElement.dataset.nation==='63';
export const west=10080,north=3930,across=national?west+20829:west,deep=national?22901:7830;
const base=150000000;
export const speed=660,cruiseKmh=99,pixelsPerKm=speed*3600/cruiseKmh;
export const metre=pixelsPerKm/1000;
export const localLane=3*metre;
export const kilometres=units=>units/pixelsPerKm;
export const metresFor=units=>kilometres(units)*1000;
export const kmh=perSecond=>kilometres(perSecond)*3600;
const oldWidth=3360,oldSouth=2610,oldNorth=1310;
const split=10000+oldWidth*(oldNorth+oldSouth);
export function legacyBlock(i,j){
 return i<oldWidth&&j>=-oldNorth&&j<oldSouth
}
// Reserve the entire original rectangle, including every negative row.
// Extended keys occupy a separate range so old addresses never move.
export function blockKey(i,j){
 if(legacyBlock(i,j))return 10000+(j<0?oldSouth-1-j:j)*oldWidth+i;
 if(national&&(i>=west||j>=7830))return base+(j+north)*across+i;
 return split+(j+north)*west+i
}
export function blockCoords(key){
 if(!Number.isSafeInteger(key)||key<10000)return;
 if(key<split){
  const n=key-10000,r=Math.floor(n/oldWidth);
  return {i:n%oldWidth,j:r>=oldSouth?oldSouth-1-r:r}
 }
 if(national&&key>=base){
  const n=key-base,i=n%across,j=Math.floor(n/across)-north;
  if(j<deep&&(i>=west||j>=7830))return {i,j};
  return
 }
 const n=key-split,i=n%west,j=Math.floor(n/west)-north;
 if(j<7830&&!legacyBlock(i,j))return {i,j}
}
