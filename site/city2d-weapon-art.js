// Clean CS2-style 2D/2.5D firearm silhouettes. Origin is the grip/hand.
import {catalogItem,legacyFirearmClass} from './city2d-gear-catalog.js';

const palettes={
 rifle:['#9aa4aa','#3d474c','#1d2428','#c4a574'],
 pistol:['#a7b0b6','#3a4248','#1b2126','#d7c08a'],
 shotgun:['#8a938c','#3a4038','#1c211c','#b08958'],
 smg:['#969e9a','#353c3a','#191e1d','#c2b48a'],
 sniper:['#8b9784','#32382f','#171b16','#c9b27a'],
 airgun:['#c2ad86','#6a5640','#2d241c','#e6d3a4'],
 lmg:['#8b949a','#333a40','#171c20','#c4a574'],
 launcher:['#7b8670','#2f382c','#161b14','#d0b070'],
 tank:['#7a8764','#2c3424','#141810','#c4b070'],
 melee:['#c5cdd2','#5a646c','#23292e','#d8c08a'],
 throwable:['#c9b48a','#6a5340','#2a2218','#e0c48a']
};

const heldScaleByClass={
 pistol:.68,smg:.68,airgun:.68,melee:.68,throwable:.64,
 rifle:.70,shotgun:.70,sniper:.70,lmg:.70,
 launcher:.70,tank:.70
};

export const WEAPON_HAND={x:8.1,y:-17};

function magStyle(model,cls){
 if(model==='ak47'||model==='galil'||model==='rpk'||model==='pkm')return 'banana';
 if(model==='m4a4'||model==='m4a1s'||model==='scarl'||model==='aug'||model==='famas')return 'stanag';
 if(model==='p90')return 'top';
 if(cls==='lmg'||model==='m249'||model==='negev'||model==='mg42')return 'drum';
 if(cls==='smg')return 'stick';
 if(cls==='pistol')return 'pistol';
 if(cls==='shotgun')return 'tube';
 if(cls==='sniper')return 'box';
 return 'box';
}

function profile(item){
 const spec=catalogItem(item?.model)||{};
 const kind=spec.kind||'firearm';
 const cls=spec.class||legacyFirearmClass[item?.model]||(kind==='melee'?'melee':kind==='throwable'?'throwable':'pistol');
 const lengths={
  pistol:26,smg:38,rifle:54,shotgun:50,sniper:66,airgun:46,lmg:60,launcher:58,tank:70,
  melee:item?.model==='katana'?42:item?.model==='baton'?30:34,
  throwable:16
 };
 const long=lengths[cls]||30;
 const stock=cls==='pistol'||cls==='melee'||cls==='throwable'?0:cls==='shotgun'?14:cls==='smg'?10:cls==='sniper'?18:16;
 const mag=cls==='pistol'?7:cls==='shotgun'?5:cls==='lmg'?12:10;
 const optic=cls==='sniper'?10:cls==='rifle'||cls==='lmg'?3.6:0;
 const drum=magStyle(item?.model,cls)==='drum';
 const bullpup=item?.model==='famas'||item?.model==='aug';
 const muzzlePad=spec.suppressed?9:cls==='sniper'?6.4:cls==='pistol'?3.2:4.2;
 return {
  cls,kind,long,stock,mag,optic,drum,bullpup,
  magStyle:magStyle(item?.model,cls),
  suppressed:!!spec.suppressed,
  wood:cls==='airgun'||item?.model==='ak47'||item?.model==='svd'||item?.model==='redryder',
  name:spec.name||item?.model,
  model:item?.model,
  muzzleX:long*.90+muzzlePad
 };
}

export function heldWeaponScale(item,{preview=false}={}){
 if(preview)return .94;
 const spec=catalogItem(item?.model)||{};
 const cls=spec.class||legacyFirearmClass[item?.model]||(spec.kind==='melee'?'melee':spec.kind==='throwable'?'throwable':'pistol');
 return heldScaleByClass[cls]??.64;
}

export function isCatalogWeapon(item){
 const spec=catalogItem(item?.model);
 return !!spec&&spec.kind!=='vehicle';
}

function strokeFill(ctx,draw,fill,edge='#14181c',width=1.35){
 ctx.beginPath();draw();
 ctx.fillStyle=fill;ctx.fill();
 ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();
}

function grip(ctx,furniture,{long=false}={}){
 strokeFill(ctx,()=>{
  ctx.moveTo(-1.4,2.6);
  ctx.lineTo(4.8,2.8);
  ctx.lineTo(3.4,long?13.2:12.2);
  ctx.lineTo(-2.4,long?12.4:11.4);
  ctx.closePath();
 },furniture);
 ctx.strokeStyle='#0d1114';ctx.lineWidth=1.15;
 ctx.beginPath();ctx.arc(2.2,5.4,3.05,.15,Math.PI-.2);ctx.stroke();
 ctx.fillStyle='#1a1f22';ctx.fillRect(1.5,4.2,1.1,2.4);
}

function sights(ctx,long,optic){
 ctx.fillStyle='#1b2228';
 ctx.fillRect(long*.16,-8.2,1.3,2.1);
 ctx.fillRect(long*.46,-7.5,1.1,1.6);
 ctx.fillStyle='#d7dee2';ctx.fillRect(long*.16,-8.4,1.3,.5);
 if(optic){
  strokeFill(ctx,()=>{ctx.rect(7.4,-6.4-optic,optic>8?17:11,optic)},'#1b2228');
  ctx.fillStyle='#7ec8d8';ctx.fillRect(9.2,-5.5-optic,optic>8?13:7,1.8);
  ctx.fillStyle='#d7f4fb';ctx.fillRect(10.4,-5.2-optic,3,.6);
 }
}

function drawRifle(ctx,p,light,base,deep,wood){
 const furniture=p.wood?wood:deep;
 if(p.bullpup){
  strokeFill(ctx,()=>{
   ctx.moveTo(-16,-3.2);ctx.lineTo(-8,-6.4);ctx.lineTo(8,-6.6);ctx.lineTo(14,-4.2);
   ctx.lineTo(14,3.4);ctx.lineTo(-4,4.2);ctx.lineTo(-16,3.2);ctx.closePath();
  },base);
  ctx.fillStyle=light;ctx.fillRect(-14,-6.2,24,1.8);
  if(p.model==='famas'){
   strokeFill(ctx,()=>{ctx.moveTo(-2,-6.6);ctx.lineTo(10,-11.4);ctx.lineTo(16,-6.4);ctx.closePath()},deep);
  }else{
   strokeFill(ctx,()=>{ctx.rect(2,-11.2,14,4.6)},'#1b2228');
   ctx.fillStyle='#7ec8d8';ctx.fillRect(4,-10.2,10,1.6);
  }
  strokeFill(ctx,()=>{ctx.rect(12,-3.2,p.long*.42,4.2)},furniture);
  ctx.fillStyle=deep;ctx.fillRect(p.long*.52,-2.4,p.long*.34,3.2);
  strokeFill(ctx,()=>{ctx.rect(-6,3.4,6.2,p.mag)},'#2a3338');
  grip(ctx,furniture);
  sights(ctx,p.long,0);
  return;
 }
 strokeFill(ctx,()=>{
  ctx.moveTo(-p.stock,-2.2);
  ctx.lineTo(-6,-5.6);
  ctx.lineTo(-4.2,3.8);
  ctx.lineTo(-p.stock+1.2,6.4);
  ctx.lineTo(-p.stock-0.6,2.4);
  ctx.closePath();
 },furniture);
 ctx.fillStyle='#0e1214';ctx.fillRect(-p.stock-.6,-1.6,1.6,6.4);
 strokeFill(ctx,()=>{
  ctx.moveTo(-5.2,-6.4);ctx.lineTo(p.long*.34,-6.6);ctx.lineTo(p.long*.38,-3.2);
  ctx.lineTo(p.long*.36,3.8);ctx.lineTo(-4.6,4.1);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-4.2,-6.2,p.long*.34,2.1);
 ctx.fillStyle='#1a2228';ctx.fillRect(p.long*.16,-4.8,3.6,2.2);
 strokeFill(ctx,()=>{ctx.rect(p.long*.32,-3.6,p.long*.20,5.6)},furniture);
 if(p.wood){ctx.fillStyle=wood;ctx.fillRect(p.long*.34,-4.8,p.long*.16,1.5)}
 ctx.strokeStyle='#9aa3a8';ctx.lineWidth=.7;
 for(let i=0;i<4;i++)ctx.strokeRect(p.long*.33+i*2.2,-4.8,1.5,1.1);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.50,-2.4,p.long*.36,3.2);
 ctx.fillStyle=light;ctx.fillRect(p.long*.50,-2.4,p.long*.36,.8);
 if(p.model==='ak47'){
  strokeFill(ctx,()=>{
   ctx.moveTo(3.2,3.2);ctx.quadraticCurveTo(9.2,8.8,6.6,3.2+p.mag+2.2);
   ctx.lineTo(2.1,3.2+p.mag);ctx.quadraticCurveTo(4.8,7.4,1.3,3.4);ctx.closePath();
  },deep);
  ctx.fillStyle=wood;ctx.fillRect(p.long*.18,-7.6,8.4,1.5);
 }else if(p.magStyle==='stanag'){
  strokeFill(ctx,()=>{
   ctx.moveTo(3.4,3);ctx.lineTo(8.4,3.2);ctx.lineTo(7.5,3+p.mag);ctx.lineTo(2.5,3+p.mag-1.2);ctx.closePath();
  },'#2a3338');
 }else{
  strokeFill(ctx,()=>{ctx.rect(4,3,5,p.mag)},base);
 }
 if(p.model==='m4a4'||p.model==='m4a1s'){
  strokeFill(ctx,()=>{ctx.rect(6.5,-10.4,12,3.8)},'#1b2228');
  ctx.fillStyle='#c5ced3';ctx.fillRect(8,-9.6,8,.7);
 }
 grip(ctx,furniture);
 sights(ctx,p.long,p.model==='m4a4'||p.model==='m4a1s'?0:p.optic);
}

function drawPistol(ctx,p,light,base,deep,wood){
 const long=p.model==='deagle'?30:p.model==='usps'?27:24;
 strokeFill(ctx,()=>{
  ctx.moveTo(-3.4,-5.6);ctx.lineTo(long*.62,-6.1);ctx.lineTo(long*.70,-3.4);
  ctx.lineTo(long*.68,1.6);ctx.lineTo(-2.2,2.2);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-2.4,-5.6,long*.52,1.7);
 ctx.fillStyle='#1a2228';ctx.fillRect(long*.28,-4.4,4.2,1.6);
 ctx.fillStyle=deep;ctx.fillRect(long*.62,-2.6,long*.22,3.1);
 if(p.suppressed){
  strokeFill(ctx,()=>{ctx.rect(long*.78,-3.4,9.2,5.2)},'#2a3136');
 }
 strokeFill(ctx,()=>{ctx.rect(0.8,2.4,4.4,p.mag)},'#2b3338');
 grip(ctx,p.model==='deagle'?deep:wood,{long:p.model==='deagle'});
 ctx.fillStyle='#1b2228';ctx.fillRect(long*.18,-7.4,1.2,1.8);ctx.fillRect(long*.52,-6.8,1.1,1.4);
 p.muzzleX=long*.86+(p.suppressed?9:2.6);
 p.long=long;
}

function drawSmg(ctx,p,light,base,deep,wood){
 if(p.model==='p90'){
  strokeFill(ctx,()=>{
   ctx.moveTo(-12,-2.4);ctx.lineTo(-4,-7.2);ctx.lineTo(16,-7.4);ctx.lineTo(22,-3.2);
   ctx.lineTo(20,3.6);ctx.lineTo(-8,4.2);ctx.closePath();
  },base);
  strokeFill(ctx,()=>{ctx.rect(-2,-11.2,18,3.6)},'#2c3438');
  ctx.fillStyle=light;ctx.fillRect(0,-10.6,14,.8);
  grip(ctx,deep);
  ctx.fillStyle=deep;ctx.fillRect(20,-2.4,p.long*.28,3.2);
  return;
 }
 strokeFill(ctx,()=>{
  ctx.moveTo(-p.stock,-1.8);ctx.lineTo(-4,-4.8);ctx.lineTo(-3.2,3.2);ctx.lineTo(-p.stock+1,4.6);ctx.closePath();
 },deep);
 strokeFill(ctx,()=>{
  ctx.moveTo(-4.4,-5.4);ctx.lineTo(p.long*.40,-5.6);ctx.lineTo(p.long*.44,2.8);ctx.lineTo(-3.8,3.2);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-3.4,-5.2,p.long*.34,1.6);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.42,-2.3,p.long*.40,3.1);
 if(p.suppressed)strokeFill(ctx,()=>{ctx.rect(p.long*.78,-3.5,9,5.2)},'#2a3136');
 if(p.model==='mac10'||p.model==='vector'){
  strokeFill(ctx,()=>{ctx.rect(2.4,3.1,3.8,p.mag+2.4)},'#2a3338');
 }else{
  strokeFill(ctx,()=>{ctx.rect(4.4,3.1,3.6,p.mag+1)},'#2a3338');
 }
 grip(ctx,wood);
 sights(ctx,p.long,0);
}

function drawShotgun(ctx,p,light,base,deep,wood){
 const furniture=p.wood?wood:'#6a4a32';
 strokeFill(ctx,()=>{
  ctx.moveTo(-p.stock,-2.6);ctx.lineTo(-5,-5.4);ctx.lineTo(-3.6,4.2);ctx.lineTo(-p.stock+1,6.6);ctx.closePath();
 },furniture);
 strokeFill(ctx,()=>{
  ctx.moveTo(-4.6,-5.2);ctx.lineTo(p.long*.36,-5.4);ctx.lineTo(p.long*.38,3.4);ctx.lineTo(-4.2,3.6);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-3.6,-5.0,p.long*.30,1.6);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.36,-2.8,p.long*.50,2.6);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.34,1.4,p.long*.30,2.3);
 if(p.model==='sawedoff'){
  ctx.fillStyle=deep;ctx.fillRect(p.long*.36,-5.4,p.long*.28,2.2);
 }
 if(p.model==='xm1014'||p.model==='spas12'){
  strokeFill(ctx,()=>{ctx.rect(p.long*.28,-1.2,8.4,5.2)},'#2a3338');
 }
 grip(ctx,furniture);
 sights(ctx,p.long,0);
}

function drawSniper(ctx,p,light,base,deep,wood){
 const furniture=p.wood?wood:deep;
 strokeFill(ctx,()=>{
  ctx.moveTo(-p.stock,-2.8);ctx.lineTo(-7,-6.2);ctx.lineTo(-5.2,4.4);ctx.lineTo(-p.stock+1.4,7.2);ctx.closePath();
 },furniture);
 strokeFill(ctx,()=>{
  ctx.moveTo(-6,-6.6);ctx.lineTo(p.long*.30,-6.8);ctx.lineTo(p.long*.32,3.6);ctx.lineTo(-5.4,3.8);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-5,-6.4,p.long*.28,1.8);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.30,-2.2,p.long*.58,2.8);
 ctx.fillStyle=light;ctx.fillRect(p.long*.30,-2.2,p.long*.58,.7);
 strokeFill(ctx,()=>{ctx.rect(4.2,3.1,5.4,p.mag)},base);
 grip(ctx,furniture,{long:true});
 strokeFill(ctx,()=>{ctx.rect(6.2,-16.6,18,6.2)},'#1b2228');
 ctx.fillStyle='#7ec8d8';ctx.fillRect(8.4,-15.4,13.4,2.2);
 ctx.fillStyle='#d7f4fb';ctx.fillRect(10,-14.8,3.2,.7);
 ctx.fillStyle='#1b2228';ctx.fillRect(p.long*.78,-4.4,2.2,2.2);
}

function drawLmg(ctx,p,light,base,deep,wood){
 strokeFill(ctx,()=>{
  ctx.moveTo(-p.stock,-2.4);ctx.lineTo(-6,-5.8);ctx.lineTo(-4.4,4.2);ctx.lineTo(-p.stock+1.2,6.6);ctx.closePath();
 },deep);
 strokeFill(ctx,()=>{
  ctx.moveTo(-5.4,-7.2);ctx.lineTo(p.long*.36,-7.4);ctx.lineTo(p.long*.40,4.4);ctx.lineTo(-4.8,4.6);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-4.4,-7.0,p.long*.34,2.2);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.38,-2.6,p.long*.50,3.6);
 if(p.magStyle==='banana'){
  strokeFill(ctx,()=>{
   ctx.moveTo(3.4,3.4);ctx.quadraticCurveTo(9.4,9.2,6.6,16.4);
   ctx.lineTo(2.2,15.2);ctx.quadraticCurveTo(5,8.2,1.4,3.6);ctx.closePath();
  },deep);
 }else{
  strokeFill(ctx,()=>{ctx.arc(8.4,9.2,7.1,0,Math.PI*2)},base);
  ctx.strokeStyle=light;ctx.beginPath();ctx.arc(8.4,9.2,3.4,0,Math.PI*2);ctx.stroke();
 }
 grip(ctx,wood,{long:true});
 sights(ctx,p.long,p.optic);
 ctx.fillStyle='#1b2228';ctx.fillRect(p.long*.62,1.8,7.2,1.4);
}

function drawAirgun(ctx,p,light,base,deep,wood){
 strokeFill(ctx,()=>{
  ctx.moveTo(-p.stock,-2.2);ctx.lineTo(-5,-5.2);ctx.lineTo(-3.8,3.8);ctx.lineTo(-p.stock+1,5.8);ctx.closePath();
 },wood);
 strokeFill(ctx,()=>{ctx.rect(-4.4,-4.8,p.long*.42,8.2)},wood);
 ctx.fillStyle=light;ctx.fillRect(-3.4,-4.6,p.long*.34,1.4);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.36,-1.8,p.long*.50,2.4);
 grip(ctx,wood);
 sights(ctx,p.long,p.model==='marauder'?4:0);
}

function drawLauncher(ctx,p,light,base,deep){
 strokeFill(ctx,()=>{
  ctx.moveTo(-8,-3.4);ctx.lineTo(p.long*.22,-6.2);ctx.lineTo(p.long*.86,-5.4);
  ctx.lineTo(p.long*.90,4.8);ctx.lineTo(p.long*.22,5.4);ctx.lineTo(-8,3.6);ctx.closePath();
 },base);
 ctx.fillStyle=light;ctx.fillRect(-6,-5.6,p.long*.70,1.8);
 ctx.fillStyle=deep;ctx.fillRect(p.long*.18,-2.2,p.long*.62,3.4);
 if(p.model==='mgl'){
  strokeFill(ctx,()=>{ctx.arc(10,6.4,6.6,0,Math.PI*2)},deep);
 }
 grip(ctx,deep,{long:true});
}

function drawMelee(ctx,p,light,base,deep,wood){
 if(p.model==='katana'){
  strokeFill(ctx,()=>{
   ctx.moveTo(2.2,-1.4);ctx.lineTo(p.long*.92,-2.6);ctx.lineTo(p.long,-0.2);
   ctx.lineTo(p.long*.90,1.6);ctx.lineTo(2.4,1.5);ctx.closePath();
  },light);
  ctx.fillStyle='#eef4f6';ctx.fillRect(4,-1.8,p.long*.70,.6);
  strokeFill(ctx,()=>{ctx.rect(-1.2,-3.4,4.2,6.6)},wood);
  grip(ctx,'#3a2a22');
  p.muzzleX=p.long;
  return;
 }
 if(p.model==='crowbar'){
  strokeFill(ctx,()=>{
   ctx.moveTo(1.4,-1.6);ctx.lineTo(p.long*.78,-1.8);ctx.quadraticCurveTo(p.long*.96,-1.2,p.long*.92,3.4);
   ctx.lineTo(p.long*.78,2.2);ctx.lineTo(1.6,1.8);ctx.closePath();
  },'#8a3a32');
  grip(ctx,deep);
  p.muzzleX=p.long*.94;
  return;
 }
 if(p.model==='baton'){
  strokeFill(ctx,()=>{ctx.rect(1.2,-1.5,p.long*.86,3.1)},'#2a3136');
  ctx.fillStyle=light;ctx.fillRect(2,-1.2,p.long*.70,.7);
  grip(ctx,deep);
  p.muzzleX=p.long*.90;
  return;
 }
 strokeFill(ctx,()=>{
  ctx.moveTo(2.4,-1.2);ctx.lineTo(p.long*.78,-2.8);ctx.lineTo(p.long*.96,-0.2);
  ctx.lineTo(p.long*.74,1.8);ctx.lineTo(2.6,1.4);ctx.closePath();
 },light);
 ctx.fillStyle='#e8eef0';ctx.fillRect(4,-1.6,p.long*.55,.5);
 grip(ctx,'#3a2a22');
 p.muzzleX=p.long*.96;
}

function drawThrowable(ctx,p,deep,wood){
 strokeFill(ctx,()=>{ctx.ellipse(4.2,1.2,6.4,7.2,0,0,Math.PI*2)},p.model==='molotov'?'#c9844a':deep);
 ctx.fillStyle=wood;ctx.fillRect(2.2,-8.4,3.2,3.4);
 grip(ctx,deep);
 p.muzzleX=10;
}

function drawMuzzleDevice(ctx,p){
 if(p.kind==='melee'||p.kind==='throwable')return;
 const tip=p.muzzleX;
 if(p.suppressed){
  strokeFill(ctx,()=>{ctx.rect(tip-10,-3.6,10,5.4)},'#2a3136');
  ctx.fillStyle='#8b969c';ctx.fillRect(tip-8.4,-2.8,8,.7);
 }else{
  strokeFill(ctx,()=>{ctx.rect(tip-4.4,-3.6,4.4,5.4)},'#11161a');
  ctx.fillStyle='#c5ced3';ctx.fillRect(tip-3.2,-3.0,1.1,1);
 }
}

export function applyHeldWeaponTransform(ctx,{angle=null,face=1}={}){
 const side=face<0?-1:1;
 ctx.translate(side*WEAPON_HAND.x,WEAPON_HAND.y);
 if(angle==null||!Number.isFinite(angle)){
  ctx.scale(side,1);
  return {side,angle:side<0?Math.PI:0};
 }
 ctx.rotate(angle);
 if(Math.cos(angle)<0)ctx.scale(1,-1);
 return {side,angle};
}

export function heldWeaponWorldMuzzle(pos,item,angle,face=1,age=1000){
 const [mx,my]=catalogMuzzle(item,age);
 const side=face<0?-1:1;
 let x=mx,y=my,aim=angle;
 if(angle==null||!Number.isFinite(angle)){
  x*=side;aim=side<0?Math.PI:0;
 }else if(Math.cos(angle)<0){
  y=-y;
 }
 const c=Math.cos(aim),s=Math.sin(aim);
 return {
  x:pos.x+side*WEAPON_HAND.x+x*c-y*s,
  y:pos.y+WEAPON_HAND.y+x*s+y*c,
  angle:aim
 };
}

export function drawCatalogWeapon(ctx,item,{age=1000,preview=false}={}){
 const p=profile(item);
 const [light,base,deep,wood]=palettes[p.cls]||palettes.pistol;
 const recoil=preview?0:Math.max(0,1-age/160);
 const scale=heldWeaponScale(item,{preview});
 ctx.save();
 ctx.translate(-3.2*recoil*scale,0);
 ctx.rotate(-.12*recoil*(p.cls==='airgun'?.35:1));
 ctx.scale(scale,scale);
 ctx.lineJoin='round';ctx.lineCap='round';

 if(p.kind==='melee'||p.cls==='melee')drawMelee(ctx,p,light,base,deep,wood);
 else if(p.kind==='throwable'||p.cls==='throwable'||p.cls==='explosive'||p.cls==='smoke'||p.cls==='flashbang'||p.cls==='incendiary')drawThrowable(ctx,p,deep,wood);
 else if(p.cls==='pistol')drawPistol(ctx,p,light,base,deep,wood);
 else if(p.cls==='smg')drawSmg(ctx,p,light,base,deep,wood);
 else if(p.cls==='shotgun')drawShotgun(ctx,p,light,base,deep,wood);
 else if(p.cls==='sniper')drawSniper(ctx,p,light,base,deep,wood);
 else if(p.cls==='lmg')drawLmg(ctx,p,light,base,deep,wood);
 else if(p.cls==='airgun')drawAirgun(ctx,p,light,base,deep,wood);
 else if(p.cls==='launcher'||p.cls==='tank')drawLauncher(ctx,p,light,base,deep);
 else drawRifle(ctx,p,light,base,deep,wood);

 drawMuzzleDevice(ctx,p);
 ctx.strokeStyle='#fff6d2aa';ctx.lineWidth=.75;
 ctx.beginPath();ctx.moveTo(-1,-4.4);ctx.lineTo(Math.max(8,p.long*.42),-4.4);ctx.stroke();
 ctx.restore();
 return {muzzle:[p.muzzleX*scale,-1*scale],profile:p,scale};
}

export function catalogMuzzle(item,age=1000){
 const p=profile(item);
 if(p.cls==='pistol'){
  const long=p.model==='deagle'?30:p.model==='usps'?27:24;
  p.muzzleX=long*.86+(p.suppressed?9:2.6);
 }else if(p.kind==='melee'||p.cls==='melee'){
  p.muzzleX=p.model==='katana'?p.long:p.model==='crowbar'?p.long*.94:p.model==='baton'?p.long*.90:p.long*.96;
 }else if(p.kind==='throwable'){
  p.muzzleX=10;
 }
 const recoil=Math.max(0,1-age/160);
 const scale=heldWeaponScale(item,{preview:false});
 return [scale*(p.muzzleX-3.2*recoil),-1*scale];
}

export function catalogVolume(item){
 const p=profile(item);
 const scale=heldWeaponScale(item,{preview:false});
 const [light,base,deep]=palettes[p.cls]||palettes.pistol;
 const faces=[];
 const box=(x,y,z,w,h,d,color)=>{
  const x2=x+w,y2=y+h,z2=z+d;
  faces.push(
   {points:[[x,y,z],[x2,y,z],[x2,y2,z],[x,y2,z]],color},
   {points:[[x,y,z2],[x2,y,z2],[x2,y2,z2],[x,y2,z2]],color:light},
   {points:[[x,y,z],[x,y,z2],[x,y2,z2],[x,y2,z]],color:deep},
   {points:[[x2,y,z],[x2,y,z2],[x2,y2,z2],[x2,y2,z]],color:base}
  );
 };
 if(p.kind==='melee'){
  box(-1*scale, -1.4*scale,-1.2*scale,p.long*.92*scale,2.6*scale,2.2*scale,light);
  box(-1.2*scale,2.4*scale,-1.4*scale,4.2*scale,9*scale,2.8*scale,deep);
 }else if(p.cls==='pistol'){
  box(-3*scale,-4.2*scale,-1.8*scale,p.long*.72*scale,6.4*scale,3.4*scale,base);
  box(-1*scale,2.6*scale,-1.4*scale,4.4*scale,8.4*scale,2.8*scale,deep);
 }else{
  box(-4*scale,-4.4*scale,-2*scale,p.long*.42*scale,8.4*scale,4*scale,base);
  box(p.long*.36*scale,-2.2*scale,-1.4*scale,p.long*.52*scale,3.4*scale,2.8*scale,deep);
  box(-1*scale,3*scale,-1.6*scale,6*scale,10*scale,3.2*scale,deep);
  if(p.stock)box(-p.stock*scale,-3.2*scale,-1.8*scale,(p.stock-2)*scale,8.2*scale,3.6*scale,deep);
  if(p.optic)box(6*scale,(-6.2-p.optic)*scale,-1.4*scale,(p.cls==='sniper'?16:11)*scale,p.optic*scale,2.6*scale,'#1b2228');
 }
 return {faces,nose:[p.muzzleX*scale,-1*scale,0],profile:p,scale};
}

export function weaponSilhouetteKey(item){
 const p=profile(item);
 return [p.cls,p.model,p.magStyle,p.bullpup?'bullpup':'std',p.suppressed?'sup':'open',Math.round(p.muzzleX)].join(':');
}
