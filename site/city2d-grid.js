// Coordinates stay in world pixels. A kilometre at the posted speed of
// 99 km/h takes 3600/99 real seconds at 660 world pixels per second.
export const across=10080,deep=7830,north=3930;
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
 return split+(j+north)*across+i
}
export function blockCoords(key){
 if(!Number.isSafeInteger(key)||key<10000)return;
 if(key<split){
  const n=key-10000,r=Math.floor(n/oldWidth);
  return {i:n%oldWidth,j:r>=oldSouth?oldSouth-1-r:r}
 }
 const n=key-split,i=n%across,j=Math.floor(n/across)-north;
 if(j<deep&&!legacyBlock(i,j))return {i,j}
}
