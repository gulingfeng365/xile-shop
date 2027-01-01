// Side profiles for the game's two-dimensional character and inventory art.
// All lengths are illustration coordinates relative to the character's hand.
// Keep model, card and hand on the same profile and the same animation phase.
import {catalogItem} from './city2d-gear-catalog.js';

// Nose x, rear extent, fore-end length, material, magazine, outline, top detail.
const silhouettes={
 ak47:[53,20,34,'walnut','sweep','classic','post'],
 m4a1s:[59,19,36,'slate','rib','rail','hood'],
 m4a4:[52,18,35,'iron','rib','rail','handle'],
 famas:[47,17,29,'night','rear','bridge','bridge'],
 aug:[50,16,24,'sage','rear','swept','glass'],
 scarl:[55,19,40,'sand','rib','fold','hood'],
 galil:[53,20,33,'graphite','sweep','frame','post'],
 glock18:[21,5,17,'night','grip','square','notch'],
 usps:[30,5,20,'slate','grip','square','raised'],
 deagle:[28,6,25,'nickel','grip','bevel','notch'],
 p250:[20,4,16,'sand','grip','curve','notch'],
 fiveseven:[24,5,19,'sage','grip','vent','raised'],
 nova:[55,20,37,'sage','tube','field','bead'],
 xm1014:[54,18,38,'slate','tube','rail','low'],
 mag7:[40,12,32,'graphite','grip','box','low'],
 sawedoff:[34,10,24,'walnut','tube','sawn','bead'],
 spas12:[54,20,42,'iron','tube','cage','low'],
 mp9:[30,12,23,'sage','stick','frame','low'],
 mp5sd:[39,16,24,'slate','bow','solid','ring'],
 mac10:[26,11,17,'graphite','stick','wire','low'],
 ump45:[39,18,30,'night','stick','frame','hood'],
 p90:[36,15,28,'sage','top','oval','bridge'],
 vector:[37,15,26,'sand','drop','fold','low'],
 awp:[67,22,39,'sage','box','thumb','scope'],
 ssg08:[64,23,36,'sand','box','frame','scope'],
 scar20:[65,20,47,'sand','rib','fold','scope'],
 g3sg1:[66,21,44,'slate','box','solid','scope'],
 svd:[68,22,42,'walnut','bow','thumb','scope'],
 crosman1377:[31,6,24,'walnut','grip','pump','raised'],
 gamoswarm:[55,19,32,'night','bare','thumb','scope'],
 marauder:[56,21,33,'walnut','bare','field','scope'],
 umarexglock:[22,5,17,'iron','grip','square','notch'],
 redryder:[48,19,33,'cherry','bare','field','post'],
 m249:[58,21,35,'sand','case','solid','hood'],
 negev:[56,19,38,'sage','case','frame','handle'],
 pkm:[63,21,37,'walnut','case','thumb','post'],
 mg42:[62,20,53,'iron','drum','cage','post'],
 rpk:[61,20,36,'cherry','sweep','classic','post'],
 mgl:[41,16,31,'sage','rotor','fold','hood'],
 rpg7:[55,20,24,'walnut','bare','dart','glass'],
 at4:[51,23,37,'sage','bare','tube','raised'],
 m79:[40,18,29,'walnut','bare','field','ladder']
};
const colors={
 walnut:['#a05b30','#d99954','#562d22'],cherry:['#924629','#df8750','#50271f'],
 slate:['#455461','#899dab','#263038'],night:['#343e45','#74808b','#171f26'],
 iron:['#576065','#a7b2ba','#323b40'],graphite:['#4e5455','#888f8c','#25292d'],
 sage:['#616b4a','#a7ad78','#353c2e'],sand:['#b19770','#e1c194','#63513f'],
 nickel:['#99a6ac','#e3e9e4','#536069']
};
const raw=Object.create(null);
for(const [id,[nose,back,front,finish,feed,shape,top]] of Object.entries(silhouettes)){
 const weapon=catalogItem(id);
 raw[id]=Object.freeze({id,nose,back,front,finish,feed,shape,top,cls:weapon.class,
  suppressed:!!weapon.suppressed||id==='mp5sd'||id==='usps'||id==='m4a1s',
  compact:feed==='grip'&&id!=='mag7',wood:finish==='walnut'||finish==='cherry'});
}
export const illustratedModels=Object.freeze(raw);
const dark='#11191f',edge='#0e151b',steel='#52626c',light='#a8b6bc',shade='#25313a',brass='#d9a85f';
const whole=2*Math.PI;

function tools(c){
 function trace(a){
  c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
 }
 const path=(a,fill,ink=edge,w=.88)=>{
  c.beginPath();trace(a);c.closePath();c.fillStyle=fill;c.fill();
  if(ink){c.strokeStyle=ink;c.lineWidth=w;c.stroke()}
 };
 const box=(x,y,w,h,f,ink=null,size=.66)=>{
  c.fillStyle=f;c.fillRect(x,y,w,h);
  if(ink){c.strokeStyle=ink;c.lineWidth=size;c.strokeRect(x,y,w,h)}
 };
 const line=(a,col,w=.6)=>{
  c.beginPath();trace(a);c.lineWidth=w;c.strokeStyle=col;c.stroke();
 };
 const dot=(x,y,r,f)=>{
  c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,whole);c.fill();
 };
 function sheen(y,h,palette){
  const [mid,bright,low]=palette;
  if(!c.createLinearGradient)return mid;
  const g=c.createLinearGradient(0,y,0,y+h);
  for(const [n,v] of [[0,bright],[.16,mid],[.42,mid],[.75,low],[1,mid]])g.addColorStop(n,v);
  return g;
 }
 function pin(x,y,r=.63){
  dot(x,y,r+.11,dark);dot(x-.04,y-.06,r*.66,light);line([x-r/2,y+.19,x+r/2,y-.19],shade,.22);
 }
 return {box,path,line,dot,sheen,pin};
}

function magazine(c,p,t,body){
 const {box,path,line,pin,dot,sheen}=t;
 const curved=p.feed==='sweep'||p.feed==='bow';
 const x=p.feed==='rear'?-12:p.feed==='drop'?1:p.feed==='stick'&&p.id==='mac10'?-1:
   p.cls==='smg'?10:p.cls==='sniper'&&p.feed!=='rib'?8.6:10;
 const w=p.feed==='stick'?4:p.feed==='box'?8:5.7;
 const y=p.feed==='box'?10:p.feed==='sweep'?16:p.feed==='rear'?11:p.feed==='bow'?15:p.feed==='stick'?18:14;
 if(p.feed==='case'){
  path([8,2,22,2,22,14.5,19,16,8.6,15],sheen(2,14,colors.sage));
  box(8,4,14.1,2,shade,edge);
  for(const i of [10,18])box(i,6,1.8,8.1,'#282c28');
  for(let i=0;i<5;i++){box(9+i*2.4,1.6,1.5,2.6,brass,edge,.3);box(9+i*2.4,2,1.4,.55,'#f5db9c')}
  pin(14.9,10);return;
 }
 if(p.feed==='drum'||p.feed==='rotor'){
  const large=p.feed==='rotor',x=large?16:13,y=large?1.6:6.2,r=large?9:7.5;
  dot(x,y,r+1,edge);dot(x,y,r,body);dot(x,y,r-1.1,shade);
  for(let i=0;i<8;i++){
   const a=whole*i/8;
   dot(x+Math.cos(a)*(r-2.85),y+Math.sin(a)*(r-2.85),1.3,dark);
   dot(x+Math.cos(a)*(r-2.85),y+Math.sin(a)*(r-2.85)-.5,.7,steel);
  }
  pin(x,y,2);return;
 }
 if(['bare','tube','top','grip'].includes(p.feed))return;
 if(curved){
  c.beginPath();c.moveTo(x,1.5);c.quadraticCurveTo(x-.2,11,x+4.7,y);
  c.lineTo(x+10,y-2.6);c.quadraticCurveTo(x+5.4,8,x+w,1.5);c.closePath();
  c.fillStyle=sheen(1,y,colors.slate);c.fill();c.strokeStyle=edge;c.lineWidth=1;c.stroke();
  for(let i=1;i<=4;i++){
   c.beginPath();c.moveTo(x+i,4.3);c.quadraticCurveTo(x+i+.2,10,x+i+4.2,y-i*.48-1.1);
   c.strokeStyle=i%2?dark:'#82909a';c.lineWidth=.54;c.stroke();
  }
  line([x+4.7,y,x+10,y-2.6],dark,1.35);
 }else{
  const k=p.feed==='stick'?(p.id==='ump45'?-2:.8):p.feed==='rear'?-1.2:p.feed==='box'?0:1.8;
  path([x,1.5,x+w,1.5,x+w+k,y-.3,x+k,y],sheen(1,y,colors.slate));
  for(let i=0;i<3;i++)line([x+.9+i*w*.28,4.5,x+k+.9+i*w*.28,y-1.3],i===0?light:dark,.45);
  line([x+k-.35,y,x+k+w+.35,y-.2],dark,1.35);
 }
}
function stock(c,p,t,body,mid,lit,shadow){
 const {path,line,box,pin}=t,a=-p.back;
 if(p.compact||p.shape==='tube'||p.shape==='dart')return;
 if(p.shape==='wire'||p.shape==='frame'){
  line([0,-3.4,a+1,-3.4,a,6.8,a+2,6.8,-2,.4],dark,2.6);
  line([0,-3.8,a+1,-3.8,a,6.5],lit,.64);
  if(p.shape==='frame'){path([a,-3.8,a+7,-4.8,-3,-4,-2,-1,a,-1],mid);pin(a+2,-2.2)}
 }else if(p.shape==='thumb'){
  path([a,-3,a+6,-5.4,-3,-5.4,2,-3.7,0,1,a+6,.25,a+3,5.8,a,6],body);
  line([a+2,5.4,-2,4,0,7.4],shadow,2.8);line([a+2,4.6,-2,3.55],lit,.56);
  box(a+3,-6.4,9,2.2,shadow,dark);
 }else if(p.shape==='sawn'){
  path([-10,7,-7,.5,-4,-3,1,-3,1,3,-7,8.1],body);
  line([-8.5,6,-5,.7,-1,0],lit,.5);return;
 }else if(p.feed==='rear'||p.feed==='top'){
  path([a,-4.8,2,-5.8,10,1,3.6,3.8,-2,2.4,a+.5,5.7],body);
  line([a+1,-3.7,-6,-4.3,-3,-3.8],lit,.67);pin(a+3,2);
  if(p.feed==='top')line([a+1,3,-6,9,1,9],shadow,3.4);
 }else if(p.shape==='oval'||p.shape==='box'||p.shape==='rail'||p.shape==='fold'){
  box(a+3,-3.2,p.back-3,3.6,steel,edge);
  path([a,-3.9,a+9,-4.3,a+11,-2.2,a+9,1.1,a+3,7,a,7],body);
  path([a+2,2,a+6,1.8,a+2,5.2],shadow,null);
  box(a+1,-4,8.6,.7,lit);pin(a+3,.2);
  if(p.shape==='fold')box(-6,-4.6,2.2,7.7,shadow,dark);
 }else{
  path([a,-1.8,a+1,-3.6,-7,-4.5,-3,-3,1,-3,1,2.3,-5,2.6,a+1,7.1,a,6.7],body);
  line([a+1,-2.8,-7,-3.85,-3,-2.4],lit,.7);
  line([a+2,5.2,-5,1.8,-1,1.5],shadow,.94);
  if(p.wood)for(let j=0;j<4;j++)line([a+2,j*1.55-1.3,-11,j*1.02-1.7,-6,j*.66-1],j%2?shadow:lit,.33);
  pin(-4,-.45);
 }
 box(a-.6,-3.3,1.55,10.4,dark);box(a-.45,-2.9,.45,8.3,steel);
}
function hand(c,p,t,body,lit){
 const {line,path,box,pin}=t;
 if(p.shape==='sawn')return;
 const long=p.compact||p.id==='mac10'||p.shape==='box',dx=long?-4:-2.8;
 // The negative space in the guard remains transparent at full zoom.
 line([2,2.3,3.1,5.8,7.5,5.8,8.5,2],edge,1.2);
 line([5.6,2.4,5.4,4.2,6,4.6],steel,.8);
 path([-1.4,1,4,2.1,dx+5.7,11.2,dx-.5,11.2,dx+.7,8.6],body);
 for(let i=0;i<5;i++)line([-1.4-.35*i,4.2+i*1.12,2.6-.28*i,4+i*1.12],i%2?lit:dark,.48);
 box(dx-.6,10.7,6.9,1.7,dark);pin(dx+2.85,9.45,.48);
}
function optic(c,p,t,y){
 const {box,path,line,pin,dot,sheen}=t;
 const top=p.top;
 if(top==='scope'||top==='glass'){
  const scale=top==='scope'?1:.72;
  c.save();c.translate(top==='scope'?3:4,y);c.scale(scale,scale);
  for(const x of [4,15]){box(x,-5,2.4,5,steel,edge);box(x-1,-1,4.4,1.3,shade,edge)}
  box(-2,-7.5,23,3.8,sheen(-7.5,4,colors.slate),dark);
  path([16,-7.4,20,-9.2,27,-9.2,27,-2.1,20,-2.1,16,-3.6],sheen(-9,7,colors.night));
  box(-6.2,-8.3,7,5.45,sheen(-8,6,colors.night),dark);
  box(26,-8.3,1.15,5.55,'#5db7bb',edge,.38);box(26.2,-7.75,.7,2.6,'#b8fff3');
  box(9,-9.3,3.5,5.6,shade,dark);pin(10.8,-5.6,1.05);
  for(const x of [-4,-3,-2,4,15,22.8])line([x,-7.8,x,-3.35],steel,.5);
  c.restore();
 }else if(top==='bridge'||top==='handle'){
  const w=top==='bridge'?18:12;
  line([-.5,y,1.1,y-4.9,w,y-4.9,w+3,y],dark,2.6);
  line([0,y,1.6,y-5.6,w,y-5.6,w+3,y],light,.66);
  box(1,y-7,3,1.9,shade,edge);
 }else if(top==='hood'){
  path([3,y,4,y-5.1,9.4,y-5.1,12,y],shade);
  box(6.2,y-4.3,2.3,3.3,'#65a8a9',dark,.34);
  line([6.4,y-3.8,8.2,y-4.1],'#bdf3ed',.6);box(2,y-1,12,1.3,dark);
 }else if(top==='ladder'){
  line([11,y,11,y-6,14,y-6,14,y],dark,1.1);
  for(let i=1;i<4;i++)box(11,y-i*1.25,3,.37,steel);
 }else{
  box(-1,y-1.45,3.18,1.8,dark);box(-.7,y-1.57,1.16,.58,'#ded69f');
  if(top==='ring'){dot(1,y-2.5,2.4,dark);dot(1,y-2.52,1.3,steel)}
 }
 if(top!=='scope'&&p.shape!=='dart'&&p.shape!=='tube'){
  const x=p.compact?p.front-1:p.front+.7;
  const front=p.compact?y-.8:top==='bead'?-3.9:y-1.9;
  path([x-2,-1.3,x-.35,front,x+1,front,x+1.6,-1.3],shade,dark,.5);
  box(x-.53,front-.4,1.5,.72,top==='bead'?'#da7548':'#e8d8ad');
 }
}
function tip(c,p,t){
 const {box,line,sheen,path}=t,n=p.nose;
 const k=p.suppressed?9.2:p.cls==='sniper'?5:p.compact?1.7:3.3;
 const d=p.suppressed?2.25:p.cls==='shotgun'?1.92:p.compact?1.31:p.cls==='launcher'?3.2:1.75;
 box(n-k,-1-d,k,d*2,sheen(-1-d,2*d,colors.iron),edge,.84);
 if(p.suppressed){
  box(n-k+.4,-1-d,1.32,2*d,shade);
  for(let i=0;i<5;i++)line([n-k+2+i,-2.9,n-k+2+i,.95],shade,.4);
 }else if(!p.compact&&p.cls!=='shotgun')for(let i=0;i<2;i++)box(n-2.6+i*1.15,-2.11,.62,2.08,dark);
 box(n-.8,-1-d,.86,2*d,dark);line([n-.68,-1-d+.16,n,-1-d+.16],light,.4);
}
function launcher(c,p,t,body,bright){
 const {box,path,line,pin,sheen}=t,n=p.nose;
 if(p.shape==='dart'){
  box(-18,-4,52,6,sheen(-4,6,colors.iron),dark);
  path([-p.back,3,-p.back,-5,-13,-3.6,-13,1],shade);
  box(-10,-5,12,8,body,dark);
  for(let x=-8;x<2;x+=2)line([x,-4,x,2.5],bright,.65);
  path([30,-4,38,-7.9,n,-1,38,5.8,30,2],sheen(-8,14,colors.sage));
  line([37,-7.3,37,5],dark,1.15);line([39,-6.8,39,4.7],brass,1.17);
  box(12,-4,3,8,steel,dark);box(12,4,3,7,shade,dark);
 }else if(p.shape==='tube'){
  box(-p.back,-6.6,n+p.back,11.2,body,dark);
  for(const x of [-p.back,n-4,-2,22])box(x,-7.5,x===-2?6:4,13,sheen(-7,13,colors.night),edge);
  box(26,-6,2.55,10.3,brass);box(16,-3.1,4.6,2.55,'#dfdbbb',dark,.3);
  line([-11,5,1,12,31,5],shade,1.35);
  box(n-1.5,-6,1.5,10.8,dark);
 }else{
  box(-3,-4.8,n-1,7.6,sheen(-5,8,colors.iron),edge);
  box(20,-4.9,n-24,7.8,body,dark);
  for(let x=22;x<n-5;x+=2.3)box(x,-4.35,.9,6.95,shade);
  box(20,-1,1.1,3,bright);tip(c,p,t);
 }
 pin(1.7,.4);optic(c,p,t,-5.1);
}
export function drawIllustratedWeapon(c,p){
 const t=tools(c),{box,path,line,pin,dot,sheen}=t;
 const {id,shape,cls,front:f,nose:n,compact}=p;
 const [mid,lit,shadow]=colors[p.finish];
 const body=sheen(-5.7,12,colors[p.finish]),metal=sheen(-5.6,9,colors.slate);
 stock(c,p,t,body,mid,lit,shadow);
 hand(c,p,t,p.wood||compact?body:metal,lit);
 if(cls==='launcher'){
  launcher(c,p,t,body,lit);magazine(c,p,t,body);
  return;
 }
 magazine(c,p,t,body);
 if(compact&&shape!=='pump'){
  const a=-p.back;
  const y=shape==='bevel'?-6.1:-5;
  const x=p.suppressed?f:n-1;
  path([a,-2,x-1,-1.7,x-1,1.8,10,1.8,8.6,3.1,-.2,2.8,a+.24,1],shade);
  path([a,-.6,a,y+1.32,a+1.6,y,x-2,y,x,y+1.5,x,-.6],body,edge,.83);
  line([a+1,y+.75,x-2.2,y+.75,x-.6,y+1.95],lit,.58);
  if(shape==='bevel')path([12,-4.8,x-2,-4.8,x,-2.5,17,-2.5],colors.iron[1],null);
  for(let i=0;i<5;i++)line([a+1.16+i*.87,y+1.16,a+.5+i*.87,-1.45],shadow,.52);
  if(shape==='vent')for(let i=0;i<3;i++)box(11+i*2,y+.86,1.16,2,dark);
  box(4.75,y+.22,5.59,2.18,edge);box(5.36,y+.43,4.8,.54,light);
  box(1.16,-.7,2.56,1,steel,edge,.42);
  line([11,.8,Math.max(12,x-2),.8],steel,.52);
  pin(1.9,1.14);pin(7.6,1,.43);
  optic(c,p,t,y);
  if(p.suppressed)box(x,-2.2,n-x,2.4,metal);
  tip(c,p,t);return;
 }
 const big=cls==='lmg'||p.id==='mag7';
 const y=big?-6.75:p.cls==='shotgun'?-4.88:-5.7;
 const x=p.feed==='rear'||p.feed==='top'?9:big?22:cls==='smg'?15:18;
 // Connect the receiver to the nose before drawing the fore-end. The
 // projected muzzle always terminates at (nose, -1), even during recoil.
 box(x-3,-2.2,n-x+3,2.4,sheen(-2,2.6,colors.iron),edge);
 if(p.feed==='tube'||shape==='pump'||id==='marauder'||id==='redryder'){
  box(11,.66,f-7,2.5,steel,dark);
  box(f+2,.84,2.4,2.4,shadow,dark,.57);
 }
 if(shape==='pump')box(-4,-3.5,f+1,2.9,steel,dark);
 if(id==='ak47'||id==='rpk'||id==='svd'||id==='galil'){
  box(x,-4.35,f+3-x,1.9,steel,dark);
  path([f-1.6,-4.45,f+2,-4.45,f+5,.1,f-.8,.1],shade);
 }
 if(f>x){
  const base=p.feed==='tube'?-.4:y+1;
  const h=p.feed==='tube'?5.05:big?8:6.58;
  path([x-1,base+.5,x+2,base,f-1.85,base,f,base+1.29,f,base+h-1,
   f-1.9,base+h,x-.62,base+h],sheen(base,h,colors[p.finish]));
  line([x+1,base+.75,f-2,base+.75],lit,.69);
  for(let k=x+1.5;k<=f-2;k+=p.wood?3.1:2.35){
   if(p.wood){
    line([k-1,base+2,k+.65,base+2.4,k+1.68,base+2],shadow,.46);
    line([k-.75,base+h-1.05,k+1,base+h-1.72],lit,.45);
   }else{
    box(k,base+1.7,1.12,h*.37,dark);
    box(k+.22,base+1.8,.9,.45,steel);
    if(shape==='cage'||big)box(k,base+.64*h,1.28,1.4,dark);
    else if(shape!=='field')line([k,base+h-.4,k+.58,base+h-2],shadow,.68);
   }
  }
  if(['rail','fold','cage'].includes(shape)||id==='scar20'){
   for(let k=x;k<f-2;k+=1.9)box(k,base-.8,1.3,.9,dark);
  }
  if(p.feed==='rear'||id==='mp9'||id==='vector'){
   path([f-8,1,f-4,1,f-2.4,10,f-6,10],shade);
   for(let i=0;i<4;i++)line([f-6.7+i*.25,4+i*1.4,f-4.4+i*.25,4+i*1.4],steel,.42);
  }
 }
 const receiver=p.feed==='rear'||p.feed==='top'?body:metal;
 path([-4,y+1,-1,y,x-2,y,x+.7,y+2.6,x,2.47,x-4,3.35,1.9,2.62,-4,1.5],receiver);
 box(-1.4,y+.24,x-1,1.12,p.wood?steel:lit);
 line([-2,y+1.85,x-1,y+1.85],shade,.61);
 if(p.feed==='drop')path([3,.4,23,.4,18,10.4,8,10.4,5.4,6.24],body);
 if(p.feed==='top'){
  box(-9.3,-8.96,31,3.15,'#544637',dark);
  for(let i=0;i<14;i++)line([-7+i*1.96,-8.25,-6.48+i*1.96,-6.61],brass,1.06);
  line([-.5,7,8,8,13,2.4],shadow,2.4);
 }
 const length=Math.min(x-4,10);
 box(1,y+2.6,length,1.8,dark);
 box(2,y+2.65,length-.4,.72,light);box(3,y+3.45,1,1.84,steel,edge,.25);
 for(const k of [-1,5,x-1.8])pin(k,1,.52);
 if(cls==='lmg'||id==='scar20'||id==='awp'){
  line([f-3,2,f+8,6.1],dark,1.55);line([f-3,1.7,f+7,5.3],light,.48);pin(f-3,2,.9);
 }
 if(p.cls==='lmg'&&id!=='rpk')line([15,y,17,y-3,23,y-3,23,y+1],shade,1.48);
 if(id==='redryder')line([0,5,-5,6,-7,2],edge,1.08);
 optic(c,p,t,p.feed==='top'?-8.6:y);
 tip(c,p,t);
}

// Inventory art. Both the ejected case and the matching package use this
// colour key. The loaded graphic has a nose, the spent one has an open rim.
export function drawAmmoPack(c,spec){
 const {box,path,line,sheen,dot,pin}=tools(c);
 const cannon=spec.id==='ammo-120mm'||spec.id==='ammo-125mm';
 const rocket=spec.id==='ammo-rpg',short=spec.id==='ammo-40mm'||spec.id==='ammo-12gauge';
 const fill=rocket||spec.id==='ammo-125mm'?'sage':spec.id==='ammo-120mm'?'graphite':'sand';
 const p=colors[fill],w=cannon?45:rocket?53:short?25:20;
 c.save();c.translate(39,1);
 const count=cannon||rocket?2:3;
 for(let i=count-1;i>=0;i--){
  const x=-w*.56+i*(short?6:4),y=-3-i*(count===2?10.4:8.1)+6;
  const h=cannon?8.5:short?7.5:6;
  const nose=rocket?18:cannon?11:short?3:6;
  c.save();c.translate(x,y);
  box(0,-h/2,w-nose,h,sheen(-h/2,h,short?colors.cherry:colors.sand),edge);
  box(-1,-h/2-.34,2,h+.68,'#cc9240',dark,.66);
  box(1,-h/2,1,h,'#f0cf84');
  box(3,-h/2+.6,w-nose-4,.8,'#f8dda3');
  const cap=rocket?h*.7:h*.44,a=w-nose;
  path([a-1,-cap,a+nose*.42,-cap,w,-1,w,1,a+nose*.42,cap,a-1,cap],sheen(-cap,2*cap,p),dark,.67);
  line([a,-cap+.83,a+nose*.4,-cap+.83,w-.5,-.5],p[1],.68);
  if(cannon||rocket){
   box(a,-cap,1.35,cap*2,brass);box(7,-h/2,3,h,spec.id==='ammo-120mm'?'#47898a':'#995137');
   pin(13,0,.69);box(a+2,-cap,1.2,cap*2,shadowBand);
  }else dot(a-3,0,.91,dark);
  c.restore();
 }
 c.restore();
}
const shadowBand='#252e34';

