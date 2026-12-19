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
 melee:['#c5cdd2','#5a646c','#23292e','#d8c08a']
};

const heldScaleByClass={
 pistol:.60,smg:.62,airgun:.62,melee:.62,
 rifle:.64,shotgun:.64,sniper:.66,lmg:.66,
 launcher:.68,tank:.70
};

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
 const cls=spec.class||legacyFirearmClass[item?.model]||'pistol';
 const long={pistol:26,smg:38,rifle:52,shotgun:48,sniper:62,airgun:44,lmg:58,launcher:56,tank:68,melee:34}[cls]||30;
 const stock=cls==='pistol'||cls==='melee'?0:cls==='shotgun'?13:cls==='smg'?11:16;
 const mag=cls==='pistol'?7:cls==='shotgun'?5:cls==='lmg'?12:10;
 const optic=cls==='sniper'?9:cls==='rifle'||cls==='lmg'?3.5:0;
 const drum=magStyle(item?.model,cls)==='drum';
 return {
  cls,long,stock,mag,optic,drum,
  magStyle:magStyle(item?.model,cls),
  suppressed:!!spec.suppressed,
  wood:cls==='airgun'||item?.model==='ak47'||item?.model==='svd',
  name:spec.name||item?.model,
  model:item?.model
 };
}

export function heldWeaponScale(item,{preview=false}={}){
 if(preview)return .94;
 const spec=catalogItem(item?.model)||{};
 const cls=spec.class||legacyFirearmClass[item?.model]||'pistol';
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
 const furniture=p.wood?wood:deep;

 if(p.stock){
  strokeFill(ctx,()=>{
   ctx.moveTo(-p.stock,-2.4);
   ctx.lineTo(-5,-5.2);
   ctx.lineTo(-3.2,3.6);
   ctx.lineTo(-p.stock+1.4,6.2);
   ctx.lineTo(-p.stock-0.4,2.2);
   ctx.closePath();
  },furniture);
  ctx.fillStyle=light;ctx.fillRect(-p.stock+2,-1.4,p.stock-8,1.1);
  ctx.fillStyle='#0e1214';ctx.fillRect(-p.stock-.6,-1.6,1.6,6.4);
 }

 strokeFill(ctx,()=>{
  ctx.rect(-4.2,-6.2,p.long*.40,10.2);
 },base);
 ctx.fillStyle=light;ctx.fillRect(-3.2,-6.2,p.long*.38,2.4);
 ctx.fillStyle='#d7dee288';ctx.fillRect(-2.4,-5.6,p.long*.22,.7);
 ctx.fillStyle='#1a2228';ctx.fillRect(p.long*.18,-4.8,3.4,2.2);
 ctx.strokeStyle='#0b0e10';ctx.lineWidth=1;
 ctx.strokeRect(-4.2,-6.2,p.long*.40,10.2);

 strokeFill(ctx,()=>{
  ctx.rect(p.long*.30,-3.4,p.long*.18,5.4);
 },furniture);
 ctx.fillStyle=light;ctx.fillRect(p.long*.31,-3.2,p.long*.16,1);
 if(p.cls==='rifle'||p.cls==='lmg'||p.cls==='smg'){
  ctx.strokeStyle='#9aa3a8';ctx.lineWidth=.7;
  for(let i=0;i<4;i++)ctx.strokeRect(p.long*.31+i*2.1,-4.6,1.5,1.1);
 }

 ctx.fillStyle=deep;
 ctx.fillRect(p.long*.46,-2.5,p.long*.40,3.4);
 ctx.fillStyle=light;ctx.fillRect(p.long*.46,-2.5,p.long*.40,.9);
 ctx.strokeStyle='#14181c';ctx.lineWidth=1.1;
 ctx.strokeRect(p.long*.46,-2.5,p.long*.40,3.4);
 if(p.model==='ak47'||p.wood){
  ctx.fillStyle=wood;ctx.fillRect(p.long*.48,-3.6,p.long*.16,1.4);
 }

 const muzzle=p.long*.88+(p.suppressed?8:2.4);
 if(p.suppressed){
  strokeFill(ctx,()=>{ctx.rect(p.long*.84,-3.6,10,5.4)},'#2a3136');
  ctx.fillStyle='#8b969c';ctx.fillRect(p.long*.86,-2.8,8,.7);
 }else{
  strokeFill(ctx,()=>{ctx.rect(p.long*.84,-3.8,p.cls==='sniper'||p.cls==='rifle'?5.2:3.6,5.6)},'#11161a');
  ctx.fillStyle='#c5ced3';ctx.fillRect(p.long*.86,-3.2,1.1,1);
 }

 ctx.fillStyle=base;
 if(p.magStyle==='banana'){
  strokeFill(ctx,()=>{
   ctx.moveTo(3.2,3.2);ctx.quadraticCurveTo(8.8,8.4,6.4,3.2+p.mag+2);
   ctx.lineTo(2.2,3.2+p.mag);ctx.quadraticCurveTo(4.6,7.2,1.4,3.4);ctx.closePath();
  },deep);
 }else if(p.magStyle==='stanag'){
  strokeFill(ctx,()=>{
   ctx.moveTo(3.4,3);ctx.lineTo(8.2,3.2);ctx.lineTo(7.4,3+p.mag);ctx.lineTo(2.6,3+p.mag-1.2);ctx.closePath();
  },'#2a3338');
 }else if(p.magStyle==='top'){
  strokeFill(ctx,()=>{ctx.rect(6,-9.4,16,3.4)},'#2c3438');
 }else if(p.drum){
  strokeFill(ctx,()=>{ctx.arc(8.2,8.4,6.4,0,Math.PI*2)},base);
  ctx.strokeStyle=light;ctx.beginPath();ctx.arc(8.2,8.4,3.2,0,Math.PI*2);ctx.stroke();
 }else if(p.magStyle==='pistol'){
  strokeFill(ctx,()=>{ctx.rect(1.2,3.2,4.2,p.mag)},'#2b3338');
 }else if(p.magStyle==='tube'){
  ctx.fillStyle=deep;ctx.fillRect(p.long*.34,1.6,p.long*.28,2.2);
 }else if(p.magStyle==='stick'){
  strokeFill(ctx,()=>{ctx.rect(4.2,3.1,3.6,p.mag+1)},'#2a3338');
 }else{
  strokeFill(ctx,()=>{ctx.rect(4,3,5,p.mag)},base);
 }

 strokeFill(ctx,()=>{
  ctx.moveTo(-1.2,3.1);ctx.lineTo(5.6,3.1);ctx.lineTo(3.8,12.4);ctx.lineTo(-2.2,11.6);ctx.closePath();
 },furniture);
 ctx.strokeStyle='#0d1114';ctx.lineWidth=1.15;
 ctx.beginPath();ctx.arc(2.4,5.6,3.1,.15,Math.PI-.2);ctx.stroke();
 ctx.fillStyle='#1a1f22';ctx.fillRect(1.6,4.4,1.1,2.4);

 ctx.fillStyle='#1b2228';
 ctx.fillRect(p.long*.18,-8.1,1.3,2.1);
 ctx.fillRect(p.long*.42,-7.4,1.1,1.6);
 ctx.fillStyle='#d7dee2';ctx.fillRect(p.long*.18,-8.3,1.3,.5);
 if(p.optic){
  strokeFill(ctx,()=>{ctx.rect(7.2,-6.2-p.optic,p.cls==='sniper'?16:11,p.optic)},'#1b2228');
  ctx.fillStyle='#7ec8d8';ctx.fillRect(9,-5.4-p.optic,p.cls==='sniper'?12:7,1.8);
  ctx.fillStyle='#d7f4fb';ctx.fillRect(10.2,-5.1-p.optic,3,.6);
 }

 ctx.strokeStyle='#fff6d2aa';ctx.lineWidth=.75;
 ctx.beginPath();ctx.moveTo(-1,-4.4);ctx.lineTo(p.long*.48,-4.4);ctx.stroke();
 ctx.restore();
 return {muzzle:[muzzle*scale,-1*scale],profile:p,scale};
}

export function catalogMuzzle(item,age=1000){
 const p=profile(item);
 const recoil=Math.max(0,1-age/160);
 const scale=heldWeaponScale(item,{preview:false});
 const x=p.long*.88+(p.suppressed?8:2.4);
 return [scale*(x-3.2*recoil),-1*scale];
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
 box(-4*scale,-4*scale,-2*scale,p.long*.45*scale,8*scale,4*scale,base);
 box(p.long*.4*scale,-2*scale,-1.4*scale,p.long*.5*scale,3.2*scale,2.8*scale,deep);
 box(-1*scale,3*scale,-1.6*scale,6*scale,10*scale,3.2*scale,deep);
 if(p.stock)box(-p.stock*scale,-3*scale,-1.8*scale,(p.stock-2)*scale,8*scale,3.6*scale,deep);
 return {faces,nose:[p.long*.90*scale,-1*scale,0],profile:p,scale};
}
