import {release} from './release-street-model.js';
import * as T from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
export async function loadMart(){
 const gltf=await new GLTFLoader().loadAsync(new URL('./assets/xile-mart.glb?v=south1',import.meta.url).href);
 const model=gltf.scene;
 model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model),d=bounds.getSize(new T.Vector3());
 let meshes=0;
 model.traverse(o=>{
  if(!o.isMesh)return;
  meshes++;o.receiveShadow=true;o.castShadow=true;
  for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   if(mat.name==='glass'){mat.depthWrite=false;mat.forceSinglePass=true;o.castShadow=false;}
  }
 });
 if(![d.x,d.y,d.z,bounds.min.y].every(Number.isFinite)||meshes<5||d.x<5.8||d.x>6.8||d.y<4.2||d.y>5.2||d.z<4.85||d.z>6.6||Math.abs(bounds.min.y)>.20){release(model);throw Error('Mart mesh does not fit the existing street footprint')}
 model.position.set(-7.7,0,-7.2);
 model.name='Yinxing Mart • authored GLB';
 return {model,meshes,bounds:[d.x,d.y,d.z]};
}
