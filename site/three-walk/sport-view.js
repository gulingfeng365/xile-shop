// One visual source for the item inspector, hand overlays and arcade pedestal.
// No account, purchase, zone or practice actions live in this module.
import * as T from './vendor/three.module.min.js';
import {buildSportArt} from './sport-art.js?v=south1';

// A tiny original photo studio panorama. Bright softboxes give polished accents
// highlights at grazing angles without fetching a skybox or any third party art.
function studioLight(){
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d'), gradient=ctx.createLinearGradient(0,0,0,128);
  for(const [p,c] of [[0,'#e6f0ff'],[.42,'#8196ac'],[.51,'#36414d'],[.65,'#1c2330'],[1,'#918173']]){
    gradient.addColorStop(p,c);
  }
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,256,128);
  for(const [x,y,w,h,tint] of [[8,30,19,43,'#ffebcd'],[32,28,38,9,'#fff9ef'],
    [96,30,9,47,'#d0f4ff'],[121,17,70,13,'#ffffff'],[207,48,32,21,'#fffcf7']]){
    ctx.fillStyle=tint;
    ctx.fillRect(x,y,w,h);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.mapping=T.EquirectangularReflectionMapping;
  return map;
}

function release(root){
  const resources=new Set();
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    resources.add(obj.geometry);
    for(const mat of [].concat(obj.material)){
      resources.add(mat);
      for(const value of Object.values(mat))if(value?.isTexture)resources.add(value);
    }
  });
  for(const r of resources)r.dispose();
}

export function createSportView(id){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.05,10);
  const artwork=buildSportArt(id);
  const lights=new T.Group();
  scene.add(lights);
  const light=(color,strength,x,y,z)=>{
    const source=new T.DirectionalLight(color,strength);
    source.position.set(x,y,z);
    lights.add(source);
  };
  light(0xfff5e4,2.28,-3,4,3);
  light(0xc2e4ff,1.14,4,1,3);
  light(0xdaf3ff,3.25,2,4,-3);
  scene.add(new T.HemisphereLight(0xdce8ff,0xffdcc2,.81));
  const box=new T.Box3().setFromObject(artwork),size=box.getSize(new T.Vector3());
  const long=size.y<.48;
  const pivot=new T.Group();
  scene.add(pivot);pivot.add(artwork);
  const palm=new T.Vector3(long?.14:.23,long?-.10:-.21,0),turnedPalm=new T.Vector3();
  let renderer,invalid=false,closed=false;
  function destroy(){
    if(closed)return;
    closed=true;
    release(scene);
    scene.environment?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
  try{
    renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.debug.onShaderError=()=>{invalid=true};
    if(renderer.extensions.has('EXT_color_buffer_float')){
      scene.environment=studioLight();
      scene.environmentIntensity=1.15;
    }
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.03;
  }catch(err){destroy();throw err;}

  function draw(ctx,w,h,yaw,pitch,scale,mode='inspect',pose=null){
    if(closed||renderer.getContext().isContextLost())throw Error('Preview unavailable');
    const aspect=w/h;
    const held=mode==='hand'||mode==='legacy';
    const distance=3.6;
    camera.position.set(0,0,distance);
    const usableHeight=mode==='inspect'?.71:.91;
    const span=Math.max(size.x/(aspect*.86),(size.y+.06)/usableHeight);
    camera.aspect=aspect;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(span/(2*distance)));
    camera.zoom=scale;
    camera.updateProjectionMatrix();
    pivot.rotation.set(pitch,yaw,0,'XYZ');
    if(held){
      const isLegacy=mode==='legacy';
      pivot.rotation.set(.28,long?-.70:-.50,-.13,'XYZ');
      if(pose){
        // Rotate about the palm so the drawing of the glove stays in register.
        const sway=Math.sin(pose.yaw),stride=Math.sin(pose.phase);
        pivot.position.copy(palm).applyQuaternion(pivot.quaternion);
        pivot.rotation.x+=.08*pose.pitch+.025*stride;
        pivot.rotation.y+=.085*sway+.025*Math.sin(pose.phase*.5);
        pivot.rotation.z+=.032*pose.pitch+.019*stride;
        pivot.position.sub(turnedPalm.copy(palm).applyQuaternion(pivot.quaternion));
        lights.rotation.set(-.24*pose.pitch,.56*sway+.07*stride,0);
        scene.environmentRotation.set(-pose.pitch,pose.yaw,0,'YXZ');
      }
      // Art registration lives in the display plane. The two hand illustrations
      // have different crops, but both share a single transform with their prop.
      camera.zoom=long&&!isLegacy?1.22:1;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8]=isLegacy?-.16:-.08;
      camera.projectionMatrix.elements[9]=isLegacy?(long?.19:.01):(long?.16:.10);
    }
    const dpr=Math.min(2,Math.sqrt(1152000/(w*h)),Math.max(mode==='inspect'?1.5:1,ctx.canvas.width/w));
    const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
    if(renderer.domElement.width!==width||renderer.domElement.height!==height){
      renderer.setSize(width,height,false);
    }
    renderer.render(scene,camera);
    if(invalid||renderer.getContext().isContextLost())throw Error('Preview failed');
    ctx.clearRect(0,0,w,h);
    if(mode==='inspect'){
      const bg=ctx.createRadialGradient(.43*w,.35*h,0,.52*w,.53*h,Math.max(w,h)*.77);
      bg.addColorStop(0,'#ebf1f2');bg.addColorStop(.57,'#bdced5');bg.addColorStop(1,'#687e8a');
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      const radius=Math.min(.41*w,h/span*.41)*Math.min(1.2,scale)*(.44+.56*Math.abs(Math.cos(yaw)));
      ctx.save();
      ctx.translate(w*.52,h*.5+Math.min(h*.405,h/span*scale*(size.y*.56+.06)));
      ctx.scale(radius,Math.min(21,radius*.11));
      const contact=ctx.createRadialGradient(0,0,0,0,0,1);
      contact.addColorStop(0,'#13243548');contact.addColorStop(.6,'#18344820');contact.addColorStop(1,'#19344200');
      ctx.fillStyle=contact;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    ctx.drawImage(renderer.domElement,0,0,w,h);
  }
  return {draw,destroy};
}

// Camera-driven hand preview. No permanent animation loop or second model.
export function createHandView(id,world,drawSoon){
  const desktop=matchMedia('(min-width: 800px) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const capable=desktop.matches&&(navigator.hardwareConcurrency||4)>=4&&(navigator.deviceMemory||4)>=4;
  let view=capable?createSportView(id):null;
  let still=view?null:sportPortrait(id,'hand');
  let last=null,paintedAt=0,timer=0,slow=0;
  const read=()=>{
    const d=world.dataset;
    return {yaw:+d.viewYaw||0,pitch:+d.viewPitch||0,x:+d.worldX||0,z:+d.worldZ||0,phase:0};
  };
  function motion(){
    if(!view||timer||!last||document.hidden)return;
    const p=read();
    if(p.x===last.x&&p.z===last.z&&p.yaw===last.yaw&&p.pitch===last.pitch)return;
    const delay=1000/24-(performance.now()-paintedAt);
    if(delay<=0)drawSoon();
    else timer=setTimeout(()=>{timer=0;drawSoon();},delay);
  }
  function destroy(){
    clearTimeout(timer);
    desktop.removeEventListener('change',drawSoon);
    view?.destroy();view=null;
  }
  function draw(ctx,w,h){
    if(view&&still&&!desktop.matches)destroy();
    if(view){
      const pose=read(),start=performance.now();
      if(last)pose.phase=last.phase+Math.hypot(pose.x-last.x,pose.z-last.z)*4.4;
      try{
        view.draw(ctx,w,h,0,0,1,'hand',pose);
        paintedAt=performance.now();
        if(!still){
          // Save one successful frame for context loss or sustained slow draws.
          still=document.createElement('canvas');
          still.width=ctx.canvas.width;still.height=ctx.canvas.height;
          still.getContext('2d').drawImage(ctx.canvas,0,0);
        }else{
          slow=paintedAt-start>40?slow+1:0;
          if(slow>=5)destroy();
        }
        last=pose;
      }catch(error){
        destroy();
        if(!still)throw error;
      }
    }
    if(!view){
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(still,0,0,w,h);
    }
    ctx.canvas.dataset.motion=view?'live':'still';
  }
  if(view)desktop.addEventListener('change',drawSoon);
  return {draw,motion,destroy};
}

// Up to four fixed portraits for small screens, compatibility mode and arcade.
const portraits=new Map();
export function sportPortrait(id,mode){
  const key=id+'|'+mode;
  if(portraits.has(key))return portraits.get(key);
  const dimensions={hand:[669,546],legacy:[750,516],arcade:[512,224]}[mode];
  if(!dimensions)throw Error('Invalid portrait type');
  const canvas=document.createElement('canvas');
  [canvas.width,canvas.height]=dimensions;
  const view=createSportView(id);
  try{
    view.draw(canvas.getContext('2d'),canvas.width,canvas.height,-.34,.2,1,mode);
    if(portraits.size>=4)portraits.delete(portraits.keys().next().value);
    portraits.set(key,canvas);
    return canvas;
  }finally{view.destroy();}
}
