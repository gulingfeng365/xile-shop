// Bloodless combat presentation: muzzle flash, smoke, bouncing casings,
// tracers, impact sparks and non-building-destroying explosions.
export const CASING_POOL_CAP=48;
export const EXPLOSION_POOL_CAP=8;
export const SMOKE_POOL_CAP=36;
export const MUZZLE_FLASH_MS=130;

const flashScale={
 pistol:{core:7,petal:13,glow:22,smoke:5},
 smg:{core:8,petal:15,glow:24,smoke:6},
 rifle:{core:9,petal:18,glow:28,smoke:7},
 shotgun:{core:12,petal:24,glow:36,smoke:10},
 lmg:{core:11,petal:22,glow:34,smoke:9},
 sniper:{core:10,petal:20,glow:30,smoke:8},
 launcher:{core:14,petal:28,glow:44,smoke:14},
 tank:{core:16,petal:32,glow:50,smoke:16},
 airgun:{core:2,petal:4,glow:7,smoke:1},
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
 const fade=(age<70?1:1-(age-70)/Math.max(1,MUZZLE_FLASH_MS-70))*(reduced?.28:1);
 ctx.save();
 ctx.globalAlpha=Math.max(0,fade);
 const glow=ctx.createRadialGradient(0,0,0,0,0,spec.glow);
 glow.addColorStop(0,'#fff6c8cc');
 glow.addColorStop(.45,'#ffb14a66');
 glow.addColorStop(1,'#ffb14a00');
 ctx.fillStyle=glow;
 ctx.beginPath();ctx.arc(0,0,spec.glow,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ff9a32';
 ctx.beginPath();
 ctx.moveTo(-spec.petal*.35,0);
 ctx.lineTo(0,-spec.petal*.55);
 ctx.lineTo(spec.petal,0);
 ctx.lineTo(0,spec.petal*.5);
 ctx.closePath();ctx.fill();
 ctx.fillStyle='#fff4c2';
 ctx.beginPath();ctx.ellipse(spec.core*.35,0,spec.core,spec.core*.42,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ffffff';
 ctx.beginPath();ctx.arc(0,0,spec.core*.38,0,Math.PI*2);ctx.fill();
 ctx.restore();
 return true;
}

export function createSmokePool(cap=SMOKE_POOL_CAP){
 const items=[];
 return {
  cap,items,
  spawn(shot){
   if(items.length>=cap)items.shift();
   const dir=Math.atan2(shot.dy||0,shot.dx||1);
   items.push({
    x:shot.x,y:shot.y,age:0,life:520,
    vx:Math.cos(dir)*8+(Math.random()-.5)*10,
    vy:Math.sin(dir)*8-10,
    r:4+(shot.smoke||5)
   });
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
    ctx.save();ctx.globalAlpha=Math.max(0,fade*.55);ctx.fillStyle='#d9d3c6';
    ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*1.3,p.r*.8,-.2,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
 };
}

export function createCasingPool(cap=CASING_POOL_CAP){
 const items=[];
 return {
  cap,
  items,
  spawn(shot){
   if(items.length>=cap)items.shift();
   const dir=Math.atan2(shot.dy||0,shot.dx||1);
   const side=shot.side??1;
   const seed=typeof shot.key==='string'?shot.key.length:3;
   items.push({
    x:shot.x,y:shot.y,z:14,
    vx:Math.cos(dir+Math.PI/2)*(52+(seed%7)*3)*side,
    vy:Math.sin(dir+Math.PI/2)*(52+(seed%5)*3)*side,
    vz:58+(seed%6)*3,
    spin:(seed%10)/10*Math.PI,vr:10+(seed%4),
    color:shot.color||'#d4a24a',age:0,ground:false,bounces:0,life:1800
   });
   return items[items.length-1];
  },
  step(dt){
   const t=Math.max(0,Math.min(.08,dt||0));
   for(const c of items){
    c.age+=t*1000;
    if(!c.ground){
     c.vz-=210*t;c.x+=c.vx*t;c.y+=c.vy*t;c.z+=c.vz*t;c.spin+=c.vr*t;
     if(c.z<=0){
      c.z=0;c.bounces=(c.bounces||0)+1;c.vz*=-.42;c.vx*=.62;c.vy*=.62;c.vr*=.5;
      if(c.bounces>=3||Math.abs(c.vz)<14){c.ground=true;c.vz=0}
     }
    }
   }
   for(let i=items.length-1;i>=0;i--)if(items[i].age>=items[i].life)items.splice(i,1);
   return items;
  },
  draw(ctx){
   for(const c of items){
    const fade=c.age>c.life-320?(c.life-c.age)/320:1;
    ctx.save();ctx.translate(c.x,c.y-c.z*.42);ctx.rotate(c.spin);ctx.globalAlpha=Math.max(0,fade);
    ctx.fillStyle='#3a2a12';ctx.fillRect(-5.2,-2.1,10.4,4.2);
    ctx.fillStyle=c.color;ctx.fillRect(-4.6,-1.6,9.2,3.2);
    ctx.fillStyle='#fff4c4';ctx.fillRect(-4.6,-1.6,2.4,3.2);
    ctx.fillStyle='#fffbe8';ctx.fillRect(-1.2,-1.2,3.4,.8);
    ctx.restore();
   }
  }
 };
}

export function createExplosionPool(cap=EXPLOSION_POOL_CAP){
 const items=[];
 return {
  cap,items,
  spawn(blast){
   if(items.length>=cap)items.shift();
   items.push({x:blast.x,y:blast.y,age:0,life:900,radius:blast.radius||46,buildingsIntact:true,kind:blast.kind||'explosive'});
   return items[items.length-1];
  },
  step(dt){
   const ms=Math.max(0,dt||0)*1000;
   for(const e of items)e.age+=ms;
   for(let i=items.length-1;i>=0;i--)if(items[i].age>=items[i].life)items.splice(i,1);
   return items;
  },
  draw(ctx){
   for(const e of items){
    const p=Math.min(1,e.age/e.life);
    ctx.save();ctx.translate(e.x,e.y);
    ctx.globalAlpha=1-p;
    const core=ctx.createRadialGradient(0,0,0,0,0,10+p*18);
    core.addColorStop(0,e.kind==='flashbang'?'#ffffff':'#fff7d2');
    core.addColorStop(.4,e.kind==='smoke'?'#cfd6d2':'#ff9a32');
    core.addColorStop(1,'#ff9a3200');
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,12+p*20,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffe7a3';ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(0,0,8+p*e.radius,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=e.kind==='smoke'?'#c5cdc8aa':'#5b5348aa';
    for(let i=0;i<5;i++){
     const a=i*1.3+p;ctx.beginPath();ctx.ellipse(Math.cos(a)*p*16,-8-p*18-i*2,8+p*10,5+p*6,a,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=(1-p)*.55;ctx.fillStyle='#ffe08a';
    for(let i=0;i<7;i++){
     const a=i*.9+p*2;ctx.fillRect(Math.cos(a)*(8+p*22)-1,Math.sin(a)*(6+p*14)-1,2.4,2.4);
    }
    ctx.globalAlpha=(1-p)*.35;ctx.fillStyle='#3a2a1c';
    ctx.beginPath();ctx.ellipse(0,4,10+p*14,4+p*5,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
 };
}

export function drawTracer(ctx,shot,age){
 if(!shot||age<0||age>170)return false;
 const pellets=Math.max(1,shot.pellets||1);
 ctx.save();ctx.globalAlpha=1-age/180;ctx.lineCap='round';
 for(let i=0;i<pellets;i++){
  const spread=pellets===1?0:(i-(pellets-1)/2)*3.2;
  ctx.beginPath();
  ctx.moveTo(shot.x,shot.y);
  ctx.lineTo(shot.x+shot.dx,shot.y+shot.dy+spread);
  ctx.strokeStyle=shot.airgun?'#d7e7c8':'#e79441';ctx.lineWidth=shot.airgun?1.2:3.2;ctx.stroke();
  ctx.strokeStyle='#fff2bd';ctx.lineWidth=shot.airgun?.6:1.5;ctx.stroke();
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
 const x=shot.x+(shot.dx||0)*t,y=shot.y+(shot.dy||0)*t-Math.sin(t*Math.PI)*28;
 ctx.save();
 ctx.fillStyle=shot.kind==='incendiary'?'#d4652a':shot.kind==='smoke'?'#9aa39c':'#3f4a38';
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
