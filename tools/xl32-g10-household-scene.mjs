// Private mobile previews for the original surveyed home and bakery.
import {expand} from '../site/city2d-roam.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {blockArt,lobby,figure,fieldPhase} from '../site/city2d-art.js';
import {identity} from '../site/city2d-routine.js';
import {apartment} from '../site/city2d-atlas.js';
import {address} from '../site/city2d-jobs.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';

const world=expand(region(simulate(0)),0,()=>{}),home=apartment(660),work=address(home.city,6);
for(const loc of [home,work])world.at(loc.i*width,originY(loc.j));
export function drawHouseholdScene(canvas,v){
 const c=canvas.getContext('2d'),cx=canvas.width/2,cy=canvas.height/2;
 const {journey:j,scene:p}=v,room=j?.room??home.id+':1';
 c.save();
 if(room==='street'){
  const tile=world.at(j.x,j.y);
  if(!p||pedestrianRoadPlace(tile,j.x,j.y)==='road')throw Error('非步行位置');
  c.translate(cx-j.x,cy-j.y);
  const drawn=new Set();
  for(const dx of [-cx,0,cx])for(const dy of [-cy,0,cy]){
   const t=world.at(j.x+dx,j.y+dy);
   if(drawn.has(t.key))continue;
   drawn.add(t.key);
   c.drawImage(blockArt(t,false,1,fieldPhase(t,v.worldMs)),t.x,t.y,width,560+t.dy);
  }
 }else{
  const lot=world.venues.get(room.split(':')[0]);
  if(!lot)throw Error('门牌未核准');
  const scale=canvas.width/840;
  c.scale(scale,scale);
  const crop=560-canvas.height/scale;
  c.translate(0,-Math.max(0,Math.min(crop,(p?.y??280)-cy/scale)));
  c.drawImage(lobby(lot,lot.use==='retail'?'服务台':'住宅'),0,0,840,560);
 }
 if(p){
  if(!p.replaceRoutine||p.addedPopulation||identity(p.id)?.id!==p.id||
   p.room!==room||j.x!==p.x||j.y!==p.y||blocker(room,p.x,p.y,world,true))throw Error('角色身份或位置不匹配');
  c.lineWidth=3;c.strokeStyle='#087966';c.beginPath();c.ellipse(p.x,p.y,22,8,0,0,2*Math.PI);c.stroke();
  figure(c,p.x,p.y,v.who==='resident'?'#ab512c':'#17766f');
 }
 c.restore();canvas.dataset.room=room;canvas.dataset.actors=p?'1':'0';
}
