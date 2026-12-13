(() => {
 'use strict';
 // One-way lane centers. All endpoints are outside the walkable district.
 const routes=[
  [-19.87, 1,6.3,4.2,'#a64f50','compact'],
  [-18.13,-1,5.5,9.0,'#b1b7b0','van'],
  [ 18.13, 1,6.7,33.0,'#314c57','compact'],
  [ 19.87,-1,6.0,43.2,'#e1d1a0','compact'],
  [-19.87, 1,6.3,28.4,'#668d8e','compact'],
  [ 19.87,-1,6.0,16.1,'#a6957b','compact'],
 ];
 const min=-20,max=50,length=max-min;
 const extents=Object.freeze({compact:[.69,1.31],van:[.73,1.49]});
 const cars=routes.map(([x,heading,maxSpeed,phase,fill,body],id)=>{
  const [halfW,halfL]=extents[body];
  return {id,sprite:'traffic',x,z:heading===1?min+phase:max-phase,y:.45,heading,fill,body,halfW,halfL,fade:1,velocity:maxSpeed,maxSpeed,braking:false};
 });
 function tick(dt,pedestrians,parked=[]){
  if(!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(dt,.045);
  const earlier=cars.map(car=>({...car})); // Read from one tick; result is independent of car-array order.
  for(const car of cars){
   let limit=car.maxSpeed,remaining=Infinity;
   const stopFor=(gap,pace)=>{
    if(gap<0)return;
    remaining=Math.min(remaining,gap);
    limit=Math.min(limit,Math.sqrt(Math.max(0,2*9*gap+pace*pace)));
   };
   for(const pt of pedestrians){
    if(Math.abs(pt.x-car.x)>car.halfW+.43)continue;
    const d=(pt.z-car.z)*car.heading;
    if(d>=-car.halfL-.36)stopFor(Math.max(0,d-car.halfL-.50),0);
   }
   for(const other of parked){
    if(Math.abs(other.x-car.x)>car.halfW+other.halfW+.16)continue;
    const d=(other.z-car.z)*car.heading;
    if(d>=-car.halfL-other.halfL)stopFor(Math.max(0,d-other.halfL-car.halfL-.30),0);
   }
   for(const next of earlier){
    if(next.id===car.id||next.x!==car.x)continue;
    const d=(next.z-car.z)*car.heading;
    if(d>0)stopFor(Math.max(0,d-next.halfL-car.halfL-.67),0);
   }
   const previousSpeed=car.velocity;
   car.velocity=limit>previousSpeed?Math.min(limit,previousSpeed+4.2*dt):Math.max(limit,previousSpeed-10.5*dt);
   const step=Math.min(car.velocity*dt,remaining);
   if(remaining<=.005)car.velocity=0;
   car.braking=limit<previousSpeed-.04||car.velocity===0;
   car.z+=car.heading*step;
   if(car.z>max)car.z-=length;
   if(car.z<min)car.z+=length;
   car.fade=Math.max(0,Math.min(1,(car.z-min)/2,(max-car.z)/2));
  }
 }
 function overlaps(x,z,r=.31){
  return cars.find(car=>Math.abs(x-car.x)<car.halfW+r&&Math.abs(z-car.z)<car.halfL+r)||null;
 }
 const actorsAt=new Map();
 function pedestrians(list,walkable){
  const out=[];
  for(const a of list){
   if(!walkable(a.x,a.z))continue;
   const previous=actorsAt.get(a.uid);
   const car=overlaps(a.x,a.z,.28);
   let act=a;
   if(car){
    if(previous&&Math.hypot(previous.x-a.x,previous.z-a.z)<1.75&&!overlaps(previous.x,previous.z,.28))act={...a,x:previous.x,z:previous.z,walk:null};
    else{
     const tail=car.x+(a.x<=car.x?-1:1)*(car.halfW+.36);
     if(!walkable(tail,a.z)||overlaps(tail,a.z,.28))continue;
     act={...a,x:tail,walk:null};
    }
   }
   actorsAt.set(a.uid,{x:act.x,z:act.z});out.push(act);
  }
  return out;
 }
 window.XileTraffic=Object.freeze({tick,overlaps,pedestrians,list:()=>cars});
})();
