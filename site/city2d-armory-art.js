// Side profiles drawn for Ginkgo Road. The coordinate origin is the hand.
import {drawDetailedWeapon,detailedMuzzle,detailedVolume,weaponLayout} from './city2d-weapon-art.js';
import {drawLayeredMuzzleFlash} from './city2d-weapon-fx.js';
import {models} from './city2d-armory.js';
import {weaponSpec} from './city2d-weapon-catalog.js';
const profiles = {
 comet: {
  shell:'M-9-8 -5-12 18-12 25-8 26-2 21 3 8 4 4 13 -4 14 -7 10 -4 1 -9-2Z',
  crown:'M-8-7 -4-11 17-11 23-8 17-6 -6-5Z',
  plate:'M-4-5 16-7 21-4 17 0 4 1 -3-1Z',
  grip:'M-4 3 6 2 3 11 -3 12 -6 9Z',
  marks:'M3-7 1-4 M7-8 5-5 M11-8 9-5',
  emblem:'M10-3 14-5 18-3 14-1Z', nose:[26,-4], accent:'#f2ce87',
  palette:['#b792e9','#7764a8','#423253']
 },
 flare: {
  shell:'M-10-4 -7-12 2-14 21-13 28-9 31-8 31 0 25 4 9 5 4 13 -5 13 -8 10 -5 2Z',
  crown:'M-6-10 2-13 20-12 27-9 21-7 -6-6Z',
  plate:'M-4-6 22-7 27-3 22 1 1 2 -6-1Z',
  grip:'M-5 3 5 3 2 11 -4 11 -6 9Z',
  marks:'M0-6 0-2 M4-6 4-3 M21-7 20-4',
  emblem:'M12-6 17-6 15-3 19-3 12 1 14-3 10-3Z', nose:[31,-4], accent:'#ffe0a5',
  palette:['#ffc070','#c46b47','#654138']
 },
 shuttle: {
  shell:'M-14-6 -10-11 7-11 11-15 26-15 34-11 35-4 30 0 20 2 16 8 9 8 8 3 3 4 -1 13 -10 13 -11 9 -8 1 -14-1Z',
  crown:'M-10-8 7-9 12-14 26-14 33-11 25-9 8-6Z',
  plate:'M-7-6 8-7 12-10 26-10 30-7 25-3 12 0 -1 0Z',
  grip:'M-7 2 1 3 -2 11 -9 11 -9 8Z',
  marks:'M15-11 12-6 M20-11 17-6 M25-11 22-6',
  emblem:'M1-5 11-7 7-3 -1-2Z', nose:[35,-7], accent:'#a3fff1',
  palette:['#cbecdf','#598e89','#2c4954']
 },
 osprey: {
  shell:'M-16-7 -7-9 6-11 10-15 20-15 24-11 32-11 37-8 40-8 40-2 29 0 11 2 8 10 1 8 -1 2 -6 2 -9 10 -16 8 -13 0 -17-2Z',
  crown:'M-14-6 7-10 11-14 20-14 23-10 33-10 37-8 23-6 5-7Z',
  plate:'M-7-5 5-7 12-10 25-6 33-7 33-3 9 0 -4 0Z',
  grip:'M-12 1 -6 1 -10 8 -14 7Z',
  marks:'M17-7 16-4 M21-7 20-4 M25-7 24-4 M28-7 27-4',
  emblem:'M4-5 13-7 11-4 15-3 8-2Z', nose:[40,-5], accent:'#fed8a2',
  palette:['#9dc5dc','#527890','#26384e']
 },
 owl: {
  shell:'M-16-6 -10-9 -4-9 -1-13 5-13 6-17 21-17 24-12 31-12 35-10 42-10 42-4 34-3 25 0 7 1 3 9 -4 10 -8 6 -14 7 -17 2Z',
  crown:'M-10-8 -3-8 0-12 7-12 8-16 20-16 22-12 32-11 38-9 27-8 4-7Z',
  plate:'M-6-6 9-8 17-8 26-6 35-8 36-5 29-2 17 0 4 0 -5 2Z',
  grip:'M-8 0 4 1 1 7 -3 8 -7 5Z',
  marks:'M10-15 10-12 M14-15 14-12 M18-15 18-12 M26-6 31-8',
  emblem:'M9-4 14-7 19-4 14-1Z', nose:[42,-7], accent:'#e9faff',
  palette:['#e6f0e5','#8fa9ad','#445565']
 },
 meteor: {
  shell:'M-15-7 -6-12 1-15 22-15 28-12 36-10 38-7 38 1 31 6 11 6 6 12 -3 12 -9 9 -6 2 -15 0Z',
  crown:'M-14-6 -5-11 1-14 21-14 28-11 35-9 26-7 -4-8Z',
  plate:'M-7-7 17-11 23-8 34-8 35-2 29 2 8 3 -3 1Z',
  grip:'M-4 3 8 4 5 10 -3 10 -7 8Z',
  marks:'M-1-8 -2-3 M3-9 2-4 M24-9 24-4 M28-9 28-4',
  emblem:'M10-9 18-5 15-1 8-3Z', nose:[38,-4], accent:'#ffe09a',
  palette:['#e69d9a','#a34d59','#502f4e']
 },
 rivet: {
  shell:'M-8-6 -6-10 4-10 8-12 18-10 23-10 23-3 18-2 15 2 6 2 2 11 -6 10 -7 7 -4 1 -8-1Z',
  crown:'M-7-6 -5-9 3-9 8-11 17-9 19-7 11-6 -2-6Z',
  plate:'M-4-4 9-8 16-6 15-2 4 0 -4-1Z',
  grip:'M-4 2 4 2 1 9 -5 9 -6 7Z',
  marks:'M2-7 1-2 M6-8 5-2 M15-7 14-3',
  emblem:'M8-5 11-6 12-3 9-2Z', nose:[23,-6], accent:'#ffdca2',
  palette:['#c9b17b','#8a725b','#58443a']
 },
 elm: {
  shell:'M-16-3 -9-8 -1-7 6-11 20-12 29-10 34-10 34-4 25-3 18 1 6 2 0 7 -7 8 -16 5Z',
  crown:'M-13-3 -8-7 0-6 7-10 20-11 28-9 25-7 8-7 -1-3Z',
  plate:'M-3-4 7-8 22-9 27-7 23-4 17-1 8-1 1 2Z',
  grip:'M-14 0 -6-4 0-2 5 2 -1 5 -7 6 -14 4Z',
  marks:'M7-7 7-3 M12-8 12-4 M26-9 25-5',
  emblem:'M-9 0 -2-2 0 0 -7 2Z', nose:[34,-7], accent:'#ffdf92',
  palette:['#e5ac68','#ae704b','#56392d']
 },
 copper: {
  shell:'M-11-5 -8-11 0-12 5-9 21-10 26-8 29-8 29 0 20 2 14 1 7 5 4 12 -5 13 -7 9 -3 1 -11 1Z',
  crown:'M-9-5 -7-10 -1-11 5-8 20-9 25-7 17-5 4-5Z',
  plate:'M-7-4 4-7 19-7 25-5 21-1 10-1 5 2 -4 0Z',
  grip:'M-4 2 6 3 3 10 -4 11 -6 8Z',
  marks:'M5-8 5-3 M9-8 9-4 M23-7 22-3',
  emblem:'M12-6 17-6 20-4 17-2 13-3Z', nose:[29,-4], accent:'#b8ede1',
  palette:['#f5aa76','#ac6751','#533b3d']
 },
 ferry: {
  shell:'M-18-7 -12-11 -6-9 1-10 8-13 17-13 23-10 35-10 39-7 39 0 32 3 23 2 14 5 6 5 1 12 -7 10 -8 5 -16 7 -19 3Z',
  crown:'M-16-6 -12-10 -6-8 2-9 9-12 17-12 24-9 34-9 36-6 18-6 7-8Z',
  plate:'M-7-6 8-9 17-8 22-6 34-6 35-2 22 0 14 3 5 2 -3 1Z',
  grip:'M-15-3 -6-4 -2 1 4 2 0 10 -6 9 -7 3 -16 5Z',
  marks:'M-11-7 -11-3 M9-10 8-5 M26-7 25-2 M31-7 30-2',
  emblem:'M12-7 17-5 14-2 9-3Z', nose:[39,-4], accent:'#ffe2a6',
  palette:['#c9c592','#798568','#3e5044']
 }
};

const paintFinishes = [
 null,
 ['#a2e3d1','#438d80','#2b4f52'],
 ['#f6afc6','#a35278','#572f58'],
 ['#ffe49e','#bb8e4c','#624c42']
];
const spriteScale=.63;
const paths=new Map();
function path(shape){
 if(!paths.has(shape))paths.set(shape,new Path2D(shape));
 return paths.get(shape);
}
const fill=(ctx,shape,color)=>{
 ctx.fillStyle=color;
 ctx.fill(path(shape));
};
function spriteProfile(item){
 return profiles[item.model]||profiles.comet;
}
// The flash uses the same model coordinates and recoil as the painted sprite.
function drawTrim(ctx,x,y,accent){
 ctx.fillStyle='#323044';
 ctx.beginPath();ctx.roundRect(x-8,y-6,11,12,2);ctx.fill();
 ctx.fillStyle='#e5e3d1';
 ctx.fillRect(x-6,y-4,7,3);
 ctx.fillStyle=accent;
 ctx.fillRect(x-2,y-3,3,7);
}
export function drawSidearm(ctx,item,{age=1000,preview=false}={}){
 if(item?.model){
  drawDetailedWeapon(ctx,item,{age,preview});
  return;
 }
 const profile=spriteProfile(item);
 const [light,base,deep]=paintFinishes[item.finish]||profile.palette;
 const {shell,crown,plate,grip,marks,emblem,nose,accent}=profile;
 const recoil=preview?0:Math.max(0,1-age/160);
 ctx.save();
 ctx.translate(-3*recoil,0);
 ctx.rotate(-.115*recoil);
 if(!preview)ctx.scale(spriteScale,spriteScale);
 ctx.lineJoin='round';
 ctx.lineCap='round';
 ctx.strokeStyle='#2b2634';
 ctx.lineWidth=2.6;
 ctx.stroke(path(shell));
 const body=ctx.createLinearGradient(0,-15,0,12);
 body.addColorStop(0,light);
 body.addColorStop(.53,base);
 body.addColorStop(1,deep);
 fill(ctx,shell,body);
 fill(ctx,crown,light);
 fill(ctx,grip,deep);
 fill(ctx,plate,base);
 ctx.strokeStyle=deep;
 ctx.lineWidth=.9;
 ctx.stroke(path(plate));
 ctx.strokeStyle='#fff3d386';
 ctx.lineWidth=.9;
 ctx.stroke(path(marks));
 fill(ctx,emblem,accent);
 ctx.fillStyle='#eee3c4';
 ctx.beginPath();ctx.arc(-4,-5,1.12,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#282534';
 ctx.beginPath();ctx.arc(nose[0]-1.6,nose[1],1.5,0,Math.PI*2);ctx.fill();
 if(item.trim)drawTrim(ctx,...nose,accent);
 ctx.restore();
}
export function sidearmMuzzle(item,age){
 if(item?.model)return detailedMuzzle(item,age);
 const [x,y]=spriteProfile(item).nose;
 const recoil=Math.max(0,1-age/160);
 const angle=-.115*recoil;
 const reach=x+(item.trim?3:0);
 return [spriteScale*(reach*Math.cos(angle)-y*Math.sin(angle))-3*recoil,
  spriteScale*(reach*Math.sin(angle)+y*Math.cos(angle))];
}

export function drawMuzzleFlash(ctx,size,spec,age=0){
 if(spec){
  drawLayeredMuzzleFlash(ctx,typeof spec==='string'?weaponSpec(models,spec)||{class:spec}:spec,age);
  return;
 }
 const radius=size*1.85;
 const halo=ctx.createRadialGradient(0,0,0,0,0,radius);
 halo.addColorStop(0,'#fff4bbbe');
 halo.addColorStop(.47,'#ffa7437a');
 halo.addColorStop(1,'#ffa74300');
 ctx.fillStyle=halo;
 ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.scale(size/12,size/12);
 fill(ctx,'M-9 1 -2-3 -4-10 3-5 10-11 10-4 23-2 13 2 16 8 6 5 1 11 -1 5Z','#ff912f');
 fill(ctx,'M-5 1 1-4 5-4 14-2 9 1 10 4 4 3 0 6Z','#fff4b6');
 ctx.fillStyle='#fff8dc';
 ctx.fillRect(17,-6,3,2);ctx.fillRect(12,7,2,2);
 ctx.restore();
}


// Local presentation cues only. Durations are artwork timings in frame
// milliseconds; no projectile, world collision or game state is produced here.
export const displayResidueMs=1150;
const displayCueBudget=96;
export function createDisplayCueAges(){
 const seen=new Map();
 return (key,frame)=>{
  if(typeof key!=='string'||!key||key.length>80||!Number.isFinite(frame)||frame<0)return Infinity;
  if(!seen.has(key)){
   seen.set(key,frame);
   if(seen.size>displayCueBudget)seen.delete(seen.keys().next().value)
  }
  return Math.max(0,frame-seen.get(key))
 }
}
// Formal maps age decorative cues against the accepted game clock, not the
// network arrival or tab-resume time. This never affects hit feedback/state.
export function displayCueAge(localAge,eventAt,clock){
 if(clock===undefined)return localAge; // preserve the original trial surface
 if(clock?.paused!==false||![1.5,50].includes(clock.rate)||
    !Number.isSafeInteger(eventAt)||eventAt<0||
    !Number.isFinite(clock.worldMs)||clock.worldMs<eventAt||clock.worldMs>Number.MAX_SAFE_INTEGER)return Infinity;
 return Math.max(localAge,(clock.worldMs-eventAt)/clock.rate);
}
let motionPreference;
export function displayFxReducedMotion(){
 motionPreference??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 return motionPreference?.matches===true
}
export function displayPigment(seed,index){
 let hash=index+17;
 for(let i=0;i<Math.min(40,seed.length);i++)hash=Math.imul(hash^seed.charCodeAt(i),0x45d9f3b);
 return (hash>>>0)/0x100000000
}
export function drawDisplayHaze(ctx,x,y,radius,alpha,pigment){
 ctx.globalAlpha=alpha;ctx.fillStyle=pigment;
 ctx.beginPath();ctx.ellipse(x,y,radius,radius*.65,-.23,0,Math.PI*2);ctx.fill()
}
export function drawDisplayResidue(ctx,cue,{scale=1,reduced=displayFxReducedMotion()}={}){
 const {age,key}=cue??{};
 if(typeof key!=='string'||!Number.isFinite(age)||age<0||age>=displayResidueMs||
    !Number.isFinite(scale)||scale<=0)return false;
 const p=age/displayResidueMs;
 ctx.save();ctx.scale(Math.min(3,scale),Math.min(3,scale));
 const opacity=1-p,drift=reduced?0:p;
 for(let i=0;i<(reduced?2:4);i++){
  const variation=displayPigment(key,i)-.5,lift=10+drift*(18+i*4);
  drawDisplayHaze(ctx,7+i*3+drift*(4+i*2+variation*9),-3-i*1.5-drift*lift,
   3.2+i*.6+drift*5,Math.min(1,age/78)*opacity*(.23-i*.022),
   i%2?'#c4c2b6':'#e2ddd0')
 }
 if(!reduced&&age>=40&&age<610){
  // One brass-colored cartoon fleck. Its placement is illustration, not a
  // simulation of any equipment component or of physical motion.
  const q=(age-40)/570;
  ctx.save();ctx.translate(-13-q*19,-6+q*15);ctx.rotate(.5+q*3);
  ctx.globalAlpha=(1-q)*.85;ctx.fillStyle='#c9964e';ctx.fillRect(-2.8,-1.1,5.6,2.2);
  ctx.fillStyle='#fff6bd';ctx.fillRect(-2.8,-1.1,1.2,2.2);ctx.restore()
 }
 ctx.restore();return true
}
const impactStyles={
 player:['#fff9da','#ffd679'],
 npc:['#fff9da','#ffd679'],
 protected:['#d6f8ff','#75bad9'],
 paper:['#fff5ce','#bea470'],
 wood:['#ffe1a9','#ad7750'],
 metal:['#fff2be','#eaa14d'],
 stone:['#f8e7cd','#a29081'],
 water:['#defffa','#72b7be']
};
export function drawImpact(ctx,kind,age){
 const [light,dark]=impactStyles[kind]||impactStyles.stone;
 const progress=Math.max(0,Math.min(1,age/560));
 const human=kind==='player'||kind==='npc'||kind==='protected';
 const reach=5+progress*(human?24:19);
 ctx.save();
 ctx.globalAlpha=1-progress;
 ctx.lineWidth=human?1.65:1.15;
 ctx.strokeStyle=dark;
 ctx.beginPath();
 if(kind==='protected'){
  for(let i=0;i<6;i++){
   const a=Math.PI/3*i;
   ctx.lineTo(Math.cos(a)*reach,Math.sin(a)*reach);
  }
  ctx.closePath();
 }else ctx.ellipse(0,0,reach,reach*.74,0,0,Math.PI*2);
 ctx.stroke();
 ctx.fillStyle=light;
 for(let i=0;i<7;i++){
  const angle=i*Math.PI*2/7;
  const x=Math.cos(angle)*reach,y=Math.sin(angle)*reach*.73;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle+progress*1.5);
  if(kind==='paper')ctx.fillRect(-3,-1.5,6,3);
  else{
   ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(0,-2);ctx.lineTo(4,0);ctx.lineTo(0,2);ctx.closePath();
   ctx.fill();
  }
  ctx.restore();
 }
 ctx.restore();
}

// The same original silhouettes also define solid models for the eye-level view.
// Vertices are forward distance, vertical distance and depth across the model.
const volumes=new Map();
const vertices=shape=>shape.match(/-?\d+(?:\.\d+)?/g).map(Number);
export function sidearmVolume(item){
 const key=item.model+':'+(item.finish||0)+':'+Boolean(item.trim);
 if(volumes.has(key))return volumes.get(key);
 if(item?.model&&weaponLayout(item.model)){
  const result=detailedVolume(item);
  volumes.set(key,result);
  return result;
 }
 const p=spriteProfile(item),[light,base,deep]=paintFinishes[item.finish]||p.palette;
 const faces=[];
 function layer(shape,depth,color){
  const points=vertices(shape);
  const count=points.length/2;
  const centre=Array.from({length:count},(_,n)=>[points[n*2],points[n*2+1]])
   .reduce(([x,y],[u,v])=>[x+u/count,y+v/count],[0,0]);
  const rim=(side,cap)=>Array.from({length:count},(_,n)=>[
   points[n*2]+(cap?(centre[0]-points[n*2])*.035:0),
   points[n*2+1]+(cap?(centre[1]-points[n*2+1])*.06:0),
   side*(depth-(cap?0:.48))]);
  const left=rim(-1,false),right=rim(1,false),lcap=rim(-1,true),rcap=rim(1,true);
  faces.push({points:lcap,color},{points:rcap,color});
  for(let n=0;n<count;n++){
   const after=(n+1)%count;
   const sideColor=left[n][1]+left[after][1]<0?base:deep;
   faces.push({points:[left[n],left[after],right[after],right[n]],color:sideColor});
   faces.push({points:[lcap[n],lcap[after],left[after],left[n]],color:sideColor});
   faces.push({points:[rcap[n],rcap[after],right[after],right[n]],color:right[n][1]+right[after][1]<-5?light:sideColor});
  }
 }
 layer(p.shell,3.7,base);
 layer(p.grip,4.1,deep);
 layer(p.crown,4.15,light);
 layer(p.plate,4.28,base);
 layer(p.emblem,4.38,p.accent);
 const [x,y]=p.nose;
 if(item.trim)layer('M'+(x-7)+' '+(y-6)+' '+(x+3)+' '+(y-6)+' '+(x+3)+' '+(y+6)+' '+(x-7)+' '+(y+6),5.1,deep);
 const result={faces,nose:[x+(item.trim?3:0),y,0]};
 volumes.set(key,result);
 return result;
}
