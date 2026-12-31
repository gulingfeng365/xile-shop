// Clean CS2-style 2D/2.5D firearm silhouettes. Origin is the grip/hand.
import {catalogItem,legacyFirearmClass} from './city2d-gear-catalog.js';

import {illustratedModels,drawIllustratedWeapon} from './city2d-rebuild-weapon-detail.js';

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
 const illustration=illustratedModels[item?.model];
 const long=illustration?.nose??lengths[cls]??30;
 const stock=cls==='pistol'||cls==='melee'||cls==='throwable'?0:cls==='shotgun'?14:cls==='smg'?10:cls==='sniper'?18:16;
 const mag=cls==='pistol'?7:cls==='shotgun'?5:cls==='lmg'?12:10;
 const optic=cls==='sniper'?10:cls==='rifle'||cls==='lmg'?3.6:0;
 const drum=magStyle(item?.model,cls)==='drum';
 const bullpup=item?.model==='famas'||item?.model==='aug';
 const muzzlePad=spec.suppressed?9:cls==='sniper'?6.4:cls==='pistol'?3.2:4.2;
 return {
  cls,kind,long,stock:illustration?.back??stock,mag,optic,drum,bullpup,illustration,
  magStyle:magStyle(item?.model,cls),
  suppressed:!!spec.suppressed,
  wood:cls==='airgun'||item?.model==='ak47'||item?.model==='svd'||item?.model==='redryder',
  name:spec.name||item?.model,
  model:item?.model,
  muzzleX:illustration?.nose??(kind==='throwable'?10:kind==='melee'?
    long*(item.model==='katana'?1:item.model==='crowbar'?.94:item.model==='baton'?.90:.96):long*.90+muzzlePad)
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
  return {x:pos.x+side*(WEAPON_HAND.x+mx),y:pos.y+WEAPON_HAND.y+my,angle:side<0?Math.PI:0};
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

function poseAt(p,item,age,preview){
 const recoil=preview?0:Math.max(0,1-Math.max(0,age)/160);
 const scale=heldWeaponScale(item,{preview});
 const dx=-3.2*recoil*scale;
 const angle=-.12*recoil*(p.cls==='airgun'?.35:1);
 const a=Math.cos(angle),b=Math.sin(angle);
 return {scale,dx,angle,muzzle:[dx+scale*(p.muzzleX*a+b),scale*(p.muzzleX*b-a)]};
}

export function drawCatalogWeapon(ctx,item,{age=1000,preview=false}={}){
 const p=profile(item);
 const [light,base,deep,wood]=palettes[p.cls]||palettes.pistol;
 const {scale,dx,angle,muzzle}=poseAt(p,item,age,preview);
 ctx.save();
 ctx.translate(dx,0);ctx.rotate(angle);ctx.scale(scale,scale);
 ctx.lineJoin='round';ctx.lineCap='round';
 if(p.illustration)drawIllustratedWeapon(ctx,p.illustration);
 else if(p.kind==='melee'||p.cls==='melee')drawMelee(ctx,p,light,base,deep,wood);
 else if(p.kind==='throwable')drawThrowable(ctx,p,deep,wood);
 else if(legacyFirearmClass[item?.model]){
  // Saved legacy sidearms retain their original owner renderer. This is
  // the gallery fallback for older commands without a catalog model.
  const substitute={rifle:'galil',smg:'mp9',shotgun:'nova',pistol:'p250'}[p.cls];
  const art=illustratedModels[substitute];
  if(art){ctx.scale(p.muzzleX/art.nose,1);drawIllustratedWeapon(ctx,art)}
 }
 ctx.restore();
 return {muzzle,profile:p,scale};
}

export function catalogMuzzle(item,age=1000){
 return poseAt(profile(item),item,age,false).muzzle;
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
