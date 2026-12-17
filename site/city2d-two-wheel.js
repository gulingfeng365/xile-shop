import {upright,groundPitch,heightFactor} from './city2d-projection.js';

export const twoWheelTypes=Object.freeze({
 bike:Object.freeze({label:'自行车',top:150,accel:235,drag:380,turn:6.9,length:13,width:4,paint:'#c88340'}),
 ebike:Object.freeze({label:'电动自行车',top:210,accel:320,drag:350,turn:6.2,length:16,width:5,paint:'#4a9c83'}),
 moto:Object.freeze({label:'摩托车',top:350,accel:430,drag:335,turn:5.4,length:19,width:7,paint:'#8f597c'})
});
const curb=[.83,.64,.46],green=[.74,.66,.53];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// In the trial rack the model doubles as the local display ID. An owned
// projection instead needs an individual instance ID and an explicit model.
// This only chooses a visual/physical model; it does not authorize an asset.
export function twoWheelModel(vehicle){
 const id=vehicle?.id,model=vehicle?.model;
 if(typeof id!=='string'||!id)return null;
 if(model===undefined)return Object.hasOwn(twoWheelTypes,id)?id:null;
 return typeof model==='string'&&Object.hasOwn(twoWheelTypes,model)&&
   !Object.hasOwn(twoWheelTypes,id)?model:null;
}
export const twoWheelProps=vehicle=>{
 const {id,x,y,heading}=vehicle??{};
 const spec=twoWheelTypes[twoWheelModel(vehicle)];
 if(!spec||![x,y,heading].every(Number.isFinite))return null;
 return {id,x,y,c:Math.cos(heading),s:Math.sin(heading),halfLength:spec.length,halfWidth:spec.width,
  level:'surface',kind:'cycle'}
};
export function createTwoWheelRack(x,y){
 return Object.keys(twoWheelTypes).map((id,i)=>({id,x:x+[200,268,322][i],y:y+(i===0?195:199),heading:0,speed:0,roll:0}));
}
const sides=({x,y,heading})=>[-1,1].map(s=>[x-s*19*Math.sin(heading),y+s*19*Math.cos(heading)]);
export function cycleAccessPoint(vehicle,walker,{walkable,passage=()=>true}){
 return sides(vehicle).filter(([x,y])=>walkable(x,y)&&passage(x,y))
  .sort(([x,y],[a,b])=>Math.hypot(x-walker.x,y-walker.y)-Math.hypot(a-walker.x,b-walker.y))[0]??null;
}
export function cycleCanMount(vehicle,walker,{walkable,passage,clear}){
 if(!vehicle||!twoWheelModel(vehicle)||!walker||!walkable(walker.x,walker.y)||
    Math.hypot(vehicle.x-walker.x,vehicle.y-walker.y)>35||!clear(vehicle,vehicle))return false;
 const access=cycleAccessPoint(vehicle,walker,{walkable,passage});
 if(!access||Math.hypot(access[0]-walker.x,access[1]-walker.y)>29)return false;
 for(let t=.2;t<=1;t+=.2)
  if(!walkable(walker.x+(access[0]-walker.x)*t,walker.y+(access[1]-walker.y)*t))return false;
 return true
}
export function advanceCycle(vehicle,controls,time,{surface,clear}){
 const model=twoWheelModel(vehicle),spec=twoWheelTypes[model];if(!spec)throw new Error('unknown cycle');
 const dt=Number.isFinite(time)?clamp(time,0,.045):0;
 const moving=Number.isFinite(controls.x)&&Number.isFinite(controls.y)&&Math.hypot(controls.x,controls.y)>.12;
 const power=moving?clamp(Math.hypot(controls.x,controls.y),0,1):0;
 const material=surface(vehicle.x,vehicle.y);
 if(!material)return {...vehicle,speed:0,blocked:true};
 const index=Object.keys(twoWheelTypes).indexOf(model);
 const factor=material==='paved'?1:material==='sidewalk'?curb[index]:green[index];
 const preferred=moving?Math.atan2(controls.y,controls.x):vehicle.heading;
 const diff=Math.atan2(Math.sin(preferred-vehicle.heading),Math.cos(preferred-vehicle.heading));
 const heading=vehicle.heading+clamp(diff,-spec.turn*dt,spec.turn*dt);
 let cur={...vehicle,heading:clear(vehicle,{...vehicle,heading})?heading:vehicle.heading,blocked:false};
 // Integrate collision-bounded movement, never catch up for time a tab was hidden.
 const desired=spec.top*factor*power;
 const rate=controls.brake?-spec.drag*3:cur.speed>desired?-spec.drag:spec.accel;
 let speed=clamp(cur.speed+rate*dt,0,controls.brake?cur.speed:Math.max(cur.speed,desired));
 if(!controls.brake&&cur.speed<=desired)speed=Math.min(speed,desired);
 if(!controls.brake&&cur.speed>desired)speed=Math.max(speed,desired);
 for(let remain=speed*dt;remain>.001;){
  const q=Math.min(remain,3),next={...cur,x:cur.x+q*Math.cos(cur.heading),y:cur.y+q*Math.sin(cur.heading),roll:(cur.roll??0)+q};
  if(!clear(cur,next)){speed=0;cur.blocked=true;break}
  remain-=q;cur=next;
 }
 return {...cur,speed}
}
export function cycleCanDismount(vehicle,options){
 if(!vehicle||vehicle.speed>14)return null;
 return cycleAccessPoint(vehicle,vehicle,options)
}
export function drawTwoWheel(ctx,vehicle,rider=false){
 const model=twoWheelModel(vehicle),spec=twoWheelTypes[model];if(!spec)return;
 const a=vehicle.heading+(ctx.orbit||0),c=Math.cos(a),s=Math.sin(a),pitch=ctx.orbit?groundPitch:.53, rise=heightFactor(pitch);
 ctx.save();ctx.translate(vehicle.x,vehicle.y);upright(ctx);
 ctx.lineCap='round';ctx.lineJoin='round';
 const project=(u,z)=>[u*c,u*s*pitch-z*rise];
 const line=(ps,color,width)=>{
  ctx.beginPath();ctx.moveTo(...project(...ps[0]));for(const v of ps.slice(1))ctx.lineTo(...project(...v));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 };
 const spot=(u,z,r,color)=>{
  const [x,y]=project(u,z);
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
 };
 const wheel=model==='moto'?6.1:5.3,axle=spec.length-1;
 ctx.fillStyle='#4b423247';ctx.beginPath();ctx.ellipse(0,1,spec.length+4,3.2,a,0,Math.PI*2);ctx.fill();
 for(const p of [-axle,axle]){
  ctx.beginPath();
  for(let i=0;i<=16;i++){
   const t=i*Math.PI/8;const z=project(p+wheel*Math.cos(t),wheel+wheel*Math.sin(t));
   i?ctx.lineTo(...z):ctx.moveTo(...z)
  }
  ctx.lineWidth=model==='moto'?3:2;ctx.strokeStyle='#30333b';ctx.stroke();
  spot(p,wheel,1.2,'#d6d0b6');
 }
 line([[-axle,wheel],[-5,17],[6,15],[axle,wheel],[1,7],[-5,17]],spec.paint,model==='bike'?2.3:4.1);
 line([[axle,wheel],[7,18],[8,23],[11,24]],'#394449',2);
 line([[-10,18],[-4,18]],'#394449',3);
 if(model!=='bike')line([[-5,11],[5,12]],model==='moto'?'#e4b283':'#80e0ad',model==='moto'?6:4);
 if(model==='moto')spot(10,17,2.7,'#fff1b5');
 if(rider){
  const pedal=model==='bike'?Math.sin((vehicle.roll??0)*.33)*3:0;
  line([[-5,20],[1,13],[1+pedal,7]],'#4a5264',3.8);
  line([[-5,20],[-1,31],[9,23]],'#3b6674',4.5);
  spot(0,37,4.6,'#edb783');
  line([[-5,39],[-1,42],[4,39]],'#405363',3.6)
 }
 ctx.restore();
}
