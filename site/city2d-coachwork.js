// Accessories share the car's local coordinate system, so a tank, glass roof,
// boom, ladder or open cargo bed rotates with the chassis in every view.
const dark='#284644',cream='#fff0ce',steel='#96a6a2',white='#f8f3dc',tyre='#26312f';
const red='#c94436',orange='#e29635',blue='#3f799a',leaf='#55814e',wood='#a16839';
const tau=Math.PI*2;
export function equipment(p,s,paint,shade,light,motion,bed){
 const [l,w,h,z,,,a,b,lo,hi]=s.model;
 const {kit,body,platform}=s;
 const {side,stroke,face,ring,box,end}=p;
 const t=motion.time||0,blink=Math.sin(t/155)>0,working=motion.working;
 const inSet=keys=>keys.split(' ').includes(kit);
 const line=(A,B,k,width=2)=>stroke([A,B],k,width);
 function disc(x,y,H,r,k,axis=0){
  face(Array.from({length:16},(_,i)=>{
   const u=r*Math.cos(i*tau/16),v=r*Math.sin(i*tau/16);
   return axis===0?[x+u,y+v,H]:axis===1?[x,y+u,H+v]:[x+u,y,H+v]
  }),k,dark,.65)
 }
 function bar(x,H,emergency=false){
  box(x-4,x+4,w-4,H,2,dark,steel);
  for(const d of [-1,1])line([x,d*2,H+5],[x,d*(w-5),H+5],blink===(d===1)?cream:emergency&&d===1?blue:emergency?red:orange,4.8)
 }
 function rack(x,X,H,n=6){
  for(const d of [-1,1]){
   line([x,d*7,H],[X,d*7,H],dark,3.8);
   line([x,d*7,H+1],[X,d*7,H+1],cream,1.8)
  }
  for(let i=0;i<=n;i++){
   const v=x+(X-x)*i/n;
   line([v,-7,H],[v,7,H],steel,1.8)
  }
 }
 function tube(x,X,v,H,r,k,tip){
  for(let i=0;i<12;i++){
   const pt=(i,X)=>[X,v+r*Math.cos(i*tau/12),H+r*Math.sin(i*tau/12)];
   if(side*Math.cos((i+.5)*tau/12)+.58*Math.sin((i+.5)*tau/12)<0)continue;
   face([pt(i,x),pt(i,X),pt(i+1,X),pt(i+1,x)],i===2||i===3?tip:k,k,.7)
  }
  disc(end>0?X:x,v,H,r,k,1)
 }
 if(kit==='cannon'){
  box(-10,16,w-6,h,11,shade,light);
  tube(12,l+22,0,h+8,3.4,steel,dark);
  if(s.id==='v-pl01')box(-l+8,l-10,w-4,h+12,3,paint,light);
  return;
 }
 const x=-l+3,X=a-2,L=X-x,C=(x+X)/2,H=h+5;
 const strip=(k,v,height=3)=>line([x,side*(w+.3),v],[l-4,side*(w+.3),v],k,height);
 const medical=s.group===11;
 const emergency=s.group===10||medical;
 const service=s.group===8||s.group===9;
 const mid=(lo+hi)/2;
 if(bed){
  if(!platform)return;
  box(x,X,w-1,h,4,shade,steel);
  if(inSet('tank flood spool drum')){
   tube(x+2,X-2,0,H+14,15,kit==='drum'?cream:blue,white);
   for(const f of [.12,.48,.85]){
    const u=x+L*f;
    const phase=kit==='drum'&&working?t/350:0;
    const pts=[];
    for(let i=0;i<=10;i++){
     const theta=i*Math.PI/10;
     pts.push([u+Math.sin(theta+phase)*4,16*Math.cos(theta),H+14+16*Math.sin(theta)])
    }
    stroke(pts,kit==='drum'?orange:steel,3)
   }
   if(kit==='spool'||kit==='flood'){
    disc(x+8,side*w,H+12,11,dark,2);disc(x+8,side*(w+.1),H+12,8,orange,2);disc(x+8,side*w,H+12,4,steel,2)
   }else if(kit==='tank')box(C-6,C+6,7,H+27,4,steel,white);
   return
  }
  if(inSet('logs pipes')){
   for(const u of [x+6,X-7])for(const d of [-1,1])line([u,d*(w-2),h],[u,d*(w-2),H+24],dark,3);
   for(let n=0;n<3;n++)for(let j=0;j<4-n;j++)tube(x,X-1,side*(j*9-13+n*4),H+4+n*8,4.6,kit==='logs'?wood:steel,kit==='logs'?'#deb274':white);
   return
  }
  if(inSet('crane lift pump ladder power tow repair')){
   box(x,X,w-2,H,8,paint,light);box(C-10,C+10,11,H+8,8,steel,cream);
   const base=H+18,slope=working?28:5;
   const left=[x,0,base+slope],right=[X,0,base];
   if(kit==='ladder'){
    for(const d of [-1,1])line([x,d*7,base+slope],[X,d*7,base],cream,4);
    for(let i=0;i<11;i++)line([x+L*i/10,-7,base+slope*(1-i/10)],[x+L*i/10,7,base+slope*(1-i/10)],steel,2)
   }else{
    line(left,right,dark,10);line(left,right,kit==='pump'?red:orange,7);
    line([C,0,base],[x+12,0,base+slope-4],steel,3);
    if(kit==='lift'||kit==='power')box(x-3,x+10,10,base+slope,9,cream,white);
    else if(kit==='pump')line(left,[X,0,base+11+slope],red,6);
    else if(kit==='repair')rack(x,X,H+22);
    else stroke([left,[x,0,H+8],[x-5,0,H+4],[x-9,0,H+9]],dark,2.5)
   }
   return
  }
  if(inSet('box fridge moving container engine icu vaccine kitchen tarp compactor recycle')){
   const cold=inSet('fridge icu vaccine'),colour=cold?white:kit==='tarp'?leaf:kit==='engine'?red:paint;
   const height=kit==='engine'?23:kit==='tarp'?22:kit==='container'?35:29;
   box(x,X,w,H,height,colour,cold?'#fffdf0':kit==='tarp'?'#92a273':light,kit==='tarp'?6:2);
   if(inSet('container moving tarp compactor'))for(let u=x+4;u<X-2;u+=kit==='container'?6:14){
    line([u,side*w,H+2],[u,side*w,H+height-1],shade,1.8);
    line([u,-w+2,H+height+.4],[u,w-2,H+height+.4],kit==='tarp'?leaf:shade,1.3)
   }
   if(kit==='recycle')for(let i=0;i<3;i++)box(x+1+L*i/3,x+(L*(i+1)/3)-1,w-2,H+height,3,dark,[leaf,orange,blue][i]);
   if(kit==='engine'){
    for(let j=0;j<3;j++){
     const u=x+3+L*j/3;
     face([[u,side*w,H+3],[u+L/3-5,side*w,H+3],[u+L/3-5,side*w,H+18],[u,side*w,H+18]],steel);
     for(let n=0;n<4;n++)line([u,side*w,H+4+n*3],[u+L/3-5,side*w,H+4+n*3],white,1)
    }
    rack(x,X,H+height+3,10)
   }else if(cold){
    line([x,side*w,H+9],[X,side*w,H+9],kit==='icu'?red:blue,4);
    box(X-19,X-2,12,H+height,4,steel,white);
    for(const d of [-1,1])disc(X-11,d*5,H+height+4,4,dark)
   }else if(kit==='kitchen')for(const u of [C-10,C+10])box(u,u+7,5,H+height,7,dark,steel);
   else if(kit==='box')line([x,side*w,H+8],[X,side*w,H+8],white,4);
   else if(kit==='compactor')box(x-4,x+11,w,H,21,shade,leaf);
   return
  }
  // Open beds, tipping hoppers and payloads.
  const tip=kit==='dump'&&working?23:0;
  const wall=kit==='dump'||kit==='grit'?17:kit==='boards'?11:6;
  box(x,X,w-1,H,wall,paint,light);
  face(ring(x+3,X-3,w-4,H+wall+.5,1),'#5d5849',shade);
  if(kit==='dump'||kit==='grit'){
   for(const d of [-1,1])face([[x,d*w,H],[X,d*w,H+tip],[X,d*w,H+tip+18],[x,d*w,H+18]],d===side?paint:shade);
   face([[x,-w,H+18],[X,-w,H+tip+18],[X,w,H+tip+18],[x,w,H+18]],'#756858');
   for(let i=0;i<15;i++)disc(x+5+i*3%Math.max(6,L-10),i*7%24-12,H+19+tip*i*3/L,4,i%2?steel:'#9c927f')
  }else if(kit==='boat'){
   face([[x-8,0,H+14],[C,-13,H+14],[X-2,-10,H+14],[X-2,10,H+14],[C,13,H+14]],blue);
   line([x,0,H+14],[X-5,0,H+14],white,4)
  }else if(kit==='tent')box(x,X,w-2,H+wall,14,leaf,cream,6);
  else if(inSet('flat boards'))for(let u=x+6;u<X;u+=8)line([u,-w+4,H+wall+1],[u,w-4,H+wall+1],wood,2);
  else if(kit==='cones')for(let i=0;i<4;i++){
   const u=x+9+i*L/4;
   disc(u,0,H+wall+1,6,orange);line([u,0,H+wall],[u,0,H+wall+13],orange,5);disc(u,0,H+wall+9,3,white)
  }
  else if(inSet('flower plants'))for(let i=0;i<17;i++){
   const u=x+6+(i*13)%(L-10),v=i*7%24-12;
   disc(u,v,H+wall+6,6,leaf);disc(u,v,H+wall+10,3,kit==='flower'?(i%2?'#f48980':cream):'#bcd965')
  }
  else for(let i=0;i<3;i++)box(x+i*L/3+2,x+(i+1)*L/3-2,w-4,H+wall,kit==='hay'?16:10,wood,kit==='hay'?'#efc660':'#d79b55');
  return
 }
 if(emergency||service||inSet('ranger')){
  bar(mid,z+2,emergency&&kit!=='army'&&kit!=='tarp');
  strip(medical?red:emergency?cream:orange,h-5,4)
 }
 if(kit==='police'||kit==='ambulance'||kit==='ranger'){
  const accent=kit==='police'?'#254d87':kit==='ambulance'?red:leaf;
  face([[b+1,4-w,h+.6],[l-5,6-w,h+.6],[l-5,w-6,h+.6],[b+1,w-4,h+.6]],accent);
  const v=side*w;
  face([[-l+6,v,h-8],[-l+15,v,h],[l-9,v,h],[l-16,v,h-8]],accent);
  for(let j=0;j<3;j++)line([j*6-8,v,h-7],[j*6-4,v,h-1],cream,2);
 }
 if(medical){
  const X=platform?C:lo+10,Z=platform?H+30:z+2;
  line([X-8,0,Z],[X+8,0,Z],red,5);line([X,-8,Z],[X,8,Z],red,5)
 }
 if(inSet('glass roof panorama charge hail sleeper solar lab')){
  const v=w-9;
  face(ring(lo+4,hi-4,v,z+1.4,2),kit==='solar'?'#345877':'#3c7779');
  if(inSet('solar charge lab'))for(let i=1;i<6;i++){
   const u=lo+4+(hi-lo-8)*i/6;line([u,-v,z+2],[u,v,z+2],steel,.8)
  }
  if(kit==='panorama'||kit==='sleeper')line([mid,-v,z+2],[mid,v,z+2],light,2.5)
 }
 if(inSet('open openbus deck')){
  face(ring(lo+3,hi-3,w-8,z+1.4,2),dark);
  for(let u=lo+8;u<hi-4;u+=14)for(const d of [-1,1])line([u,d*3,z+2],[u,d*9,z+2],kit==='open'?wood:orange,6)
 }
 if(inSet('rally wing race stripe')){
  for(const d of [-1,1]){
   line([lo+3,d*4,z+2],[hi-3,d*4,z+2],cream,2.5);
   line([b+1,d*4,h+1],[l-6,d*4,h+1],cream,2.5)
  }
  if(kit==='wing'||kit==='rally')box(-l+1,-l+7,w+1,h+5,3,dark,shade);
  if(kit==='rally')for(let j=0;j<4;j++)disc(hi-3,j*6-9,z+4,3,cream)
 }
 if(inSet('taxi hail school post parcel police vet care ranger')){
  const k=kit==='taxi'?orange:kit==='post'?leaf:kit==='police'?blue:cream;
  if(!emergency)box(mid-5,mid+5,9,z+1,5,k,white);
  strip(k,h-5,4);
  if(kit==='taxi'||kit==='school')for(let u=-l+8;u<l-6;u+=7)line([u,side*w,h-5],[u+3,side*w,h-5],dark,3)
 }
 if(inSet('rails rack skis bikes surf expedition tent spare luggage lifeguard relief rescue')){
  for(const d of [-1,1])line([lo+2,10*d,z+3],[hi-2,10*d,z+3],dark,2);
  if(inSet('rack expedition luggage rescue relief tent'))box(lo+5,hi-4,w-8,z+3,7,wood,kit==='rescue'?orange:cream,3);
  if(kit==='skis'||kit==='surf'||kit==='lifeguard')for(const d of [-1,1])line([lo-3,d*5,z+5],[hi+6,d*5,z+5],kit==='skis'?cream:orange,kit==='skis'?3:9);
  if(kit==='bikes'){
   for(const u of [mid-12,mid+12])disc(u,0,z+12,9,steel,2);
   stroke([[mid-12,0,z+12],[mid,0,z+20],[mid+12,0,z+12],[mid,0,z+9],[mid-12,0,z+12]],red,2)
  }
 }
 if(inSet('ac accessible shuttle clinic blood vaccine')){
  box(lo+5,mid+1,w-8,z+1,5,steel,cream);
  for(let i=lo+8;i<mid;i+=4)line([i,-6,z+6],[i,6,z+6],dark,1);
  strip(kit==='blood'?red:blue,h-6)
 }
 if(inSet('canvas classic formal wedding'))face(ring(lo+2,hi-2,w-7,z+1.3,2),kit==='classic'?cream:kit==='canvas'?wood:dark);
 if(kit==='wedding')for(let i=0;i<7;i++)disc(b+4+i%3*3,i*5-15,h+4,4,i%2?cream:'#ec8392');
 if(inSet('coffee ice bread awning library')){
  for(let i=0;i<10;i++){
   const u=lo+i*(hi-lo)/10,v=u+(hi-lo)/10;
   const y=side*(working?w+15:w+2);
   face([[u,side*6,z+2],[v,side*6,z+2],[v,y,z-3],[u,y,z-3]],i%2?cream:kit==='coffee'?wood:kit==='ice'?blue:red,dark,.6)
  }
  if(kit==='ice'){disc(mid,0,z+6,7,'#f8afa0');disc(mid+5,0,z+9,4,cream)}
 }
 if(inSet('satellite command news')){
  const u=lo+11;
  line([u,0,z],[u,0,z+12],dark,3);disc(u,0,z+12,9,cream);
  line([u,0,z+12],[u+6,0,z+20],steel,2)
 }
 if(body==='tractor'||kit==='plough'){
  if(kit==='roller')tube(l-18,l+2,0,9,9,steel,white);
  if(kit==='brushes')for(const d of [-1,1]){disc(l,d*15,3,9,dark);disc(l,d*15,4,5,orange)}
  if(kit==='scoop'||kit==='plough')box(l-8,l+4,w+3,6,working?16:10,orange,cream);
  if(kit==='dig')stroke([[a,0,z],[b+3,0,z+17],[l,0,working?36:17],[l-8,0,working?24:7]],orange,8);
  if(kit==='farm')line([b+5,-6,h],[b+5,-6,z+11],dark,4)
 }
}
