// Silver Ginkgo walking study. Coordinates are V29 x,y,-z.
import * as T from './vendor/three.module.min.js';
import {illuminate} from './daylight.js?v=m47-room1';
import {mesh,ground,curbSkirts,pavementDetails,groundShade,EYE,noise,home} from './geometry.js?v=m47-south';
import {draw as drawBay} from "./bays.js?v=m47-south";
import {addSouth} from './south.js?v=m47-south';
import {mountVehicleFleet} from './vehicle-fleet.js?v=m47';
export function createScene(canvas,atlas,mart=null,stream=false){
const renderer=new T.WebGLRenderer({canvas,antialias:innerWidth>=680,powerPreference:'default'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.12,145);
scene.fog=new T.FogExp2(0xb1c3cb,.023);
const vec=p=>new T.Vector3(p.x,p.y,-p.z), pt=(x,y,z)=>({x,y,z});

function sheet(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
const materials=new Map();
const parts=new Map(),storefront=new Map();
let batch=parts;
function material(kind){
 const common={vertexColors:true,side:T.DoubleSide,roughness:.79,metalness:.03};
 const i=['asphalt','limestone','pavement','brick'].indexOf(kind);
 if(i>=0){
  const sw=atlas.naturalWidth/2,sh=atlas.naturalHeight/2;
  const tile=sheet(512,512,(c,w,h)=>c.drawImage(atlas,(i%2)*sw+2,Math.floor(i/2)*sh+2,sw-4,sh-4,0,0,w,h));
  tile.wrapS=tile.wrapT=T.MirroredRepeatWrapping;tile.anisotropy=4;
  const bump=tile.clone();bump.colorSpace=T.NoColorSpace;
  Object.assign(common,{map:tile,bumpMap:bump,bumpScale:i===0?.012:.018,roughness:i===0?.76:.94});
 }
 if(kind==='glass'||kind==='lit'||kind==='office'){
  Object.assign(common,{roughness:.19,metalness:.27});
  if(kind!=='glass')Object.assign(common,{emissive:kind==='lit'?0xffbe77:0xb5d6ff,emissiveIntensity:0});
 }
 if(kind==='lens')Object.assign(common,{emissive:0xffcd81,emissiveIntensity:0,roughness:.38});
 if(kind==='bay')Object.assign(common,{map:bayMap,roughness:.24,metalness:.02,emissiveMap:bayMap,emissive:0xffddae,emissiveIntensity:0});
 if(kind==='ink')return new T.MeshBasicMaterial({map:letters,side:T.DoubleSide,transparent:true,depthWrite:false});
 if(kind==='shade')return new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 return new T.MeshStandardMaterial(common);
}
function colorAlpha(fill){
 if(fill.startsWith('rgba')){const [r,g,b,a]=fill.slice(5,-1).split(',').map(Number);return [new T.Color('rgb('+[r,g,b].join(',')+')'),a];}
 return [new T.Color(fill.slice(0,7)),fill.length===9?parseInt(fill.slice(7),16)/255:1];
}
function poly(vs,fill,kind='solid',uvs){
 const [color,a]=colorAlpha(fill);if(a<1)kind='shade';
 if(!batch.has(kind))batch.set(kind,{position:[],uv:[],color:[]});
 const buf=batch.get(kind);
 for(let i=2;i<vs.length;i++)for(const j of [0,i-1,i]){
   const {x,y,z}=vs[j];buf.position.push(x,y,-z);
   const uv=uvs?.[j]||[x/2.85,z/2.85];buf.uv.push(...uv);
   buf.color.push(color.r,color.g,color.b);if(kind==='shade')buf.color.push(a);
 }
}
// Derive row counts from this slice; keep gutters and original cell resolution.
const labels=[],bays=[];
const atlasFaces=mesh.concat(curbSkirts).filter(f=>!f.sprite);
const labelCount=atlasFaces.filter(f=>{
 const l=f.sign||f.regionSign||f.smallSign;
 return l&&!(f.normal?.[2]>0);
}).length;
const bayCount=atlasFaces.reduce((count,f)=>count+(f.panels?.bays?.length||0),0);
const labelRows=4*Math.ceil((labelCount+1)/4);
const bayRows=2*Math.ceil((Math.ceil(bayCount/8)+1)/2);
function sign(b,n){
 if(n[2]>0) return;
 const width=(b.signW||b.w)*.87,h=.56;
 const x=b.x-width*.5,y=b.signY-h*.5,z=b.front-.046;
 const i=labels.length;labels.push(b);
 const lo=1-(i+1)/labelRows,hi=1-i/labelRows;
 poly([pt(x,y,z),pt(x+width,y,z),pt(x+width,y+h,z),pt(x,y+h,z)],'#ffffff','ink',[[0,lo],[1,lo],[1,hi],[0,hi]]);
}
function local(surface,h0,h1,v0,v1,lift,fill,kind){
 const [a,b,,d]=surface.vertices,n=surface.normal;
 function point(u,v){return {
   x:a.x+(b.x-a.x)*u+n[0]*lift,
   y:a.y+(d.y-a.y)*v+n[1]*lift,
   z:a.z+(b.z-a.z)*u+n[2]*lift
 }}
 poly([point(h0,v0),point(h1,v0),point(h1,v1),point(h0,v1)],fill,kind);
}
function face(f){
 const n=f.normal||[0,0,-1];
 const texture=f.facadeKind,uv=texture?f.vertices.map(p=>[(Math.abs(n[0])>.5?p.z:p.x)/2.85,p.y/2.85]):null;
 poly(f.vertices,texture?'#f1eee4':f.fill,f.lens?'lens':(texture||'solid'),uv);
 const label=f.sign||f.regionSign||f.smallSign;
 if(label)sign(label,n);
 if(f.tower){
   const {look,floors,bays,seed}=f.tower;
   for(let r=0;r<floors;r++){
     const a=(r+.15)/floors,b=(r+.84)/floors;
     local(f,.015,.985,a-.03/floors,a,.016,look.trim);
     for(let c=0;c<bays;c++){
       const l=(c+.115)/bays,h=(c+.885)/bays;
       local(f,l,h,a,b,.012,look.glass,'glass');
       const occupancy=noise(seed+r*47.3+c*3.1);
       local(f,l,h,a+.39/floors,b-.01/floors,.020,noise(seed+r*19+c)>.74?'#83a4b5':'#66859a',
         occupancy>.88?'lit':occupancy<.14?'office':'glass');
       local(f,l,h,a,a+.075/floors,.028,look.ribbon);
     }
   }
 }
 if(!f.panels)return;
 f.panels.forEach((o,i)=>{
   // Dense brick joints must stay behind the sign (46 mm) and recessed bays (42 mm).
   const d=.004+i*Math.min(.00024,.032/Math.max(1,f.panels.length-1));
   poly(o.vertices.map(p=>pt(p.x+d*n[0],p.y+d*n[1],p.z+d*n[2])),o.fill,o.material==='glass'?'glass':'trim');
 });
 for(const bay of f.panels.bays||[]){
   const surface={vertices:bay.hole,normal:n};
   local(surface,0,1,0,1,.042,'#283634');
   const index=bays.length;bays.push(bay);
   const u=index%8/8,v=1-Math.floor(index/8)/bayRows;
   poly(bay.hole.map(p=>pt(p.x+n[0]*.047,p.y,p.z+n[2]*.047)),'#ffffff','bay',
      [[u,v-1/bayRows],[u+.125,v-1/bayRows],[u+.125,v],[u,v]]);
   local(surface,-.025,1.025,-.045,.01,.080,'#d2ccb9');
 }
}
for(const f of ground){
 const t=f.wetPatches?'asphalt':['#d3cdbc','#d2c9b4','#d9d7b8','#d8cdb5','#ece1c7','#b7b09e'].includes(f.fill)?'pavement':null;
 poly(f.vertices,t?(t==='asphalt'?'#c7c8ca':'#e8e3d7'):f.fill,t||'ground');
}
for(const f of pavementDetails)poly(f.vertices,f.fill,'ground');
for(const f of groundShade)poly(f.vertices.map(v=>pt(v.x,Math.max(.049,v.y),v.z)),f.fill);
// Isolate the low-resolution storefront so it can stay usable until its GLB is ready.
for(const f of mesh.concat(curbSkirts)){
 if(f.sprite||mart&&f.pilotAsset==='mart')continue;
 batch=stream&&f.pilotAsset==='mart'?storefront:parts;
 face(f);
}
if(mart)scene.add(mart.model);
const bayMap=sheet(2048,bayRows*256,c=>{
 bays.forEach((bay,i)=>{
   c.save();c.translate((i%8)*256,Math.floor(i/8)*256);c.beginPath();c.rect(0,0,256,256);c.clip();drawBay(c,bay);c.restore();
 });
});
const letters=sheet(768,labelRows*96,(c,w,h)=>{
 labels.forEach((b,i)=>{
  const y=i*96;c.fillStyle='#fff8e2';c.textAlign='center';c.font='bold 58px "Noto Sans CJK SC",sans-serif';
  const ratio=768/(96*(b.signW||b.w)*.87/.56);
  c.save();c.translate(w*.5,y);c.scale(ratio,1);
  c.fillText(b.name,0,61,715/ratio);c.font='bold 21px sans-serif';c.fillText(b.tag,0,87,685/ratio);c.restore();
 });
});
const placeholder=new T.Group();
if(storefront.size)scene.add(placeholder);
for(const collection of [parts,storefront])for(const [kind,piece] of collection){
 const g=new T.BufferGeometry();
 for(const id of ['position','color','uv'])g.setAttribute(id,new T.Float32BufferAttribute(piece[id],id==='uv'?2:(kind==='shade'&&id==='color'?4:3)));
 g.computeVertexNormals();g.computeBoundingSphere();
 const obj=new T.Mesh(g,materials.get(kind)||material(kind));obj.castShadow=['solid','brick','limestone'].includes(kind);materials.set(kind,obj.material);obj.receiveShadow=kind!=='ink'&&kind!=='shade';
 (collection===parts?scene:placeholder).add(obj);
}
// Replace each V28 billboard with a seeded crown volume and clusters of cut-out leaves.
let seed=61;const rand=()=>noise(++seed);
const foliage=sheet(96,96,(c,w,h)=>{
 c.fillStyle='#ffffff';
 for(let i=0;i<65;i++){const a=rand()*6.283,d=Math.sqrt(rand())*36;c.beginPath();c.ellipse(48+d*Math.cos(a),48+d*Math.sin(a),3+rand()*3,6+rand()*3,a,0,6.284);c.fill();}
});
const leaves=new T.MeshStandardMaterial({map:foliage,side:T.DoubleSide,alphaTest:.51,roughness:.92});
const transforms=[],colors=[],cores=[],coreColor=[],ranges=[];
for(const t of mesh.filter(f=>f.sprite==='tree')){
 ranges.push({x:t.x,z:t.z,core:cores.length,leaf:transforms.length});
 const close=Math.abs(t.x)<6&&t.z>=0&&t.z<25;
 const blade=close&&t.z>9&&t.z<9.5;
 for(let j=0;j<(close?22:8);++j){
   const a=rand()*6.283,b=rand()*2-1,r=t.r*Math.sqrt(1-b*b),s=t.r*(.20+.13*rand());
   const o=new T.Object3D();
   o.position.set(t.x+r*(blade?.39:.60)*Math.cos(a),t.y+b*t.r*.55+(t.r>.5?.36:0)+(blade?.32:0),-t.z+r*(blade?.38:.60)*Math.sin(a));
   o.rotation.set(rand(),a,rand());o.scale.set(s,s*1.21,s);if(blade)o.scale.multiplyScalar(.80);o.updateMatrix();
   cores.push(o.matrix.clone());coreColor.push(new T.Color(t.side).multiplyScalar(.80+.25*b));
   if(close)for(let k=0;k<9;k++){
      const leaf=new T.Object3D();leaf.position.copy(o.position).add(new T.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(s*(blade?1.02:1.66)));
      leaf.rotation.set(rand()*3,rand()*3,rand()*3);leaf.scale.set(s*1.45,s*1.49,1);if(blade)leaf.scale.multiplyScalar(.81);leaf.updateMatrix();
      transforms.push(leaf.matrix.clone());colors.push(new T.Color(t.fill).multiplyScalar(.82+.34*b+.34*rand()));
   }
 }
}
function forest(geom,mat,poses,colors,shadow){
 const o=new T.InstancedMesh(geom,mat,poses.length);poses.forEach((m,i)=>{o.setMatrixAt(i,m);o.setColorAt(i,colors[i])});
 o.receiveShadow=true;o.castShadow=shadow;scene.add(o);return o;
}
const crownCores=forest(new T.IcosahedronGeometry(.76,0),new T.MeshStandardMaterial({roughness:.99}),cores,coreColor,true);
const crownLeaves=forest(new T.PlaneGeometry(),leaves,transforms,colors,true);
const shopLights=new T.Group();
const lighting=illuminate(renderer,scene,mesh,materials,mart||(stream?{model:shopLights}:null));
const {sun,setWeather}=lighting;
const updateSouth=addSouth(scene,materials);
let interior=null;
const vehicleFleet=mountVehicleFleet(scene);
let fleetNight=-1;
const fleetTimer=setInterval(()=>{if(!interior)frame()},80);
const onWeather=event=>{
 const detail=event.detail;
 if(setWeather(detail?.style||detail?.weather||detail)){syncLight();frame()}
};
window.addEventListener('xile:weather',onWeather);
const initialWeather=window.XileExploreWeather?.state?.();
if(initialWeather)setWeather(initialWeather.style||initialWeather.weather);
function syncLight(){
 const night=(materials.get('lens')?.emissiveIntensity||0)/1.4;
 updateSouth(night);
 if(Math.abs(night-fleetNight)>.015){vehicleFleet.setNight(night);fleetNight=night;}
 interior?.setNight?.(night);
}
function worldLight(ms){
 if(!lighting.worldLight(ms))return false;
 syncLight();return true;
}
function showInterior(next){
 interior=next;
 project(canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight);
 syncLight();
}
syncLight();
let sedan=null;
function installParkedCar(model,binding){
 sedan=binding;
 scene.add(model);sun.shadow.needsUpdate=true;
}
const pose={...home};
let walker=null,inspectMode=0;
const mountWalker=person=>{walker=person;scene.add(walker.root);sun.shadow.needsUpdate=true;};
const inspectWalker=mode=>{inspectMode=mode;};
const walkerMoved=()=>{sun.shadow.needsUpdate=true;};
let eyeOffset=0,magnification=1;
function setView(height,zoom){
 eyeOffset=height;
 if(zoom===magnification)return;
 magnification=zoom;
 project(canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight);
}
function frame(cameraPose=pose){
 if(disposed||document.hidden||document.fullscreenElement?.dataset.interior==='true'||
    !document.fullscreenElement?.contains(canvas))return;
 Object.assign(pose,cameraPose);
 camera.position.set(pose.x,EYE+eyeOffset,-pose.z);camera.rotation.set(pose.pitch,-pose.a,0,'YXZ');
 if(interior){
   renderer.render(interior.scene,camera);
   return;
 }
 updateSouth.setVisibleAround(pose.z);
 vehicleFleet.update(performance.now());
 // Recenter the outdoor shadow frustum in steps without changing sun direction.
 const target=sun.target.position;
 if(Math.max(Math.abs(pose.x-target.x),Math.abs(-pose.z-target.z))>6){
   const dx=Math.round(pose.x/6)*6-target.x,dz=-Math.round(pose.z/6)*6-target.z;
   sun.position.x+=dx;sun.position.z+=dz;target.x+=dx;target.z+=dz;
   sun.shadow.needsUpdate=true;
 }
 if(inspectMode)walker?.inspect(camera,inspectMode);
 else sedan?.camera(camera,pose);
 renderer.render(scene,camera);
}
function resize(width=innerWidth,height=innerHeight){
 // Keep screenshot/detail parity: preserve native resolution at common sizes,
 // and bound only extreme backing-store allocation, not frame rate.
 const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(2304000/(width*height)));
 renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);
 project(width,height);
 frame();
}
function project(width,height){
 const f=magnification*Math.min(width*.87,height*(interior?.85:1.08));
 camera.aspect=width/height;camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*f)));camera.updateProjectionMatrix();
 camera.projectionMatrix.elements[9]=-.04;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
let disposed=false,stopDistrict,started=false;
function redraw(){
 sun.shadow.needsUpdate=true;
 if(!interior&&!disposed)frame();
}
function streamDistrict(){
 if(started||disposed||!document.fullscreenElement?.contains(canvas)||!(stream||mart))return;
 started=true;
 if(!mart)import('./asset-mart.js?v=m47-south').then(async ({loadMart})=>{
   if(disposed||!document.fullscreenElement?.contains(canvas))return;
   const asset=await loadMart();
   if(disposed||!document.fullscreenElement?.contains(canvas)){
     const resources=new Set();
     asset.model.traverse(o=>{
       if(!o.isMesh)return;
       resources.add(o.geometry);
       for(const m of [o.material].flat()){
         resources.add(m);
         for(const t of Object.values(m))if(t?.isTexture)resources.add(t);
       }
     });
     for(const r of resources){if(r.isTexture)r.image?.close?.();r.dispose()}
     return;
   }
   asset.model.add(shopLights);scene.add(asset.model);
   placeholder.removeFromParent();
   for(const part of placeholder.children)part.geometry.dispose();
   placeholder.clear();
   canvas.dataset.martAsset='blender-glb';
   canvas.dataset.martMeshes=String(asset.meshes);
   redraw();
 }).catch(err=>console.warn('Keeping the base storefront',err));
 import('./district-assets.js?v=m47-room1').then(({mountDistrict})=>{
   if(!disposed&&document.fullscreenElement?.contains(canvas))stopDistrict=mountDistrict({scene,canvas,ranges,cores:crownCores,leaves:crownLeaves,redraw});
 }).catch(err=>console.warn('Keeping the base street',err));
}
if(mart)streamDistrict();
function dispose(){
 walker?.dispose();walker=null;inspectMode=0;
 if(disposed)return;
 disposed=true;stopDistrict?.();
 clearInterval(fleetTimer);
 window.removeEventListener('xile:weather',onWeather);
 vehicleFleet.dispose();
 const textures=new Set();
 scene.traverse(item=>{
   if(!item.isMesh)return;
   item.geometry.dispose();
   for(const material of Array.isArray(item.material)?item.material:[item.material]){
    for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
    material.dispose();
   }
   if(item.isInstancedMesh)item.dispose();
 });
 textures.forEach(t=>{t.image?.close?.();t.dispose()});lighting.dispose();
 renderer.dispose();renderer.forceContextLoss();
}
return {streamDistrict,showInterior,mountWalker,inspectWalker,walkerMoved,setView,frame,resize,dispose,pose,worldLight,installParkedCar};
}
