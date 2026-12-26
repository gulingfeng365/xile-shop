// Silver Ginkgo sedan, preview-local, no inventory/ownership API.
// Physical metres; gameplay +Z is north, Three -Z is north, sedan GLB +X is the nose.
const PI=Math.PI, HALF=1.406, TRACK=.797, W=.95, L=2.345, TYRE=.344;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), axis=x=>clamp(Number.isFinite(x)?x:0,-1,1);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const local=(p,u,v)=>({x:p.x+u*Math.cos(p.a)+v*Math.sin(p.a),z:p.z-u*Math.sin(p.a)+v*Math.cos(p.a)});
const corners=[[-W,-L],[-W,L],[W,L],[W,-L]];

// Signed distance to a true oriented body, not a fixed box at the original parking spot.
function clearance(q,x,z){
 const dx=x-q.x,dz=z-q.z,s=Math.sin(q.a),c=Math.cos(q.a);
 const du=Math.abs(dx*c-dz*s)-W,dv=Math.abs(dx*s+dz*c)-L;
 return Math.hypot(Math.max(0,du),Math.max(0,dv))+Math.min(0,Math.max(du,dv));
}
function obstruction(q,people,colliders,bounds){
 const s=Math.sin(q.a),c=Math.cos(q.a);
 const X=W*Math.abs(c)+L*Math.abs(s),Z=W*Math.abs(s)+L*Math.abs(c);
 // Kerbs stop the car body, not just the centre. The two ramps are for pedestrians.
 if(q.x-X<bounds.left||q.x+X>bounds.right)return 'curb';
 if(q.z-Z<bounds.south||q.z+Z>bounds.north)return 'end';
 for(const p of people)if(clearance(q,p.x,p.z)<.50)return 'yield';
 for(const b of colliders){
   const w=(b.x1-b.x0)/2,h=(b.z1-b.z0)/2;
   const x=b.x0+w-q.x,z=b.z0+h-q.z;
   if(Math.abs(x)>w+X||Math.abs(z)>h+Z)continue;
   if(Math.abs(c*x-s*z)<=W+w*Math.abs(c)+h*Math.abs(s)&&
      Math.abs(s*x+c*z)<=L+w*Math.abs(s)+h*Math.abs(c))return 'object';
 }
 return '';
}
export function createDrive({parking={x:1.43,z:6.95},colliders=[],bounds={left:-33,right:33,south:-75,north:45}}={}){
 const spawn={x:parking.x,z:parking.z,a:PI,speed:0,steer:0,braking:false,roll:0};
 const car={...spawn};
 let driving=false,block='',hood=false;
 const near=p=>Math.hypot(p.x-car.x,p.z-car.z)<=2.45;
 const carBlocks=(x,z,r=.32,prev)=>{
   const d=clearance(car,x,z);
   return d<r&&(!prev||d<=clearance(car,prev.x,prev.z)+1e-6);
 };
 function dismount(free){
   for(const side of [-1,1])for(const v of [0,-.65,.65,-1.13,1.13]){
     const {x,z}=local(car,side*1.56,v);
     if(!carBlocks(x,z)&&free(x,z))return {x,z,a:car.a,pitch:0};
   }
   return null;
 }
 function stop(){car.speed=0;car.braking=false;car.steer=0;block='';}
 function toggle(p,free){
   if(!driving){
     if(!near(p))return 'far';
     stop();driving=true;hood=false;
     Object.assign(p,{x:car.x,z:car.z,a:car.a,pitch:0});
     return 'in';
   }
   if(Math.abs(car.speed)>.65)return 'moving';
   const next=dismount(free);
   if(!next)return 'no-room';
   stop();driving=false;hood=false;Object.assign(p,next);return 'out';
 }
 function update(p,dt,f,r,brake,people=[]){
   if(!driving)return false;
   const a=car.a,throttle=axis(f),steer=axis(r);
   // V24 acceleration, coast, braking, reverse and steering limits. Integrate in
   // substeps with a rear-axle bicycle model: no spinning while parked or tunneling.
   dt=clamp(Number.isFinite(dt)?dt:0,0,.10);
   const steps=Math.ceil(dt*90);
   for(let j=0;j<steps;j++){
     const delta=dt/steps,v=car.speed;
     const goal=brake?0:throttle>.13?8.1*throttle:throttle<-.15?(v>.35?0:2.45*throttle):0;
     const acc=brake?19:Math.abs(goal)<Math.abs(v)?(throttle<-.15?13:3.1):5;
     const speed=v+clamp(goal-v,-acc*delta,acc*delta);
     const travel=(v+speed)*delta*.5;
     car.steer+=clamp(steer*.505-car.steer,-delta*2.3,delta*2.3);
     car.braking=!!brake||goal===0&&Math.abs(v)>.35;
     if(Math.abs(travel)<1e-10){car.speed=speed;if(brake)block='';continue;}
     const yaw=clamp(travel*Math.tan(car.steer)/(HALF*2),-1.14*delta,1.14*delta);
     const rear=local(car,0,-HALF),mid=car.a+yaw*.5,b=car.a+yaw;
     const q={x:rear.x+Math.sin(mid)*travel+HALF*Math.sin(b),z:rear.z+Math.cos(mid)*travel+HALF*Math.cos(b),a:b};
     block=obstruction(q,people,colliders,bounds);
     if(block){car.speed=0;car.braking=true;break;}
     Object.assign(car,q,{speed,roll:(car.roll-travel/TYRE)%(2*PI)});
   }
   // Pointer look offset follows steering. Never overwrite the camera during an ordinary walk.
   p.x=car.x;p.z=car.z;p.a=car.a+clamp(wrap(p.a-a),-.82,.82);
   return true;
 }
 function reset(){driving=false;hood=false;block='';Object.assign(car,spawn);}
 return {car,near,carBlocks,toggle,update,reset,stop,dismount,
  isDriving:()=>driving,blocked:()=>block,isHood:()=>hood,
  switchView(){if(driving)hood=!hood;},
  footprint:()=>corners.map(([u,v])=>local(car,u,v))};
}

// The sedan has real authored wheel pivots. Keep the fixed red caliper meshes
// attached to the steering knuckle; only the tyre, rotor, rim and hub roll.
export function bindSedan(model,drive){
 const wheels=[];
 for(const tag of ['FL','FR','RL','RR']){
   const axle=model.getObjectByName('Axle_'+tag);
   if(!axle)throw Error('Missing sedan pivot '+tag);
   const rolling=axle.children.filter(o=>!o.material?.name?.includes('Chili Red')).map(o=>({o,rest:o.quaternion.clone()}));
   wheels.push({axle,rolling,front:tag[0]==='F',side:tag[1]==='L'?-1:1});
 }
 const brakeLights=[];
 model.traverse(o=>{if(o.isMesh&&o.name.startsWith('Shell_')&&o.material?.name==='Running Light')brakeLights.push(o.material);});
 function sync(){
   const c=drive.car;
   model.position.set(c.x,.018,-c.z);model.rotation.y=PI/2-c.a;
   for(const {axle,rolling,front,side} of wheels){
     const u=Math.tan(c.steer);
     axle.rotation.y=front?-Math.atan(u/(1-side*TRACK*u/(HALF*2))):0;
     for(const {o,rest} of rolling){o.quaternion.copy(rest);o.rotateZ(c.roll* -side);}
   }
   for(const light of brakeLights)light.emissiveIntensity=c.braking?4.5:1;
 }
 function camera(cam,p){
   if(!drive.isDriving())return;
   const car=drive.car;
   if(drive.isHood()){
     // Actual forward view over the bodywork. This GLB has no cabin mesh.
     const q=local(car,-.25,1.07);
     cam.position.set(q.x,1.34,-q.z);
     cam.rotation.set(-.145+clamp(p.pitch,-.32,.32),-p.a,0,'YXZ');
   }else{
     const dist=cam.aspect<.88?4.18:6.9,side=clamp(wrap(p.a-car.a),-.82,.82);
     const q=local({...car,a:car.a+side},0,-dist);
     // The chase camera stays clear of shops, sidewalk lamps and overhead blades.
     const ahead=local(car,0,1.35);
     cam.position.set(clamp(q.x,-2.52,2.52),2.46-clamp(p.pitch,-.23,.40)*1.98,-q.z);
     cam.lookAt(ahead.x,.69,-ahead.z);
   }
 }
 sync();return {sync,camera};
}
