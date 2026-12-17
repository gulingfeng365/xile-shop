import {compilePhysicalBus,compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {certifiedCityBusSpecs} from './city2d-city-bus-certified.js';

// A once-surveyed blueprint can become unusable on a changing map.
// Revalidate only a single bounded, relevant blueprint per pump; while
// not yet validated on this exact world, it has no active status.
export function cityBusRegistry({specs=certifiedCityBusSpecs,verify=compilePhysicalBus}={}){
 let worldKey=null,success=new Map();
 const ensure=world=>{
  if(world!==worldKey){success=new Map();worldKey=world}
 };
 const near=(s,x,y,r)=>x>=s.bounds.west-r&&x<=s.bounds.east+r&&y>=s.bounds.north-r&&y<=s.bounds.south+r;
 const phaseOffset=(id,p)=>id.split('').reduce((s,c)=>(Math.imul(s,33)+c.charCodeAt(0))>>>0,5381)%p;
 const sample=(t,run)=>compiledPhysicalBusAt(t+phaseOffset(run.key,Math.round(run.cycleMs)),run);
 return {
  invalidate(world){worldKey=null;ensure(world)},
  pump(world,{x,y,radius=800}){
   ensure(world);
   const s=specs.find(q=>!success.has(q.key)&&near(q,x,y,radius));
   if(!s)return false;
   const route=verify(world,s);
   success.set(s.key,route??null);
   return true;
  },
  services(world){
   ensure(world);
   return specs.filter(s=>success.get(s.key)).flatMap(s=>s.stops.map((from,i)=>({
    from:from.name,to:s.stops[1-i].name,line:{name:s.name,mode:'公交',route:s.key,color:s.color,path:s.stops.map(p=>p.name)}
   })));
  },
  at(world,t,key){
   ensure(world);
   const q=success.get(key);
   return q&&Number.isFinite(t)&&t>=0?sample(t,q):null
  },
  nearby(world,t,x,y,radius=1700){
   ensure(world);
   if(!Number.isFinite(t)||t<0)return [];
   return specs.filter(q=>near(q,x,y,radius)&&success.get(q.key)).map(q=>sample(t,success.get(q.key)))
    .filter(q=>q&&Math.abs(q.x-x)<=radius&&Math.abs(q.y-y)<=radius)
  }
 };
}
