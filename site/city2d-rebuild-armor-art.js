// Orthographic garage vehicles. Every panel below is expressed in the
// existing chassis coordinates. The turret rotates independently, including
// its hatch and flash origin. Driving and parking continue to own the hull.
import {armoredVehicles} from './city2d-gear-catalog.js';
const byStyle=new Map(Object.values(armoredVehicles).map(q=>[q.garageStyle,q]));
const tau=2*Math.PI;
const rim='#182328',steel='#465258',glint='#adbec0',glass='#233941',sky='#75a6ad',amber='#e59542';
const low='#283331',tracks='#293338',tyre='#152125';
const ellipse=(n,point)=>Array.from({length:n},(_,i)=>point(Math.cos(i*tau/n),Math.sin(i*tau/n)));
const rotate=(angle,x,y,z=0)=>[Math.cos(angle)*x-Math.sin(angle)*y,Math.sin(angle)*x+Math.cos(angle)*y,z];
const transform=a=>q=>rotate(a,...q);
const tint=(value,key,mix)=>{
 const x=parseInt(value.slice(1),16),k=parseInt(key.slice(1),16);
 return '#'+[16,8,0].map(s=>Math.round(((x>>s)&255)*(1-mix)+((k>>s)&255)*mix).toString(16).padStart(2,'0')).join('');
};
export function vehicleIllustration(style){return byStyle.get(style)??null}
const art={
 'pt91-twardy':{nose:94,base:22,z:32,rise:13,hatch:36,back:-25,width:17.7,drums:6,tone:'#65724a',patch:'#344d39'},
 'leopard-2pl':{nose:99,base:23,z:33,rise:15,hatch:39,back:-33,width:20,drums:7,tone:'#686f55',patch:'#373f31'},
 'pl-01':{nose:86,base:21,z:27,rise:10,hatch:32,back:-29,width:18,drums:6,tone:'#6f7779',patch:'#424d55'}
};
export function cannonPoints(model,angle=0,age=Infinity){
 const s=art[model];if(!s||!Number.isFinite(angle))return null;
 const recoil=age<0||age>430?0:Math.max(0,1-age/430)*Math.min(1,age/48);
 const lid=age<60||age>690?0:Math.min(1,(age-60)/90,(690-age)/135);
 return {nose:rotate(angle,s.nose-recoil*7.5,0,s.z),port:rotate(angle,s.back+4,9,s.hatch),recoil,lid};
}
function prism(p,base,top,body,light,edge=rim){
 p.band(base,top,body,edge,.78);p.face(top,light,edge,.87);
}
function bandColors(color,dark,light){
 return [dark,color,light,color,color,dark,dark,dark];
}
function tread(p,d,l,w,s,spin,paint,dark,lit){
 const {face,stroke}=p,v=d*w;
 const contour=[[-l+6,v,3],[-l+19,v,.3],[l-17,v,.3],[l-2,v,10],[l-5,v,16],[-l+3,v,16],[-l+1,v,9]];
 face(contour,tracks,rim,1.48);
 const treadOffset=spin*8%6;
 for(let x=-l+14+treadOffset;x<l-12;x+=6)stroke([[x,v,.22],[x+1,v,3]],steel,1.3);
 const drum=(x,z,r,k)=>{
  const outer=ellipse(16,(u,a)=>[x+u*r,v,z+a*r]);
  face(outer,tyre,rim,.75);
  face(ellipse(12,(u,a)=>[x+u*r*.72,v,z+a*r*.72]),k,dark,.55);
  face(ellipse(8,(u,a)=>[x+u*r*.35,v,z+a*r*.35]),lit,rim,.55);
  stroke([[x,v,z],[x+Math.cos(spin)*r*.5,v,z+Math.sin(spin)*r*.5]],rim,.95);
 };
 drum(-l+8,9.5,5.4,dark);drum(l-8,11,5.9,dark);
 for(let i=0;i<s.drums;i++)drum(-l+19+(2*l-38)*i/(s.drums-1),7.15,6.75,i%2?dark:paint);
 const n=s.drums+2,N=l*2-8;
 for(let i=0;i<n;i++){
  const x=-l+4+N*i/n,X=-l+3+N*(i+1)/n,b=i===0||i===n-1?13:10;
  face([[x,v,20],[X,v,20],[X,v,b+1],[X-2,v,b],[x,v,b]],i%3?paint:dark,rim,.67);
  stroke([[x+.6,v,19.3],[X-.7,v,19.3]],lit,.75);
  stroke([[x+2,v,b+2],[x+2.2,v,b+2]],glint,1.24);
 }
}
function turret(p,model,angle,age,paint,dark,lit){
 const s=art[model],pt=model==='pt91-twardy',angular=model==='pl-01',t=transform(angle);
 const {nose,port,lid}=cannonPoints(model,angle,age);
 const end=Math.hypot(nose[0],nose[1]),z=s.z;
 const line=(a,b,k,n)=>p.stroke([t(a),t(b)],k,n),flat=(q,k,b=dark,w=.64)=>p.face(q.map(t),k,b,w);
 const top=s.base+s.rise;
 function barrel(){
  const draw=(lo,hi,r,tones)=>{
   for(let i=0;i<12;i++){
    const q=(x,j)=>[x,r*Math.cos(j*tau/12),z+r*Math.sin(j*tau/12)];
    const old=q(lo,i),next=q(lo,i+1);
    if(p.depth(...t(old))+p.depth(...t(next))<p.depth(...t([lo,0,z]))*2)continue;
    const k=tones[i<2?1:i<4?0:i<6?1:2];
    flat([old,q(hi,i),q(hi,i+1),next],k,k,.46);
   }
  };
  if(angular){
   const a=[[16,-6,z-4],[42,-4,z-3],[42,4,z-3],[16,6,z-4]].map(t);
   const b=[[16,-5,z+5],[42,-2,z+3],[42,2,z+3],[16,5,z+5]].map(t);
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    p.face([a[i],a[j],b[j],b[i]],dark,rim,.65);
   }
   p.face(b,lit,rim,.7);
  }
  draw(angular?39:15,end,2.42,[glint,steel,rim]);
  draw(end-34,end-24,3.47,[lit,paint,dark]);
  draw(end-4,end,3.12,[steel,dark,rim]);
  draw(21,31,4.35,[lit,dark,low]);
  for(const u of [end-37,end-32,end-23,end-7])draw(u,u+1,2.96,[lit,paint,dark]);
  if(p.depth(...nose)>p.depth(0,0,z))flat(ellipse(14,(u,v)=>[end,2.45*u,z+2.45*v]),rim,steel);
 }
 const toward=p.depth(...nose)>p.depth(0,0,z);
 if(!toward)barrel();
 const cut=angular?11:pt?10:6;
 const bottom=p.ring(s.back,26,s.width,s.base,cut).map(t);
 const cap=p.ring(s.back+(angular?7:3),angular?12:pt?18:20,s.width-(angular?8:pt?6:3.3),top,cut*.66).map(t);
 prism(p,bottom,cap,bandColors(paint,dark,lit),lit);
 for(const d of [-1,1]){
  const outside=s.width*d;
  if(p.depth(...t([0,outside,z]))<p.depth(0,0,z))continue;
  const e=angular?2:pt?5:4;
  for(let i=0;i<e;i++){
   const x=s.back+cut+i*(19-s.back-cut)/e,b=x+(19-s.back-cut)/e-1;
   const k=i%3?dark:s.patch;
   flat([[x,outside,s.base+1],[b,outside,s.base+1],[b-1,outside*.81,top-2],[x+1,outside*.81,top-2]],k,rim,.5);
   line([x+1.3,outside*.81,top-1.7],[b-.9,outside*.81,top-1.7],lit,.7);
  }
 }
 const ring=(x,y,r,h,k)=>flat(ellipse(pt?16:10,(u,v)=>[x+r*u,y+r*v,h]),k,rim);
 ring(-4,-4,7,top+.6,dark);ring(-4,-4,5.4,top+.72,paint);
 line([-7,-5,top+1.1],[-2,-5,top+1.1],rim,1.85);
 ring(4,6,4.3,top+.5,paint);
 flat([[6,-10,top+.9],[13,-10,top+.9],[13,-5,top+.9],[6,-5,top+.9]],dark);
 line([11,-9,top+1.3],[11,-6,top+1.3],sky,1.75);
 if(!angular){
  line([s.back+9,-9,top-2],[s.back+7,-9,top+17],rim,.92);
  line([s.back+7,-9,top+15],[s.back+7,-9,top+17],amber,1.15);
 }
 // The raised lid and case share the same transformed point and clock.
 if(lid>0){
  const x=s.back+4,b=s.hatch;
  flat([[x-2,5,b],[x+7,5,b],[x+7,13,b],[x-2,13,b]],rim,steel);
  flat([[x+7,5,b],[x+7,13,b],[x-2+lid*6,13,b+lid*10],[x-2+lid*6,5,b+lid*10]],paint,dark);
 }
 if(toward)barrel();
 return {nose,port};
}
function wheeled(p,vehicle,size,paint,dark,lit,brake,movement){
 const {side,end,face,stroke,ring}=p,[l,w,h,Z,rear,front,,,,,r]=size;
 const apc=vehicle.id==='tactical-apc',truck=vehicle.id==='armored-truck';
 const z=apc?Z*.78:Z;
 const axles=apc?[rear,rear+26,front-26,front]:[rear,front];
 const tail=truck?-16:-l+3,roofFront=apc?l-25:l-28;
 const turn=movement.steer||0,spin=movement.spin||0;
 for(const x of axles)p.wheel(x,-side*(w-3),r,x===front?turn:0,spin,false);
 prism(p,ring(-l,l,w-1,r*.7,4),ring(-l+1,l,w,h+1,5),bandColors(paint,dark,lit),paint);
 prism(p,ring(tail,roofFront+11,w-2,h,5),ring(tail+4,roofFront,w-5,z-3,5),bandColors(paint,dark,lit),lit);
 if(truck){
  p.box(-l+4,tail-2,w-2,h,11,dark,paint,2);
  for(let x=-l+7;x<tail-4;x+=7)stroke([[x,-w+4,h+11],[x,w-4,h+11]],steel,1.3);
 }
 const v=side*(w-.7),V=side*(w-4.2),c=apc?4:truck?2:3;
 for(let i=0;i<c;i++){
  const x=tail+5+i*(roofFront-tail-6)/c,b=x+(roofFront-tail-6)/c-2;
  const visor=apc&&i!==c-1,h0=visor?z-12:h+2;
  face([[x,v,h0],[b,v,h0],[b-2,V,z-6],[x+2,V,z-6]],glass,rim);
  stroke([[x+3,V,z-7],[b-2,V,z-7]],sky,1.15);
  stroke([[b,v,9],[b,v,h0]],rim,.85);
  stroke([[b-6,v,h0-3],[b-3,v,h0-3]],rim,1.9);
 }
 if(end>0)for(const d of [-1,1]){
  face([[roofFront+9,1*d,h+2],[roofFront+9,(w-7)*d,h+2],[roofFront+1,(w-9)*d,z-6],[roofFront+1,d,z-6]],glass,rim);
  stroke([[roofFront+2,d*2,z-7],[roofFront+2,d*(w-10),z-7]],sky,1.36);
 }
 const cap=ring(tail+4,roofFront,w-4,z-2,4);face(cap,lit,rim);
 for(let k=tail+10;k<roofFront-8;k+=8)stroke([[k,-w+7,z-1],[k,w-7,z-1]],paint,1.05);
 if(apc){
  for(const x of [-42,3,35]){
   face(ellipse(12,(u,v)=>[x+9*u,8*v,z-.4]),paint,dark);
   stroke([[x-4,-1,z],[x+4,-1,z]],rim,1.6);
  }
  stroke([[tail+9,-8,z-1],[tail+7,-9,z+14]],rim,1);
 }else for(const d of [-1,1])stroke([[tail+12,d*(w-8),z],[roofFront-5,d*(w-8),z]],rim,2);
 for(const x of axles){
  stroke([[x-r-3,v,r],[x-r,v,2*r+1],[x+r,v,2*r+1],[x+r+3,v,r]],dark,4.2);
  p.wheel(x,side*(w-.35),r,x===front?turn:0,spin,true);
 }
 for(let x=tail+3;x<l-5;x+=9)stroke([[x,v,h-2],[x+.15,v,h-2]],lit,1.8);
 const frontX=end*l;
 for(const d of [-1,1])stroke([[frontX,d*(w-10),h-4],[frontX,d*(w-5),h-4]],end===1?'#ffedbc':brake?'#ff3e24':'#8f3228',3.2);
 stroke([[frontX,-w+4,8],[frontX,w-4,8]],steel,3.55);
 if(end===1)for(let k=11;k<h-1;k+=2.5)stroke([[l,-w+12,k],[l,w-12,k]],rim,1.42);
}
export function drawArmoredBody(p,vehicle,size,yaw,color,brake,movement={}){
 const [l,w,h]=size,{ring,face,stroke,shade,side,end}=p;
 const s=art[vehicle.id],base=s?.tone??(vehicle.id==='tactical-apc'?'#5a6c57':'#525d61');
 const paint=/^#[0-9a-f]{6}$/i.test(color)?tint(base,color,.31):base;
 const dark=tint(paint,'#111d22',.39),lit=tint(paint,'#e6e5c0',.25);
 shade(-l,l,w);
 if(!s){wheeled(p,vehicle,size,paint,dark,lit,brake,movement);return}
 const sp=movement.spin||0;
 tread(p,-side,l,w,s,sp,paint,dark,lit);
 prism(p,ring(-l+3,l-5,w-4,8,6),ring(-l+5,l-12,w-1,s.base-1,8),bandColors(paint,dark,lit),paint);
 tread(p,side,l,w,s,sp,paint,dark,lit);
 const top=s.base;
 for(let i=0;i<8;i++){
  const u=-l+10+i*3.4;
  stroke([[u,-w+7,top],[u,w-7,top]],i%2?lit:dark,1.75);
 }
 for(const d of [-1,1]){
  const v=d*(w-6);
  stroke([[-l+9,v,top],[-l+35,v,top]],low,3);
  for(let j=0;j<5;j++){
   const u=-l+32+j*17;
   face([[u,v,top],[u+15,v,top],[u+13,v-6*d,top],[u+1,v-6*d,top]],j%2?lit:s.patch,dark,.55);
  }
  stroke([[l-11,v,top-2],[l-6,v-3*d,top-2]],'#fee2a7',2.5);
  if(end<0)stroke([[-l+2,v,15],[-l+2,v-d*7,15]],brake?'#ff5234':'#8a3327',2.9);
 }
 face([[32,-11,top],[l-15,-12,top],[l-12,7,top],[27,10,top]],lit,dark);
 stroke([[34,-7,top+1],[34,4,top+1]],glass,3.8);
 stroke([[34,-7,top+2],[34,4,top+2]],sky,1);
 const relative=Number.isFinite(movement.turretYaw)?movement.turretYaw-yaw:0;
 turret(p,vehicle.id,relative,movement.cannonAge??Infinity,paint,dark,lit);
}
