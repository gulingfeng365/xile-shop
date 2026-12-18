// V32 • One authored pedestrian. Coordinates in the existing street are (x, y, -z).
// This only animates the local preview: it creates no account, NPC schedule or authoritative clock.
import * as T from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
const clamp=T.MathUtils.clamp, smooth=t=>(t=clamp(t,0,1), t*t*(3-2*t));
const STRIDE=1.25;            // metres per complete in-place L + R cycle
const X=-3.05, Z=8.2, GROUND=.038; // existing raised footway, inside the two kerb seams
const SPEED=1.25, RAMP=.34, REST=2.3, LEG=7.5;
const GO=LEG/SPEED+RAMP, HALF=GO+REST;
export function sampleWalk(time,stride=STRIDE) {
  const sec=((time%(2*HALF))+2*HALF)%(2*HALF);
  const back=sec>=HALF, t=sec%HALF;
  const travelled=SPEED*(t<RAMP?t*t/(2*RAMP):t<GO-RAMP?t-.5*RAMP:
        t<GO?GO-RAMP-(GO-t)**2/(2*RAMP):GO-RAMP);
  const ease=clamp(Math.min(t,GO-t)/RAMP,0,1);
  const pivot=clamp((t-GO-.28)/(REST-.56),0,1);
  const turn=smooth(pivot);
  const north=back?1-turn:turn;
  return {x:X,z:Z-(back?LEG-travelled:travelled),weight:ease,
     pivot,back,north,yaw:Math.PI*north,travelled,phase:travelled/stride%1};
}
function contactShadow(){
  const n=48,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;++i){
    const r=Math.hypot((i%n+.5)/n-.5,(Math.floor(i/n)+.5)/n-.5)*2;
    data.set([255,255,255,Math.round(255*(1-smooth(r))**1.6)],4*i);
  }
  const map=new T.DataTexture(data,n,n,T.RGBAFormat);
  map.magFilter=T.LinearFilter; map.needsUpdate=true;
  const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    color:0x201819, map, transparent:true, opacity:.45, depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
  plane.rotation.x=-Math.PI/2; plane.scale.set(.95,1.42,1);
  plane.position.y=.003;plane.renderOrder=4;
  return plane;
}
function free(group) {
  const all=new Set(), images=new Set();
  group.removeFromParent();
  group.traverse(o=>{
    if(!o.isMesh)return;
    all.add(o.geometry);if(o.skeleton)all.add(o.skeleton);
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      all.add(m);
      for(const value of Object.values(m))if(value?.isTexture){all.add(value);if(value.image?.close)images.add(value.image);}
    }
  });
  for(const a of all)a.dispose();for(const i of images)i.close();
}
// Build a compact sole probe once from the actual ankle-height vertices of the
// exported mesh, not from a bounding box of the undeformed rig. Per-frame probes
// follow the skin and the rig. Limit sampling to bound work for dense boots.
function probeSoles(model){
  const v=new T.Vector3(),soles=[],box=new T.Box3();
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.attributes.position)return;
    const count=mesh.geometry.attributes.position.count;
    for(let i=0;i<count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(v);
    }
  });
  if(!(box.max.y-box.min.y>1.35&&box.max.y-box.min.y<2.2&&Math.abs(box.min.y)<.17))
    throw Error('Pedestrian does not use a grounded human scale in metres');
  model.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.attributes.position)return;
    const indices=[],count=mesh.geometry.attributes.position.count;
    for(let i=0;i<count;i++) {
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      if(v.y<=box.min.y+.075)indices.push(i);
    }
    if(!indices.length)return;
    const cap=Math.min(320,indices.length);
    for(let i=0;i<cap;i++)soles.push({mesh,index:indices[Math.floor(i*indices.length/cap)]});
  });
  return {count:soles.length,height:box.max.y-box.min.y,min(){
    let bottom=Infinity;
    for(const {mesh,index} of soles){
      mesh.getVertexPosition(index,v).applyMatrix4(mesh.matrixWorld);
      bottom=Math.min(bottom,v.y);
    }
    return bottom;
  }};
}
// The authored clips only walk/idle. To turn without skate, hold one ankle in
// world coordinates while the other steps around it. Keep the body's original
// bend direction, conserve femur/shin lengths and preserve each shoe's pitch.
function turningRig(model){
  const hips=model.getObjectByName('Hips');
  const legs=['Left','Right'].map(side=>['UpLeg','Leg','Foot'].map(name=>model.getObjectByName(side+name)));
  if(!hips||legs.flat().some(x=>!x?.isBone))return {apply(){},reset(){}};
  const up=new T.Vector3(0,1,0),rest=hips.position.clone();
  const sorted=legs.flat().map(b=>[b,new T.Quaternion()]);
  let applied=false;
  const v=o=>o.getWorldPosition(new T.Vector3());
  const q=o=>o.getWorldQuaternion(new T.Quaternion());
  const orient=(o,goal)=>{o.quaternion.copy(q(o.parent).invert().multiply(goal));o.updateMatrixWorld(true);};
  const steer=(bone,child,target)=>{
    const a=v(bone), from=v(child).sub(a).normalize(),toward=target.clone().sub(a).normalize();
    orient(bone,new T.Quaternion().setFromUnitVectors(from,toward).multiply(q(bone)));
  };
  function reset(){
    if(!applied)return;
    hips.position.copy(rest);
    for(const [bone,save] of sorted)bone.quaternion.copy(save);
    applied=false;
  }
  function apply(path,root){
    if(!(path.pivot>0&&path.pivot<1))return;
    const step=path.pivot*6,k=Math.floor(step),f=step-k;
    // First leading foot switches on the return leg. Yaw uses actual travel
    // direction; a turn is six arcs, not a single rotation on two flat feet.
    const lead=path.back?1:0;
    const heading=t=>{const f=smooth(t<=.5?0:t>=5.5?1:t/6);return Math.PI*(path.back?1-f:f);};
    const targets=legs.map(([thigh,knee,foot],i)=>{
      const swinging=(k+lead)%2===i;
      const yaw=swinging?
        T.MathUtils.lerp(heading(k-.5),heading(k+1.5),smooth(f)):
        heading(k===0?0:k===5?6:k+.5);
      const delta=yaw-path.yaw;
      const ankle=v(foot).sub(root.position).applyAxisAngle(up,delta).add(root.position);
      if(swinging)ankle.y+=.052*Math.sin(Math.PI*f)**2;
      const roll=new T.Quaternion().setFromAxisAngle(up,delta).multiply(q(foot));
      return {ankle,roll,delta};
    });
    applied=true;rest.copy(hips.position);for(const [bone,save] of sorted)save.copy(bone.quaternion);
    hips.position.x+=((k+lead)%2===0?-1:1)*.023*Math.sin(Math.PI*f)**2;
    hips.position.y-=.017*Math.sin(Math.PI*path.pivot)**2;
    hips.updateMatrixWorld(true);
    legs.forEach(([upper,lower,foot],i)=>{
      const {ankle,roll,delta}=targets[i];
      const a=v(upper),b=v(lower),c=v(foot);
      const upperLen=a.distanceTo(b),lowerLen=b.distanceTo(c);
      const direction=ankle.clone().sub(a);
      const d=clamp(direction.length(),Math.abs(upperLen-lowerLen)+.00001,upperLen+lowerLen-.00001);
      direction.normalize();
      const along=(upperLen**2-lowerLen**2+d*d)/(2*d);
      const bend=b.sub(a).projectOnPlane(c.sub(a).normalize()).normalize();
      bend.applyAxisAngle(up,.5*delta).projectOnPlane(direction).normalize();
      const goal=a.addScaledVector(direction,along).addScaledVector(bend,Math.sqrt(Math.max(upperLen**2-along**2,0)));
      steer(upper,lower,goal);steer(lower,foot,ankle);orient(foot,roll);
    });
  }
  return {reset,apply};
}
export async function loadPedestrian(opts={}){
  const url=opts.url??new URL('./assets/ginkgo-walker.glb?v=south1',import.meta.url).href;
  const gltf=await new GLTFLoader().loadAsync(url);
  try{return rigPedestrian(gltf,opts);}catch(err){free(gltf.scene);throw err;}
}
export function rigPedestrian({scene:model,animations},{fixed=null,stride=STRIDE}={}){
  const find=name=>animations.find(clip=>clip.name.toLowerCase()===name)||
      animations.find(clip=>clip.name.toLowerCase().includes(name));
  const walkClip=find('walk'),idleClip=find('idle');
  if(!walkClip?.duration||!idleClip?.duration||!(stride>.45&&stride<2.5))throw Error('Expected an in-place walk and idle');
  const soles=probeSoles(model),turn=turningRig(model);
  const root=new T.Group(),rig=new T.Group(),shadow=contactShadow();
  root.name='银杏路 · 行人';root.add(rig,shadow);rig.add(model);
  let meshes=0,skinned=0;
  model.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=true;o.receiveShadow=true;meshes++;if(o.isSkinnedMesh){skinned++;o.frustumCulled=false;}
  });
  const mixer=new T.AnimationMixer(model);
  const move=mixer.clipAction(walkClip).play(),idle=mixer.clipAction(idleClip).play();
  let elapsed=0, idleTime=0, pace=1,closed=false, state;
  const pinned=Number.isFinite(fixed)&&fixed>=0&&fixed<86400;
  function setPose(t,breath,walking){
    turn.reset();
    const path=sampleWalk(t,stride);
    const weight=path.weight*walking;
    idle.setEffectiveWeight(1-weight); move.setEffectiveWeight(weight);
    idle.time=breath%idleClip.duration;move.time=path.phase*walkClip.duration;
    mixer.update(0);
    root.position.set(path.x,GROUND,-path.z);root.rotation.y=path.yaw;
    rig.position.y=0;root.updateMatrixWorld(true);
    turn.apply(path,root);
    const correction=GROUND-soles.min();
    rig.position.y=clamp(correction,-.11,.11);rig.updateMatrixWorld(true);
    state={...path,weight,t,correction,groundError:rig.position.y-correction};
  }
  function blocks(x,z,previous){
    const d=Math.hypot(x-state.x,z-state.z);
    return d<.60 && (!previous||d<Math.hypot(previous.x-state.x,previous.z-state.z));
  }
  function update(dt,player){
    if(closed||pinned||!(dt>0))return false;
    // Animation deltas, not an independent calendar. Actively yield to a player
    // in this lane. No detour that teleports people around a stationary camera.
    const step=Math.min(dt,.12), dx=player.x-X, dz=player.z-state.z;
    const ahead=(state.north>.5?dz:-dz);
    const target=state.travelled<LEG&&Math.abs(dx)<.65&&ahead>0&&ahead<1.14?smooth((ahead-.76)/.38):1;
    pace+=clamp(target-pace,-step*4,step*3.4);
    elapsed+=step*pace; idleTime+=step;
    setPose(elapsed,idleTime,pace);return true;
  }
  function inspect(camera,mode){
    if(!mode)return;
    // Arc on the street side so the observer never clips the lamps and shrubs.
    const bias=mode===2?.52:.65, angle=bias+(Math.PI-2*bias)*state.north;
    const ratio=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    const close=mode===2, dist=close?clamp(.51/ratio,.78,1.49):clamp(1.44/ratio,1.65,4.3);
    const targetY=GROUND+soles.height*(close?.832:.54);
    const x=root.position.x+dist*Math.sin(angle), z=root.position.z+dist*Math.cos(angle);
    camera.position.set(x,close?targetY+.03:1.32,z);
    camera.lookAt(root.position.x,targetY,root.position.z);
  }
  function dispose(){
    if(closed)return;closed=true;
    mixer.stopAllAction();mixer.uncacheRoot(model);free(root);
  }
  setPose(pinned?fixed:0,pinned?fixed:0,1);
  return {root,update,blocks,dispose,inspect,pinned,
    snapshot:()=>({...state,meshes,skinned,height:soles.height,probes:soles.count,
        walk:walkClip.duration,idle:idleClip.duration})};
}
