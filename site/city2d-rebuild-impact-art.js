// World-space, bounded game effects. Inputs are confirmed event IDs, never
// a free-running simulation or saved property records.
import {catalogItem,weaponClassOf,AMMO_120MM,AMMO_125MM,AMMO_40MM} from './city2d-gear-catalog.js';
import {effectSeed,noise,surfaceConsequence,validDamage,activeDamage,effectAt,facadeCondition} from './city2d-rebuild-damage.js';
import {cannonPoints} from './city2d-rebuild-armor-art.js';
import {groundPitch,heightFactor,upright} from './city2d-projection.js';
const tau=Math.PI*2;
const cap=n=>Math.max(0,Math.min(1,n));
const lerp=(a,b,q)=>a+(b-a)*q;
const choose=(list,q)=>list[Math.min(list.length-1,Math.floor(list.length*q))];
function ellipse(c,x,y,w,h,color,angle=0){
 if(!(w>0&&h>0))return;
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
}
function line(c,color,w,points){
 c.beginPath();c.moveTo(...points[0]);for(const v of points.slice(1))c.lineTo(...v);
 c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function shape(c,points,k,edge,width=.7){
 c.fillStyle=k;c.beginPath();c.moveTo(...points[0]);for(const v of points.slice(1))c.lineTo(...v);
 c.closePath();c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function halo(c,x,y,size,inside,outside,alpha){
 c.save();c.globalAlpha*=cap(alpha);
 const g=c.createRadialGradient(x,y,0,x,y,size);
 g.addColorStop(0,inside);g.addColorStop(.5,outside);g.addColorStop(1,'#ff962800');
 ellipse(c,x,y,size,size,g);c.restore();
}
export const caseProfiles=Object.freeze({
 rifle:{length:4.6,width:1.79,weight:.34,life:16500,body:'#c39247',rim:'#ffe3a2'},
 short:{length:3.3,width:1.86,weight:.26,life:14000,body:'#d5a44b',rim:'#ffecae'},
 long:{length:5.9,width:2.1,weight:.4,life:18500,body:'#b17f3c',rim:'#ffe39c'},
 hull:{length:6.3,width:2.74,weight:.32,life:16800,body:'#ab3b29',rim:'#ff9271'},
 tube:{length:7.5,width:4.48,weight:.55,life:19800,body:'#9e8159',rim:'#e0c598'},
 tank120:{length:16.2,width:5.6,weight:1,life:34000,body:'#a07b48',rim:'#efd49c'},
 tank125:{length:13.7,width:6.4,weight:1,life:34000,body:'#81644b',rim:'#e1b67b'}
});
export function casingType(model){
 const q=catalogItem(model),cls=weaponClassOf(model);
 if(q?.cannon)return q.ammo===AMMO_120MM?'tank120':q.ammo===AMMO_125MM?'tank125':null;
 if(cls==='launcher')return q?.ammo===AMMO_40MM?'tube':null;
 if(cls==='shotgun')return 'hull';
 if(cls==='sniper'||cls==='lmg')return 'long';
 if(cls==='pistol'||cls==='smg')return 'short';
 if(cls==='rifle'||!model)return 'rifle';
 return null;
}
export function drawCase(c,type,yaw=0,spin=0){
 const q=caseProfiles[type];if(!q)return;
 const k=q.length/2,h=q.width/2;
 const heavy=q.weight===1,lip=heavy?.92:.34;
 const edge='#392f24',neck=type==='rifle'||type==='long'?h*.62:h;
 c.save();c.rotate(yaw);c.scale(.8+Math.cos(spin)*.18,1);
 const g=c.createLinearGradient(0,-h,0,h);
 for(const [p,color] of [[0,edge],[.15,q.body],[.29,q.rim],[.47,q.body],[.81,edge],[1,q.body]])g.addColorStop(p,color);
 shape(c,[[-k,-h],[k*.47,-h],[k*.83,-neck],[k,-neck],[k,neck],[k*.83,neck],[k*.47,h],[-k,h]],g,edge,heavy?.58:.27);
 const cuff=type==='hull'?k*.7:lip*2;
 c.fillStyle='#d4a752';c.fillRect(-k,-h,cuff,h*2);
 c.fillStyle='#f8e3a3';c.fillRect(-k,-h*.83,cuff,h*.42);
 c.fillStyle=edge;c.fillRect(-k+lip*1.4,-h,lip*.51,2*h);
 ellipse(c,k,0,lip,neck,q.rim);ellipse(c,k+.12,.1,lip*.82,neck*.75,'#292a29');
 if(heavy){
  c.fillStyle=type==='tank120'?'#426e6c':'#8d4230';c.fillRect(-k*.53,-h,1.37,2*h);
  c.fillStyle='#f7e7af';c.fillRect(-k*.44,-h*.67,.62,.79);
  line(c,'#625546',.45,[[k*.34,h*.49],[k*.44,-h*.34],[k*.61,-h*.61]]);
  ellipse(c,-k,0,lip,h+.15,'#ab8353');ellipse(c,-k-.1,-.14,lip*.46,h*.54,edge);
 }
 c.restore();
}
// Height is independent of the pavement. Roll distance and bounce count are
// stable at low frame rates, even after a tab resumes with one large step.
function integrate(s,millis){
 const start=s.age;s.age+=millis;
 if(s.age<=0||s.age>=s.life)return;
 // Integrate whole fixed ticks, carrying the remainder in absolute age.
 const ticks=age=>Math.floor(Math.max(0,age)*.12+1e-8);
 const n=ticks(s.age)-ticks(start);
 for(let i=0;i<n;i++){
  const t=1/120;
  if(s.ground&&Math.hypot(s.vx,s.vy)<.38){s.vx=s.vy=0;break}
  s.x+=s.vx*t;s.y+=s.vy*t;s.spin+=s.vr*t;
  if(s.ground){
   const loss=Math.exp(-(s.heavy?3.1:5.5)*t);
   s.vx*=loss;s.vy*=loss;s.vr*=loss;s.yaw+=s.vr*t*.09;continue;
  }
  s.z+=s.vz*t-143*t*t;s.vz-=286*t;s.yaw+=s.vr*t*.57;
  if(s.z<=0){
   s.z=0;s.bounces++;s.vz*=-s.bounce;s.vx*=.71;s.vy*=.71;s.vr*=-.58;
   if(s.bounces>=(s.heavy?2:3)||s.vz<11){s.ground=true;s.vz=0}
  }
 }
}
export function spentCases(limit=48){
 const items=[];
 const spawn=shot=>{
  const model=shot.model??shot.item?.model,type=casingType(model),q=caseProfiles[type];
  if(!q||![shot.x,shot.y].every(Number.isFinite)||limit<=0)return null;
  const seed=effectSeed(shot.key),heavy=q.weight===1,dir=Math.atan2(shot.dy||0,shot.dx||0);
  const side=heavy?1:shot.side||1,turn=dir+side*(1.56+.8*noise(seed,1));
  const u=(heavy?96:42)+(heavy?22:21)*noise(seed,2);
  const record={key:shot.key,type,model,heavy,x:shot.x,y:shot.y,z:shot.z??(heavy?34:15),
   vx:Math.cos(turn)*u,vy:Math.sin(turn)*u,vz:(heavy?41:48)+22*noise(seed,3),
   vr:(heavy?5:13)*(noise(seed,4)>.5?1:-1),spin:noise(seed,5)*tau,yaw:dir+noise(seed,6),
   age:-(shot.delay??0),bounce:heavy?.29:.44,bounces:0,ground:false,life:q.life,color:q.body};
  if(shot.age>0)integrate(record,shot.age);
  if(record.age>=record.life)return null;
  if(items.length>=limit)items.shift();
  items.push(record);return record;
 };
 const step=dt=>{
  if(!(dt>0&&Number.isFinite(dt)))return items;
  for(let i=items.length-1;i>=0;i--){
   const q=items[i];integrate(q,dt*1000);
   if(q.age>=q.life)items.splice(i,1);
  }
  return items;
 };
 function draw(c,{reduced=false,airborne=null}={}){
  for(const s of items){
   if(s.age<0||airborne===s.ground||reduced&&!s.ground)continue;
   const q=caseProfiles[s.type],alpha=cap((s.life-s.age)/1150);
   c.save();c.globalAlpha*=alpha;c.translate(s.x,s.y);
   ellipse(c,1+s.z*.11,1+s.z*.06,q.length*.53,q.width*.58,'#2219104d',s.yaw);
   upright(c);c.translate(0,-s.z*heightFactor(c.orbit?groundPitch:.54));
   if(!s.heavy){
    // Keep the rim legible over light paving and flash once as it turns.
    const k=s.ground?1.25:1.52;
    c.scale(k,k);
    if(!reduced&&!s.ground&&Math.cos(s.spin)>.42){
     const gleam=c.createRadialGradient(0,0,0,0,0,q.length);
     gleam.addColorStop(0,'#fff3aeba');gleam.addColorStop(1,'#ffbe4400');
     ellipse(c,0,0,q.length,q.length,gleam);
    }
   }
   drawCase(c,s.type,s.yaw+(c.orbit||0),s.spin);c.restore();
  }
 }
 return {items,cap:limit,spawn,step,draw};
}
function bloom(c,s,fire,reduced){
 const {age,life,radius:r,seed}=s,t=age/(fire?life:700),q=1-t;
 const m=(.26+.84*(1-(1-Math.min(1,t/.37))**3))*q**.68;
 c.save();c.globalAlpha*=q**.69;
 c.translate(0,-r*(.13+t*(fire?.41:.82)));
 // Each crest owns one seed for the entire animation. The brighter core
 // follows its silhouette as the outer flame rolls into cooling smoke.
 const n=reduced?22:48;
 const crest=Array.from({length:n},(_,i)=>{
  const a=i*tau/n,cos=Math.cos(a),sin=Math.sin(a);
  const dart=Math.pow(noise(seed,i+220),3);
  const b=.3+.15*Math.cos(3*a+t*2.1)+.14*noise(seed,i+170)+
    dart*(.48+.44*Math.sin(i+t*2.5))*(.9-.41*sin);
  return [cos*b,Math.min(0,sin)*b*(fire?1.68:1.22)+Math.max(0,sin)*b*.63];
 });
 function plume(span,dy,color,ragged){
  const points=crest.map(([x,y],i)=>{
   const d=span*r*m*(1+ragged*noise(seed,i+360));
   return [x*d,y*d+r*dy];
  });
  shape(c,points,color);
 }
 if(!reduced)halo(c,0,-r*.09,r*1.12*m,'#ffe684','#ff6f1811',.87);
 plume(1.07,0,'#903218c2',.29);
 plume(1,.017,'#e44d13',.13);
 for(let i=0;i<(reduced?3:10);i++){
  const a=tau*noise(seed,i+90),k=r*m*(.11+.14*noise(seed,i+20));
  const x=Math.cos(a)*r*m*.34,y=Math.sin(a)*r*m*.28;
  c.save();c.translate(x,y);c.rotate(a);
  const g=c.createRadialGradient(-k*.44,0,.01,-k*.22,0,k*1.19);
  g.addColorStop(0,'#ffcb46');g.addColorStop(.45,'#ff851e');g.addColorStop(1,'#c7390c28');
  ellipse(c,0,0,k*1.2,k*(fire?.94:1.02),g);c.restore();
 }
 plume(.78,.05,'#ff9b16',.23);
 plume(.49,.06,'#ffe35b',.38);
 plume(.26,.08,'#fff8c3',.3);
 if(!reduced){
  halo(c,0,0,r*.68*m,'#fffeda','#ffe58902',.75);
  for(let i=0;i<18;i++){
   const a=noise(seed,i+310)*tau;
   const x=Math.cos(a),y=Math.sin(a)*.77-.24;
   const d=r*(.2+noise(seed,i+483))*Math.sqrt(t);
   const width=1.7+noise(seed,i+800)*1.7;
   c.save();c.translate(x*d*1.73,y*d*1.73);c.rotate(a+t*1.4);
   shape(c,[[0,-width*.58],[width*(2+noise(seed,i)*3),0],[0,width*.48],[-width*.7,0]],
    i%3?'#ffb42b':'#ffed92');c.restore();
  }
 }
 c.restore();
}
function burst(c,s,reduced){
 const {age,life,radius:r,kind,seed}=s;
 if(age<0||age>=life)return;
 const p=cap(age/life),fog=kind==='smoke',flash=kind==='flashbang',fire=kind==='burn',water=kind==='splash';
 const fade=(1-p)**1.4,hot=!fog&&!water;
 c.save();c.translate(s.x,s.y);
 const wave=cap(age/(flash?320:510)),size=(.12+.97*(1-(1-wave)**2))*r;
 if(wave<1&&!reduced&&!fog&&!fire){
  c.save();c.globalAlpha*=Math.pow(1-wave,1.35);c.lineWidth=1.25+3*(1-wave);
  c.strokeStyle=water?'#cef9fe':'#ffde98';
  c.beginPath();c.ellipse(0,0,size,size,0,0,tau);c.stroke();c.restore();
 }
 upright(c);
 if(hot&&!reduced&&age<290){
  halo(c,0,-r*.13,r*1.48,flash?'#fffcea':'#ffeeb6','#ffac4259',.83*cap(1-age/290));
 }
 if(flash){
  if(!reduced)for(let i=0;i<9;i++){
   const a=i*tau/9,b=r*fade*(.37+noise(seed,i)),x=Math.cos(a),y=Math.sin(a);
   line(c,'#fff7d0',.55+fade*1.72,[[x*4,y*4],[x*b,y*b]]);
  }
  c.restore();return;
 }
 const smokeColors=fog?['#b9c4c8','#e1e4df','#8c9c9f','#d4d9d3']:
  water?['#cfe0e2','#e8f7f4','#b5d7db']:['#786d62','#493f3a','#aba595','#625c53','#3f3e3c'];
 if(!water)for(let i=0;i<(reduced?5:fog?18:13);i++){
  const u=cap((p-(fog?.18:.045)*noise(seed,i+10))*1.13);
  if(u<=0)continue;
  const a=noise(seed,i)*tau,speed=(.2+.5*noise(seed,i+20))*u**.46;
  const x=r*(Math.cos(a)*speed+.26*u),y=-r*(.09+u*(.47+noise(seed,100+i)*.96)-Math.sin(a)*speed*.57);
  const b=r*(.13+.26*noise(seed,i+30))*(.4+Math.sqrt(u)*1.65);
  c.save();c.globalAlpha*=Math.sin(u*Math.PI)**(fog?.74:.44)*(fog?.66:.71);
  ellipse(c,x,y,b,b*.84,choose(smokeColors,noise(seed,i+40)));
  ellipse(c,x-b*.1,y-b*.42,b*.68,b*.49,fog?'#eff1e93c':'#e9dac735');c.restore();
 }
 if(hot&&age<(fire?life:700))bloom(c,s,fire,reduced);
 if(!reduced&&!fog&&age<1450){
  for(let i=0;i<22;i++){
   const t=age/(720+700*noise(seed,600+i));if(t>=1)continue;
   const a=noise(seed,504+i)*tau,k=r*(.4+.97*noise(seed,30+i));
   const x=Math.cos(a)*k*t,y=Math.sin(a)*k*t*.55-4*t*(1-t)*r*(.45+noise(seed,80+i));
   c.save();c.globalAlpha*=cap((1-t)*2);c.translate(x,y);c.rotate(a+t*5);
   if(water)ellipse(c,0,0,1.5,3,'#d6f4fc');
   else if(i%3===0)line(c,'#ffcc5a',1.82,[[0,0],[-4,0]]);
   else shape(c,[[-2.9,0],[0,-1.9],[2,1],[0,2.3]],i%2?'#4e443b':'#685347','#443e36',.6);
   c.restore();
  }
 }
 c.restore();
}
export function bursts(limit=8){
 const items=[];
 const spawn=blast=>{
  if(![blast.x,blast.y].every(Number.isFinite)||limit<=0)return null;
  const kind=blast.kind||'blast',age=(blast.age||0)-(blast.delay||0);
  const life=({smoke:4600,flashbang:340,burn:4200,splash:1420})[kind]??2180;
  if(age>=life)return null;
  const q={x:blast.x,y:blast.y,radius:Math.min(96,Math.max(2,blast.radius||46)),
   seed:effectSeed(blast.key||blast.model),kind,age,life};
  if(items.length>=limit)items.shift();items.push(q);return q;
 };
 return {cap:limit,items,spawn,step(dt){
  if(!(dt>0&&Number.isFinite(dt)))return items;
  for(let i=items.length-1;i>=0;i--)if((items[i].age+=dt*1000)>=items[i].life)items.splice(i,1);
  return items;
 },draw(c,{reduced=false}={}){for(const q of items)burst(c,q,reduced)}};
}
function brokenEdge(seed,r,n,phase=0){
 return Array.from({length:n},(_,i)=>{
  const a=i*tau/n+phase,d=r*(.82+.32*noise(seed,i));
  return [Math.cos(a)*d,Math.sin(a)*d];
 });
}
export function drawStrike(c,event,kind=event.material,scale=1){
 const {radius,seed}=event;
 if(kind==='water')return;
 const glass=kind==='glass',wood=kind==='wood',metal=kind==='metal';
 const r=(.78+.25*noise(seed,84))*radius*scale;
 c.save();c.rotate(noise(seed,91)*tau);
 if(wood){
  for(let i=0;i<6;i++){
   const y=(noise(seed,i)*2-1)*r;
   line(c,i%2?'#6f442a':'#ffe2ac',.5,[[0,y],[(noise(seed,i+4)-.6)*r*8,y+r*.15]]);
  }
 }else if(!metal){
  const n=glass?9:5;
  for(let i=0;i<n;i++){
   c.save();c.rotate(i*tau/n+noise(seed,i)*.48);
   const len=r*(glass?2.8:1.32)*(1+noise(seed,i+4));
   line(c,glass?'#d6edee':'#47372eb5',glass?.48:.39,[[.5,0],[len*.61,r*.22],[len,-r*.24]]);
   if(glass&&i%2===0)line(c,'#e6f5f0',.38,[[len*.5,r*.18],[len*.76,r*.8]]);
   c.restore();
  }
 }
 const color=metal?'#a5b7bc':glass?'#b7e1e9':wood?'#bd8051':'#958674';
 shape(c,brokenEdge(seed,r,11),color,metal?'#495257':'#564439',.48);
 shape(c,brokenEdge(seed+2,r*.66,10),'#322b28','#463b35',.26);
 ellipse(c,0,0,r*.37,r*.48,'#191e21');
 line(c,metal?'#eaf5ed':'#fbe2b4',r*.14,[[-r*.73,r*.15],[-r*.48,r*.52],[0,r*.8]]);c.restore();
}
export function drawCrater(c,event){
 const {radius:r0,seed}=event;
 const r=r0*.66;
 c.save();
 ellipse(c,0,0,r*1.26,r*1.22,'#251a1130');
 const rim=brokenEdge(seed,r*1.12,24);
 shape(c,rim,'#625649','#3f352f',.8);
 for(let i=0;i<18;i++){
  const a=tau*noise(seed,i),v=1.05+.47*noise(seed,i+16),k=.6+noise(seed,i+55)*2.4;
  const x=r*v*Math.cos(a),y=r*v*Math.sin(a);
  if(i%4===0)line(c,'#392c27aa',.83,[[x*.58,y*.58],[x*.88,y*.88-3],[x,y],[x*1.12,y*1.16]]);
  ellipse(c,x,y,k*1.43,k,i%2?'#5a4737':'#927b60',a);
 }
 shape(c,brokenEdge(seed+1,r*.97,22),'#a28a66','#baa181',.91);
 shape(c,brokenEdge(seed+2,r*.9,25),'#4d4235','#74614b');
 c.save();c.translate(0,2);
 shape(c,brokenEdge(seed+3,r*.75,22),'#292725');
 ellipse(c,0,-1,r*.54,r*.44,'#191b1b');c.restore();
 for(let i=0;i<35;i++){
  const a=noise(seed,i+90)*tau,v=r*(.52+noise(seed,i)*.52),k=1.1+noise(seed,i+52)*2.6;
  c.save();c.translate(v*Math.cos(a),v*Math.sin(a));c.rotate(a+.2);
  shape(c,[[-k,0],[0,-k],[k*.79,k*.4],[-.18*k,.8*k]],i%3?'#6e5c49':'#a48a6b','#3e352b',.36);
  line(c,'#b59677',.54,[[-k*.9,0],[0,-k],[k*.52,-k*.18]]);c.restore();
 }
 c.restore();
}
// Use the unbaked overlay so a repair never invalidates an entire town's
// cached street atlas and two buildings cannot share a damaged texture.
export function drawWallDamage(c,m,i,j,angle,rows){
 if(!rows?.length)return;
 const [left,top,w,d]=m.rect;
 const corners=[[0,d],[w,d],[w,0],[0,0]],co=Math.cos(angle),si=Math.sin(angle);
 const pt=([x,y])=>[(x-w/2)*co-(y-d)*si,((x-w/2)*si+(y-d)*co)*groundPitch];
 for(const {event:p,face:f} of rows){
  const k=[3,1,2,0][f.face],A=pt(corners[k]),B=pt(corners[(k+1)%4]);
  if(B[0]<=A[0]+.25)continue;
  const span=k%2?d:w;
  const u=[f.x-left,d-f.y+top,w-f.x+left,f.y-top][k];
  c.save();c.translate(i+A[0],j+A[1]);c.transform((B[0]-A[0])/span,(B[1]-A[1])/span,0,1,0,0);
  const H=Math.min(64,Math.max(30,m.spec?.levels*54||56));
  c.beginPath();c.rect(0,-H,span,H);c.clip();
  c.translate(u,-(p.strength?12:8+noise(p.seed,401)*17));
  if(!p.strength){drawStrike(c,p,f.kind,1.3);c.restore();continue}
  const scale=cap(1-f.distance/(p.radius+1)),r=(10+p.strength*5.8)*(.62+.38*scale);
  shape(c,brokenEdge(p.seed+93,r*1.47,21),'#39302bb3');
  shape(c,brokenEdge(p.seed+64,r,16),'#6b6158','#382f28',1.14);
  if(p.strength>=2){
   const debond=brokenEdge(p.seed+15,r*.73,15);
   shape(c,debond,'#1e2426','#c2a483',1.7);
   c.save();c.beginPath();for(const point of debond)c.lineTo(...point);c.closePath();c.clip();
   for(let j=-3;j<=2;j++){
    line(c,'#373d3f',3.2,[[-r,j*6],[r,j*6]]);
    for(let i=-2;i<=1;i++){
     const x=i*12+5*(j%2);line(c,'#746557',1,[[x,j*6],[x,j*6+5]]);
    }
   }
   if(f.kind==='glass')line(c,'#8facb3',1.7,[[-r,0],[r,0]]);
   c.restore();
  }
  for(let i=0;i<12;i++){
   c.save();c.rotate(noise(p.seed,i+33)*tau);
   const len=r*(1.07+.84*noise(p.seed,i));
   line(c,'#302c29',1.16,[[r*.45,0],[r*.86,-1],[len*.78,3],[len,0]]);
   line(c,'#decca4',.63,[[r*.72,0],[r*.84,1],[len*.78,4]]);
   c.restore();
  }
  c.restore();
 }
}
export function drawField(c,p){
 if(p.material==='water')return;
 if(p.kind==='chip'){
  if(!p.facades.length||!c.orbit)drawStrike(c,p);
  return;
 }
 if(p.crater)drawCrater(c,p);
 else if(p.kind==='burn'||p.strength>0){
  shape(c,brokenEdge(p.seed,p.radius*.6,18),'#3d2c25aa');
  ellipse(c,0,0,p.radius*.42,p.radius*.4,'#29211ee0');
 }
 if(p.strength&&!c.orbit)for(const f of p.facades){
  c.save();c.translate(f.x-p.x,f.y-p.y);
  c.rotate([0,Math.PI,.5*Math.PI,-.5*Math.PI][f.face]);
  c.translate(10,0);const r=7+p.strength*4;
  shape(c,brokenEdge(p.seed,r*1.13,15),'#473c35c9');
  shape(c,brokenEdge(p.seed+12,r*.77,11),'#282725','#a48a62');
  for(let i=0;i<7;i++){
   c.save();c.rotate(i*1.2);
   line(c,'#342f2a',1.2,[[r*.64,0],[r,3],[r*1.5,-1]]);c.restore();
  }
  c.restore();
 }
}
function drawByRoom(c,rows,cam){
 for(const p of rows){
  if(cam&&(p.x<cam.left-165||p.x>cam.right+165||p.y<cam.top-165||p.y>cam.bottom+165))continue;
  c.save();c.translate(p.x,p.y);drawField(c,p);c.restore();
 }
}
const empty=Object.freeze({depth:0,speed:1});
export function arrivalTime(e){
 const spec=catalogItem(e.item?.model??e.model);
 return e.kind==='throw'?520:e.kind==='wreck'?0:spec?.cannon?164:spec?.class==='launcher'?145:55;
}
export function createImpactDisplay({cases=spentCases(),blasts=bursts()}={}){
 let surface=[],room=null,lastFrame=null,stopped=false;
 const recent=new Set(),local=new Map(),walls=new Map(),gates=new Map();
 function reset(){
  cases.items.length=0;blasts.items.length=0;recent.clear();local.clear();walls.clear();gates.clear();surface=[];lastFrame=null;
 }
 function frame(t,now,place,rows,paused=false,cues=[],reduced=false){
  if(place!==room){reset();room=place}
  const dt=stopped||paused||lastFrame===null?0:Math.max(0,t-lastFrame)/1000;
  if((paused||stopped)&&lastFrame!==null)for(const [id,end] of gates)gates.set(id,end+Math.max(0,t-lastFrame));
  lastFrame=t;stopped=paused;
  if(dt>0){cases.step(dt);blasts.step(dt)}
  if(!Number.isFinite(now))return;
  for(const e of cues)accept(e,e.age,t,{reduced});
  const world=Math.floor(now),all=new Map();
  for(const [key,p] of local){
   if(p.until<=world||p.at>world)local.delete(key);
   else if(!gates.has(key)||t>=gates.get(key))all.set(key,p);
  }
  for(const p of activeDamage(rows,world,place)){
   if(!gates.has(p.id)||t>=gates.get(p.id))all.set(p.id,p);
  }
  for(const [id,until] of gates)if(t>=until)gates.delete(id);
  surface=[...all.values()];walls.clear();
  for(const event of surface)for(const face of event.facades){
   if(!walls.has(face.door))walls.set(face.door,[]);
   walls.get(face.door).push({event,face});
  }
 }
 function accept(e,age,t,{reduced=false}={}){
  if(!e||stopped||e.room!==room||typeof e.key!=='string'||e.key.length>100||e.key.startsWith('local-')||
     recent.has(e.key)||!Number.isFinite(age)||age<0||![e.x,e.y,e.dx,e.dy].every(Number.isFinite))return false;
  const model=e.item?.model??e.model,q=catalogItem(model),a=Math.atan2(e.dy,e.dx);
  if(!model||!q&&!weaponClassOf(model))return false;
  if(recent.size>=320)recent.delete(recent.values().next().value);
  recent.add(e.key);
  if(e.kind==='shot'&&casingType(model)){
   const heavy=q?.cannon,port=heavy?cannonPoints(model,a,180)?.port:null;
   const x=port?.[0]??(8*Math.sign(Math.cos(a)||1)+5*Math.cos(a));
   const y=port?.[1]??5*Math.sin(a);
   cases.spawn({x:e.x+x,y:e.y+y,z:port?.[2]??16,model,key:e.key,dx:e.dx,dy:e.dy,
    age:reduced?Math.max(age,2100):age,delay:heavy?180:24});
  }
  const p=validDamage(e.surface)&&e.surface.id===e.key&&e.surface.room===room?e.surface:surfaceConsequence(e);
  if(!p)return true;
  if(local.size>=160)local.delete(local.keys().next().value);
  local.set(p.id,p);
  const delay=arrivalTime(e);
  if(age<delay)gates.set(p.id,t+delay-age);
  if(p.material==='water'||p.kind!=='chip'){
   blasts.spawn({x:p.x,y:p.y,key:e.key,radius:p.radius,kind:p.material==='water'?'splash':p.kind,age,delay});
  }
  return true;
 }
 function drawGround(c,cam,reduced){
  c.fieldDamage=walls;drawByRoom(c,surface,cam);
  cases.draw(c,{reduced,airborne:false});
 }
 function drawAir(c,reduced){
  cases.draw(c,{reduced,airborne:true});blasts.draw(c,{reduced});
 }
 return {frame,accept,reset,drawGround,drawAir,terrain:(x,y,place)=>place===room&&surface.length?effectAt(surface,x,y):empty,
  condition:key=>facadeCondition(surface,key),surface:()=>surface,cases,blasts};
}
