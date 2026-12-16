import {coreX,coreY} from './city2d-grid.js';
import {detention} from './city2d-law.js';
// Shared geometry for the street artwork, walking and game impacts.
export const coreStops={
 home:[160,200,'家','回家',[62,27,193,152]],
 school:[190,520,'学校','看校门公告',[68,357,245,140]],
 shop:[640,200,'超市','进入超市',[510,27,264,157]],
 bus:[290,170,'车站','看站牌',[251,73,92,70]],
 bank:[640,520,'银行','查看银行入口',[521,359,238,138]]
};
export const trees=[[35,65,1],[46,145,0],[294,52,1],[504,94,0],[788,72,1],[800,148,0],[32,415,1],[51,484,0],[332,436,1],[505,438,0],[775,410,0],[806,453,1],[780,500,2]];
export const shelves=[[85,103,189,57],[365,106,158,42],[580,106,157,42],[114,282,190,43],[369,246,126,43],[369,382,126,43],[566,332,166,42]];
export const furniture=[[78,137,178,66],[575,137,178,66],[78,326,178,66],[575,326,178,66],[325,164,190,60]];
export const shopStaff=[[642,310],[300,420],[500,199]];
export const metroRiders=[[118,216],[300,225],[561,216],[656,225],[755,216]];

export const streetStops=Object.fromEntries(Object.entries(coreStops).map(([id,[x,y,name,action,[a,b,w,h]]])=>
 [id,[x+coreX,y+coreY,name,action,[a+coreX,b+coreY,w,h]]]));
const buildings=Object.entries(coreStops).map(([name,stop])=>[stop[4],name==='bus'?'metal':'stone']);
const coreFixtures=buildings.concat(trees.map(([x,y])=>[[x-11,y-12,22,16],'wood']),
 [[[26,189,19,32],'metal'],[[803,189,19,32],'metal']]);
const metroFixtures=[[0,300,373,42],[469,300,371,42],[150,225,137,38],[535,225,137,38],[70,185,42,84],[710,185,42,84]];
const shopFixtures=[...shelves,[60,502,62,22],[722,502,62,22]];
const staffFeet=shopStaff.map(([x,y])=>[x-10,y-9,20,12]);
export const isClassroom=room=>/^district-(?:[0-9]|[1-5][0-9]|6[0-2])-5:2$/.test(room);

export function inside(x,y,[l,t,w,h],margin=0){
 return x>=l-margin&&x<=l+w+margin&&y>=t-margin&&y<=t+h+margin;
}
export function blocker(room,x,y,world,walking=false){
 if(room==='street'){
  if(!inside(x,y,[20,world.top+20,world.w-40,world.h-world.top-40]))return 'stone';
  const tile=world.at(x,y);
  if(!tile)return 'stone';
  if(!tile.key)return coreFixtures.find(([box])=>inside(x-tile.x,y-tile.y,box,walking?8:0))?.[1];
  const u=x-tile.x,v=y-tile.y;
  if(tile.water){
   const [cx,cy,rx,ry]=tile.water;
   if(((u-cx)/rx)**2+((v-cy)/ry)**2<1)return 'water';
  }
  const box=tile.boxes.find(b=>inside(u,v,b,walking?8:0));
  if(box)return box[2]>100?'stone':box[2]<=24&&box[3]<=16?'wood':'metal';
  return;
 }
 if(room.startsWith('detention-'))return inside(x,y,detention.hall)?undefined:'metal';
 if(room.startsWith('metro-')){
  if(!inside(x,y,[26,199,788,325]))return 'stone';
  return metroFixtures.some(box=>inside(x,y,box,walking?7:0))?'metal':undefined;
 }
 if(!inside(x,y,[30,90,780,435]))return 'stone';
 if(room==='shop:1'){
  return shopFixtures.some(box=>inside(x,y,box,walking?8:0))||
   walking&&staffFeet.some(box=>inside(x,y,box,8))?'metal':undefined;
 }
 if(isClassroom(room)&&y>=418&&y<=461&&(x<330||x>455))return 'stone';
 return furniture.some(box=>inside(x,y,box,walking?10:0))?'wood':undefined;
}
