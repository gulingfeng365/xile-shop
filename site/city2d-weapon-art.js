// Clean CS2-style 2D/2.5D firearm silhouettes. Origin is the grip/hand.
import {catalogItem,legacyFirearmClass} from './city2d-gear-catalog.js';

const palettes={
 rifle:['#8d9aa0','#3d474c','#1d2428','#c4a574'],
 pistol:['#9aa3a8','#3a4248','#1b2126','#d7c08a'],
 shotgun:['#7d8680','#3a4038','#1c211c','#b08958'],
 smg:['#8b9490','#353c3a','#191e1d','#c2b48a'],
 sniper:['#7f8b78','#32382f','#171b16','#c9b27a'],
 airgun:['#b7a07a','#6a5640','#2d241c','#e6d3a4'],
 lmg:['#7d868c','#333a40','#171c20','#c4a574'],
 launcher:['#6f7a62','#2f382c','#161b14','#d0b070'],
 tank:['#6d7a58','#2c3424','#141810','#c4b070'],
 melee:['#c5cdd2','#5a646c','#23292e','#d8c08a']
};

function profile(item){
 const spec=catalogItem(item?.model)||{};
 const cls=spec.class||legacyFirearmClass[item?.model]||'pistol';
 const long={pistol:28,smg:40,rifle:54,shotgun:50,sniper:64,airgun:46,lmg:60,launcher:58,tank:72,melee:36}[cls]||32;
 const stock=cls==='pistol'||cls==='melee'?0:cls==='shotgun'?14:16;
 const mag=cls==='pistol'?8:cls==='shotgun'?6:cls==='lmg'?14:11;
 const optic=cls==='sniper'?8:cls==='rifle'||cls==='lmg'?4:0;
 const drum=cls==='lmg'||item?.model==='p90';
 return {cls,long,stock,mag,optic,drum,suppressed:!!spec.suppressed,name:spec.name||item?.model};
}

export function isCatalogWeapon(item){
 return !!catalogItem(item?.model);
}

export function drawCatalogWeapon(ctx,item,{age=1000,preview=false}={}){
 const p=profile(item);
 const [light,base,deep,wood]=palettes[p.cls]||palettes.pistol;
 const recoil=preview?0:Math.max(0,1-age/160);
 ctx.save();
 ctx.translate(-3.2*recoil,0);
 ctx.rotate(-.12*recoil*(p.cls==='airgun'?.35:1));
 ctx.lineJoin='round';ctx.lineCap='round';
 ctx.strokeStyle='#1a1e22';ctx.lineWidth=1.6;
 // stock
 if(p.stock){
  ctx.fillStyle=p.cls==='airgun'?wood:deep;
  ctx.beginPath();ctx.moveTo(-p.stock,-3);ctx.lineTo(-4,-5);ctx.lineTo(-3,4);ctx.lineTo(-p.stock+2,6);ctx.closePath();ctx.fill();ctx.stroke();
 }
 // receiver
 ctx.fillStyle=base;
 ctx.fillRect(-4,-6,p.long*.42,10);ctx.strokeRect(-4,-6,p.long*.42,10);
 ctx.fillStyle=light;ctx.fillRect(-3,-6,p.long*.4,3);
 // barrel
 ctx.fillStyle=deep;
 ctx.fillRect(p.long*.38,-3.2,p.long*.52,4.2);
 ctx.fillStyle=light;ctx.fillRect(p.long*.38,-3.2,p.long*.52,1.2);
 // muzzle / suppressor
 const muzzle=p.long*.9+(p.suppressed?7:2);
 ctx.fillStyle=p.suppressed?'#2a3136':'#11161a';
 ctx.fillRect(p.long*.88,-4,p.suppressed?9:4,6);
 // magazine / drum
 ctx.fillStyle=base;
 if(p.drum){ctx.beginPath();ctx.arc(8,8,7,0,Math.PI*2);ctx.fill();ctx.stroke()}
 else{ctx.fillRect(4,3,5,p.mag);ctx.strokeRect(4,3,5,p.mag)}
 // grip
 ctx.fillStyle=p.cls==='airgun'?wood:deep;
 ctx.beginPath();ctx.moveTo(-1,3);ctx.lineTo(6,3);ctx.lineTo(4,13);ctx.lineTo(-2,12);ctx.closePath();ctx.fill();ctx.stroke();
 // optic
 if(p.optic){
  ctx.fillStyle='#1b2228';ctx.fillRect(8,-6-p.optic,12,p.optic);
  ctx.fillStyle='#7ec8d8';ctx.fillRect(10,-5-p.optic,8,2);
 }
 // highlight
 ctx.strokeStyle='#fff6d288';ctx.lineWidth=.8;
 ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(p.long*.5,-4);ctx.stroke();
 ctx.restore();
 return {muzzle:[muzzle, -1],profile:p};
}

export function catalogMuzzle(item,age=1000){
 const p=profile(item);
 const recoil=Math.max(0,1-age/160);
 const x=p.long*.9+(p.suppressed?7:2);
 return [x-3.2*recoil,-1];
}

export function catalogVolume(item){
 const p=profile(item);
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
 box(-4,-4,-2,p.long*.45,8,4,base);
 box(p.long*.4,-2,-1.4,p.long*.5,3.2,2.8,deep);
 box(-1,3,-1.6,6,10,3.2,deep);
 if(p.stock)box(-p.stock,-3,-1.8,p.stock-2,8,3.6,deep);
 return {faces,nose:[p.long*.92,-1,0],profile:p};
}
