// Local firing presentation. Caps keep the canvas cheap; nothing here writes world state.
export const casingPoolCap=48;
export const explosionPoolCap=8;
export const scorchPoolCap=8;
export const smokeCloudCap=6;
export const flamePoolCap=6;

const flashProfiles={
 pistol:{core:7,petals:5,cone:11,glow:16,smoke:.55,scale:1},
 smg:{core:6.4,petals:5,cone:10,glow:15,smoke:.5,scale:.92},
 rifle:{core:8.2,petals:7,cone:16,glow:20,smoke:.7,scale:1.18},
 shotgun:{core:10,petals:8,cone:20,glow:26,smoke:.95,scale:1.42},
 lmg:{core:9.4,petals:8,cone:18,glow:24,smoke:1,scale:1.36},
 sniper:{core:8.6,petals:6,cone:18,glow:21,smoke:.72,scale:1.22},
 launcher:{core:12,petals:9,cone:24,glow:32,smoke:1.35,scale:1.7,backblast:true},
 suppressed:{core:3.2,petals:2,cone:5,glow:7,smoke:.28,scale:.42}
};

export function muzzleFlashProfile(spec={}){
 if(spec.suppressed||spec.flash==='suppressed')return flashProfiles.suppressed;
 return flashProfiles[spec.flash]||flashProfiles[spec.class]||flashProfiles.pistol;
}

export function drawLayeredMuzzleFlash(ctx,spec,age,reduced=false){
 if(!Number.isFinite(age)||age<0||age>=230)return false;
 const profile=muzzleFlashProfile(spec);
 const fade=(age<70?1:1-(age-70)/160)*(reduced?.28:1);
 const size=profile.scale*(.7+.3*(1-age/230));
 ctx.save();
 ctx.globalAlpha=Math.max(0,fade);
 const glow=ctx.createRadialGradient(0,0,0,0,0,profile.glow*size);
 glow.addColorStop(0,'#fff6c8d8');
 glow.addColorStop(.42,'#ffb14a88');
 glow.addColorStop(1,'#ff8a2a00');
 ctx.fillStyle=glow;
 ctx.beginPath();ctx.arc(0,0,profile.glow*size,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ff9a32';
 ctx.beginPath();
 ctx.moveTo(-profile.cone*.2*size,0);
 for(let i=0;i<profile.petals;i++){
  const a=-.55+i*(1.1/Math.max(1,profile.petals-1));
  const reach=profile.cone*size*(i%2?.72:1);
  ctx.lineTo(Math.cos(a)*reach,Math.sin(a)*reach*.62);
 }
 ctx.closePath();ctx.fill();
 ctx.fillStyle='#fff4c4';
 ctx.beginPath();ctx.ellipse(profile.core*.45*size,0,profile.core*size,profile.core*.38*size,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ffffff';
 ctx.beginPath();ctx.arc(profile.core*.2*size,0,profile.core*.28*size,0,Math.PI*2);ctx.fill();
 if(profile.backblast){
  ctx.fillStyle='#ffd27acc';
  ctx.beginPath();ctx.moveTo(-2*size,0);ctx.lineTo(-16*size,-6*size);ctx.lineTo(-12*size,0);ctx.lineTo(-16*size,6*size);ctx.closePath();ctx.fill();
 }
 if(!reduced){
  ctx.globalAlpha=fade*.45;
  ctx.fillStyle='#d9d3c4';
  ctx.beginPath();ctx.ellipse(8*size,-4*size-age*.02,3.4*size*profile.smoke,2.1*size, -.3,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
 return true;
}

const casingPaint={
 'brass-pistol':{fill:'#d4a24a',tip:'#f3e0a4',w:4.4,h:1.7},
 'brass-rifle':{fill:'#c9923c',tip:'#f6e3ad',w:6.2,h:1.9},
 'hull-red':{fill:'#b4332c',tip:'#e8c36a',w:7.1,h:2.6},
 'hull-green':{fill:'#2f7a45',tip:'#d7c27a',w:7.1,h:2.6}
};

export function createCasingPool(cap=casingPoolCap){
 return {cap,items:[]};
}

export function spawnCasing(pool,shot,spec={}){
 if(!pool||!spec.casing||!casingPaint[spec.casing])return null;
 if(pool.items.length>=pool.cap)pool.items.shift();
 const dir=Math.atan2(shot.dy||0,shot.dx||1);
 const side=shot.side||1;
 const casing={
  key:shot.key||('casing-'+pool.items.length),
  kind:spec.casing,
  x:shot.x||0,y:shot.y||0,
  vx:Math.cos(dir+side*1.2)* (18+Math.random()*10) - Math.cos(dir)*8,
  vy:Math.sin(dir+side*1.2)* (18+Math.random()*10) - Math.sin(dir)*8,
  vz:22+Math.random()*8,
  z:8,
  spin:Math.random()*Math.PI,
  vr:(Math.random()-.5)*14,
  age:0,life:1600,settled:false,bounces:0
 };
 pool.items.push(casing);
 return casing;
}

export function stepCasings(pool,dt){
 if(!pool)return;
 const step=Math.max(0,Math.min(48,dt||16))/1000;
 for(const casing of pool.items){
  casing.age+=step*1000;
  if(casing.settled)continue;
  casing.vy+=0;
  casing.vz-=78*step;
  casing.x+=casing.vx*step;
  casing.y+=casing.vy*step;
  casing.z+=casing.vz*step;
  casing.spin+=casing.vr*step;
  casing.vx*=.992;casing.vy*=.992;
  if(casing.z<=0){
   casing.z=0;
   if(casing.bounces<2&&Math.abs(casing.vz)>8){
    casing.vz=Math.abs(casing.vz)*.38;
    casing.vx*=.62;casing.vy*=.62;casing.vr*=.5;
    casing.bounces++;
   }else{
    casing.vz=0;casing.vx=0;casing.vy=0;casing.settled=true;
   }
  }
 }
 pool.items=pool.items.filter(c=>c.age<c.life);
 if(pool.items.length>pool.cap)pool.items.splice(0,pool.items.length-pool.cap);
}

export function drawCasings(ctx,pool){
 if(!pool)return 0;
 let drawn=0;
 for(const casing of pool.items){
  const paint=casingPaint[casing.kind]||casingPaint['brass-pistol'];
  const fade=casing.age>casing.life-280?(casing.life-casing.age)/280:1;
  ctx.save();
  ctx.translate(casing.x,casing.y-casing.z*.35);
  ctx.rotate(casing.spin);
  ctx.globalAlpha=Math.max(0,fade)*(casing.settled?.82:1);
  ctx.fillStyle='#0003';
  ctx.beginPath();ctx.ellipse(0,casing.z*.35+1.4,paint.w*.55,1.1,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=paint.fill;
  ctx.fillRect(-paint.w/2,-paint.h/2,paint.w,paint.h);
  ctx.fillStyle=paint.tip;
  ctx.fillRect(-paint.w/2,-paint.h/2,paint.w*.28,paint.h);
  ctx.restore();
  drawn++;
 }
 return drawn;
}

export function drawTracer(ctx,shot,spec={}){
 const age=shot?.age??1000;
 if(age<0||age>170)return false;
 const pellets=Math.max(1,spec.pellets||1);
 const length=Math.hypot(shot.dx||0,shot.dy||0)||1;
 ctx.save();
 ctx.globalAlpha=1-age/180;
 ctx.lineCap='round';
 for(let i=0;i<pellets;i++){
  const spread=pellets===1?0:(i-(pellets-1)/2)*.045;
  const c=Math.cos(spread),s=Math.sin(spread);
  const dx=shot.dx*c-shot.dy*s,dy=shot.dx*s+shot.dy*c;
  const progress=Math.min(1,.22+age/130),tail=Math.max(0,progress-.42);
  ctx.beginPath();
  ctx.moveTo(shot.x+dx*tail,shot.y+dy*tail);
  ctx.lineTo(shot.x+dx*progress,shot.y+dy*progress);
  ctx.strokeStyle=spec.class==='shotgun'?'#ffd9a0':'#e79441';
  ctx.lineWidth=spec.class==='sniper'?2.2:pellets>1?1.6:3.2;
  ctx.stroke();
  ctx.strokeStyle='#fff4c8';
  ctx.lineWidth=spec.class==='sniper'?1.1:1.5;
  ctx.stroke();
 }
 ctx.restore();
 return length>0;
}

export function drawImpactSparks(ctx,kind,age){
 if(!Number.isFinite(age)||age<0||age>520)return false;
 const progress=age/520;
 ctx.save();
 ctx.globalAlpha=1-progress;
 ctx.fillStyle=kind==='metal'||kind==='stone'?'#ffe7a8':'#f3d2a0';
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4+progress;
  const reach=4+progress*(kind==='water'?10:18);
  ctx.save();
  ctx.translate(Math.cos(a)*reach,Math.sin(a)*reach*.7);
  ctx.rotate(a);
  ctx.fillRect(-2.4,-.7,5.2,1.4);
  ctx.restore();
 }
 ctx.fillStyle=kind==='water'?'#bfe8ea88':'#cbb89a66';
 ctx.beginPath();ctx.ellipse(0,2,6+progress*10,3+progress*4,0,0,Math.PI*2);ctx.fill();
 ctx.restore();
 return true;
}

export function createExplosionPool(){
 return {blasts:[],scorch:[],smokes:[],flames:[],shake:0};
}

export function spawnExplosion(pool,blast){
 if(!pool)return null;
 const item={
  key:blast.key||('blast-'+pool.blasts.length),
  kind:blast.kind||'frag',
  x:blast.x,y:blast.y,
  radius:blast.radius||48,
  age:0,
  life:blast.kind==='smoke'?4200:blast.kind==='incendiary'?3600:980,
  destroyBuildings:false
 };
 if(pool.blasts.length>=explosionPoolCap)pool.blasts.shift();
 pool.blasts.push(item);
 if(item.kind!=='smoke'&&item.kind!=='flashbang'){
  if(pool.scorch.length>=scorchPoolCap)pool.scorch.shift();
  pool.scorch.push({x:item.x,y:item.y,radius:item.radius*.72,age:0,life:5200});
 }
 if(item.kind==='smoke'){
  if(pool.smokes.length>=smokeCloudCap)pool.smokes.shift();
  pool.smokes.push({x:item.x,y:item.y,radius:item.radius,age:0,life:6400});
 }
 if(item.kind==='incendiary'){
  if(pool.flames.length>=flamePoolCap)pool.flames.shift();
  pool.flames.push({x:item.x,y:item.y,radius:item.radius*.8,age:0,life:4800});
 }
 pool.shake=Math.max(pool.shake,item.kind==='smoke'||item.kind==='flashbang'?1.2:4.4);
 return item;
}

export function stepExplosions(pool,dt){
 if(!pool)return;
 const step=Math.max(0,dt||16);
 for(const group of [pool.blasts,pool.scorch,pool.smokes,pool.flames]){
  for(const item of group)item.age+=step;
 }
 pool.blasts=pool.blasts.filter(b=>b.age<b.life);
 pool.scorch=pool.scorch.filter(b=>b.age<b.life);
 pool.smokes=pool.smokes.filter(b=>b.age<b.life);
 pool.flames=pool.flames.filter(b=>b.age<b.life);
 pool.shake=Math.max(0,pool.shake-step*.012);
}

export function drawExplosions(ctx,pool){
 if(!pool)return {blasts:0,scorch:0,buildingsTouched:false};
 for(const mark of pool.scorch){
  const fade=1-mark.age/mark.life;
  ctx.save();ctx.globalAlpha=.28*fade;ctx.fillStyle='#3a2a22';
  ctx.beginPath();ctx.ellipse(mark.x,mark.y,mark.radius,mark.radius*.42,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
 }
 for(const cloud of pool.smokes){
  const p=cloud.age/cloud.life;
  ctx.save();ctx.globalAlpha=.34*(1-p);
  for(let i=0;i<6;i++){
   ctx.fillStyle=i%2?'#cfd3d0':'#e7ebe6';
   ctx.beginPath();
   ctx.ellipse(cloud.x+Math.cos(i)*cloud.radius*.28,cloud.y-8-p*10+Math.sin(i*1.7)*6,cloud.radius*(.42+p*.2),cloud.radius*.28,0,0,Math.PI*2);
   ctx.fill();
  }
  ctx.restore();
 }
 for(const flame of pool.flames){
  const p=flame.age/flame.life;
  ctx.save();ctx.globalAlpha=.7*(1-p);
  for(let i=0;i<5;i++){
   ctx.fillStyle=i%2?'#ff8a2a':'#ffd36a';
   ctx.beginPath();
   ctx.ellipse(flame.x+(i-2)*6,flame.y-6-Math.sin(flame.age/90+i)*4,5,10+((i*3)%5),0,0,Math.PI*2);
   ctx.fill();
  }
  ctx.restore();
 }
 for(const blast of pool.blasts){
  if(blast.kind==='smoke')continue;
  const p=Math.min(1,blast.age/blast.life);
  ctx.save();
  if(blast.kind==='flashbang'&&blast.age<220){
   ctx.globalAlpha=.55*(1-blast.age/220);ctx.fillStyle='#fffef2';
   ctx.beginPath();ctx.arc(blast.x,blast.y,blast.radius*(.4+p),0,Math.PI*2);ctx.fill();
  }else if(blast.age<blast.life){
   const core=ctx.createRadialGradient(blast.x,blast.y,2,blast.x,blast.y,blast.radius*(.3+p));
   core.addColorStop(0,'#fff6d0');core.addColorStop(.35,'#ffb14a');core.addColorStop(1,'#ff6a2200');
   ctx.globalAlpha=1-p;ctx.fillStyle=core;
   ctx.beginPath();ctx.arc(blast.x,blast.y,blast.radius*(.35+p*.8),0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#ffe7b0';ctx.lineWidth=2.2*(1-p);
   ctx.beginPath();ctx.arc(blast.x,blast.y,blast.radius*(.2+p*1.05),0,Math.PI*2);ctx.stroke();
   ctx.fillStyle='#5a463888';
   for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7+p;
    ctx.beginPath();
    ctx.ellipse(blast.x+Math.cos(a)*blast.radius*p*.7,blast.y-10*p+Math.sin(a)*blast.radius*p*.35,7+p*8,5+p*5,0,0,Math.PI*2);
    ctx.fill();
   }
  }
  ctx.restore();
 }
 return {blasts:pool.blasts.length,scorch:pool.scorch.length,buildingsTouched:false};
}

export function cameraShakeOffset(pool,t){
 if(!pool?.shake)return [0,0];
 return [Math.sin(t/18)*pool.shake,Math.cos(t/15)*pool.shake*.7];
}

export function explosionLeavesBuildingsIntact(before,after){
 return JSON.stringify(before)===JSON.stringify(after);
}
