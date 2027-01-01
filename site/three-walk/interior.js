// Reusable, on-demand interior rooms for every geometry.places entry.
// Rooms are procedural so entering a building never downloads another GLB.
import * as T from './vendor/three.module.min.js';

const styles = {
  market:{wall:0xdce8d1,trim:0x326b56,light:0xffd58b,desk:0xa6754f,npc:0x4b7062},
  bank:{wall:0xdfe9ef,trim:0x355b7b,light:0xc5e7ef,desk:0x704d3e,npc:0x3c5778},
  archive:{wall:0xf0dfcc,trim:0x8a4e43,light:0xffd19e,desk:0x724a3e,npc:0x754d68},
  civic:{wall:0xe2deef,trim:0x5c4c80,light:0xe7d4ff,desk:0x68533f,npc:0x4f5c77},
  post:{wall:0xf3dfb7,trim:0x9b542b,light:0xffd377,desk:0x8d553a,npc:0x7d4d32},
  telecom:{wall:0xd4e9eb,trim:0x256b7c,light:0xc6f0ee,desk:0x5c6570,npc:0x2e6572},
  home:{wall:0xeccfba,trim:0x7c4a42,light:0xffd4a9,desk:0x85574b,npc:0x714a56},
  plaza:{wall:0xe7dbb1,trim:0x4d6a53,light:0xf3dc96,desk:0x755b3d,npc:0x4d6849},
  court:{wall:0xd5d9c5,trim:0x496447,light:0xe8e3a4,desk:0x53624d,npc:0x456047}
};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const colorFor=(place,key)=>styles[place.kind]?.[key]??styles.civic[key];
const npcIds={market:'NPC-148',bank:'NPC-149',archive:'NPC-147',post:'NPC-001',telecom:'NPC-150',civic:'NPC-149',home:'NPC-001',plaza:'NPC-001',court:'NPC-150'};
const npcFor=place=>{
  if(place.npcId)return place.npcId;
  if(place.lotId){let h=0;for(const c of place.lotId)h=(h*31+c.charCodeAt(0))%146;return `NPC-${String(1+h).padStart(3,'0')}`;}
  return npcIds[place.kind]||'NPC-001';
};

function box(scene,size,position,color,material={}){
  const m=new T.MeshStandardMaterial({color,roughness:.78,metalness:0,...material});
  const mesh=new T.Mesh(new T.BoxGeometry(...size),m);
  mesh.position.set(...position);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
function cylinder(scene,radius,height,position,color){
  const m=new T.MeshStandardMaterial({color,roughness:.74});
  const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,height,18),m);
  mesh.position.set(...position);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
function shelf(scene,x,z,style){
  box(scene,[.16,2.35,1.08],[x,1.17,z],style.trim);
  for(const y of [.45,1.05,1.65,2.12]){
    box(scene,[1.8,.08,.9],[x,y,z],style.desk);
    for(let i=0;i<4;i++)box(scene,[.22,.22,.42],[x-.62+i*.42,y+.16,z],i%2?style.light:style.npc);
  }
}
function desk(scene,x,z,style,width=2.7){
  box(scene,[width,.12,.8],[x,1.02,z],style.desk);
  for(const dx of [-width*.42,width*.42])box(scene,[.12,1,.12],[x+dx,.5,z],style.trim);
  box(scene,[width-.24,.08,.66],[x,.54,z+.04],style.trim);
}
function chair(scene,x,z,style,rot=0){
  const group=new T.Group();group.rotation.y=rot;group.position.set(x,0,z);
  const seat=new T.Mesh(new T.BoxGeometry(.72,.12,.72),new T.MeshStandardMaterial({color:style.trim,roughness:.86}));seat.position.y=.55;seat.castShadow=true;group.add(seat);
  const back=new T.Mesh(new T.BoxGeometry(.72,.82,.10),new T.MeshStandardMaterial({color:style.trim,roughness:.86}));back.position.set(0,.94,-.31);back.castShadow=true;group.add(back);
  for(const dx of [-.25,.25])for(const dz of [-.25,.25]){const leg=new T.Mesh(new T.BoxGeometry(.08,.55,.08),new T.MeshStandardMaterial({color:style.desk}));leg.position.set(dx,.28,dz);leg.castShadow=true;group.add(leg);}
  scene.add(group);return group;
}
function plant(scene,x,z,style){
  cylinder(scene,.32,.4,[x,.2,z],style.desk);
  const crown=new T.Mesh(new T.IcosahedronGeometry(.62,1),new T.MeshStandardMaterial({color:0x5e8660,roughness:.94}));
  crown.position.set(x,1.05,z);crown.castShadow=true;scene.add(crown);
}

function buildRoom(scene,place){
  const style={...styles[place.kind]??styles.civic};
  scene.background=new T.Color(style.wall).multiplyScalar(.62);
  box(scene,[8.6,.12,6.7],[0,-.06,0],0xb9b3a5,{roughness:.95});
  box(scene,[8.6,.14,6.7],[0,3.32,0],style.wall,{roughness:1});
  box(scene,[.12,3.3,6.7],[-4.3,1.65,0],style.wall);
  box(scene,[.12,3.3,6.7],[4.3,1.65,0],style.wall);
  box(scene,[8.6,3.3,.12],[0,1.65,-3.35],style.wall);
  box(scene,[8.6,3.3,.12],[0,1.65,3.35],style.wall);
  // A lit entry frame makes the room exit obvious from every camera angle.
  box(scene,[1.72,.08,.12],[0,.05,3.22],style.trim);
  box(scene,[.12,2.5,.12],[-.8,1.25,3.22],style.trim);
  box(scene,[.12,2.5,.12],[.8,1.25,3.22],style.trim);
  box(scene,[1.72,.08,.12],[0,2.5,3.22],style.trim);
  const windowMat={emissive:style.light,emissiveIntensity:.35,roughness:.28};
  box(scene,[2.2,1.22,.06],[0,2.2,-3.27],style.light,windowMat);
  for(const x of [-3.1,-1.55,0,1.55,3.1])box(scene,[.035,2.85,.035],[x,1.74,-3.19],style.trim);
  if(['market','archive'].includes(place.kind)){shelf(scene,-2.9,-1.25,style);shelf(scene,2.9,-1.25,style);desk(scene,0,1.0,style,2.4);chair(scene,0,1.85,style,Math.PI);}
  else if(['bank','post','telecom','civic'].includes(place.kind)){desk(scene,0,-1.55,style,3.25);chair(scene,-1.3,-.55,style);chair(scene,0,-.55,style);chair(scene,1.3,-.55,style);desk(scene,0,1.4,style,2.1);}
  else if(place.kind==='home'){box(scene,[2.7,.42,1.7],[-1.45,.38,-1.15],style.desk);box(scene,[2.7,.58,.16],[-1.45,.86,-1.9],style.trim);desk(scene,1.65,-.35,style,1.6);chair(scene,1.65,.55,style);plant(scene,3.1,-2.3,style);}
  else if(place.kind==='court'||place.kind==='plaza'){box(scene,[3.8,.12,1.3],[0,.08,-.7],style.trim);for(const x of [-1.5,0,1.5])chair(scene,x,1.0,style,Math.PI);plant(scene,-3,-2.2,style);plant(scene,3,-2.2,style);}
  else {desk(scene,0,-.8,style,2.7);chair(scene,0,.2,style);plant(scene,-3,-2.25,style);}
  // NPC is deliberately a simple low-cost proxy. The NPC interaction layer can
  // replace its presentation later without changing the room contract.
  const npc=new T.Group();npc.name='interior-npc';npc.position.set(0,0,-2.05);
  const body=new T.Mesh(new T.CylinderGeometry(.31,.38,1.12,16),new T.MeshStandardMaterial({color:style.npc,roughness:.8}));body.position.y=.76;body.castShadow=true;npc.add(body);
  const head=new T.Mesh(new T.SphereGeometry(.3,18,12),new T.MeshStandardMaterial({color:0xc98d6e,roughness:.75}));head.position.y=1.55;head.castShadow=true;npc.add(head);
  const badge=new T.Mesh(new T.BoxGeometry(.23,.25,.035),new T.MeshStandardMaterial({color:style.light,emissive:style.light,emissiveIntensity:.24}));badge.position.set(0,.9,-.36);npc.add(badge);
  scene.add(npc);
  const light=new T.PointLight(style.light,2.2,7,2);light.position.set(0,2.7,-1.8);scene.add(light);
  const ambient=new T.HemisphereLight(0xddeeff,0x806b5a,1.7);scene.add(ambient);
  const sun=new T.DirectionalLight(0xffe5be,1.8);sun.position.set(2.5,5,3.5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
  return npc;
}

export function openInterior({canvas,overlay,place,onExit,onInteract}={}){
  if(!canvas||!overlay||!place)throw Error('Interior requires canvas, overlay and place');
  const renderer=new T.WebGLRenderer({canvas,antialias:innerWidth>=680,powerPreference:'default'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();const camera=new T.PerspectiveCamera(68,1,.1,60);let npc;
  const keys=new Set();let raf=0,stamp=0,closed=false,drag=null,stickDrag=null;
  const stick=overlay.querySelector('#interior-stick'),stickThumb=overlay.querySelector('#interior-stick-thumb');
  const touchJoy={forward:0,side:0,active:false};
  const pose={x:0,z:2.35,yaw:0,pitch:0};
  const title=overlay.querySelector('#interior-title');if(title)title.textContent=place.name+' · 室内';
  const hint=overlay.querySelector('#interior-hint');const talk=overlay.querySelector('#interior-talk');
  const exit=overlay.querySelector('#interior-exit');
  const setHint=text=>{if(hint)hint.textContent=text;};
  function resize(){const w=Math.max(1,overlay.clientWidth||innerWidth),h=Math.max(1,overlay.clientHeight||innerHeight);renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  function nearNpc(){return Math.hypot(pose.x-npc.position.x,pose.z-npc.position.z)<2.2;}
  function canWalk(x,z){return x> -3.75&&x<3.75&&z> -2.85&&z<2.85;}
  function interact(){if(nearNpc()){onInteract?.({place,npcId:npcFor(place),action:'talk'});setHint('正在与'+place.name+'的值班人员交流');}else setHint('靠近室内接待人员后按 E 交互');}
  function frame(){camera.position.set(pose.x,1.65,pose.z);camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');renderer.render(scene,camera);if(talk)talk.hidden=!nearNpc();}
  const events=new AbortController();
  const listen=(target,type,fn)=>target?.addEventListener(type,fn,{signal:events.signal});
  function step(now){
    raf=0;if(closed||document.hidden)return;
    const dt=stamp?Math.min(.08,(now-stamp)/1000):1/60;
    const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))+touchJoy.forward;
    const r=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+touchJoy.side;
    const speed=2.25*dt/Math.max(1,Math.hypot(f,r));
    // Camera looks along local -Z. Use its horizontal forward and right axes.
    const sin=Math.sin(pose.yaw),cos=Math.cos(pose.yaw);
    const nx=pose.x+(-sin*f+cos*r)*speed,nz=pose.z+(-cos*f-sin*r)*speed;
    if(canWalk(nx,pose.z))pose.x=nx;
    if(canWalk(pose.x,nz))pose.z=nz;
    frame();
    if(keys.size||touchJoy.active){stamp=now;queue()}else stamp=0;
  }
  function queue(){if(!raf&&!closed&&!document.hidden)raf=requestAnimationFrame(step)}
  function center(){
    stickDrag=null;touchJoy.forward=touchJoy.side=0;touchJoy.active=false;
    if(stickThumb)stickThumb.style.transform='translate(0,0)';
  }
  function reset(){
    keys.clear();cancelAnimationFrame(raf);raf=0;stamp=0;
    for(const [target,pointer] of [[canvas,drag],[stick,stickDrag]]){
      if(pointer&&target?.hasPointerCapture?.(pointer.id))try{target.releasePointerCapture(pointer.id)}catch{}
    }
    drag=null;center();
  }
  function close(){
    if(closed)return;
    closed=true;events.abort();reset();overlay.hidden=true;
    try{
      scene.traverse(item=>{
        item.geometry?.dispose();item.shadow?.dispose();
        const materials=Array.isArray(item.material)?item.material:[item.material];
        for(const material of materials)material?.dispose();
      });
      // Reopening uses the same canvas. Forcing context loss also breaks the next visit.
      renderer.dispose();
    }finally{onExit?.()}
  }
  function keydown(e){
    if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    const key=e.key.toLowerCase();
    if(key==='escape'){
      e.preventDefault();e.stopPropagation();
      if(document.getElementById('npc-interaction-hud'))window.XileNpcInteractionHud?.close();
      else close();
      return;
    }
    if(e.target?.closest?.('input,textarea,select,[contenteditable],#npc-interaction-hud'))return;
    if(key==='e'){e.preventDefault();if(!e.repeat)interact();return}
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){
      e.preventDefault();keys.add(key);queue();
    }
  }
  function capture(target,e){
    if(e.button!==0||!target.setPointerCapture)return false;
    try{target.setPointerCapture(e.pointerId);return true}catch{return false}
  }
  function pointerdown(e){
    if(!drag&&capture(canvas,e))drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  }
  function pointermove(e){
    if(e.pointerId!==drag?.id)return;
    pose.yaw=(pose.yaw-(e.clientX-drag.x)*.006)%(2*Math.PI);
    pose.pitch=clamp(pose.pitch-(e.clientY-drag.y)*.005,-.76,.76);
    drag.x=e.clientX;drag.y=e.clientY;queue();
  }
  function pointerup(e){
    if(e.pointerId===drag?.id)drag=null;
    if(e.pointerId===stickDrag?.id)center();
  }
  function stickPoint(e){
    if(e.pointerId!==stickDrag?.id)return;
    const box=stick.getBoundingClientRect(),radius=Math.max(1,Math.min(box.width,box.height)*.34);
    const dx=e.clientX-(box.left+box.width*.5),dy=e.clientY-(box.top+box.height*.5);
    const length=Math.hypot(dx,dy),scale=length>radius?radius/length:1;
    const x=dx*scale,y=dy*scale;
    touchJoy.active=length>radius*.04;
    touchJoy.side=touchJoy.active?x/radius:0;touchJoy.forward=touchJoy.active?-y/radius:0;
    if(stickThumb)stickThumb.style.transform='translate('+x+'px,'+y+'px)';
    queue();
  }
  function stickDown(e){
    if(!stickDrag&&capture(stick,e)){stickDrag={id:e.pointerId};stickPoint(e)}
  }
  function redraw(){reset();if(!document.hidden&&!closed){resize();queue()}}
  try{
    npc=buildRoom(scene,place);
    listen(document,'keydown',keydown);listen(document,'keyup',e=>keys.delete(e.key.toLowerCase()));
    listen(window,'resize',redraw);listen(window,'blur',reset);listen(document,'visibilitychange',redraw);
    listen(document,'focusin',e=>{if(e.target?.closest?.('#npc-interaction-hud'))reset()});
    listen(canvas,'pointerdown',pointerdown);listen(canvas,'pointermove',pointermove);
    listen(canvas,'webglcontextlost',close);
    listen(stick,'pointerdown',stickDown);listen(stick,'pointermove',stickPoint);
    for(const target of [canvas,stick])for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(target,type,pointerup);
    listen(exit,'click',close);listen(talk,'click',interact);
    overlay.hidden=false;resize();frame();
    setHint('WASD 或室内摇杆移动，拖动画面转头，靠近接待人员按 E');
  }catch(error){close();throw error}
  return Object.freeze({close,dispose:close,interact,isOpen:()=>!closed,place});
}

if(typeof window!=='undefined')window.XileInterior=Object.freeze({open:openInterior});
