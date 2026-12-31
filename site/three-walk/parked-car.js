import {release} from './release-street-model.js';
import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

export const parking={x:1.43,z:6.95};
function clearance(x,z){
 const dx=Math.abs(parking.x-x)-.94, dz=Math.abs(parking.z-z)-2.31;
 return Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(0,Math.max(dx,dz));
}
export function carBlocks(x,z,r=.32,previous){
 // Rounded footprint; if streaming mounted a car around the player, allow exiting.
 const next=clearance(x,z);
 if(next>=r)return false;
 return !previous||next<=clearance(previous.x,previous.z)+1e-6;
}
export async function loadCar(){
 const asset=await new GLTFLoader().loadAsync(new URL('./assets/xile-sedan.glb?v=south1',import.meta.url).href);
 const model=asset.scene;
 model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model),d=bounds.getSize(new T.Vector3());
 let meshes=0;
 model.traverse(o=>{
  if(!o.isMesh)return;
  meshes++;o.receiveShadow=true;
  o.castShadow=(Array.isArray(o.material)?o.material:[o.material]).every(m=>!m.transparent);
 });
 if(![d.x,d.y,d.z,bounds.min.y].every(Number.isFinite)||meshes<4||d.x<4||d.x>5.2||d.y<1.15||d.y>1.8||d.z<1.62||d.z>2.35||Math.abs(bounds.min.y)>.15){release(model);throw Error('Parked vehicle has unexpected scale')}
 model.position.set(parking.x,.018,-parking.z);model.rotation.y=-Math.PI/2;
 model.name='Yinxing Road • civilian parked car';
 return model;
}
