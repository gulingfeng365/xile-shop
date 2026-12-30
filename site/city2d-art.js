import {seats as districtSeats} from './city2d-nation-data.js';
import {national} from './city2d-grid.js';
import {stacks,libraryFloor,libraryTable,paintLibraryReadingBook} from './city2d-reading.js';
import {proportions,crown} from './city2d-avatar.js';
import {counters as marketStands} from './city2d-market.js';
import {furniture,shelves,trees,southFronts,parkLakeSurface,streetBench} from './city2d-geometry.js';
export {furniture,shelves,trees};
import {upright as stand,modelStreetFacing} from './city2d-projection.js';
import {catalog} from './city2d-catalog.js';
import {roadDetails,parkEntrances} from './city2d-network.js';
import {rooftop,forecourt} from './city2d-towers.js';
import {boulevard,trackScene} from './city2d-boulevard.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-nativeTramEye-v1910-nativeStationPlatform-v1';
import {streetSurface,junctionLights} from './city2d-streets.js';
import {automobile,transitVehicle,tramSet} from './city2d-vehicles.js';
// Original vector sprites. All world coordinates are feet on a 10-unit grid.
let c,seed;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function r(x,y,w,h,k,t=0){c.fillStyle=k;c.beginPath();c.roundRect(x,y,w,h,t);c.fill()}
function o(x,y,w,h,k){c.fillStyle=k;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()}
function poly(k,...a){c.fillStyle=k;c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();c.fill()}
function line(x,y,u,v,k,d=2){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=d;c.strokeStyle=k;c.stroke()}
function text(s,x,y,size,k='#224840'){c.fillStyle=k;c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px "Noto Sans CJK SC",sans-serif';c.fillText(s,x,y)}
const cream='#fff4d4',shadow='#453c2538',ink='#213c38';
function tree(x,y,p){
  o(x+9,y-1,24,8,shadow);r(x-4,y-27,8,28,'#6e5638',3);r(x-3,y-15,2,14,'#b59058');
  const a=[['#ba722a','#ed9c35','#ffc546','#ffdc64','#fff08e'],['#285e43','#458654','#72a34e','#a3c753','#d2e482'],['#a54a2f','#d86b30','#ee8840','#f8a043','#ffce65']][p];
  o(x+2,y-31,24,21,a[0]);
  for(let j=0;j<5;j++){
    let X=x+Math.sin(j*2)*12,Y=y-32+Math.cos(j*2)*10;
    o(X,Y,15,15,a[0]);o(X-1,Y-3,15,13,a[1]);o(X-4,Y-7,12,10,a[2]);
  }
  o(x-5,y-48,17,12,a[3]);
  for(let i=0;i<51;i++) {let dx=rand()*42-21,dy=rand()*38-19;if(dx*dx+dy*dy<425)o(x+dx,y-38+dy,1+rand()*3,1+rand()*2,a[Math.min(4,Math.floor(rand()*3)+(dy<0?2:0))])}
}
function planter(x,y,w){
  r(x+4,y-2,w,10,shadow,4);r(x,y-7,w,12,'#9c6947',3);r(x,y-7,w,5,'#d59865',2);
  for(let i=6;i<w;i+=7){o(x+i,y-8,7,6,'#357250');o(x+i-2,y-12,5,5,'#7ba548');o(x+i,y-13,2.6,2.6,i%2?'#ffaf4e':'#fff9bd')}
}
function pane(x,y,w,h){
  r(x,y,w,h,'#544637',3);r(x+2,y+3,w-4,h-7,'#417175');
  poly('#8ab4a7',x+2,y+3,x+w-2,y+3,x+2,y+h-5);
  line(x+w/2,y+2,x+w/2,y+h-2,cream,2);r(x-3,y+h-3,w+6,5,cream,2);
}
function door(x,y,k){r(x-21,y-49,42,50,'#503e30',3);r(x-18,y-46,36,46,k);pane(x-14,y-43,28,29);o(x+11,y-10,2,2,'#ffe27f');r(x-25,y-1,50,6,'#9b876b',2);r(x-27,y,54,3,cream,2)}
function sideDoor(x,y,k,dir){
  r(x+(dir>0?0:-18),y-40,18,40,'#503e30',3);r(x+(dir>0?2:-16),y-37,14,34,k);
  o(x+(dir>0?12:-12),y-18,1.6,1.6,'#ffe27f');
}
function stopFacing(block,lot){
  const stop=block.stops?.[lot.plotId];
  if(!stop)return lot.facing||'S';
  const u=stop[0]-block.x,v=stop[1]-block.y,fp=lot.footprint||lot.h;
  if(Math.abs(u-lot.u)<10&&v>=lot.v-6)return 'S';
  if(Math.abs(u-lot.u)<10&&v<=lot.v-fp+6)return 'N';
  if(u>lot.u+8)return 'E';
  if(u<lot.u-8)return 'W';
  return lot.facing||'S'
}
function paintEntrance({u,v,w,h,footprint,facing},k){
  const face=facing||'S',fp=footprint||h;
  if(face==='N')door(u,v-h+8,k);
  else if(face==='E')sideDoor(u+w/2-2,v-fp/2,k,1);
  else if(face==='W')sideDoor(u-w/2+2,v-fp/2,k,-1);
  else door(u,v,k);
}
function roof(x,y,w,h,k,a){
  const d=x===66?16:25;
  poly(a,x+8,y,x+d+8,y-13,x+w+d-8,y-13,x+w-8,y);
  poly(k,x+w-8,y,x+w+d-8,y-13,x+w+d+10,y+h-13,x+w+10,y+h);
  poly('#582a264d',x+w-8,y,x+w+d-8,y-13,x+w+d+10,y+h-13,x+w+10,y+h);
  line(x+w+10,y+h,x+w+10+d,y+h-13,'#724334',4);
  poly('#332f253d',x+6,y+6,x+w-5,y+6,x+w+12,y+h+10,x+5,y+h+10);
  poly(k,x-10,y+h,x+8,y,x+w-8,y,x+w+10,y+h);
  for(let i=1;i<5;i++) line(x+8-i*3.6,y+h*i/5,x+w-8+i*3.6,y+h*i/5,a,1.8);
  for(let i=16;i<w-10;i+=14)line(x+i,y,x+i+(i-w/2)*0.12,y+h,k,3);
  r(x-11,y+h-2,w+22,7,a,3);r(x+6,y-1,w-12,5,a,2);
}
function house(x,y,w,h,k){
  const a=x+w,v=y+h,d=x===72?16:25;
  poly('#47331e35',x,v,a+11,v+7,a+d+18,v-9,a+d,y-13,x,y);
  poly(k,a-2,y,a+d,y-13,a+d,v-13,a-2,v);
  poly('#5f352d61',a-2,y,a+d,y-13,a+d,v-13,a-2,v);
  for(let i=0;i<2;i++){
   const t=y+24+29*i;
   poly('#414c43',a+4,t,a+d-3,t-7,a+d-3,t+13,a+4,t+20);
   poly('#89aaa2',a+6,t+2,a+d-5,t-4,a+d-5,t+10,a+6,t+16)
  }
  r(x+10,y+10,w+4,h,shadow,8);r(x,y,w,h,'#846048',5);r(x+3,y+3,w-6,h-12,k);
  for(let i=1;i<5;i++)r(x+5,y+i*16,w-10,2,'#72573810');
}
function ground(){
  r(-500,-500,1840,1560,'#aacc77');
  r(-500,238,1840,84,'#737e76');r(365,-500,110,1560,'#737e76');
  for(let x=-500;x<1340;x+=44)if(x<294||x>514)r(x,278,24,4,'#f9db90',1);
  for(let y=-500;y<1060;y+=44)if(y<185||y>345)r(418,y,4,23,'#f9db90',1);
  for(let i=0;i<7;i++){for(let x of [327,486])r(x,245+i*10,26,6,'#e8e5c7');for(let y of [201,333])r(378+i*13,y,8,26,'#e8e5c7')}
  for(let x of [-120,475])for(let y of [-105,322]){
    r(x,y,485,343,'#b39d7b',24);r(x,y,485,339,'#fbf0ce',24);r(x+4,y+4,477,331,'#e8d5aa',20);
    c.save();c.clip();
    for(let i=0;i<13;i++){line(x,y+30*i,x+485,y+30*i,'#bfa88362',1);for(let j=0;j<12;j++)line(x+48*j+(i%2)*24,y+30*i,x+48*j+(i%2)*24,y+30*i+30,'#bfa88362',1)}
    c.restore();
    r(x+20,y+20,445,266,'#8baf65',20);r(x+20,y+23,445,257,'#b2ce75',18);
  }
  for(let i=0;i<2600;i++){let x=rand()*1020-90,y=rand()*720-80;if((x<342||x>497)&&(y<174||y>349))o(x,y,rand()*2.5,1,rand()<.5?'#7aaa4d':'#d2df84')}
}
function southWall({plotId,u,v,w,h}){
 const l=u-w/2,t=v-h,school=plotId==='school';
 house(l,t,w,h,school?'#f2ac66':'#abc9ba');
 roof(l-2,t-38,w+4,45,school?'#7a4641':'#285766',school?'#ae5940':'#49868a');
 const floors=school?3:2;
 for(let n=0;n<floors;n++){
  const y=v-n*66;
  for(const dir of [-1,1]){
   for(let col=0;col<2;col++){
    const x=u+dir*(school?69+col*48:60+col*45);
    pane(x-18,y-54,36,37);
    r(x-19,y-18,38,4,cream,1);
    if(n)line(x-16,y-30,x+16,y-30,cream,2)
   }
   r(u+dir*(w/2-6)-4,y-66,8,66,cream);
  }
  if(n)r(l-2,y,w+4,5,school?'#b66a44':'#437979',1)
 }
 if(school){
  r(u-44,t-3,88,h,'#ffd696',3);
  for(const side of [-1,1])r(u+side*39-4,t,8,h,cream);
  pane(u-25,v-134,50,38);
  poly('#803f31',u-58,t+9,u,t-39,u+58,t+9);
  poly(cream,u-44,t+4,u,t-29,u+44,t+4);
  o(u,t+29,24,24,'#825539');o(u,t+29,20,20,cream);
  for(let j=0;j<12;j++)o(u+17*Math.cos(j*Math.PI/6),t+29+17*Math.sin(j*Math.PI/6),1.3,1.3,ink);
  line(u,t+29,u,t+15,ink,3);line(u,t+29,u+10,t+34,ink,3)
 }else{
  for(const dx of [-114,-37,37,114]){
   r(u+dx-6,v-130,12,130,cream);r(u+dx+2,v-130,4,130,'#d1c3a0');
   for(const y of [v-135,v-10])r(u+dx-10,y,20,10,cream)
  }
  poly('#264d51',l-9,t+19,u,t-36,l+w+9,t+19);
  poly('#d1e0c0',l+15,t+13,u,t-29,l+w-15,t+13);
  o(u,t-3,17,17,'#316365');text('币',u,t-2,18,cream)
 }
 const sign=school?'#71463a':'#264d51';
 r(u-76,v-91,152,32,sign,5);r(u-73,v-88,146,26,cream,4);
 text(school?'银 杏 中 学':'原 耽 银 行',u,v-74,19,sign);
 door(u,v,sign);
 for(const side of [-1,1])planter(u+side*(w/2-53)-37,v,74)
}
function outside(flat=false){
  ground();streetSurface(c);
  for(let [x,y,w,h] of [[127,156,66,36],[608,160,64,36],[120,477,100,87],[569,476,142,88],[246,118,90,85]])r(x,y,w,h,'#ead8b1',4);
  for(let i=0;i<88;i++){let x=rand()*840,y=rand()*560;poly('#e79c38ad',x,y,x+4,y+1,x+2,y+4,x-2,y+3)}
  if(flat)return;
  house(56,74,200,96,'#ffdf9a');roof(50,32,212,56,'#b95936','#e88044');
  r(203,29,22,43,'#ad5739');r(198,24,32,9,'#894936');r(204,28,20,3,'#52342a');
  pane(86,114,40,36);pane(194,114,40,36);door(160,170,'#87513d');
  poly('#793f25',125,122,160,87,195,122);poly('#fff0c6',130,121,160,95,190,121);
  text('家',160,111,14);
  planter(81,172,50);planter(189,172,50);
  r(257,87,82,56,shadow,5);r(263,90,5,52,ink);r(322,90,5,52,ink);r(260,83,72,28,'#ffdd84',4);
  r(253,78,86,8,ink,4);text('银杏路站',296,98,14);
  for(let x of [269,314])r(x,127,4,15,ink);r(265,119,58,13,'#ad663e',2);r(265,119,58,5,'#e59b55',3);
  house(502,60,276,115,'#ffe6ae');roof(496,25,288,56,'#246256','#427f60');
  r(554,53,172,38,'#143e37',8);r(558,55,164,32,cream,6);text('喜 乐 超 市',640,72,21);
  for(let x of [529,685]){pane(x,106,65,54);for(let j=0;j<6;j++)r(x+7+j*9,142-j%3*3,6,11+j%3*3,['#fe9c49','#ecda98','#ce623e'][j%3]);planter(x,177,65)}
  door(640,175,'#236452');r(502,114,276,8,shadow,3);
  for(let j=0;j<18;j++)r(505+j*15,92,15,24,j%2?cream:'#ea9a39',[0,0,8,8]);
  for(const lot of southFronts)southWall(lot);
  for(let [x,y,z] of trees)tree(x,y,z);
  for(let x of [33,810]){r(x,199,5,22,'#553f31');r(x-7,191,19,12,'#c34d32',4);r(x-3,195,11,2,cream)}
}
function inside(){
  r(-500,-500,1840,1560,'#265148');
  r(6,3,828,553,'#945d39',12);r(12,8,816,542,'#f3dcb0',8);
  c.save();c.beginPath();c.rect(14,10,812,536);c.clip();for(let x=14;x<825;x+=40)for(let y=10;y<536;y+=40)r(x,y,38,38,(x+y)%80===24?'#edd2a0':'#f3debc');
  c.restore();r(12,8,816,61,'#487361',4);r(12,65,816,8,'#1f443a');r(45,72,270,140,'#b3ba92',7);
  r(44,11,267,45,'#35574b',6);text('超市货架',217,35,19,cream);
  r(350,12,435,42,'#346053',4);text('喜 乐 超 市',566,34,22,cream);
  for(let i=0;i<shelves.length;i++){
    let [x,y,w,h]=shelves[i];
    r(x+5,y+8,w,h,shadow,4);r(x,y,w,h,'#884e32',5);r(x,y-5,w,h-10,'#b98448',4);
    if(i===6){r(x-3,y-8,w+6,18,'#efb963',5);r(x+98,y-26,35,22,'#284844',2);r(x+101,y-23,29,14,'#91b6a0');text('服务台',605,y+24,15,cream);continue}
    if(i===0){for(let j=0;j<4;j++){let X=x+5+j*46;r(X,y-4,40,47,'#be7e45',4);r(X,y-6,40,13,'#f3c278');r(X+15,y-6,9,41,'#fbe0a8');r(X+4,y+18,7,12,'#8c5d30')}continue}
    for(let j=0;j<2;j++){
      for(let k=0;k<(w-14)/13;k++){
        let X=x+k*13+6,Y=y+j*20-9;
        if(i%2){o(X+5,Y+6,6,7,['#c84f34','#f8a63e','#9ac35d'][j+i>4?2:j]);o(X+3,Y+2,2,2,'#fff19c')}
        else {r(X,Y,10,17,['#b64e3e','#6fa182','#ecd38e','#568487'][Math.floor((k+j)/3)%4],2);r(X+1,Y+4,8,6,cream)}
      }r(x,y+j*20+8,w,5,'#efc77e')
    }
  }
  r(341,497,158,49,'#24584e',6);text('出 口 ↓',420,521,18,cream);
  for(let x of [60,722])planter(x,519,62);
  line(538,170,538,454,'#daa769',3);
}
export function background(indoor){
  let b=document.createElement('canvas');b.width=1680;b.height=1120;c=b.getContext('2d');c.scale(2,2);seed=734;
  if(indoor)inside();else outside();return b
}
// One immutable atlas per scene, created synchronously only if that scene
// is actually painted. A saved position in another city need not bake either.
export function cityBackdrops(){
 let street,store;
 return {street:()=>street??=background(false),store:()=>store??=background(true)};
}
// Local deterministic artwork and actual archived-model projections
// have distinct sources. This tiny label is ONLY for the former: never
// label a player, a registered resident or an owner-read sealed model.
export const isLocalStreetArtworkModel=p=>p?.activitySource==='rebuild-ambient-model-v1'&&
  p.modelOnly===true&&p.formalPresence===false&&p.actualDuty===false;
export function paintLocalStreetArtworkBadge(ctx,x,y,p){
  if(!isLocalStreetArtworkModel(p))return false;
  ctx.save();try{
    ctx.translate(x,y);stand(ctx);
    ctx.globalAlpha*=.84;ctx.font='bold 9px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.lineWidth=2;ctx.strokeStyle='#fff8e5';ctx.fillStyle='#32665b';
    const at=-crown(p.avatar,p.hat)-5;
    ctx.strokeText('街区模型',0,at);ctx.fillText('街区模型',0,at);
  }finally{ctx.restore()}
  return true;
}
export function figure(ctx,x,y,shirt,phase=0,hat=false,dir=0,style=null){
  c=ctx;c.save();c.translate(Math.round(x),Math.round(y));
  // Keep the Ginkgo character silhouettes. A standing adult is 32 map pixels
  // from sole to crown, slightly taller than a sedan's roof above its axles.
  stand(c);
  dir=modelStreetFacing(style,c.orbit,dir);
  const q=style?.avatar,model=q&&proportions(q);
  const size=model?.size??(style?.child?.66:.76),width=model?.width??1;
  const head=model?.head??1,shoulder=model?.shoulders??1,legs=model?.legs??1;
  const cut=q?.hair??style?.hair??0;
  const hair=model?.elder?'#a49b8c':['#4c3026','#6b4030','#3e3631','#8a5935','#523533','#594032','#44302e'][cut];
  c.scale(size,size);o(1,0,14*width,5,shadow);
  if(style?.downed){c.rotate((dir||1)>0?1.35:-1.35);c.translate(10,8)}
  else if(style?.flinch)c.rotate(-.11*style.flinch*(dir||1));
  phase*=model?.stride??1;
  const seated=style?.seated,drop=seated?6:0;
  const hip=(seated?-15:-11)*legs,neck=-42+19*head+drop;
  for(const i of [-1,1]){
    const foot=i*5*width,step=seated?0:i*phase;
    if(seated){
      r(foot-3,hip-1,8,7,ink,2);r(foot+i-3,hip+3,6,Math.max(3,-hip-2),ink,2);
      r(foot+i-4,-4,9,5,'#583a2c',2);
    }else{
      r(foot-3,hip+step,7,-hip+1,ink,2);r(foot-4,-4+step,9,5,'#583a2c',2);
    }
    if(i===style?.heldSide||style?.gesture&&(i===1||style.gesture==='cheer'||style.gesture==='stretch'||style.gesture==='back'))continue;
    const wrist=i*10*shoulder;
    r(wrist-3,neck-step,6,11,shirt,2);o(wrist,neck+11-step,3,3,'#f3b477')
  }
  if(cut===6)r(-11,-35,22,19,hair,6);
  r(-9*shoulder,neck-3,18*shoulder,hip-neck+5,shirt,4);
  if(q?.build===3)o(0,hip-4,10*width,7,shirt);
  r(-7*shoulder,neck,3,hip-neck,'#ffffff36');
  if(q?.gender==='女'){
   o(-2,neck+2,2,2,cream);o(2,neck+2,2,2,cream)
  }else if(q){r(-1,neck+1,2,hip-neck-1,'#ffffff45',1)}
  // Clothes follow the actual shoulder span and waist, even as a child grows.
  // Uniforms keep their own insignia. All shapes stay within the old silhouette.
  if(q?.outfit&&!hat&&!style.nurse){
    const w=8.5*shoulder,h=hip-neck,trim='#ffedc4',denim='#384f60';
    if(q.outfit===1){
      for(const v of [.32,.72])r(-w,neck+h*v,2*w,1.8,trim,1);
    }else if(q.outfit===2){
      for(const side of [-1,1]){
        r(side*w*.6-1,neck,2,h,denim,1);
        o(side*w*.6,neck+h*.51,1.2,1.2,'#ffd171')
      }
      r(-w*.71,neck+h*.6,w*1.42,h*.72,denim,1.5);
      r(-2.7,hip-2,5.4,3,'#7192a2',1)
    }else if(q.outfit===3){
      r(-w-1,neck-1,w*2+2,4,'#b6452c',2);
      r(-w*.7,neck+1,4,h*.92,'#dc6335',1);
      r(-w*.7,hip-2,4,1.6,'#ffd777')
    }else if(q.outfit===4){
      r(-1,neck,2,h,trim,1);
      r(-w,hip-1,w*2,2,trim,1);
      o(w*.56,neck+h*.44,2,2,'#f4b240')
    }else if(q.outfit===5){
      r(-w,neck+1,w*2,h+1,'#754435',2);
      for(const side of [-1,1])line(side*w*.5,neck+1,side*w*.5,hip+1,'#c88d63',1.5);
      line(-w,neck+h*.58,w,neck+h*.58,'#efb973',1.5);
      line(-3,neck,0,neck+3,trim,2);line(3,neck,0,neck+3,trim,2)
    }
  }
  c.save();
  c.translate((model?.lean??0)*(dir||1),-42+drop);
  c.scale(head,head);c.translate(0,42);
  r(-11,-42,22,19,hair,7);
  r(-9,-39,18,17,'#ffca91',6);r(-10,-42,20,7,hair,4);
  for(let i of [-1,1])o(i*4+dir*2,-31,1.5,2,ink);
  if(cut===1&&!hat){o(0,-44,6,5,hair);r(-5,-42,10,2,'#ea9f50',1)}
  if(cut===2||cut===6){r(-11,-39,4,cut===6?18:15,hair,2);r(7,-39,4,cut===6?18:15,hair,2)}
  if(cut===3)for(let j=-1;j<=1;j++)o(j*6,-39,5,5,hair);
  if(cut===4)for(const side of [-1,1]){o(side*11,-29,3.5,6,hair);r(side*11-2,-25,4,2,'#efa444',1)}
  if(cut===5){o(-5,-36,6,4,hair);r(7,-38,3,8,hair,2)}
  if(q?.age<12)for(const side of [-1,1])o(side*6,-27,2,1.3,'#ed9c75');
  if(model?.elder){
    for(const side of [-1,1]){
     const u=side*4+dir*2;
     r(u-3.5,-34,7,6,'#674d37',2);r(u-2.5,-33,5,4,'#eee0ba',1);
     o(u,-31,1.1,1.5,ink)
    }
    r(-1+dir*2,-32,2,1,'#674d37')
  }
  if(hat){r(-12,-46,24,10,'#17584c',6);r(-13+dir*3,-40,26,5,'#277461',3);r(-2,-44,4,4,'#ffcb69')}
  if(style?.nurse){r(-9,-44,18,8,cream,2);r(-3,-41,6,2,'#be4c3c');r(-1,-43,2,6,'#be4c3c')}
  c.restore();
  if(style){
    if(style.bag){
      line(-7,-24,8,-12,'#783f2c',2);r(2,-17,11,10,'#954c2f',2);r(2,-17,11,5,'#e5a751',2)
    }
    if(style.gesture){
      const call=style.gesture==='call',back=style.gesture==='back',cheer=style.gesture==='cheer';
      const stretch=style.gesture==='stretch',look=style.gesture==='look',point=style.gesture==='point';
      for(const side of back||cheer||stretch?[-1,1]:[1]){
        const u=side*(stretch?9+style.wave*4:look?10:point?26:call?13:cheer?16:back?11:20);
        const v=stretch?-47+style.wave*2:look?-39:point?-21:call?-29:back?-26:cheer?-36+style.wave*5:-24+style.wave*6;
        const elbow=stretch?-34:look?-26:point?-21:-18;
        line(8*side,-20,side*14,elbow,shirt,6);line(side*14,elbow,u,v,shirt,5);
        if(call){r(9,-35,7,13,'#253145',2);r(10,-33,5,8,'#9ae2dc',1)}
        o(u,v,3,3,'#ffbc80')
      }
      o(0,-26,2,1.7,'#a15040')
    }
  }
  if(style?.heldSide){
   const side=style.heldSide;
   line(side*6,-22,side*8,-18,shirt,6);
   line(side*8,-18,side*10.3,-22,shirt,5.5);
   o(side*10.3,-22,3.5,3.1,'#ffca91');
  }
  if(style&&!style.gesture&&!style.heldSide){
    if(style.groceries||style.commuting){
      c.save();c.translate(-11,-12+phase);
      if(style.groceries){
        // A paper sack with two little scored rolls.
        for(const x of [-2,3]){
          o(x,1,2.7,6,'#b45b2d');o(x,0,2.3,5,'#f2ac4d');
          for(const y of [-2,1])line(x-1,y,x+1,y-1,'#ffe2a2',1)
        }
        r(-6,2,12,10,'#ba783d',1);r(-6,2,10,10,'#ffd284',1);r(-7,2,13,2,'#ffe5a4');
        o(-1,8,2,2,'#438469');
      }else{
        r(-3,0,6,5,ink,1);r(-2,1,4,3,'#c18a50',1);
        r(-7,3,14,9,'#653f30',2);r(-7,3,14,4,'#ac6542',2);r(-1,6,2,3,'#f4bf6e')
      }
      c.restore()
    }
    if(style.umbrella){
      c.save();c.translate(9,-50-phase*.35);
      line(1,0,1,39,'#593c2c',1.7);o(1,37,2.8,3,'#fbc084');
      const tone=style.hair%2?'#cd6743':'#267568';
      o(1,-13,1.6,2,ink);
      c.beginPath();c.moveTo(-24,0);c.bezierCurveTo(-20,-18,20,-18,26,0);c.fillStyle=tone;c.fill();
      c.beginPath();c.moveTo(-10,0);c.bezierCurveTo(-7,-17,9,-17,12,0);c.fillStyle='#ffce78';c.fill();
      for(const x of [-17,-5,7,19])o(x,0,6.6,2.5,tone);
      c.restore()
    }
  }
  c.restore()
}


function wallPalette({use,variant}){
  return [
    ['#ffdf9a','#b95936','#e88044'],['#ffe6ae','#246256','#427f60'],
    ['#f2ac66','#7a4641','#ae5940'],['#abc9ba','#285766','#49868a']
  ][use==='healthcare'?1:variant]
}
function textVertical(s,x,y,size,k='#224840'){
  c.fillStyle=k;c.textAlign='center';c.textBaseline='middle';
  c.font='bold '+size+'px "Noto Sans CJK SC",sans-serif';
  const chars=[...String(s)],gap=size+2,top=y-(chars.length-1)*gap/2;
  chars.forEach((ch,i)=>c.fillText(ch,x,top+i*gap));
}
function paintSignText(name,sign,k='#224840'){
  const span=Math.max(8,Math.max(sign.w,sign.h)-12);
  const size=Math.min(17,span/Math.max(1,[...String(name)].length));
  c.save();c.translate(sign.tx,sign.ty);c.rotate(sign.angle||0);
  c.fillStyle=k;c.textAlign='center';c.textBaseline='middle';
  c.font='bold '+size+'px "Noto Sans CJK SC",sans-serif';
  c.fillText(name,0,0,span);c.restore();
}
// Shared front-of-building anchors so paint, tests and door stops agree.
export function frontLayout(lot={}){
  const facing=['N','E','S','W'].includes(lot.facing)?lot.facing:'S';
  const u=lot.u??0,v=lot.v??0,w=lot.w??0,h=lot.h??0,fp=lot.footprint||h;
  const left=u-w/2,right=u+w/2,north=v-fp,south=v,retail=lot.use==='retail';
  const signW=126,signH=29,frontW=Math.min(92,Math.max(68,Math.round(w*0.3)));
  if(facing==='S'){
    const signTop=retail?v-114:v-88;
    return {facing,along:'u',
      facade:{x:left,y:v-h,w,h,side:'S'},
      door:{x:u,y:v,side:'S'},
      sign:{x:u-signW/2,y:signTop,w:signW,h:signH,tx:u,ty:signTop+signH/2,side:'S',angle:0},
      awning:{x:retail?left-7:left,y:retail?v-83:v-62,w:retail?w+14:w,h:retail?24:8,side:'S'},
      apron:{x:u-39,y:v-8,w:78,h:v>400?78:54,side:'S'},
      windows:{x:u,y:v-58,side:'S'}};
  }
  if(facing==='N'){
    const signTop=north+(retail?18:22);
    return {facing,along:'u',
      facade:{x:left,y:north,w,h:Math.min(h,fp),side:'N'},
      door:{x:u,y:north,side:'N'},
      sign:{x:u-signW/2,y:signTop,w:signW,h:signH,tx:u,ty:signTop+signH/2,side:'N',angle:Math.PI},
      awning:{x:retail?left-7:left,y:retail?north-24:north-8,w:retail?w+14:w,h:retail?24:8,side:'N'},
      apron:{x:u-39,y:north-(v>400?78:54),w:78,h:v>400?78:54,side:'N'},
      windows:{x:u,y:north+40,side:'N'}};
  }
  const mid=(north+south)/2,signLen=Math.min(126,Math.max(72,fp-24));
  if(facing==='E'){
    return {facing,along:'v',
      facade:{x:right-frontW,y:north,w:frontW,h:fp,side:'E'},
      door:{x:right,y:mid,side:'E'},
      sign:{x:right-frontW+10,y:mid-signLen/2,w:frontW-20,h:signLen,tx:right-frontW/2,ty:mid,side:'E',angle:-Math.PI/2},
      awning:{x:right,y:retail?north-7:north,w:retail?24:8,h:retail?fp+14:fp,side:'E'},
      apron:{x:right-8,y:mid-39,w:v>400?70:54,h:78,side:'E'},
      windows:{x:right-frontW/2,y:mid,side:'E'}};
  }
  return {facing,along:'v',
    facade:{x:left,y:north,w:frontW,h:fp,side:'W'},
    door:{x:left,y:mid,side:'W'},
    sign:{x:left+10,y:mid-signLen/2,w:frontW-20,h:signLen,tx:left+frontW/2,ty:mid,side:'W',angle:Math.PI/2},
    awning:{x:retail?left-24:left-8,y:retail?north-7:north,w:retail?24:8,h:retail?fp+14:fp,side:'W'},
    apron:{x:left-(v>400?62:46),y:mid-39,w:v>400?70:54,h:78,side:'W'},
    windows:{x:left+frontW/2,y:mid,side:'W'}};
}
function orientedRoof(lot,k,a){
  const {u,v,w,facing}=lot,fp=lot.footprint||lot.h;
  const left=u-w/2,east=u+w/2,n=v-fp,s=v,face=facing||'S';
  if(face==='N'){
    poly('#332f253d',left+6,n+8,east-4,n+8,east+14,s+12,left-4,s+12);
    poly(a,left+10,s,left+22,s+14,east-8,s+14,east-10,s);
    poly(k,left-8,n+18,left+10,s,east-10,s,east+8,n+18);
    for(let i=1;i<5;i++)line(left+10-i*2.4,n+18+(s-n-18)*i/5,east-10+i*2.4,n+18+(s-n-18)*i/5,a,1.8);
    r(left-10,n+14,w+20,7,a,3);
    return;
  }
  if(face==='E'){
    poly('#332f253d',left-10,n+6,east-18,n+6,east-8,s+12,left-16,s+12);
    poly(a,left,n+8,left-16,n-4,left-16,s-10,left,s);
    poly(k,left+8,n,east-18,n+10,east-18,s-8,left+8,s);
    for(let i=1;i<5;i++)line(left+8+(east-left-26)*i/5,n+i*2,left+8+(east-left-26)*i/5,s-i*2,a,1.8);
    r(east-22,n-4,10,fp+8,a,3);
    return;
  }
  poly('#332f253d',left+18,n+6,east+10,n+6,east+16,s+12,left+8,s+12);
  poly(a,east,n+8,east+16,n-4,east+16,s-10,east,s);
  poly(k,left+18,n+10,east-8,n,east-8,s,left+18,s-8);
  for(let i=1;i<5;i++)line(left+18+(east-left-26)*i/5,n+i*2,left+18+(east-left-26)*i/5,s-i*2,a,1.8);
  r(left+12,n-4,10,fp+8,a,3);
}
function orientedShell(lot,wall){
  const {u,v,w,h,facing}=lot,fp=lot.footprint||h;
  const left=u-w/2,east=u+w/2,n=v-fp,s=v,face=facing||'S',frontW=Math.min(92,Math.max(68,Math.round(w*0.3)));
  if(face==='N'){
    poly(shadow,left,n,east+12,n,east+22,s+8,left-8,s+8);
    r(left,n,w,fp,wall,5);r(left+3,n+3,w-6,fp-6,'#846048',4);r(left+6,n+6,w-12,fp-12,wall,3);
    r(left,n,w,Math.min(h,fp),'#846048',5);r(left+3,n+3,w-6,Math.min(h,fp)-8,wall,3);
    for(let i=1;i<5;i++)r(left+5,n+i*14,w-10,2,'#72573810');
    return;
  }
  if(face==='E'){
    poly(shadow,left,n,east,n,east+16,s+8,left-6,s+8);
    r(left,n,w,fp,wall,5);r(left+3,n+3,w-6,fp-6,'#846048',4);r(left+6,n+6,w-12,fp-12,wall,3);
    r(east-frontW,n,frontW,fp,'#846048',4);r(east-frontW+3,n+3,frontW-6,fp-6,wall,3);
    pane(left+18,n+18,28,Math.min(36,fp/4));pane(left+18,s-54,28,Math.min(36,fp/4));
    return;
  }
  poly(shadow,left,n,east,n,east+12,s+8,left-16,s+8);
  r(left,n,w,fp,wall,5);r(left+3,n+3,w-6,fp-6,'#846048',4);r(left+6,n+6,w-12,fp-12,wall,3);
  r(left,n,frontW,fp,'#846048',4);r(left+3,n+3,frontW-6,fp-6,wall,3);
  pane(east-46,n+18,28,Math.min(36,fp/4));pane(east-46,s-54,28,Math.min(36,fp/4));
}
function paintOrientedDoor(layout,k){
  const {door,facing}=layout;
  if(facing==='N'){
    r(door.x-21,door.y-2,42,50,'#503e30',3);r(door.x-18,door.y,36,46,k);
    pane(door.x-14,door.y+4,28,29);o(door.x+11,door.y+38,2,2,'#ffe27f');
    r(door.x-25,door.y-8,50,6,'#9b876b',2);r(door.x-27,door.y-10,54,3,cream,2);
    return;
  }
  if(facing==='E'||facing==='W'){
    const dir=facing==='E'?1:-1,x=door.x;
    r(x+(dir>0?-28:0),door.y-26,28,52,'#503e30',3);
    r(x+(dir>0?-25:3),door.y-23,22,46,k);
    pane(x+(dir>0?-22:6),door.y-20,16,26);
    o(x+(dir>0?-8:8),door.y+10,2,2,'#ffe27f');
    r(x+(dir>0?-6:-24),door.y+24,30,6,'#9b876b',2);
    r(x+(dir>0?0:-28),door.y+28,28,3,cream,2);
    return;
  }
  door(door.x,door.y,k);
}
function orientedSite(lot,layout,wall,k){
  const {u,v,w,name}=lot,fp=lot.footprint||lot.h,l=u-w/2,n=v-fp,face=layout.facing;
  r(l,n,w,fp,'#c79e70',10);
  if(lot.site==='vacant'){
    r(l,n,w,fp,'#c9b877',8);
    for(let i=0;i<9;i++)r(l+8+i*(w-16)/9,n+6,6,fp-12,'#85644a',2);
  }else if(lot.site==='derelict'){
    r(l,n,w,fp,'#b59977',6);
  }
  const sign=layout.sign;
  r(sign.x,sign.y,sign.w,sign.h,k,4);
  paintSignText(name,sign,cream);
}
function orientedFacade(lot){
  const layout=frontLayout(lot),[wall,k,a]=wallPalette(lot);
  const {u,v,w,h,name,use,levels,closed}=lot,fp=lot.footprint||h;
  const l=u-w/2,n=v-fp,retail=use==='retail',clinic=use==='healthcare',face=layout.facing;
  const apron=layout.apron;
  r(apron.x,apron.y,apron.w,apron.h,'#ead8b1',6);
  if(lot.site){orientedSite(lot,layout,wall,k);paintOrientedDoor(layout,k);return}
  orientedShell(lot,wall);
  orientedRoof(lot,k,a);
  const rows=levels?Math.max(0,levels-1):Math.floor((h-77)/38);
  if(face==='N'){
    for(let j=0;j<rows;j++){
      const y=n+56+j*Math.min(28,Math.max(18,(Math.min(h,fp)-70)/Math.max(1,rows)));
      const bays=Math.max(4,Math.round(w/48)),stride=(w-20)/bays;
      for(let i=0;i<bays;i++)pane(l+15+i*stride,y,stride-10,Math.min(24,h/4));
    }
    for(const side of [-1,1]){
      const x=u+side*(w/4+12);
      if(retail||clinic)pane(x-31,n+58,62,28);
      else for(const i of [-1,1])pane(x+i*16-12,n+60,24,26);
      planter(x-29,n-6,58);
    }
  }else{
    const inward=face==='E'?-1:1,edge=face==='E'?u+w/2:u-w/2;
    for(const side of [-1,1]){
      const y=layout.door.y+side*Math.min(48,fp/3);
      pane(edge+inward*28-12,y-16,24,32);
    }
    planter(edge+inward*36-16,n+18,32);planter(edge+inward*36-16,v-28,32);
  }
  paintOrientedDoor(layout,k);
  const sign=layout.sign;
  r(sign.x,sign.y,sign.w,sign.h,k,5);
  r(sign.x+3,sign.y+2,sign.w-6,sign.h-4,cream,4);
  paintSignText(name,sign);
  if(closed){
    if(face==='E'||face==='W'){r(layout.door.x+(face==='E'?-46:8),layout.door.y+28,38,22,'#9d4437',4);textVertical('停业',layout.door.x+(face==='E'?-27:27),layout.door.y+39,13,cream)}
    else if(face==='N'){r(u-36,n+52,72,25,'#9d4437',4);text('停业',u,n+64,15,cream)}
    else {r(u-36,v-39,72,25,'#9d4437',4);text('停业',u,v-26,15,cream)}
  }
  if(retail){
    const aw=layout.awning;
    r(aw.x,aw.y,aw.w,aw.h,shadow);
    if(face==='N'||face==='S'){
      for(let j=0;j<14;j++)r(aw.x+j*aw.w/14,aw.y,aw.w/14+.5,aw.h,j%2?cream:a,[0,0,8,8]);
    }else{
      for(let j=0;j<14;j++)r(aw.x,aw.y+j*aw.h/14,aw.w,aw.h/14+.5,j%2?cream:a,[8,0,8,0]);
    }
  }
  if(clinic){
    if(face==='N'){o(u,n+fp-28,22,22,cream);r(u-14,n+fp-33,28,10,'#ce5039',2);r(u-5,n+fp-42,10,28,'#ce5039',2)}
    else if(face==='E'){o(u+w/2-28,n+28,16,16,cream);r(u+w/2-38,n+23,20,8,'#ce5039',2);r(u+w/2-32,n+16,8,20,'#ce5039',2)}
    else {o(u-w/2+28,n+28,16,16,cream);r(u-w/2+18,n+23,20,8,'#ce5039',2);r(u-w/2+24,n+16,8,20,'#ce5039',2)}
  }
}

// Use the same facades, glass, planters and pitched tile roofs at street scale.
function facade(lot){
  const {u,v,w,h,name,use,variant,site,closed,sector,branch,terminal,levels,officeCode,facing,footprint}=lot;
  if((facing==='N'||facing==='E'||facing==='W')&&!terminal&&!officeCode){
    orientedFacade(lot);return
  }
  const l=u-w/2,t=v-h;
  const [wall,k,a]=[
    ['#ffdf9a','#b95936','#e88044'],['#ffe6ae','#246256','#427f60'],
    ['#f2ac66','#7a4641','#ae5940'],['#abc9ba','#285766','#49868a']
  ][use==='healthcare'?1:variant];
  r(u-39,v-8,78,v>400?78:54,'#ead8b1',6);
  if(terminal){
   const air=terminal==='航空',trim=air?'#267671':'#285e89';
   house(l,t,w,h,'#ffdfa5');
   for(let x=l+8;x<l+w-8;x+=21){
    r(x,t+9,19,h-20,'#336469',2);
    for(let y=t+12;y<v-24;y+=27){
     r(x+2,y,15,22,'#86c0bb');poly('#c8e5cf99',x+2,y+16,x+14,y,x+17,y,x+2,y+21)
    }
   }
   for(const d of [-1,1]){
    r(u+d*85-6,t,12,h,'#f6c378',3);r(u+d*85-4,t,4,h,'#ffe8b4');
   }
   if(air){
    r(u+70,t-72,23,73,'#d99a57',4);r(u+74,t-72,12,73,cream,3);
    poly(ink,u+53,t-74,u+110,t-74,u+99,t-49,u+64,t-49);
    for(let j=0;j<4;j++)r(u+61+j*11,t-70,8,14,'#7fc2c6');
    r(u+51,t-81,60,9,trim,5);r(u+80,t-101,3,21,ink);o(u+81,t-102,4,4,'#ea614b');
    poly(trim,l-7,t-21,u,t-5,l+w+7,t-21,l+w+2,t+9,l-2,t+9);
    poly('#85bfb5',l-7,t-21,l+8,t-37,u,t-18,l+w-9,t-37,l+w+7,t-21,u,t-5)
   }else{
    for(let k=0;k<3;k++){
     const x=l+37+k*75;
     o(x,t,39,34,trim);o(x,t,34,28,'#75b4ba');o(x,t,27,22,'#aed4cf');
     for(let dx=-18;dx<=18;dx+=9)r(x+dx,t-19,2,20,trim);
    }
    r(l-6,t-3,w+12,12,trim,3);o(u,t,17,17,ink);o(u,t,14,14,cream);
    line(u,t,u-6,t-7,ink);line(u,t,u+9,t-4,ink)
   }
   r(u-37,v-46,74,46,ink,3);
   for(const x of [u-33,u+2]){r(x,v-41,31,41,'#bce1ce');r(x+4,v-36,23,31,'#428088')}
   poly('#caa062',l-4,v-57,l+6,v-73,l+w-6,v-73,l+w+4,v-57);
   r(l-4,v-59,w+8,28,trim,4);r(l-3,v-34,w+6,3,'#eeb35b');
   text((air?'✈  ':'G  ')+name,u,v-47,16,cream);
   for(const d of [-1,1]){r(u+d*61-3,v-31,6,32,ink);planter(u+d*90-16,v-5,32)}
   return
  }
  if(officeCode){
    const assembly=officeCode==='assembly',palace=officeCode==='president';
    const trim=assembly?'#36736e':palace?'#a54432':'#385f80';
    const shade=assembly?'#20484b':palace?'#71392d':'#243e59';
    const top=t+48;
    house(l,top,w,h-48,'#f3ce8e');
    for(const side of [-1,1]){
     const x=u+side*87;
     r(x-25,top-6,50,h-1-42,'#e7b976',3);
     roof(x-29,top-25,58,24,shade,trim);
     for(let y=top+9;y<v-25;y+=34){
      for(const d of [-1,1])pane(x+d*11-8,y,16,23);
      r(x-25,y+23,50,4,'#fff1c8')
     }
    }
    if(assembly){
     o(u,top-12,50,33,trim);
     for(const d of [-33,-16,0,16,33])line(u+d,top-12,u+d*.45,t+8,'#77ab91',3);
     r(u-55,top-14,110,9,shade,3);o(u,t+4,6,5,'#ffce72')
    }else if(palace){
     roof(u-71,top-33,142,36,shade,trim);
     r(u-21,t+12,42,33,cream,5);
     o(u,t+26,12,12,shade);o(u,t+26,10,10,cream);
     line(u,t+26,u,t+19,ink);line(u,t+26,u+6,t+28,ink)
    }else{
     r(u-56,t+12,112,62,shade,5);
     for(let x=u-49;x<u+50;x+=14)r(x,t+18,9,29,'#81b8b3',2);
     r(u-60,t+8,120,8,trim,2)
    }
    r(u-62,top+14,124,h-66,shade);
    r(u-21,v-55,42,54,'#8b4b39',3);
    line(u,v-50,u,v-3,'#542c2c',3);
    for(const d of [-52,-33,33,52]){
     r(u+d-6,top+12,12,h-66,'#ffeac0');
     r(u+d+2,top+13,4,h-66,'#d39e68');
     for(const y of [top+13,v-16])r(u+d-9,y,18,7,cream,2)
    }
    for(let k=0;k<3;k++)r(u-57-k*5,v-10+k*4,114+k*10,4,k===1?'#caa578':cream);
    poly(cream,u-71,top+6,u,top-18,u+71,top+6);
    o(u,top-5,7,7,'#e6a84f');r(u-71,top+4,142,27,trim,3);
    text(name,u,top+17,16,cream);
    for(const d of [-1,1])planter(u+d*90-16,v-4,32);
    return
  }
  if(site==='vacant'){
    r(l,t-27,w,h+27,'#c9b877',8);
    for(let i=0;i<9;i++){
     r(l+8+i*25,t-27,6,h+28,'#85644a',2);
     line(l+13+i*24,t-11,l+8+i*24,t-19,'#709849',3)
    }
    for(const y of [t-21,v-13])r(l,y,w,6,'#ecd099');
    r(u-71,v-40,142,34,'#39664d',4);text(name,u,v-24,16,cream);return
  }
  if(site==='derelict'){
    house(l,t,w,h,'#b59977');
    r(l-6,t-12,w+12,16,'#754e40',3);
    for(let i=0;i<4;i++){
     const x=l+13+i*52;r(x,t+10,39,43,'#454b42',2);
     line(x,t+20,x+40,t+46,'#946340',7);
     line(x,t+41,x+38,t+16,'#c08b54',6)
    }
    r(u-50,v-51,100,51,'#685646',4);
    r(u-58,v-43,116,30,'#944f39',3);text(name,u,v-28,16,cream);return
  }
  if(site){
    r(l,t,w,h,'#c79e70',10);
    for(let x=l;x<l+w;x+=32){r(x,t-20,6,h+20,'#825633');line(x,t+45,x+32,t,'#ffe69b',4)}
    for(let i=0;i<3;i++)r(l,t+i*32,w,7,'#996347');
    r(l,v-38,w,40,'#3b7162',4);text(name,u,v-19,18,cream);return
  }
  house(l,t,w,h,wall);
  roof(l-4,t-38,w+8,49,k,a);
  const rows=levels?levels-1:Math.floor((h-77)/38);
  const pitch=levels&&rows?(h-(use==='retail'?118:94))/rows:38;
  for(let j=0;j<rows;j++){
    const y=t+17+j*pitch;
    const bays=Math.max(4,Math.round(w/48)),stride=(w-20)/bays;
    const bayHeight=Math.min(38,Math.max(22,pitch-21));
    for(let i=0;i<bays;i++){
      const left=l+15+i*stride;
      pane(left,y,stride-10,bayHeight);
      if(bayHeight>=32)line(left,y+10,left+stride-10,y+10,cream,2)
    }
    r(l-2,y+bayHeight+2,w+4,4,a,2);
  }
  const retail=use==='retail',school=use==='education',clinic=use==='healthcare';
  for(let side of [-1,1]){
    const x=u+side*(w/4+12);
    if(retail||clinic){
      pane(x-31,v-58,62,45);
      if(retail)for(let j=0;j<6;j++)r(x-26+j*9,v-29-j%3*3,7,13+j%3*3,['#f49a40','#edda98','#d6654b'][j%3],2);
    }else for(let i of [-1,1])pane(x+i*16-12,v-54,24,34);
    planter(x-29,v+2,58);
  }
  paintEntrance({u,v,w,h,footprint,facing},k);
  if(school){
    poly(k,u-52,v-88,u,v-133,u+52,v-88);
    poly(cream,u-42,v-90,u,v-126,u+42,v-90);
    o(u,v-102,12,12,k);o(u,v-102,10,10,cream);
    line(u,v-102,u,v-110,ink);line(u,v-102,u+6,v-99,ink);
    for(const d of [-1,1])r(u+d*32-5,v-61,10,58,cream);
  }
  if(clinic){
    o(u,v-114,22,22,cream);r(u-14,v-119,28,10,'#ce5039',2);r(u-5,v-128,10,28,'#ce5039',2);
  }
  if(sector===0||sector===2){
    for(const side of [-1,1])for(const dx of [42,90]){
      const x=u+dx*side;r(x-6,v-72,12,71,cream);r(x-10,v-6,20,7,'#ebcb93')
    }
    poly(a,u-105,v-101,u,v-153,u+105,v-101);
    poly(cream,u-90,v-105,u,v-145,u+90,v-105);
    o(u,v-121,11,11,k);o(u,v-121,7,7,'#ecb643')
  }
  if(sector===7||sector===8){
    for(const m of [-1,1])for(let i=0;i<7;i++)r(u+m*79-27+i*8,v-56,7,54,i%2?'#547479':'#486064');
    r(l-5,v-69,w+10,10,k,3)
  }
  const team=sector===1?0:branch;
  if(team!=null)precinct(u,v,t,team);
  const y=retail?v-114:v-88;
  r(u-63,y,126,29,k,5);r(u-60,y+2,120,24,cream,4);text(name,u,y+15,Math.min(17,114/name.length));
  if(closed){r(u-36,v-39,72,25,'#9d4437',4);text('停业',u,v-26,15,cream)}
  if(retail){
    r(l-5,v-62,w+10,8,shadow);
    for(let j=0;j<14;j++)r(l-7+j*(w+14)/14,v-83,(w+14)/14+.5,24,j%2?cream:a,[0,0,8,8]);
  }
  if(use==='residential'&&h<150){
    r(l+20,t-44,19,28,'#ae5333');r(l+16,t-47,27,7,'#75462e');
    for(let i=0;i<5;i++)r(l+11+i*12,v-16,5,12,cream);
  }
  if(name==='东湖花市'){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const X=u+side*(47+i*14);
      o(X,v-24,8,7,'#60954c');o(X,v-30,6,6,['#ffbe52','#f48974','#ffe49d','#ec8464'][i]);o(X,v-31,2,2,cream)
    }
  }
  if(use==='civic'&&team==null){
    r(u-84,v-123,4,42,ink);poly('#e87940',u-80,v-123,u-51,v-123,u-58,v-114,u-51,v-105,u-80,v-105);
  }
}
function water(x,y,w,h){
  o(x,y,w+6,h+6,'#8eae62');o(x,y,w+3,h+3,'#f4d894');o(x,y,w,h,'#579998');o(x,y+4,w-3,h-5,'#77babc');
  for(let i=0;i<w/2;i++){
    const a=rand()*1.8-.9,b=rand()*1.8-.9;
    if(a*a+b*b<.72)r(x+a*w,y+b*h,8+rand()*18,2,i%2?'#aae0ce':'#67acab',2);
  }
  for(let i=0;i<10;i++){
    const a=i*.13+.45,X=x+Math.cos(a)*w*.84,Y=y+Math.sin(a)*h*.84;
    o(X,Y,10,5,'#46896a');o(X-2,Y-2,8,4,'#92bd61');if(i%3===0)o(X,Y-5,4,3,'#fff2c7');
  }
}
function park(flat=false){
  // Adapt the park-walk shoreline, plank bridge and four stops to free walking.
  r(0,0,840,720,'#b2ce75');
  for(let i=0;i<2800;i++)o(rand()*840,rand()*720,rand()*3,1,i%2?'#7aaa4d':'#d2df84');
  for(const [color,d] of [['#93ad62',54],['#f4dbac',48],['#dbbd87',2]]){
    c.beginPath();c.moveTo(174,493);c.lineTo(174,213);c.lineTo(532,178);c.lineTo(660,437);c.closePath();
    c.lineJoin='round';c.strokeStyle=color;c.lineWidth=d;c.stroke();
  }
  // Connect all four approaching streets to the walking loop.
  for(const [x,y,dx,dy] of [[0,440,174,440],[840,440,660,437],[420,0,420,190],[420,720,420,462]]){
    line(x,y,dx,dy,'#f4dbac',49);
    const vertical=x===dx;
    for(let n=-2;n<=2;n++){
      const X=x+(vertical?n*19:x? -10:10),Y=y+(vertical?y?-10:10:n*16);
      o(X+3,Y+2,6,3,shadow);r(X-3,Y-12,7,15,'#76503b',2);r(X-3,Y-10,7,4,cream);
    }
  }
  line(420,600,300,637,'#f4dbac',36);
  water(...parkLakeSurface);
  for(let i=0;i<3;i++){
    const x=362+i*36,y=312+i%2*25;
    o(x+2,y+4,14,4,'#548d8a');o(x,y,10,5,cream);o(x+7,y-6,5,5,cream);
    o(x+9,y-7,1.2,1.2,ink);o(x+13,y-5,3,1.8,'#ec9645');
  }
  for(let i=0;i<18;i++){
    const a=2.1+i*.045,x=420+Math.cos(a)*211,y=343+Math.sin(a)*118;
    line(x,y,x-5,y-18-i%4*3,'#63804a',2);o(x-5,y-20-i%4*3,2.5,6,'#aa6338');
  }
  planter(64,513,70);planter(690,572,86);
  for(let i=0;i<9;i++){r(476+i*12,148,13,60,'#935b39');r(477+i*12,150,11,54,'#ce9760')}
  for(let y of [146,202])r(472,y,116,6,'#824631',3);
  if(flat)return;
  parkFeatures()
}
function parkFeatures(){
  for(let x of [622,695])r(x,378,7,57,'#854e31');
  roof(610,358,102,31,'#226255','#448565');
  for(const [a,b,s] of [[174,493,'入口'],[174,213,'银杏坡'],[532,178,'湖心桥'],[660,437,'风铃亭']]){
    r(a-33,b+13,66,22,cream,6);text(s,a,b+24,14)
  }
}
// These are flat ground tones from the GEO land-cover grid, not colliders
// or water. Existing roads and authored waterways are painted afterwards.
const landInk={
 coastal:['#dcc888','#a89d64','#eadd9b'],wetland:['#a4c285','#778c60','#bfca91'],
 alluvial:['#a6c57a','#77994c','#c6d883'],woodland:['#abc879','#8ea55b','#c8d788'],
 conifer:['#90ab80','#607f66','#adc18e'],highland:['#b3bb81','#8b9470','#cacc9c'],
 alpine:['#c6d9d4','#98b1ad','#e8eee4'],arid:['#d6ba83','#a38d67','#e3ca96']
};
function projectedGround(block,fallback,marks){
 const kind=block.landscape?.kind,[fill,dark,light]=landInk[kind]??fallback;
 const h=560+block.dy;
 r(0,0,840,h,fill);
 for(let i=0;i<marks;i++)o(rand()*840,rand()*h,rand()*2.6,1,i%2?dark:light);
 if(!kind)return;
 // Subtle, low-profile surface strata; do not depict jumpable obstacles
 // or tell a player that an unbuilt lot contains a pond.
 for(let i=0;i<24;i++){
  const x=(i%6)*160+rand()*70-10,y=Math.floor(i/6)*h/4+rand()*h/5;
  if(kind==='arid'||kind==='coastal'){
   for(let a=0;a<3;a++)line(x,y+a*3,x+20+a*6,y-4+a*4,i%2?dark:light,1.1);
  }else if(kind==='highland'||kind==='alpine'){
   poly(i%2?dark:light,x,y+3,x+11,y-6,x+26,y+3,x+18,y+7);
  }else if(kind==='conifer'||kind==='wetland'){
   for(let a=0;a<3;a++)line(x+a*4,y+5,x+a*5-2,y-2-i%4,i%2?dark:light,1);
  }else if(kind==='alluvial'){
   for(let a=0;a<2;a++)o(x+a*8,y+a*3,5,1.6,i%2?dark:light);
  }
 }
}
function townGround(block){
  const {place:{city,bend,n,promenade,canal,cover},water:pond}=block;
  projectedGround(block,['#afcc77','#91b761','#ccdd85'],block.landscape?650:2100);
  // The side street bends around each parcel and meets its neighbours at x=420.
  const mid=420+bend;
  for(const [color,w] of [['#b49c76',198],['#f9e8c0',192],['#e8d5aa',180],['#fff2ce',106],['#737e76',98]]){
    c.beginPath();c.moveTo(420,0);c.bezierCurveTo(420,118,mid,161,mid,320);
    c.lineTo(mid,510);c.bezierCurveTo(mid,605,420,620,420,720);
    c.strokeStyle=promenade?(w===98?'#f4d693':w===106?'#9c8457':'#a6c56a'):color;
    c.lineWidth=promenade?w*.72:w;c.stroke();
    r(0,440-w/2+6,840,w-12,color);
  }
  c.setLineDash([22,20]);line(0,440,mid-74,440,'#f9db90',4);line(mid+74,440,840,440,'#f9db90',4);
  c.beginPath();c.moveTo(420,0);c.bezierCurveTo(420,118,mid,161,mid,320);c.lineTo(mid,364);
  c.moveTo(mid,512);c.bezierCurveTo(mid,605,420,620,420,720);
  c.strokeStyle='#f9db90';if(!promenade)c.stroke();c.setLineDash([]);
  if(canal){
    r(0,0,840,94,'#936443');r(0,0,840,87,'#4d999f');r(0,6,840,75,'#73bec0');
    for(let a=0;a<78;a++)r(rand()*840,rand()*73+8,rand()*20+5,2,'#b3e0d5',1);
    r(337,0,166,97,promenade?'#ecc789':'#737e76');
    for(const x of [332,497])for(let y=0;y<92;y+=18){
      r(x,y,11,17,'#945437',3);r(x,y,11,5,'#ffdb90',3)
    }
    for(const u of [144,688]){
      o(u,53,40,9,shadow);poly('#9a4f3b',u-46,38,u+46,38,u+29,54,u-30,54);
      r(u-39,36,77,4,cream);r(u-22,24,39,12,'#ecb65d',3);r(u-25,21,45,4,ink)
    }
  }
  if(!promenade)for(const y of [376,488])for(let i=0;i<7;i++)r(mid-41+i*13,y,8,19,'#e8e5c7');
  if(promenade)for(let i=0;i<8;i++)r(mid-24,403+i*10,48,6,cream);
  else for(let i=0;i<7;i++)for(const x of [mid-75,mid+51])r(x,406+i*10,24,6,'#e8e5c7');
  for(const y of [356,380,497,520])for(let x=0;x<840;x+=40)
    if(Math.abs(x-mid)>93)line(x,y,x,y+16,'#c4ac8869',1);
  const area=block.place?.area,population=districtSeats[area?.city]?.main;
  let scenery=block.scenery||block.place?.scenery;
  if(national&&population&&!area.village&&!pond&&!canal&&!block.portBasin){
   // Prefer public paving beside services on busy streets, small gardens
   // on residential lanes. Keep crossings, entrances and hulls unchanged.
   const civic=block.lots.some(l=>l.use==='civic'||l.use==='education'||l.use==='healthcare');
   const shops=block.lots.some(l=>l.use==='retail');
   const arterial=block.network?.spine||block.fourLane;
   if(civic&&arterial)scenery='civic-square';
   else if(shops&&population>=250000&&arterial)scenery='commercial-green';
   else if(!arterial&&!shops&&population<60000)scenery=block.landscape?.kind==='arid'?'courtyard':'meadow';
   if(population>=100000&&civic&&scenery==='civic-square'){
    const rows=population>=500000?3:2;
    for(const x of [14,558])for(let j=0;j<rows;j++)for(let i=0;i<11;i++)
     r(x+i*24,301+j*10,22,8,(i+j)%3?'#dac8a9':'#be9980',1)
   }
  }
  if(city===0&&(!scenery||scenery==='plaza'||scenery==='civic-square')){
    for(const x of [12,264,534,775])for(let i=0;i<3;i++)planter(x,120+i*31,54);
    for(const x of [44,771])for(const y of [319,596]){
      o(x,y,24,12,shadow);o(x,y-5,24,12,cream);o(x,y-7,20,9,'#68aeaa');o(x,y-14,5,10,'#b4e1d9')
    }
  }else if(city===1&&block.portBasin){
    r(525,531,316,158,'#a67d53',12);r(531,537,312,146,'#65a9ad',8);
    for(let i=0;i<45;i++)r(539+rand()*278,544+rand()*130,14,2,'#a3d7cd');
    for(const x of [548,758])for(let y=535;y<611;y+=11)r(x,y,53,10,'#dcac69',2);
    poly('#994739',610,603,718,603,698,623,630,623);
    r(616,599,97,7,cream);r(641,580,48,19,'#e89242',3);pane(648,582,30,14);
    for(let x=0;x<840;x+=16)if(Math.abs(x-420)>54)r(x,690,8,30,'#925f41');
    for(const y of [695,710]){r(0,y,840,5,'#514e42');r(0,y,840,2,'#958c78')}
  }else if(pond){
      const [u,v,rx,ry]=pond;
      water(u,v,rx,ry);
      const basin=block.place.area?.n;
      if(national&&basin===1){
       for(let j=0;j<24;j++){
        const theta=Math.PI*(1.04+.033*j),x=u+.92*rx*Math.cos(theta),y=v+.89*ry*Math.sin(theta);
        line(x,y,x-3,y-10-j%8,'#557a41',2);
        if(j%3===0)o(x-3,y-12-j%8,2,5,'#915d32')
       }
      }else if(national&&basin===6){
       for(let j=0;j<15;j++){
        const x=u-rx*.56+(j%5)*21,y=v-26+Math.floor(j/5)*18+j%3*3;
        o(x,y,12,7,'#448d6f');o(x-2,y-2,10,5,'#77b564');
        if(j%4===1){o(x,y-6,7,4,'#f7b6ac');o(x,y-8,3,4,'#fff1d8')}
       }
      }else for(let i=0;i<(national&&basin===0?2:3);i++){
        const x=u-33+i*35,y=v+2+(i+n)%3*11;
        o(x,y,15,6,'#559d96');o(x,y-5,10,6,cream);o(x+6,y-12,6,6,cream);o(x+12,y-11,4,2,'#eb973e')
      }
  }else paintWardScenery(block,scenery,cover,n);
}
function paintWardScenery(block,scenery,cover,n){
  const corner=(block.key||0)%4,ox=corner%2?548:42,oy=corner>1?548:78+(block.dy||0);
  if(scenery==='plaza'||scenery==='civic-square'){
    r(ox,oy,210,118,scenery==='civic-square'?'#d9c49a':'#cbb892',10);
    r(ox+10,oy+10,190,98,scenery==='civic-square'?'#efe0b8':'#e7d3a4',8);
    o(ox+105,oy+59,28,16,scenery==='civic-square'?'#c9b48a':'#b7d0c4');
    if(scenery==='civic-square')r(ox+78,oy+48,54,22,'#8aa9a4',4);
  }else if(scenery==='pocket-park'||scenery==='courtyard'){
    r(ox,oy,214,120,scenery==='courtyard'?'#c5d48a':'#b7d07a',18);
    for(let i=0;i<10;i++)o(ox+18+i*18,oy+28+(i%3)*22,10,7,i%2?'#6ea056':'#8fbe62');
    if(scenery==='courtyard')r(ox+86,oy+46,42,28,'#d9c49a',4);
  }else if(scenery==='commercial-green'||scenery==='quay-green'){
    r(ox,oy,220,112,'#cfe0a0',12);
    for(let k=0;k<4;k++)planter(ox+12,oy+18+k*24,78);
  }else if(cover===0||scenery==='meadow'){
    for(let i=0;i<14;i++){
      const u=ox+rand()*190,v=oy+rand()*100;
      o(u,v,6+rand()*9,2,i%2?'#d9dc91':'#97b557');
      if(i%4===0)o(u-1,v-3,2,2,'#fff1a3')
    }
  }else if(cover===1){
    for(let row=0;row<6;row++){
      r(ox,oy+row*17,213,10,'#a9804e',4);
      for(let k=0;k<13;k++)o(ox+5+k*16,oy+2+row*17,5,3,(row+k)%3?'#80a54c':'#b1b05c')
    }
  }else if(cover===2){
    r(ox,oy,228,109,'#c4d47a',26);
    for(let i=0;i<22;i++)o(ox+13+rand()*197,oy+16+rand()*77,4.5,2,i%2?'#e5deaa':'#9fad61')
  }else if(block.place?.city===3){
    for(let k=0;k<6;k++){
      r(532,535+k*22,242,19,'#9b7141',9);
      for(let a=0;a<15;a++)o(544+a*15,543+k*22,7,6,(a+k+n)%3?'#83ae50':'#ffce56')
    }
  }else{
    for(let k=0;k<4;k++)planter(ox,oy+k*32,78);
  }
}
// Communal scenery follows the shared world clock. A player's planted
// plot remains a separate server record with its own start and harvest.
const rotations={'牧场':4,'小麦':6,'玉米':8,'油菜':7,'茶园梯田':5,'果园':12,'葡萄园':10,'水田':9};
export function fieldPhase(block,worldMs){
 if(!national||!Number.isFinite(worldMs)||worldMs<0||block.lake||block.avenue||block.harbor||block.portBasin)return null;
 if(!(block.center&&block.zone==='field')&&!block.lots?.some(l=>!l.use&&!l.tower&&
    (block.place?.area?.village||!block.place&&l.terrain==='farmland')))return null;
 const span=(rotations[block.landscape?.crop]??6)*120000;
 const offset=((block.key%19)+19)%19;
 const age=(Math.floor(worldMs)+Math.floor(offset*span/19))%(span+120000);
 return age>=span?4:Math.floor(age*4/span)
}
export function blockArt(block,flat=false,resolution=2,stage=null){
  const b=document.createElement('canvas'),{dy}=block;
  b.fieldPhase=stage;
  b.width=840*resolution;b.height=resolution*(560+dy);c=b.getContext('2d');c.scale(resolution,resolution);seed=734+block.key;
  if(block.rebuild){block.rebuild.paint(c,flat);return b}
  if(flat&&!block.key){outside(true);return b}
  if(block.avenue){
   boulevard(c,block,flat);roadDetails(c,block);
   if(flat)return b;
   for(const lot of block.lots)if(lot.tower)forecourt(c,lot);else if(lot.use)facade({...lot,facing:stopFacing(block,lot)});
   for(const t of block.trees)tree(...t);
   return b
  }
  if(block.lake){park(flat);parkEntrances(c)}
  else{
    if(block.place){townGround(block);streetSurface(c,block)}
    else{
    if(!block.rural){c.save();c.translate(0,dy);ground();c.restore()}
    if(dy&&!block.rural)for(const x of [0,495]){
      r(x,0,345,165,'#b2ce75');
      for(let i=0;i<260;i++)o(x+rand()*345,rand()*165,2,1,i%2?'#7aaa4d':'#d2df84');
    }
    if(block.rural)countryside(block);
    streetSurface(c,block);
    if(block.harbor)harbor(block);
    else if(block.center&&(!flat||block.zone!=='forest'))scenicGround(block,stage);
    }
    if(block.climate==='snow'){
      for(const x of [0,494])for(const y of [0,512]){
        r(x,y,346,y?208:329,'#e0ebe3dd',15);
        for(let n=0;n<74;n++)o(x+rand()*342,y+rand()*(y?195:310),3,1,'#ffffffbb')
      }
    }
    roadDetails(c,block);
    if(!flat){
    const sy=dy+(block.fourLane||block.busCourt?100:188),bench=streetBench(block);
    if(bench){
     for(const x of [bench.u-25,bench.u+21])r(x,sy-18,5,19,ink);
     r(bench.u-30,sy-19,60,11,'#ae6339',3);r(bench.u-30,sy-9,60,6,'#ea9f50',3);
    }
    if(!block.streetLights){
     r(524,sy-60,5,61,ink);r(519,sy-6,15,9,ink,3);
     r(516,sy-70,21,22,ink,5);r(519,sy-66,15,14,'#ffdc79',4);
    }
    r(514,sy-72,25,6,ink,3);
    }
    for(const lot of block.lots){
      if(flat&&(lot.use||block.center&&lot===block.lots[0]))continue;
      const {u,v,use,terrain}=lot;
      if(block.center&&lot===block.lots[0])landmark(lot,block.zone);
      else if(lot.tower)forecourt(c,lot);
      else if(use)facade({...lot,facing:stopFacing(block,lot)});
      else if(stage!==null&&block.place?.area?.village){
        geographicField(u,v,block.landscape?.crop??'小麦',stage)
      }
      else if(block.place){
        if((block.place.pond||block.scenery==='pond')&&u>460)for(let k=0;k<5;k++)planter(u-70,v-110+k*22,140);
      }
      else if(['waterfront','wetland'].includes(terrain)){
        if(!national)water(u,v-60,117,64);
        else{
          // An unbuilt wetland has no surveyed pond or swimming boundary.
          const reeds=terrain==='wetland'||block.landscape?.kind==='wetland';
          for(let n=0;n<18;n++){
            const x=u-98+rand()*196,y=v-110+rand()*99;
            o(x,y,10+rand()*9,4,reeds?'#779d74':'#d2bb88');
            for(let k=-1;k<=1;k++)line(x,y,x+k*4,y-4-rand()*7,reeds?'#456f55':'#958453',1.6)
          }
        }
      }
      else if(terrain==='farmland'){
        geographicField(u,v,block.landscape?.crop,stage);
      }else if(terrain!=='forest')for(let j=0;j<3;j++)planter(u-76,v-85+j*32,152);
    }
    for(let i=0;i<86;i++){const x=rand()*840,y=rand()*(560+dy);if(Math.abs(x-420)<68||Math.abs(y-280-dy)<56)poly('#e79c38ad',x,y,x+4,y+1,x+2,y+4,x-2,y+3)}
  }
  if(block.busCourt){
   r(0,242,322,55,'#e3cfac',4);r(0,296,365,73,'#55716c',4);
   for(const y of [298,365])line(4,y,312,y,'#f3dea0',3);
   for(const x of [30,290])line(x,303,x,360,'#fff3ce',3);
   text('公交待发区',160,337,16,cream);
   if(!flat){
    r(228,219,80,52,'#236454',4);r(221,215,94,10,'#153f42',3);
    r(235,229,65,17,'#c4e8e1',2);text('调度室',268,259,12,cream);
    r(52,243,106,8,'#295954',3);r(55,249,3,23,ink);r(151,249,3,23,ink)
   }
  }
  if(flat)return b;
  for(const t of block.trees)seasonalTree(...t,block.climate);
  const stop=block.stops['stop'+block.key],y=stop[1]-block.y-20;
  c.translate(stop[0]-block.x-300,0);
  r(302,y-42,6,43,ink);r(284,y-45,44,25,ink,5);text(block.wilderness?'歇脚':block.streetMarker?'路标':'公交',306,y-33,14,cream);
  return b
}
export function lobby(lot,label){
  const b=document.createElement('canvas');b.width=1680;b.height=1120;c=b.getContext('2d');c.scale(2,2);
  const {use,name}=lot,school=use==='education',clinic=use==='healthcare',home=use==='residential';
  const branch=lot.sector===1?0:lot.branch;
  const accent=branch!=null?precinctColors[branch]:clinic?'#407f7d':home?'#b75d3c':school?'#306453':'#876044';
  r(0,0,840,560,'#295349');r(6,3,828,553,'#945d39',12);r(12,8,816,542,'#edd2a0',8);
  for(let x=14;x<810;x+=40)for(let y=70;y<520;y+=40)r(x,y,38,38,clinic?'#e0e9cf':home?'#ecc48c':'#f3debc');
  const market=lot.sector===10&&lot.plotId==='district-'+lot.city+'-10';
  r(12,8,816,62,accent,6);text(market?'街坊菜市场':name,420,39,24,cream);
  for(let x of [80,184,576,680])pane(x,16,80,46);
  r(288,272,264,171,accent,14);r(297,281,246,153,'#ffffff35',10);
  for(const [x,y,w,h] of furniture){
    r(x+6,y+7,w,h,shadow,6);r(x,y,w,h,'#895738',6);
    if(market&&x===325){
      r(x,y-10,w,h,'#cd9055',5);
      r(416,y,93,30,accent,4);text(label,462,y+15,16,cream);
      r(325,y-41,86,27,'#316844',5);text('时蔬摊',368,y-27,15,cream);
      for(let k=0;k<12;k++){
       const u=337+k%4*20,v=y+Math.floor(k/4)*15;
       o(u,v,9,8,'#528e56');o(u-3,v-2,5,6,'#aacf60');o(u+1,v+2,3,4,cream)
      }
    }else if(x===325){
      r(x,y-12,w,h,'#cd9055',6);r(x+35,y,120,30,accent,5);text(label,420,y+15,17,cream);
      if(school){r(x-18,80,w+36,68,'#986033',5);r(x-13,85,w+26,58,'#275648');text('银杏观察课',447,113,18,cream)}
    }else if(market&&(x>420||y>250)){
      const n=(y>250?2:0)+(x>420?1:0);
      const color=['#528e56','#c86343','#d59c37','#8d6047'][n];
      for(let k=0;k<4;k++){
       r(x+3+43*k,y+2,41,57,'#d69e55',3);
       for(let j=0;j<9;j++){
        const u=x+10+43*k+j%3*12,v=y+11+Math.floor(j/3)*16;
        o(u,v,6,7,k%2?color:['#8cac4d','#f4b13f','#be6035','#efd299'][n]);
        o(u-2,v-3,2,2,cream)
       }
      }
      for(let j=0;j<12;j++)r(x-1+15*j,y-31,15,23,j%2?cream:color,[1,1,7,7]);
      r(x+49,y-40,80,24,'#234a3c',5);text(marketStands[n].label+'摊',x+89,y-28,15,cream)
    }else if(home||clinic){
      r(x,y-5,w,h,accent,8);
      for(let i=0;i<3;i++)r(x+5+i*57,y+9,54,41,clinic?'#a6d1bf':'#ffcc81',7);
      r(x+5,y-8,w-10,18,clinic?'#69a597':'#e98b56',7)
    }else{
      r(x,y-9,w,h,'#ce9159',5);
      if(use==='retail')for(let i=0;i<11;i++)for(let j=0;j<3;j++)o(x+13+i*15,y+j*18+4,7,8,['#c54f34','#f9bc57','#79a44c'][j]);
      else for(let i=0;i<2;i++){
        const X=x+14+i*88;r(X,y+4,56,34,cream,3);line(X+28,y+4,X+28,y+38,'#d5b484');
        for(let j=0;j<3;j++)line(X+4,y+12+j*8,X+23,y+12+j*8,'#aaab8c');
        if(use==='office'){r(X,y-12,56,39,ink,4);r(X+4,y-8,48,30,'#79a29e')}
      }
    }
  }
  if(branch!=null)dispatchRoom(branch);
  for(let x of [60,722])planter(x,519,62);
  for(let x of [51,755])planter(x,259,38);
  if(school)for(let x of [122,620])for(let y of [220,410]){
    for(let i=0;i<2;i++)r(x+i*83-12,y-14,30,19,'#a96945',5);
  }
  r(570,472,128,61,accent,6);for(let i=0;i<4;i++)r(579+i*9,514-i*10,48,7,cream,2);text('2F ↑',670,495,17,cream);
  r(341,497,158,49,accent,6);text('出 口 ↓',420,521,18,cream);
  return b
}

export const motor=automobile;

function landmark({u,v,name},zone){
  c.save();c.translate(u,v);
  r(-37,-12,74,65,'#ead8b1',4);o(12,1,105,18,shadow);
  const red='#ba5034',gold='#ffc962',wood='#835537',teal='#295d56';
  if(zone==='coast'){
    poly(wood,-58,0,-34,-201,34,-201,58,0);
    for(let i=0;i<5;i++){
      const w=54-i*5,y=-40*i;
      poly(i%2?red:cream,-w,y,-w+5,y-40,w-5,y-40,w,y);
      poly('#59351126',w-24,y,w-29,y-40,w-5,y-40,w,y)
    }
    r(-42,-248,84,54,teal,6);r(-35,-244,70,38,gold,4);
    for(let i of [-22,0,22])r(i-2,-245,5,42,wood);
    poly(red,-52,-245,0,-278,52,-245);o(0,-277,6,6,gold);
    r(-54,-203,108,11,ink,4);pane(-13,-154,26,34);
    for(let side of [-1,1])for(let j=0;j<3;j++)o(side*(66+j*13),-4-j%2*7,16,12,['#81796c','#aba18a','#c5b99e'][j])
  }else if(zone==='field'){
    poly(wood,-85,0,-51,-180,51,-180,85,0);
    poly('#ffdb90',-79,-6,-46,-178,46,-178,79,-6);
    for(let j=0;j<12;j++)r(-46-j*2.5,-171+j*14,92+j*5,2,'#bd733652');
    poly(red,-69,-173,0,-236,69,-173);r(-69,-176,138,9,'#8f4731',4);
    for(let side of [-1,1])pane(side*49-12,-51,24,31);
  }else if(zone==='urban'){
    o(0,-130,103,106,teal);o(-5,-134,96,100,'#85b7ad');
    for(let j=-2;j<=2;j++)line(j*25,-205,j*41,-136,'#37665e',5);
    c.save();c.translate(16,-198);c.rotate(-.56);
    r(-23,-13,118,29,teal,7);r(20,-11,74,20,gold,3);r(85,-18,16,38,ink,3);c.restore();
    house(-106,-142,212,142,cream);r(-112,-145,224,12,teal,5);
    for(let s of [-1,1])pane(s*72-18,-116,36,60);
  }else{
    for(const s of [-1,1]){line(52*s,-175,83*s,0,wood,15);line(62*s,-135,-78*s,-10,wood,8)}
    house(-88,-220,176,75,'#edb56e');roof(-94,-262,188,52,teal,'#51846a');
    for(let j=0;j<4;j++)pane(-78+j*41,-197,32,37);
    r(-106,-149,212,12,wood,3);house(-64,-97,128,97,'#e5a161')
  }
  door(0,0,teal);r(-60,-82,120,28,teal,5);text(name,0,-68,16,cream);
  planter(-95,0,54);planter(41,0,54);c.restore()
}
export function animateBlock(ctx,tile,t,direction,actors,lights){
  if(tile.rebuild)return;
  c=ctx;
  if(tile.avenue){c.save();trackScene(c,tile,t,direction,actors,lights);c.restore();return}
  junctionLights(c,tile,t,lights);
  if(c.orbit&&tile.lake){
   c.save();c.translate(tile.x,tile.y);
   c.save();c.translate(660,437);stand(c);c.translate(-660,-437);
   for(const x of [622,695])r(x,378,7,57,'#854e31');
   roof(610,358,102,31,'#226255','#448565');c.restore();
   for(const name of ['入口','银杏坡','湖心桥','风铃亭']){
    const [u,v]=tile.stops[name];c.save();c.translate(u-tile.x,v-tile.y);stand(c);
    r(-33,13,66,22,cream,6);text(name,0,24,14);c.restore()
   }
   c.restore()
  }
  if(c.orbit&&tile.center)return;
  if(tile.center&&tile.zone==='field'){
    const {u,v}=tile.lots[0];
    c.save();c.translate(tile.x+u,tile.y+v-174);c.rotate(t/3200);
    for(let n=0;n<4;n++){
      c.rotate(Math.PI/2);r(-3,-109,6,110,'#84462d');r(3,-106,22,74,cream,2);
      for(let j=0;j<6;j++)r(3,-104+j*13,22,2,'#ae8041');
    }
    o(0,0,12,12,'#883b28');o(-1,-1,7,7,'#ffd05d');c.restore()
  }
}

// The upper room shares the lobby's aisle footprints so the player can
// always walk between the stairs, workstation and four benches.
export function upperRoom(lot,title,floor=2,office=false){
  const b=document.createElement('canvas');b.width=1680;b.height=1120;
  c=b.getContext('2d');c.scale(2,2);seed=lot.id;
  if(lot.tower?.floors===floor){
   rooftop(c,lot);
   r(570,472,128,61,ink,6);text('电梯',634,502,18,cream);return b
  }
  const classroom=floor===2&&lot.sector===5&&lot.plotId==='district-'+lot.city+'-5';
  const medical=lot.use==='healthcare',sky=lot.zone==='urban',sea=lot.zone==='coast';
  const accent=floor===3?'#254f4c':medical?'#478884':sky?'#365576':sea?'#286779':'#895635';
  r(0,0,840,560,ink);r(7,6,826,548,accent,9);r(13,12,814,535,'#cda678',7);
  for(let j=0;j<23;j++)for(let i=0;i<8;i++){
    r(16+i*101,65+j*21,100,20,medical?'#dae9d5':(i+j)%3?'#f2cf9b':'#f6d8ac',2)
  }
  r(13,11,814,66,accent,4);text(title+' · '+floor+'F',420,44,22,cream);
  for(let X of [50,575]){
    r(X,17,213,54,'#634233',3);r(X+4,21,205,44,sky?'#22446a':'#a3d5ce');
    o(X+47,35,11,11,'#ffe490');
    for(let n=0;n<13;n++){
      const h=10+rand()*17;
      if(sky)r(X+5+n*15,65-h,17,h,ink);
      else if(!sea)o(X+15+n*15,58,12,h/2,n%2?'#8db34c':'#4a8657');
    }
    if(sea)r(X+4,47,205,18,'#3b91a2');
    for(let n=1;n<4;n++)r(X+52*n,21,5,45,cream)
  }
  if(classroom){
    r(290,81,260,73,'#884f32',5);r(295,85,250,63,'#26564c',4);
    text('银杏观察课',389,113,20,cream);
    for(let i=-4;i<=4;i++)line(488,135,488+i*8,96+Math.abs(i)*3,'#fad778',2);
    r(315,145,22,4,'#f8f4df');r(460,144,31,6,'#b8a373');
  }
  r(302,283,236,159,accent,18);r(311,292,218,141,'#ffffff33',16);
  o(420,362,53,53,'#fff2c333');o(420,362,44,44,accent);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    o(420+Math.cos(a)*28,362+Math.sin(a)*28,5,5,'#ffdc87')
  }
  for(const [x,y,w,h] of furniture){
    r(x+6,y+7,w,h,shadow,6);r(x,y,w,h,'#835433',6);r(x,y-10,w,h,'#c0834d',6);
    if(x===325){
      r(x+8,y-4,w-16,h-14,accent,4);text(floor===3?title:classroom?'讲台':'值班台',420,y+19,18,cream);continue
    }
    for(let i=0;i<4;i++){
      const X=x+24+43*i;
      if(classroom){
        r(X-17,y+4,34,36,'#704530',2);r(X-18,y+1,34,36,cream,2);
        line(X-1,y+1,X-1,y+37,'#d0b285');
        for(let j=0;j<4;j++)line(X-14,y+8+j*6,X-5,y+8+j*6,'#8ea5a2');
        if(i!==1)line(X+5,y+30,X+12,y+7,'#d38931',3)
      }else if(medical){
        r(X-14,y-2,29,44,cream,3);r(X-11,y+4,22,28,'#80b8ad',3);r(X-3,y+10,6,16,cream);r(X-8,y+15,16,6,cream)
      }else if(sky||sea||lot.use==='office'){
        r(X-17,y-8,36,32,ink,4);r(X-14,y-5,30,23,'#70b6ae',3);
        for(let j=0;j<3;j++)r(X-10+j*8,10+y-j*4,5,4+j*4,cream);
        r(X-14,y+28,28,10,cream,3)
      }else if(lot.use==='residential'){
        r(X-22,y,44,48,i%2?'#c5603c':'#e0a651',6);r(X-18,y,35,14,cream,3)
      }else{
        for(let j=0;j<4;j++){
          r(X-16+j*8,y,7,42-j%2*5,['#437765','#b34f37','#e2b74c','#28617a'][j],2);
          r(X-15+j*8,y+6,5,5,cream)
        }
      }
    }
  }
  if(libraryFloor(lot,floor)){
    for(const [i,{label}] of stacks.entries()){
     const [x,y,w]=furniture[i];
     const trim=['#366461','#648046','#a85336','#65537b'][i];
     r(x-3,y-30,w+6,93,'#745036',6);
     for(let j=0;j<3;j++){
      const base=y+j*29;
      r(x+2,base-26,w-4,25,'#48352c');
      for(let k=0;k<17;k++){
       const dx=x+5+10*k,h=14+Math.floor(rand()*11);
       r(dx,base-h,8,h,[trim,'#e8a64b','#f3cc8d','#a4bd91','#cc6543'][Math.floor(rand()*5)],1);
       r(dx+1,base-h+3,6,2,cream,1)
      }
      r(x-2,base,w+4,4,'#d59b5c',1)
     }
     r(x+35,y-48,108,25,trim,6);text(label+'书架',x+w/2,y-36,15,cream)
    }
    const [tx,ty,tw,th]=libraryTable.box;
    r(tx,ty,tw,th,'#895636',8);r(tx,ty-4,tw,th-1,'#edb775',8);
    paintLibraryReadingBook(c);
  }else if(floor===3){
    for(const x of [80,577])for(const y of [122,312]){
      r(x,y,174,75,'#b17243',7);r(x+5,y+4,164,65,'#d59554',6);
      for(let i=0;i<3;i++){
        r(x+12+i*52,y+11,38,47,cream,3);
        for(let j=0;j<4;j++)r(x+18+i*52,y+20+j*8,23-j*2,3,'#969a86');
        r(x+35+i*52,y+44,10,9,'#c05b42',3)
      }
    }
  }else if(office){
    r(570,472,128,61,ink,7);r(575,477,118,51,'#446c65',6);text(lot.tower?'电梯':'电梯  ↑ 3F',634,502,17,cream)
  }
  for(let a of [70,700])planter(a,505,70);
  if(classroom){
    r(15,448,810,95,'#cfdbbc');
    for(let i=16;i<820;i+=40)line(i,449,i,542,'#b6c6a6');
    for(const [x,w] of [[15,305],[466,359]]){
      r(x,425,w,28,'#674229');r(x,424,w,21,'#deac69');r(x,424,w,5,'#ffde99');
    }
    r(329,425,129,24,'#eed7a5');text('二楼走廊',392,437,15,ink);
    r(99,478,124,49,accent,6);text('下楼',161,503,18,cream);
    if(office){r(601,478,128,49,ink,7);text('电梯 ↑ 3F',665,503,17,cream)}
    return b
  }
  r(336,495,168,48,accent,6);text(lot.tower?'返回大堂':'下楼  ↓',420,518,18,cream);
  if(lot.tower){
   r(570,472,128,61,ink,6);text('电梯',634,502,18,cream)
  }
  return b
}

// Country roads keep the original lane centres so long drives cross district seams.
function countryside(block){
  const y=block.dy+280,coast=block.zone==='coast',field=block.zone==='field';
  const grass=block.climate==='snow'?'#cbdeda':coast?'#efd095':field?'#c9d26f':'#9bbd6a';
  if(block.landscape)projectedGround(block,[grass,'#70543233','#edee9288'],520);
  else{
    r(0,0,840,720,grass);
    for(let j=0;j<1300;j++){
      const a=rand()*840,b=rand()*720;
      o(a,b,1+rand()*3,1,rand()>.5?'#edee9288':'#70543233')
    }
  }
  if(coast)for(const lot of block.lots)if(!lot.use){
    for(let i=0;i<9;i++){
      const x=lot.u-108+rand()*210,Y=lot.v+12+rand()*19;
      o(x,Y,5,3,'#cf8d5c');o(x-1,Y-2,4,2,'#fff2c7')
    }
  }
}
// Landscape art for existing generic farmland, not a crop growing in the
// player's owned plot. Managed crops still use the authoritative farm state.
const fieldInk={
 '牧场':['#9cba64','#bbd779','#82a359'], '小麦':['#b07e49','#e2c46c','#ecd783'],
 '玉米':['#a8794d','#91b258','#719850'], '油菜':['#a9804e','#e3bd56','#eed575'],
 '茶园梯田':['#966f4d','#89ad5f','#64904c'], '果园':['#a9b97c','#a4bd66','#698e4e'],
 '葡萄园':['#aa8860','#879d61','#9c817e'], '水田':['#a49162','#9cc05e','#769f51']
};
function geographicField(u,v,crop,stage){
 const [soil,a,b]=fieldInk[crop]??fieldInk['小麦'];
 const orchard=crop==='果园',vine=crop==='葡萄园',rice=crop==='水田',tea=crop==='茶园梯田';
 const ripe=stage===3,cut=stage===4,growth=[.22,.46,.8,1,.12][stage]??1;
 const rows=orchard?4:6;
 for(let i=0;i<rows;i++){
  const y=v-112+i*(orchard?28:19);
  const offset=tea?(i<3?i:5-i)*9:0;
  const left=u-104+offset,w=208-offset*2;
  r(left,y,w,orchard?24:16,rice&&!cut?'#84aaa0':soil,5);
  line(left+4,y+14,left+w-4,y+14,rice?'#d3dec4':'#563c303b',2);
  if(vine)line(left+3,y+2,left+w-3,y+2,'#765644',2);
  const n=orchard?7:vine?10:15;
  for(let j=0;j<n;j++){
   const x=left+(j+.5)*w/n,h=(crop==='玉米'?17:12)*growth;
   if(orchard){
    o(x+3,y+15,11,5,'#364b343b');r(x-1,y+6,3,11,'#745138');
    o(x,y+4,8+4*growth,6+4*growth,cut?'#728359':'#4e813e');
    o(x-2,y+1,6+3*growth,5,'#89b856')
   }else if(tea){
    r(x-7,y+6-h*.5,15,5+h*.65,cut?'#738b49':b,4);
    o(x-2,y+5-h*.5,6,2,ripe?'#bbd656':a)
   }else{
    line(x,y+12,x-2,y+12-h,cut?'#dac18b':'#416c35',2);
    if(!cut){
     o(x-3,y+11-h*.6,3+growth*3,1+growth*2,ripe?a:'#6a9a42');
     o(x+2,y+9-h*.6,2+growth*3,1+growth*2,ripe?b:'#94bd56')
    }
   }
   if(ripe){
    if(orchard){o(x-4,y+3,2.8,3,'#ed8848');o(x+4,y+8,2.5,2.5,'#ffd065')}
    else if(vine){for(const k of [-1,1])o(x+k*2,y+8,2.6,3.6,'#674677')}
    else if(!tea&&crop!=='牧场')o(x-2,y+12-h,crop==='油菜'?4:2.4,4,'#ffdb68')
   }
  }
 }
}
function scenicGround(block,stage){
  for(const lot of block.lots){
    const {u,v}=lot;
    if(block.zone==='field'){
      if(stage!==null){
       if(!lot.use)geographicField(u,v,block.landscape?.crop??'小麦',stage);
       continue
      }
      for(let j=0;j<8;j++){
        const y=v-197+j*26;
        r(u-151,y,302,20,'#c39047',6);
        for(let i=0;i<27;i++){
          const x=u-145+i*11;line(x,y+15,x-3,y,'#827e37');o(x-3,y,4,8,i%3?'#ffc445':'#ffe578')
        }
      }
    }else if(block.zone==='forest'&&!block.roadPlantedScenery){
      for(let i=0;i<6;i++)tree(u-134+i*51,v-158-i%2*56,block.area==='红枫谷'?2:i%2)
    }
  }
}
export function raceGate(ctx,x,y,n){
  c=ctx;
  for(const d of [-1,1]){
    o(x,y+43*d,10,4,shadow);r(x-3,y+43*d-46,6,48,ink,2);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)r(x+3+i*7,y+43*d-46+j*7,7,7,(i+j)%2?cream:ink)
  }
  r(x-19,y-18,38,30,'#144d43',8);text(String(n),x,y-3,18,cream)
}
function harbor(block){
  const sea='#559eaa',sand='#efd595';
  r(0,0,840,337,sand);r(0,0,840,156,sea);
  for(let x=0;x<840;x++){
    const y=156+Math.sin(x*Math.PI/210)*13+Math.sin(x*Math.PI/84)*5;
    r(x,130,1,y-120,'#ffefc9');r(x,130,1,y-125,'#a6d9ca');r(x,126,1,y-130,sea)
  }
  for(let i=0;i<165;i++)r(rand()*840,rand()*133,rand()*23+5,2,i%2?'#afe1d1':'#76bbc0',1);
  for(let i=0;i<170;i++)o(rand()*840,187+rand()*142,1+rand()*3,1,i%2?'#ffc568':cream);
  for(const [x,y] of [[64,108],[315,91],[628,118],[750,76]]){
    o(x,y+6,34,5,'#377e8e');poly('#8f4934',x-29,y-7,x+29,y-7,x+19,y+5,x-18,y+5);
    r(x-28,y-7,56,4,'#ffc966');line(x,y-7,x,y-58,ink);
    poly(cream,x-3,y-53,x-3,y-11,x-24,y-11);poly('#f48a50',x+3,y-47,x+23,y-12,x+3,y-12)
  }
  r(356,0,128,335,'#806442');r(365,0,110,335,'#737e76');
  for(let n=0;n<335;n+=43)r(418,n,4,23,'#f9db90');
  for(let n=0;n<206;n+=26)for(let x of [352,477]){
    r(x,n,11,22,'#b88750',2);r(x,n,11,5,cream,2)
  }
  if(block.center){
    for(let i=0;i<19;i++){
      const y=76+i*14;
      r(85,y,194,13,'#ad7345');r(85,y,194,3,'#dfaa64');
      if(i%3===0)for(const x of [82,272]){r(x,y-12,11,21,'#76472f',2);o(x+5,y-11,6,3,'#f3ba70')}
    }
  }
}

// Shared rolling stock for the street and the illustrated journey view.
const railGap=mode=>mode==='地铁'?352:406;
export function vehicleScene(canvas,t,mode,color,style){
 c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);
 const boat=mode==='渡轮',rail=['地铁','城际','有轨电车'].includes(mode),car=mode==='私家车';
 const d=car?0:t*(rail?.165:.078);
 r(0,0,450,128,'#bde2da');o(375,28,18,18,'#fff0b2');
 for(let i=0;i<8;i++)o(i*110-(d*.12)%110,86,87,38+i%3*10,i%2?'#85b381':'#9ec477');
 for(let i=0;i<7;i++){
  const x=i*102-(d*.47)%102;
  c.save();if(car){c.translate(x*.06,1);c.scale(.94,.67)}
  house(x,46,63,30,'#ffe4ab');roof(x-2,30,67,21,i%2?'#27635b':'#a95932',i%2?'#448675':'#e48c48');
  pane(x+10,54,16,18);pane(x+37,54,16,18);c.restore();
 }
 r(0,76,450,52,boat?'#62aaac':rail?'#e0ba86':'#737e76');
 if(rail){
  for(let i=0;i<32;i++)r(i*16-d%16,93,8,25,'#936341');
  for(const v of [96,111])r(0,v,450,4,ink)
 }else for(let i=0;i<16;i++)r(i*36-d%36,boat?88+i%4*11:104,18,3,boat?'#bce7d9':'#ffe1a2',2);
 if(car){
  r(0,52,450,76,'#727e75');r(0,50,450,5,'#d3bf99');
  for(const x of [4,40,76,355,391,427])r(x,91,20,3,'#ffe5ad',1);
  o(225,92,99,27,'#62736b');o(225,90,98,25,'#97a397');o(225,90,95,23,'#829386');
  const variant=catalog[style];
  const scale=variant?Math.min(1.6,76/(variant.model[3]+variant.model[0]*.35+(variant.platform?12:0))):style==='truck'?1.34:style==='van'||style==='suv'?1.46:1.56;
  c.save();c.translate(225,86);c.scale(scale,scale);
  motor(c,0,0,Number(canvas.dataset.angle??.58),color,false,style,{pitch:.42,time:t,spin:0,livery:Number(canvas.dataset.livery)||0,working:canvas.dataset.working==='true'});
  c.restore()
 }
 else{
  if(mode==='有轨电车'){tramSet(c,225,103,1,color,t);return}
  if(rail)for(const x of [225-railGap(mode),225+railGap(mode)])transitVehicle(c,x,100,0,mode,color,t,{spin:0,stopped:true});
  transitVehicle(c,225,boat?101+Math.sin(t/350)*2:100,rail?0:.19,mode,color,t,{spin:0,stopped:!boat})
 }
}
function seasonalTree(x,y,p,climate){
 if(climate==='tropic'&&p!==1){
  o(x+9,y,28,8,shadow);line(x,y,x-7,y-62,'#94603a',9);
  for(const d of [-1,1])for(let j=0;j<3;j++){
   const top=y-87+j*15;
   poly(['#306b4d','#579045','#85b546'][j],x-7,y-60,x+d*19,top-9,x+d*39,top+11,x+d*17,top+3)
  }
  for(const dx of [-9,1])o(x+dx,y-55,6,7,'#b56d35')
 }else{
  tree(x,y,p);
  if(climate==='snow'){o(x-6,y-59,24,9,'#eaf6ed');o(x+13,y-48,15,6,'#eaf6ed');o(x+5,y,16,4,'#f7f9ed')}
 }
}

// A temporary street stall borrows the host building's frontage. Its physical
// counter and approach point are shared by pointer, walking and keyboard input.
export function streetMeeting(ctx,event,t){
 c=ctx;c.save();c.translate(event.x,event.y);stand(c);
 const tint={kitchen:'#ae4e39',festival:'#d17632',shelter:'#397a71',library:'#395674'}[event.kind];
 o(4,0,55,10,shadow);
 for(const side of [-1,1]){
  r(side*40-3,-73,6,73,'#76452a',2);
  r(side*40-2,-71,2,70,'#c1905f')
 }
 r(-43,-20,86,19,'#925331',3);r(-47,-26,94,9,'#ffce89',3);
 for(let n=0;n<8;n++){
  const x=-52+n*13,k=n%2?cream:tint;
  poly(k,x,-54,x+13,-54,x+9,-76,x-1,-76);
  r(x,-55,13,9,k,5)
 }
 r(-54,-78,108,6,tint,3);
 r(-37,-91,74,21,'#72432b',4);r(-35,-90,70,18,cream,3);
 text(event.title,0,-81,14);
 if(event.kind==='library'){
  for(let i=0;i<7;i++){
   r(-33+i*10,-43+(i%3)*3,9,18-(i%3)*3,[tint,'#bd6443','#e0b33c'][i%3],1);
   r(-31+i*10,-35,5,2,cream)
  }
 }else if(event.kind==='shelter'){
  for(let i=0;i<3;i++){
   r(-33+i*23,-42,21,15,'#bf7b39',2);r(-27+i*23,-42,7,15,'#ffeeaf')
  }
 }else{
  for(const a of [-25,0,25]){
   o(a,-29,11,5,ink);o(a,-30,10,5,cream);o(a,-34,8,5,'#ecac49');
   if(event.kind==='kitchen'){
    const f=(t/1200+a*.21+8)%1;
    o(a+Math.sin(f*7)*3,-38-f*13,2+3*f,2+2*f,'rgba(255,255,245,'+(1-f)+')')
   }
  }
 }
 r(-34,-14,68,7,'#613c29',3);r(-33,-13,66*event.progress/event.goal,5,'#ffe58a',2);
 c.restore()
}

// Keep the paper colours visible through weather. Reflections are attached to
// the roadway, falling drops fill the screen independently of camera zoom.
export function weatherLayer(ctx,sky,t,w,h,d){
 if(!sky||sky==='晴')return;
 // Use the existing backing-pixel budget, not elapsed/game time. Retain
 // the original full-detail weather at modest viewport sizes.
 const pixels=Math.max(0,w)*Math.max(0,h)*Math.max(1,d)**2;
 const density=pixels>3500000?.35:pixels>1250000?.65:1;
 const fogLayers=pixels>3500000?3:pixels>1250000?5:8;
 ctx.save();ctx.setTransform(d,0,0,d,0,0);
 ctx.fillStyle=sky==='阴天'?'#567a9215':'#385d8028';ctx.fillRect(0,0,w,h);
 if(sky==='浓雾'){
  for(let i=0;i<fogLayers;i++){
   const n=Math.floor(i*8/fogLayers);
   const x=(n*133+t*.018)%(w+420)-210,y=(n*317)%h;
   const g=ctx.createRadialGradient(x,y,10,x,y,320);
   g.addColorStop(0,'#fff3d787');g.addColorStop(1,'#f7f2df00');
   ctx.fillStyle=g;ctx.fillRect(x-320,y-320,640,640)
  }
 }else if(sky!=='阴天'){
  const base=sky==='小雨'?36:sky==='大雨'?100:165,count=Math.floor(base*density);
  ctx.lineCap='round';ctx.strokeStyle='#e8f8ffd6';ctx.lineWidth=1.3;
  ctx.beginPath();
  // Evenly sample the original deterministic particle pattern. Position,
  // velocity, tint and simulation timing are unchanged.
  for(let i=0;i<count;i++){
   const n=1+Math.floor(i*base/count);
   const x=(n*3737+t*.12)%(w+40)-20,y=(n*2371+t*(.43+n%6*.03))%(h+40)-20;
   ctx.moveTo(x,y);ctx.lineTo(x+3,y+10+n%6)
  }
  ctx.stroke();
 }
 ctx.restore()
}
export function reliefPost(ctx,lot,t,q){
 if(!q||(!q.built&&!q.alert))return;
 ctx.save();ctx.translate(lot.u+78,lot.v+38);
 ctx.fillStyle='#55392944';ctx.beginPath();ctx.ellipse(4,1,44,9,0,0,Math.PI*2);ctx.fill();
 for(let i=-1;i<=1;i+=2){
  ctx.fillStyle='#955b38';ctx.fillRect(i*29-3,-37,6,38);
  ctx.fillStyle=q.pass?'#e5b152':'#d55642';ctx.beginPath();ctx.arc(i*29,-39,6,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff8c7';ctx.beginPath();ctx.arc(i*29,-40,2+Math.sin(t/180),0,Math.PI*2);ctx.fill()
 }
 ctx.fillStyle=q.pass?'#27675b':'#b44b35';ctx.fillRect(-34,-33,68,22);
 ctx.fillStyle='#fff4db';ctx.textAlign='center';ctx.font='bold 13px system-ui';ctx.fillText(q.built?'改造通车':q.active&&!q.pass?'暂停发车':'应急值守',0,-17);
 ctx.restore()
}

const precinctColors=['#305675','#456850','#a53e29'];
function precinct(u,v,t,branch){
 const hue=precinctColors[branch],jack=['#4f86a5','#789755','#da5f3b'][branch];
 c.save();c.translate(u,v);
 const top=t-v;
 // Timber-clad roof, observation windows and separate vehicle bays.
 roof(-116,top-38,232,49,hue,jack);
 for(let side of [-1,1]){
  const a=side*81;
  r(a-29,-72,58,72,hue,3);r(a-25,-64,50,62,'#403c30',3);
  for(let n=0;n<5;n++)r(a-25,-63+n*5,50,4,n%2?'#dbc4a1':'#b99870');
  r(a-30,-77,60,7,jack,4);
  r(a-22,-26,44,25,branch===0?cream:jack,5);
  r(a-19,-33,38,19,hue,5);r(a-16,-30,32,12,'#8ebfbe',3);
  r(a-20,-4,9,8,ink,2);r(a+11,-4,9,8,ink,2);
  r(a-23,-13,46,7,cream,2);r(a-8,-12,16,5,hue);
  for(const z of [-15,15])o(a+z,-10,4,3,'#ffdb78');
  if(branch===1){
   r(a-17,-39,34,7,'#b4ad72',2);
   for(let i=-12;i<=12;i+=12)r(a+i,-39,3,7,hue)
  }else{
   r(a-11,-36,11,5,'#ef6249',2);r(a,-36,11,5,'#488aca',2)
  }
 }
 r(-48,-114,96,26,hue,3);poly(hue,-53,-113,0,-148,53,-113);
 line(-51,-114,0,-148,cream,4);line(0,-148,51,-114,cream,4);
 o(0,-116,16,16,'#ffcc5a');o(0,-116,13,13,jack);
 if(branch===1){
  const path=[];
  for(let n=0;n<10;n++){
   const a=n*Math.PI/5,radius=n%2?5:12;
   path.push(Math.sin(a)*radius,-116-Math.cos(a)*radius)
  }
  poly(cream,...path);
  for(let s of [-1,1])for(let j=0;j<3;j++)line(19*s,-115+j*5,35*s,-121+j*5,'#ffdc88',2)
 }else if(branch===0){
  poly(cream,-9,-123,9,-123,8,-113,0,-104,-8,-113);
  poly('#528aa6',-6,-120,6,-120,6,-115,0,-109,-6,-115)
 }else{
  poly('#ffd762',-9,-111,-5,-123,0,-119,2,-128,9,-114,4,-107,-4,-107);
  o(0,-112,4,5,cream)
 }
 const pole=77;
 r(pole,top-58,4,75,ink,2);o(pole+2,top-59,4,4,'#e9b34a');
 poly(jack,pole+4,top-55,pole+39,top-51,pole+29,top-41,pole+39,top-30,pole+4,top-34);
 line(pole+8,top-48,pole+22,top-46,cream,3);
 c.restore()
}
function dispatchRoom(branch){
 const hue=precinctColors[branch];
 r(298,76,244,69,'#895c38',7);r(303,80,234,60,'#b9d5a0',5);
 for(let n=0;n<8;n++)r(311+n*29,85,19,50,n%2?'#e4ca88':'#95b379',3);
 for(let n=0;n<2;n++)line(310,92+n*28,530,92+n*8,cream,5);
 for(let n=0;n<4;n++){
  const x=333+n*49,y=91+n%2*27;o(x,y,6,6,hue);o(x,y,2,2,cream)
 }
 for(const x of [78,575]){
  r(x,312,178,79,hue,7);
  for(let i=0;i<3;i++){
   const a=x+6+i*56;
   r(a,317,53,67,'#dba75b',5);r(a+5,325,43,26,'#78452d',3);r(a+8,329,37,18,'#dce4ba',3);
   r(a+2,355,49,3,'#835533');r(a+4,361,44,24,'#976139',3);r(a+18,363,16,4,cream);
   text(['水','药','餐'][i],a+27,338,14,hue)
  }
 }
}

// Separate the original brushwork from the ground when the camera turns.
export function treeStamp(p,climate){
 const b=document.createElement('canvas');b.width=176;b.height=222;
 c=b.getContext('2d');c.scale(2,2);seed=734+p;
 seasonalTree(44,100,p,climate);return b
}
export function frontStamp(lot){
 const b=document.createElement('canvas'),{w,h}=lot;
 b.width=w*2;b.height=h*2;
 c=b.getContext('2d');c.scale(2,2);seed=734+lot.id;
 facade({...lot,u:w/2,v:h,facing:'S'});return b
}
export function paintFront(ctx,lot){
 const prev=c;c=ctx;facade(lot);c=prev
}

export function detentionArt(name){
 const image=document.createElement('canvas');
 image.width=840;image.height=560;c=image.getContext('2d');
 r(0,0,840,560,'#39564f');
 r(154,53,532,462,'#735541',18);
 r(176,105,488,365,'#ead3ab',7);
 for(let y=119;y<=465;y+=25)for(let x=181;x<663;x+=34)
  r(x,y,32,23,(x+y)%3?'#eed8b3':'#e5cda5',2);
 r(174,79,492,34,'#457269',5);
 text(name+' · 羁押区',420,94,18);
 r(217,140,128,45,'#906446',6);r(222,143,118,22,'#a7b9a7',6);
 r(222,143,32,18,'#e1e7d6',4);
 r(499,195,106,45,'#916b49',7);r(504,197,97,9,'#b28661',4);
 r(522,204,28,18,'#fbefc7',4);line(526,209,545,209,'#729184',2);
 text('值班台',554,252,13);
 r(183,425,472,16,'#4d6556');
 r(363,407,114,37,'#574a3d',3);r(369,411,102,29,'#314e45',3);
 for(let x=374;x<474;x+=12)r(x,410,4,30,'#a4b9a7',2);
 r(461,421,7,8,'#c19752',2);
 text('铁门',420,462,14);
 return image;
}
