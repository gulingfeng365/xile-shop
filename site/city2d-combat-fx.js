// Bloodless combat presentation: muzzle flash, smoke, bouncing casings,
// tracers, impact sparks and non-building-destroying explosions.
export const CASING_POOL_CAP=48;
export const EXPLOSION_POOL_CAP=8;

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
 if(!spec||spec.core<=0||age<0||age>230)return false;
 const fade=(age<70?1:1-(age-70)/160)*(reduced?.28:1);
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
 if(spec.smoke>0){
  ctx.globalAlpha=fade*.35;
  ctx.fillStyle='#d9d3c6';
  ctx.beginPath();ctx.ellipse(spec.smoke, -1, spec.smoke*1.4, spec.smoke*.7, -.2,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
 return true;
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
    x:shot.x,y:shot.y,z:12,
    vx:Math.cos(dir+Math.PI/2)*(38+(seed%7)*2)*side,
    vy:Math.sin(dir+Math.PI/2)*(38+(seed%5)*2)*side,
    vz:42+(seed%6)*2,
    spin:(seed%10)/10*Math.PI,vr:8+(seed%4),
    color:shot.color||'#c9964e',age:0,ground:false,life:1400
   });
   return items[items.length-1];
  },
  step(dt){
   const t=Math.max(0,Math.min(.05,dt||0));
   for(const c of items){
    c.age+=t*1000;
    if(!c.ground){
     c.vz-=180*t;c.x+=c.vx*t;c.y+=c.vy*t;c.z+=c.vz*t;c.spin+=c.vr*t;
     if(c.z<=0){c.z=0;c.vz*=-.38;c.vx*=.62;c.vy*=.62;c.vr*=.5;if(Math.abs(c.vz)<12){c.ground=true;c.vz=0}}
    }
   }
   for(let i=items.length-1;i>=0;i--)if(items[i].age>=items[i].life)items.splice(i,1);
   return items;
  },
  draw(ctx){
   for(const c of items){
    const fade=c.age>c.life-280?(c.life-c.age)/280:1;
    ctx.save();ctx.translate(c.x,c.y-c.z*.35);ctx.rotate(c.spin);ctx.globalAlpha=Math.max(0,fade);
    ctx.fillStyle=c.color;ctx.fillRect(-2.6,-1.1,5.2,2.2);
    ctx.fillStyle='#fff4c4';ctx.fillRect(-2.6,-1.1,1.3,2.2);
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
   items.push({x:blast.x,y:blast.y,age:0,life:900,radius:blast.radius||46,buildingsIntact:true});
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
    core.addColorStop(0,'#fff7d2');core.addColorStop(.4,'#ff9a32');core.addColorStop(1,'#ff9a3200');
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,12+p*20,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffe7a3';ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(0,0,8+p*e.radius,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#5b5348aa';
    for(let i=0;i<5;i++){
     const a=i*1.3+p;ctx.beginPath();ctx.ellipse(Math.cos(a)*p*16,-8-p*18-i*2,8+p*10,5+p*6,a,0,Math.PI*2);ctx.fill();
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

export function cameraShakeOffset(age,strength=1){
 if(!Number.isFinite(age)||age<0||age>280)return {x:0,y:0};
 const fall=1-age/280;
 return {x:Math.sin(age/18)*3.2*strength*fall,y:Math.cos(age/15)*2.4*strength*fall};
}

export function explosionKeepsBuildingsIntact(before,after){
 return JSON.stringify(before)===JSON.stringify(after);
}
