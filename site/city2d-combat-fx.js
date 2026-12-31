// Bloodless combat presentation: muzzle flash, smoke, bouncing casings,
// tracers, impact sparks and reversible ground and facade effects.
import {spentCases,bursts} from './city2d-rebuild-impact-art.js';
export const CASING_POOL_CAP=48;
export const EXPLOSION_POOL_CAP=8;
export const SMOKE_POOL_CAP=36;
export const MUZZLE_FLASH_MS=200;
export const TRACER_MS=230;

const flashScale={
 pistol:{core:18,petal:34,glow:52,smoke:10},
 smg:{core:20,petal:38,glow:58,smoke:11},
 rifle:{core:24,petal:46,glow:70,smoke:13},
 shotgun:{core:18,petal:36,glow:54,smoke:12},
 lmg:{core:16,petal:34,glow:50,smoke:11},
 sniper:{core:15,petal:32,glow:48,smoke:10},
 launcher:{core:20,petal:40,glow:62,smoke:16},
 tank:{core:22,petal:46,glow:70,smoke:18},
 airgun:{core:3,petal:6,glow:10,smoke:2},
 none:{core:0,petal:0,glow:0,smoke:0}
};

export function muzzleFlashSpec(weaponClass,{suppressed=false}={}){
 const base=flashScale[weaponClass]||flashScale.rifle;
 const scale=suppressed?.28:weaponClass==='airgun'?.22:1;
 return {
  core:base.core*scale,petal:base.petal*scale,glow:base.glow*scale,smoke:base.smoke*(suppressed?.4:1),
  suppressed,weaponClass
 };
}

export function drawLayeredMuzzleFlash(ctx,age,spec,{reduced=false}={}){
 if(!spec||spec.core<=0||age<0||age>MUZZLE_FLASH_MS)return false;
 const fade=(age<90?1:1-(age-90)/Math.max(1,MUZZLE_FLASH_MS-90))*(reduced?.28:1);
 ctx.save();
 ctx.globalAlpha=Math.max(0,fade);
 const glow=ctx.createRadialGradient(0,0,0,0,0,spec.glow);
 glow.addColorStop(0,'#fffef2');
 glow.addColorStop(.28,'#ffe27acc');
 glow.addColorStop(.62,'#ff9a3288');
 glow.addColorStop(1,'#ff7a1800');
 ctx.fillStyle=glow;
 ctx.beginPath();ctx.arc(0,0,spec.glow,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ff8a22';
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,reach=spec.petal*(i%2?0.72:1);
  ctx.beginPath();
  ctx.moveTo(Math.cos(a-0.18)*spec.core*.35,Math.sin(a-0.18)*spec.core*.35);
  ctx.lineTo(Math.cos(a)*reach,Math.sin(a)*reach);
  ctx.lineTo(Math.cos(a+0.18)*spec.core*.35,Math.sin(a+0.18)*spec.core*.35);
  ctx.closePath();ctx.fill();
 }
 ctx.fillStyle='#ffd15a';
 ctx.beginPath();
 ctx.moveTo(-spec.petal*.2,0);
 ctx.lineTo(spec.petal*1.15,0);
 ctx.lineTo(spec.core*.2,spec.core*.55);
 ctx.lineTo(spec.core*.2,-spec.core*.55);
 ctx.closePath();ctx.fill();
 ctx.fillStyle='#fff6c8';
 ctx.beginPath();ctx.ellipse(spec.core*.28,0,spec.core,spec.core*.48,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ffffff';
 ctx.beginPath();ctx.arc(0,0,spec.core*.46,0,Math.PI*2);ctx.fill();
 ctx.restore();
 return true;
}

export function createSmokePool(cap=SMOKE_POOL_CAP){
 const items=[];
 return {
  cap,items,
  spawn(shot){
   const dir=Math.atan2(shot.dy||0,shot.dx||1);
   const puffs=Math.max(2,Math.min(3,shot.puffs||3));
   for(let i=0;i<puffs;i++){
    if(items.length>=cap)items.shift();
    items.push({
     x:shot.x+Math.cos(dir)*(4+i*5),
     y:shot.y+Math.sin(dir)*(4+i*5)-i*2,
     age:0,life:640+i*80,
     vx:Math.cos(dir)*(10+i*3)+(Math.random()-.5)*8,
     vy:Math.sin(dir)*(6+i*2)-14-i*3,
     r:6+(shot.smoke||5)+i*1.6
    });
   }
  },
  step(dt){
   const t=Math.max(0,Math.min(.08,dt||0));
   for(const p of items){
    p.age+=t*1000;p.x+=p.vx*t;p.y+=p.vy*t;p.r+=10*t;p.vy-=6*t;
   }
   for(let i=items.length-1;i>=0;i--)if(items[i].age>=items[i].life)items.splice(i,1);
   return items;
  },
  draw(ctx){
   for(const p of items){
    const fade=1-p.age/p.life;
    ctx.save();ctx.globalAlpha=Math.max(0,fade*.72);ctx.fillStyle='#e4ddd0';
    ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*1.45,p.r*.95,-.2,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=Math.max(0,fade*.38);ctx.fillStyle='#f4efe4';
    ctx.beginPath();ctx.ellipse(p.x-1,p.y-2,p.r*.9,p.r*.55,-.2,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
 };
}

export function createCasingPool(cap=CASING_POOL_CAP){return spentCases(cap)}
export function createExplosionPool(cap=EXPLOSION_POOL_CAP){return bursts(cap)}

export function drawTracer(ctx,shot,age){
 if(!shot||age<0||age>TRACER_MS)return false;
 const pellets=Math.min(10,Math.max(1,shot.pellets||1));
 const life=shot.duration||78;
 const progress=Math.min(1,age/life);
 const from=Math.max(0,(age-(shot.heavy?44:38))/life);
 if(from>=1)return false;
 const fade=age<=life?1:Math.max(0,1-(age-life)/40);
 ctx.save();ctx.globalAlpha*=fade;ctx.lineCap='round';ctx.lineJoin='round';
 const r=Math.max(1,Math.hypot(shot.dx,shot.dy));
 const size=shot.airgun?.55:shot.heavy?1.85:1;
 for(let i=0;i<pellets;i++){
  const spread=(i-(pellets-1)/2)*2.28;
  const dx=shot.dx-shot.dy/r*spread,dy=shot.dy+shot.dx/r*spread;
  const u=shot.x+dx*progress,v=shot.y+dy*progress;
  ctx.beginPath();ctx.moveTo(shot.x+dx*from,shot.y+dy*from);ctx.lineTo(u,v);
  ctx.strokeStyle=shot.airgun?'#d7e7c864':'#ff9a2e88';ctx.lineWidth=size*4;ctx.stroke();
  ctx.strokeStyle=shot.airgun?'#f4ffe8':'#fff5c0';ctx.lineWidth=size*1.3;ctx.stroke();
  if(age<=life){
   ctx.fillStyle='#fffdf2';
   ctx.beginPath();ctx.arc(u,v,size*1.6,0,Math.PI*2);ctx.fill();
  }
 }
 ctx.restore();
 return true;
}

export function drawPredictedShotFx(ctx,shot,age){
 if(!shot||age<0)return false;
 const reduced=false;
 if(age<MUZZLE_FLASH_MS){
  ctx.save();
  const muzzleX=Number.isFinite(shot.muzzleX)?shot.muzzleX:shot.x+(shot.dx||0)*0.06;
  const muzzleY=Number.isFinite(shot.muzzleY)?shot.muzzleY:shot.y+(shot.dy||0)*0.06-18;
  ctx.translate(muzzleX,muzzleY);
  const dir=Math.atan2(shot.dy||0,shot.dx||1);
  ctx.rotate(dir);
  drawLayeredMuzzleFlash(ctx,age,muzzleFlashSpec(shot.weaponClass||'rifle'),{reduced});
  ctx.restore();
 }
  if(age<TRACER_MS&&Math.hypot(shot.dx||0,shot.dy||0)>3){
  const len=Math.hypot(shot.dx,shot.dy),boost=len<90?90/Math.max(1,len):1;
  const tracerX=Number.isFinite(shot.muzzleX)?shot.muzzleX:shot.x;
  const tracerY=Number.isFinite(shot.muzzleY)?shot.muzzleY:shot.y-18;
  drawTracer(ctx,{x:tracerX,y:tracerY,dx:shot.dx*boost,dy:shot.dy*boost,pellets:shot.pellets||1,airgun:!!shot.airgun},age);
  if(age<280){
   ctx.save();ctx.translate(shot.x+(shot.dx||0),shot.y+(shot.dy||0)-8);
   drawImpactSpark(ctx,age);
   ctx.restore();
  }
 }
 return true;
}

export function drawImpactSpark(ctx,age){
 if(age<0||age>260)return false;
 const fade=1-age/260;
 ctx.save();ctx.globalAlpha=Math.max(0,fade);
 ctx.fillStyle='#fff7d2';
 ctx.beginPath();ctx.arc(0,0,5+age/40,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#ffb347';ctx.lineWidth=2.2;
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4+age/80,reach=8+age/12;
  ctx.beginPath();ctx.moveTo(Math.cos(a)*3,Math.sin(a)*3);ctx.lineTo(Math.cos(a)*reach,Math.sin(a)*reach);ctx.stroke();
 }
 ctx.restore();
 return true;
}

export function drawBloodlessImpact(ctx,kind,age){
 const progress=Math.max(0,Math.min(1,age/520));
 const reach=6+progress*20;
 ctx.save();ctx.globalAlpha=1-progress;
 ctx.strokeStyle=kind==='protected'?'#8fd4ea':'#f0d48a';
 ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(0,0,reach,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle='#fff6d2';
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3+progress;
  ctx.save();ctx.translate(Math.cos(a)*reach,Math.sin(a)*reach*.7);ctx.rotate(a);
  ctx.fillRect(-2.4,-1.1,4.8,2.2);ctx.restore();
 }
 ctx.restore();
 return true;
}

export function drawCombatBars(ctx,state){
 if(!state)return;
 const health=Math.max(0,Math.min(100,state.health??100));
 const shield=Math.max(0,state.shield??0),shieldMax=Math.max(1,state.shieldMax??30);
 ctx.save();
 ctx.fillStyle='#102018ee';ctx.fillRect(-22,-52,44,14);
 ctx.fillStyle='#3aa0d8';ctx.fillRect(-20,-50,40*(shield/shieldMax),5);
 const hpColor=health>60?'#6fd36a':health>30?'#e0b14a':'#e05a4a';
 ctx.fillStyle=hpColor;ctx.fillRect(-20,-44,40*(health/100),5);
 ctx.restore();
}

export function drawFloatingCombatText(ctx,text,age){
 if(!text||age<0||age>1400)return;
 const rise=age/1400*22;
 ctx.save();
 ctx.globalAlpha=age<1100?1:1-(age-1100)/300;
 ctx.font='bold 12px "Noto Sans CJK SC",sans-serif';
 ctx.textAlign='center';
 ctx.lineWidth=3;ctx.strokeStyle='#1a1208cc';
 ctx.strokeText(text,0,-52-rise);
 ctx.fillStyle='#fff4c8';
 ctx.fillText(text,0,-52-rise);
 ctx.restore();
}

export function drawThrowArc(ctx,shot,age){
 if(!shot||age<0||age>700)return;
 const t=Math.min(1,age/520);
 const a=ctx.orbit||0,h=(15*(1-t)+Math.sin(t*Math.PI)*28)/(a&&!ctx.flatOrbit?.62:1);
 const x=shot.x+(shot.dx||0)*t-Math.sin(a)*h,y=shot.y+(shot.dy||0)*t-Math.cos(a)*h;
 ctx.save();
 ctx.fillStyle=shot.item?.model==='molotov'?'#d4652a':shot.item?.model==='smoke'?'#9aa39c':'#3f4a38';
 ctx.beginPath();ctx.arc(x,y,4.2,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#1b2118';ctx.lineWidth=1.2;ctx.stroke();
 ctx.restore();
}

export function drawMeleeArc(ctx,age){
 if(age<0||age>220)return;
 ctx.save();
 ctx.globalAlpha=1-age/220;
 ctx.strokeStyle='#fff1c2';ctx.lineWidth=3;
 ctx.beginPath();ctx.arc(10,-8,22,-.9,.7);ctx.stroke();
 ctx.restore();
}

export function hitLocationLabel(location){
 if(location==='head'||location==='头部')return '头部';
 if(location==='thigh'||location==='leg'||location==='legs'||location==='大腿')return '大腿';
 if(location==='arm'||location==='arms'||location==='hand'||location==='手臂')return '手臂';
 if(location==='躯干'||location==='头部'||location==='大腿'||location==='手臂')return location;
 return '躯干';
}

export function cameraShakeOffset(age,strength=1){
 if(!Number.isFinite(age)||age<0||age>280)return {x:0,y:0};
 const fall=1-age/280;
 return {x:Math.sin(age/18)*3.2*strength*fall,y:Math.cos(age/15)*2.4*strength*fall};
}

export function explosionKeepsBuildingsIntact(before,after){
 return JSON.stringify(before)===JSON.stringify(after);
}
