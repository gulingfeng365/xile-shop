// Distinct 2D/2.5D weapon silhouettes. Origin is the firing hand; +x follows aim.
import {models} from './city2d-armory.js';
import {weaponSpec} from './city2d-weapon-catalog.js';

const finishes=[
 null,
 ['#a2e3d1','#438d80','#2b4f52'],
 ['#f6afc6','#a35278','#572f58'],
 ['#ffe49e','#bb8e4c','#624c42']
];

const palettes={
 pistol:['#d7c39a','#6d6256','#2f2c2a'],
 smg:['#c5c0b4','#4d5558','#24282b'],
 rifle:['#c4a46a','#6a5340','#2d2924'],
 shotgun:['#d2b48a','#5a4636','#2a2420'],
 sniper:['#b7c0b0','#4c5a52','#232a28'],
 lmg:['#b9b3a4','#4a4f46','#232622'],
 launcher:['#c8b48a','#5b5344','#2b2924'],
 knife:['#e6e1d4','#8a9096','#2c3136'],
 baton:['#d8d2c4','#3d4448','#1f2326'],
 katana:['#f0ece2','#8d949a','#2a2420'],
 crowbar:['#d36a4a','#8a3d2c','#3a221c'],
 frag:['#8a9a62','#4d5a38','#2a3220'],
 smoke:['#c5c8c2','#6a706c','#333836'],
 flashbang:['#d9d3b0','#6d6a52','#333226'],
 incendiary:['#d9844a','#8a3e28','#3a2218']
};

function colors(item,spec){
 return finishes[item.finish]||palettes[spec.class]||palettes.pistol;
}

function rect(ctx,x,y,w,h,color){
 ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
}
function poly(ctx,points,color){
 ctx.fillStyle=color;ctx.beginPath();
 ctx.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
 ctx.closePath();ctx.fill();
}
function strokePoly(ctx,points,color,width=1.4){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
 ctx.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
 ctx.closePath();ctx.stroke();
}

const layouts={
 comet:{kind:'pistol',len:28,wood:false},
 flare:{kind:'pistol',len:32,wood:false,heavy:true},
 shuttle:{kind:'smg',len:38,wood:false},
 osprey:{kind:'rifle',len:46,wood:false},
 owl:{kind:'sniper',len:50,wood:false,optic:true},
 meteor:{kind:'shotgun',len:42,wood:true},
 rivet:{kind:'pistol',len:24,wood:false,crude:true},
 elm:{kind:'rifle',len:44,wood:true,crude:true},
 copper:{kind:'pistol',len:30,wood:false,crude:true},
 ferry:{kind:'shotgun',len:46,wood:true,crude:true},
 'pistol-9mm':{kind:'pistol',len:30,wood:false},
 'desert-eagle':{kind:'pistol',len:34,wood:false,heavy:true},
 mp5:{kind:'smg',len:40,wood:false,stock:true},
 vector:{kind:'smg',len:36,wood:false,suppressed:true,stock:true},
 ak47:{kind:'rifle',len:48,wood:true,curveMag:true},
 m4a1:{kind:'rifle',len:47,wood:false,rail:true},
 scar:{kind:'rifle',len:49,wood:false,heavy:true,rail:true},
 m870:{kind:'shotgun',len:46,wood:true,pump:true},
 spas12:{kind:'shotgun',len:45,wood:false,fold:true},
 awm:{kind:'sniper',len:54,wood:false,optic:true,bolt:true},
 svd:{kind:'sniper',len:52,wood:true,optic:true},
 m249:{kind:'lmg',len:52,wood:false,drum:true},
 mgl:{kind:'launcher',len:44,wood:false,drum:true},
 rpg7:{kind:'launcher',len:56,wood:true,tube:true},
 frag:{kind:'nade',len:16},
 smoke:{kind:'nade',len:16,can:true},
 flashbang:{kind:'nade',len:15,can:true},
 molotov:{kind:'bottle',len:18},
 knife:{kind:'blade',len:26},
 baton:{kind:'stick',len:30},
 katana:{kind:'sword',len:48},
 crowbar:{kind:'bar',len:34}
};

export function weaponLayout(model){
 return layouts[model]||layouts.comet;
}

export function weaponNose(item){
 const layout=weaponLayout(item?.model);
 if(layout.kind==='nade'||layout.kind==='bottle')return [layout.len*.4,-6];
 if(layout.kind==='blade'||layout.kind==='sword'||layout.kind==='stick'||layout.kind==='bar')return [layout.len,-2];
 const extra=(item?.trim?3:0)+(layout.suppressed?8:0)+(layout.tube?4:0);
 return [layout.len+extra,-3.2];
}

function drawPistol(ctx,layout,tone,item){
 const [light,base,deep]=tone;
 poly(ctx,[-8,-6,layout.len-10,-7,layout.len-4,-4,layout.len-4,1,8,2,4,12,-4,13,-7,9,-5,2,-8,0],base);
 strokePoly(ctx,[-8,-6,layout.len-10,-7,layout.len-4,-4,layout.len-4,1,8,2,4,12,-4,13,-7,9,-5,2,-8,0],'#241f1c',1.6);
 rect(ctx,-6,-8,layout.len-12,3,light);
 rect(ctx,2,-5,layout.len-14,3.2,deep);
 poly(ctx,[-3,2,5,2,2,12,-4,12,-6,8],deep);
 rect(ctx,-1,3,4,7,base);
 rect(ctx,layout.len-8,-4.4,5,2.2,'#1b1918');
 if(layout.heavy)rect(ctx,layout.len-11,-6.2,8,1.4,light);
 rect(ctx,layout.len-5,-3.6,2.2,1.6,'#111');
 if(item.trim)rect(ctx,layout.len-2,-6,5,6,deep);
}

function drawSmg(ctx,layout,tone,item){
 const [light,base,deep]=tone;
 rect(ctx,-12,-5,layout.len-8,8,base);
 rect(ctx,-12,-7,18,3,light);
 poly(ctx,[-14,-4,-8,-8,-2,-5,-8,8,-14,6],deep);
 rect(ctx,4,3,5,11,deep);
 rect(ctx,5,4,3,9,base);
 if(layout.stock)poly(ctx,[-18,-3,-12,-5,-12,4,-18,5,-20,1],deep);
 const muzzle=layout.suppressed?layout.len+6:layout.len;
 rect(ctx,layout.len-14,-3.4,muzzle-layout.len+14,2.4,'#2a2d30');
 rect(ctx,muzzle-3,-4.2,4,4,'#1a1c1e');
 if(layout.suppressed)rect(ctx,layout.len-2,-5,10,6,'#3a3f42');
 rect(ctx,10,-8,8,2,light);
 if(item.trim)rect(ctx,muzzle,-6,4,6,deep);
}

function drawRifle(ctx,layout,tone,item){
 const [light,base,deep]=tone;
 poly(ctx,[-20,-2,-12,-6,8,-6,layout.len-10,-4,layout.len-10,1,10,2,6,5,-8,5,-12,10,-18,9,-16,2],base);
 strokePoly(ctx,[-20,-2,-12,-6,8,-6,layout.len-10,-4,layout.len-10,1,10,2,6,5,-8,5,-12,10,-18,9,-16,2],'#241f1c',1.5);
 rect(ctx,-10,-8,22,3,layout.wood?'#b7844e':light);
 rect(ctx,8,-4.2,layout.len-20,2.6,'#2c3033');
 rect(ctx,layout.len-12,-5,6,4,deep);
 rect(ctx,layout.len-7,-4.2,3,2.2,'#111');
 poly(ctx,[-2,2,6,2,4,12,-3,12,-5,8],deep);
 if(layout.curveMag)poly(ctx,[6,3,13,3,15,14,8,15,5,8], '#3a332c');
 else rect(ctx,6,3,7,12,'#3a332c');
 if(layout.rail){rect(ctx,4,-9.4,16,1.6,'#4a5156');rect(ctx,8,-11,7,2,light)}
 if(layout.wood){rect(ctx,-18,-1,8,5,'#a56a3c');rect(ctx,layout.len-22,-3.4,10,3,'#a56a3c')}
 if(item.trim)rect(ctx,layout.len-4,-6,5,6,deep);
}

function drawShotgun(ctx,layout,tone,item){
 const [light,base,deep]=tone;
 poly(ctx,[-18,-2,-10,-6,10,-5,layout.len-6,-3,layout.len-6,2,8,3,-6,4,-12,10,-18,8],base);
 rect(ctx,6,-3.6,layout.len-14,3.2,'#2d3134');
 rect(ctx,layout.len-8,-4.4,5,4.4,deep);
 if(layout.pump||layout.wood)rect(ctx,8,1,12,4,layout.wood?'#a56a3c':deep);
 if(layout.fold)poly(ctx,[-20,-1,-14,-4,-14,4,-20,5],deep);
 poly(ctx,[-4,2,5,2,2,11,-5,11],deep);
 rect(ctx,-16,-1,7,4,layout.wood?'#9a6238':light);
 if(item.trim)rect(ctx,layout.len-3,-6,5,6,deep);
}

function drawSniper(ctx,layout,tone,item){
 drawRifle(ctx,{...layout,wood:layout.wood,rail:true},tone,item);
 const [light,,deep]=tone;
 rect(ctx,6,-14,16,4,deep);
 rect(ctx,8,-13,12,2,light);
 ctx.fillStyle='#9fd7ea';ctx.beginPath();ctx.arc(20,-12,1.6,0,Math.PI*2);ctx.fill();
 if(layout.bolt)rect(ctx,2,-6,3,6,'#cfc6b4');
}

function drawLmg(ctx,layout,tone,item){
 const [light,base,deep]=tone;
 rect(ctx,-16,-6,layout.len-6,10,base);
 rect(ctx,-8,-8,24,3,light);
 rect(ctx,10,-3.4,layout.len-18,3,'#2b2f32');
 rect(ctx,layout.len-10,-5,7,6,deep);
 poly(ctx,[-4,4,6,4,4,13,-5,13],deep);
 ctx.fillStyle='#3d3830';ctx.beginPath();ctx.arc(10,8,7,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=light;ctx.lineWidth=1.2;ctx.stroke();
 poly(ctx,[-20,-3,-14,-6,-14,5,-20,6],deep);
 if(item.trim)rect(ctx,layout.len-3,-6,5,6,deep);
}

function drawLauncher(ctx,layout,tone,item){
 const [light,base,deep]=tone;
 if(layout.tube){
  rect(ctx,-8,-4,layout.len-4,7,base);
  rect(ctx,-4,-6,10,3,light);
  poly(ctx,[layout.len-8,-7,layout.len+4,-3,layout.len+4,3,layout.len-8,6],deep);
  poly(ctx,[-2,3,6,3,3,12,-4,12],deep);
  rect(ctx,10,-8,8,3,'#6a3a2c');
 }else{
  drawSmg(ctx,{...layout,stock:true},tone,item);
  ctx.fillStyle=deep;ctx.beginPath();ctx.arc(12,8,8,0,Math.PI*2);ctx.fill();
 }
}

function drawMelee(ctx,layout,tone){
 const [light,base,deep]=tone;
 if(layout.kind==='blade'){
  poly(ctx,[2,-2,layout.len,-1,layout.len,1,4,2,-2,4,-6,2,-4,-3],light);
  rect(ctx,-8,-3,8,6,deep);
 }else if(layout.kind==='sword'){
  poly(ctx,[4,-2,layout.len,-1.2,layout.len+2,0,layout.len,1.2,4,2],light);
  rect(ctx,-2,-5,6,10,deep);
  rect(ctx,-10,-2,8,4,'#6a3a28');
 }else if(layout.kind==='bar'){
  ctx.strokeStyle=base;ctx.lineWidth=3.2;ctx.beginPath();
  ctx.moveTo(-8,4);ctx.lineTo(layout.len-8,-2);ctx.lineTo(layout.len,-6);ctx.stroke();
  ctx.strokeStyle=light;ctx.lineWidth=1.2;ctx.stroke();
 }else{
  rect(ctx,-8,-2,layout.len,4,base);
  rect(ctx,-10,-3,6,6,deep);
  rect(ctx,layout.len-6,-3,8,6,light);
 }
}

function drawThrowable(ctx,layout,tone){
 const [light,base,deep]=tone;
 if(layout.kind==='bottle'){
  poly(ctx,[-3,-8,3,-8,4,6,-4,6],base);
  rect(ctx,-2,-12,4,5,deep);
  rect(ctx,-1,-14,2,3,'#d9c48a');
  return;
 }
 ctx.fillStyle=base;ctx.beginPath();
 if(layout.can)ctx.roundRect(-5,-10,10,16,3);
 else ctx.ellipse(0,-2,6,8,0,0,Math.PI*2);
 ctx.fill();
 ctx.fillStyle=light;ctx.fillRect(-3,-12,6,3);
 ctx.fillStyle=deep;ctx.fillRect(-1,-14,2,3);
}

export function drawDetailedWeapon(ctx,item,{age=1000,preview=false}={}){
 const spec=weaponSpec(models,item?.model)||{class:'pistol'};
 const layout=weaponLayout(item?.model);
 const tone=colors(item||{},spec);
 const recoil=preview?0:Math.max(0,1-age/160);
 ctx.save();
 ctx.translate(-3*recoil,0);
 ctx.rotate(-.115*recoil);
 if(!preview)ctx.scale(.63,.63);
 ctx.lineJoin='round';ctx.lineCap='round';
 if(layout.kind==='pistol')drawPistol(ctx,layout,tone,item||{});
 else if(layout.kind==='smg')drawSmg(ctx,layout,tone,item||{});
 else if(layout.kind==='rifle')drawRifle(ctx,layout,tone,item||{});
 else if(layout.kind==='shotgun')drawShotgun(ctx,layout,tone,item||{});
 else if(layout.kind==='sniper')drawSniper(ctx,layout,tone,item||{});
 else if(layout.kind==='lmg')drawLmg(ctx,layout,tone,item||{});
 else if(layout.kind==='launcher')drawLauncher(ctx,layout,tone,item||{});
 else if(['blade','sword','stick','bar'].includes(layout.kind))drawMelee(ctx,layout,tone);
 else drawThrowable(ctx,layout,tone);
 ctx.restore();
}

export function detailedMuzzle(item,age){
 const [x,y]=weaponNose(item);
 const recoil=Math.max(0,1-age/160);
 const angle=-.115*recoil;
 return [.63*(x*Math.cos(angle)-y*Math.sin(angle))-3*recoil,
  .63*(x*Math.sin(angle)+y*Math.cos(angle))];
}

export function detailedVolume(item){
 const layout=weaponLayout(item?.model);
 const spec=weaponSpec(models,item?.model)||{};
 const [light,base,deep]=colors(item||{},spec);
 const stamp=[...String(item?.model||'')].reduce((n,ch)=>n+ch.charCodeAt(0),0)%7;
 const len=layout.len+stamp*.15,faces=[];
 const box=(x0,y0,x1,y1,z,color)=>{
  faces.push({points:[[x0,y0,-z],[x1,y0,-z],[x1,y1,-z],[x0,y1,-z]],color});
  faces.push({points:[[x0,y0,z],[x0,y1,z],[x1,y1,z],[x1,y0,z]],color});
  faces.push({points:[[x0,y0,-z],[x0,y0,z],[x1,y0,z],[x1,y0,-z]],color:light});
  faces.push({points:[[x0,y1,-z],[x1,y1,-z],[x1,y1,z],[x0,y1,z]],color:deep});
 };
 box(-8,-6,len-6,3,3.4,base);
 box(-4,2,6,12,3.8,deep);
 box(len-10,-4,len+ (item?.trim?4:0),1,2.4,light);
 if(layout.optic)box(6,-14,22,-9,2.2,deep);
 if(layout.drum)box(4,4,16,14,4.2,'#3d3830');
 const nose=weaponNose(item);
 return {faces,nose:[nose[0],nose[1],0]};
}
