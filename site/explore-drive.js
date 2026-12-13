(() => {
 'use strict';
 const start={x:1.95,z:.55,a:0},width=.63,length=1.26;
 function create(){
  const car={...start,y:.45,body:'compact',fill:'#698c65',fade:1,braking:false,speed:0};
  let driving=false,lastBlocked=false;
  function bounds(pad=0){
   const s=Math.abs(Math.sin(car.a)),c=Math.abs(Math.cos(car.a));
   return {x:car.x,z:car.z,halfW:c*width+s*length+pad,halfL:s*width+c*length+pad,playerCar:true};
  }
  function overlaps(x,z,r=.24,x0=car.x,z0=car.z,yaw=car.a){
   const dx=x-x0,dz=z-z0,s=Math.sin(yaw),c=Math.cos(yaw);
   return Math.abs(dx*c-dz*s)<width+r&&Math.abs(dx*s+dz*c)<length+r;
  }
  function place(camera){camera.x=car.x;camera.z=car.z;camera.a=car.a;camera.pitch=0;}
  function toggle(camera,free){
   if(!driving){
    if(Math.hypot(camera.x-car.x,camera.z-car.z)>2.45)return 'far';
    driving=true;car.speed=0;place(camera);return 'in';
   }
   if(Math.abs(car.speed)>.65)return 'moving';
   const s=Math.sin(car.a),c=Math.cos(car.a);
   for(const side of [-1,1])for(const off of [0,-.52,.52]){
    const x=car.x+c*1.03*side+s*off,z=car.z-s*1.03*side+c*off;
    if(free(x,z)){driving=false;car.speed=0;camera.x=x;camera.z=z;camera.a=car.a;camera.pitch=0;return 'out';}
   }
   return 'no-room';
  }
  function physics(dt,throttle,steer,brake,clear){
   if(!driving)return;
   dt=Math.min(.045,Math.max(0,dt));if(!dt)return;
   const v=car.speed,goal=brake?0:throttle>.13?8.1*throttle:throttle<-.15?(v>.35?0:2.45*throttle):0;
   const accel=brake?19:Math.abs(goal)<Math.abs(v)?(throttle<-.15?13:3.1):5.0;
   const dv=Math.max(-accel*dt,Math.min(accel*dt,goal-v));
   const next=v+dv, yaw=car.a+Math.min(1,Math.abs(next)/2.2)*steer*Math.sign(next)*1.14*dt;
   const x=car.x+Math.sin(yaw)*next*dt,z=car.z+Math.cos(yaw)*next*dt;
   if(Math.abs(next)>.01&&!clear(x,z,yaw,overlaps)){
    car.speed=0;car.braking=true;lastBlocked=true;return;
   }
   Object.assign(car,{x,z,a:yaw,speed:next,braking:brake||goal===0&&Math.abs(v)>.35});lastBlocked=false;
  }
  return {car,bounds,overlaps,toggle,physics,place,isDriving:()=>driving,blocked:()=>lastBlocked,
   near:c=>Math.hypot(c.x-car.x,c.z-car.z)<2.45,
   reset:()=>{driving=false;lastBlocked=false;Object.assign(car,start,{speed:0,braking:false});}};
 }
 window.XileDrive=Object.freeze({create});
})();
