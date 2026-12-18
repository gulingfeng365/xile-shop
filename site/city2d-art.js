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
function roof(x,y,w,h,k,a){
  poly('#332f253d',x+6,y+6,x+w-5,y+6,x+w+12,y+h+10,x+5,y+h+10);
  poly(k,x-10,y+h,x+8,y,x+w-8,y,x+w+10,y+h);
  for(let i=1;i<5;i++) line(x+8-i*3.6,y+h*i/5,x+w-8+i*3.6,y+h*i/5,a,1.8);
  for(let i=16;i<w-10;i+=14)line(x+i,y,x+i+(i-w/2)*0.12,y+h,k,3);
  r(x-11,y+h-2,w+22,7,a,3);r(x+6,y-1,w-12,5,a,2);
}
function house(x,y,w,h,k){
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
function outside(){
  ground();
  for(let [x,y,w,h] of [[127,156,66,36],[608,160,64,36],[120,477,100,87],[569,476,142,88],[246,118,90,85]])r(x,y,w,h,'#ead8b1',4);
  for(let i=0;i<88;i++){let x=rand()*840,y=rand()*560;poly('#e79c38ad',x,y,x+4,y+1,x+2,y+4,x-2,y+3)}
  house(72,82,176,88,'#ffdf9a');roof(66,38,188,57,'#b95936','#e88044');
  r(203,29,22,43,'#ad5739');r(198,24,32,9,'#894936');r(204,28,20,3,'#52342a');
  pane(86,114,40,36);pane(194,114,40,36);door(160,170,'#87513d');
  poly('#793f25',125,122,160,87,195,122);poly('#fff0c6',130,121,160,95,190,121);
  text('家',160,111,14);
  planter(81,172,50);planter(189,172,50);
  r(257,87,82,56,shadow,5);r(263,90,5,52,ink);r(322,90,5,52,ink);r(260,83,72,28,'#ffdd84',4);
  r(253,78,86,8,ink,4);text('银杏路站',296,98,14);
  for(let x of [269,314])r(x,127,4,15,ink);r(265,119,58,13,'#ad663e',2);r(265,119,58,5,'#e59b55',3);
  house(518,68,244,107,'#ffe6ae');roof(512,29,256,56,'#246256','#427f60');
  r(554,53,172,38,'#143e37',8);r(558,55,164,32,cream,6);text('喜 乐 超 市',640,72,21);
  for(let x of [529,685]){pane(x,106,65,54);for(let j=0;j<6;j++)r(x+7+j*9,142-j%3*3,6,11+j%3*3,['#fe9c49','#ecda98','#ce623e'][j%3]);planter(x,177,65)}
  door(640,175,'#236452');r(512,114,256,8,shadow,3);
  for(let j=0;j<16;j++)r(512+j*16,92,16,24,j%2?cream:'#ea9a39',[0,0,8,8]);
  house(75,404,230,87,'#f2ac66');roof(74,363,232,56,'#7a4641','#ae5940');
  for(let x of [89,133,216,259])pane(x,434,32,35);
  r(158,373,64,109,'#f5d28f');poly('#7f4234',148,379,190,342,232,379);
  o(190,390,17,17,'#825539');o(190,390,14,14,cream);line(190,389,190,380,ink);line(190,389,197,393,ink);
  r(132,409,116,28,cream,4);text('银杏中学',190,424,17);door(190,491,'#71463a');
  planter(79,491,74);planter(232,491,68);
  house(538,404,204,87,'#abc9ba');
  for(let x of [553,583,670,701])pane(x,433,20,43);
  for(let x of [540,576,604,660,690,728]){r(x,421,12,68,'#fff4d7');r(x+8,425,4,60,'#d1c3a0');r(x-3,480,18,9,cream)}
  door(640,491,'#2d6661');poly('#264d51',519,408,640,351,761,408);poly('#d1e0c0',536,403,640,361,744,403);
  o(640,386,15,15,'#316365');text('币',640,387,17,cream);r(528,405,224,24,'#2c5553',3);text('原 耽 银 行',640,417,17,cream);
  for(let [x,y,z] of trees)tree(x,y,z);
  for(let x of [33,810]){r(x,199,5,22,'#553f31');r(x-7,191,19,12,'#c34d32',4);r(x-3,195,11,2,cream)}
}
export const trees=[[35,65,1],[46,145,0],[294,52,1],[504,94,0],[788,72,1],[800,148,0],[32,415,1],[51,484,0],[332,436,1],[505,438,0],[775,410,0],[806,453,1],[780,500,2]];
export const shelves=[[85,103,189,57],[365,106,158,42],[580,106,157,42],[114,282,190,43],[369,246,126,43],[369,382,126,43],[566,332,166,42]];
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
export function figure(ctx,x,y,shirt,phase=0,hat=false,dir=0,style=null){
  c=ctx;c.save();c.translate(Math.round(x),Math.round(y));o(1,0,14,5,shadow);
  for(let i of [-1,1]){
    r(i*5-3,-11+i*phase,7,12,ink,2);r(i*5-4,-4+i*phase,9,5,'#583a2c',2);
    r(i*10-3,-23-i*phase,6,11,shirt,2);o(i*10,-12-i*phase,3,3,'#f3b477')
  }
  r(-9,-26,18,17,shirt,4);r(-7,-23,3,12,'#ffffff36');r(-11,-42,22,19,'#4f3125',7);
  r(-9,-39,18,17,'#ffca91',6);r(-10,-42,20,7,'#4c3026',4);
  for(let i of [-1,1])o(i*4+dir*2,-31,1.5,2,ink);
  if(style){
    const hair=['#4c3026','#6b4030','#3e3631','#8a5935','#523533'][style.hair];
    r(-10,-42,20,7,hair,4);
    if(style.hair===1){o(0,-44,6,5,hair);r(-5,-42,10,2,'#ea9f50',1)}
    if(style.hair===2){r(-11,-39,4,15,hair,2);r(7,-39,4,15,hair,2)}
    if(style.hair===3)for(let j=-1;j<=1;j++)o(j*6,-39,5,5,hair);
    if(style.hair===4){for(const side of [-1,1])o(side*11,-29,3.5,6,hair)}
    if(style.bag){
      line(-7,-24,8,-12,'#783f2c',2);r(2,-17,11,10,'#954c2f',2);r(2,-17,11,5,'#e5a751',2)
    }
    if(style.nurse){r(-9,-44,18,8,cream,2);r(-3,-41,6,2,'#be4c3c');r(-1,-43,2,6,'#be4c3c')}
  }
  if(hat){r(-12,-46,24,10,'#17584c',6);r(-13+dir*3,-40,26,5,'#277461',3);r(-2,-44,4,4,'#ffcb69')}
  c.restore()
}


// Use the same facades, glass, planters and pitched tile roofs at street scale.
function facade({u,v,w,h,name,use,variant,site}){
  const l=u-w/2,t=v-h;
  const [wall,k,a]=[
    ['#ffdf9a','#b95936','#e88044'],['#ffe6ae','#246256','#427f60'],
    ['#f2ac66','#7a4641','#ae5940'],['#abc9ba','#285766','#49868a']
  ][use==='healthcare'?1:variant];
  r(u-39,v-8,78,v>400?78:54,'#ead8b1',6);
  if(site){
    r(l,t,w,h,'#c79e70',10);
    for(let x=l;x<l+w;x+=32){r(x,t-20,6,h+20,'#825633');line(x,t+45,x+32,t,'#ffe69b',4)}
    for(let i=0;i<3;i++)r(l,t+i*32,w,7,'#996347');
    r(l,v-38,w,40,'#3b7162',4);text(name,u,v-19,18,cream);return
  }
  house(l,t,w,h,wall);
  roof(l-4,t-38,w+8,49,k,a);
  const rows=Math.floor((h-77)/38);
  for(let j=0;j<rows;j++){
    const y=t+17+j*38;
    for(let i=0;i<4;i++)pane(l+13+i*(w-22)/4,y,30,26);
    r(l-2,y+28,w+4,4,a,2);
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
  door(u,v,k);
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
  const y=retail?v-114:v-88;
  r(u-63,y,126,29,k,5);r(u-60,y+2,120,24,cream,4);text(name,u,y+15,17);
  if(retail){
    r(l-5,v-62,w+10,8,shadow);
    for(let j=0;j<14;j++)r(l-7+j*17,v-83,17,24,j%2?cream:a,[0,0,8,8]);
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
  if(use==='civic'){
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
function park(){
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
  water(420,343,212,119);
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
  for(let x of [622,695])r(x,378,7,57,'#854e31');
  roof(610,358,102,31,'#226255','#448565');
  for(const [a,b,s] of [[174,493,'入口'],[174,213,'银杏坡'],[532,178,'湖心桥'],[660,437,'风铃亭']]){
    r(a-33,b+13,66,22,cream,6);text(s,a,b+24,14)
  }
}
export function blockArt(block){
  const b=document.createElement('canvas'),{dy}=block;
  b.width=1680;b.height=2*(560+dy);c=b.getContext('2d');c.scale(2,2);seed=734+block.key;
  if(block.lake)park();
  else{
    c.save();c.translate(0,dy);ground();c.restore();
    if(dy)for(const x of [0,495]){
      r(x,0,345,165,'#b2ce75');
      for(let i=0;i<260;i++)o(x+rand()*345,rand()*165,2,1,i%2?'#7aaa4d':'#d2df84');
    }
    const sy=dy+215;
    for(const x of [70,116])r(x,sy-18,5,19,ink);
    r(65,sy-19,60,11,'#ae6339',3);r(65,sy-9,60,6,'#ea9f50',3);
    r(524,sy-60,5,61,ink);r(519,sy-6,15,9,ink,3);
    r(516,sy-70,21,22,ink,5);r(519,sy-66,15,14,'#ffdc79',4);
    r(514,sy-72,25,6,ink,3);
    for(const lot of block.lots){
      const {u,v,use,terrain}=lot;
      if(use)facade(lot);
      else if(['waterfront','wetland'].includes(terrain))water(u,v-60,117,64);
      else if(terrain==='farmland'){
        for(let i=0;i<6;i++){r(u-105,v-113+i*19,210,16,'#af7746',6);for(let j=0;j<15;j++)o(u-97+j*14,v-110+i*19,6,5,i%2?'#f1bf49':'#79a544')}
      }else if(terrain!=='forest')for(let j=0;j<3;j++)planter(u-76,v-85+j*32,152);
    }
    for(let i=0;i<86;i++){const x=rand()*840,y=rand()*b.height/2;if(Math.abs(x-420)<68||Math.abs(y-280-dy)<56)poly('#e79c38ad',x,y,x+4,y+1,x+2,y+4,x-2,y+3)}
  }
  for(const t of block.trees)tree(...t);
  const y=block.stops['stop'+block.key][1]-block.y-20;
  r(302,y-42,6,43,ink);r(284,y-45,44,25,ink,5);text('公交',306,y-33,14,cream);
  return b
}
export const furniture=[[78,137,178,66],[575,137,178,66],[78,326,178,66],[575,326,178,66],[325,164,190,60]];
export function lobby(lot,label){
  const b=document.createElement('canvas');b.width=1680;b.height=1120;c=b.getContext('2d');c.scale(2,2);
  const {use,name}=lot,school=use==='education',clinic=use==='healthcare',home=use==='residential';
  const accent=clinic?'#407f7d':home?'#b75d3c':school?'#306453':'#876044';
  r(0,0,840,560,'#295349');r(6,3,828,553,'#945d39',12);r(12,8,816,542,'#edd2a0',8);
  for(let x=14;x<810;x+=40)for(let y=70;y<520;y+=40)r(x,y,38,38,clinic?'#e0e9cf':home?'#ecc48c':'#f3debc');
  r(12,8,816,62,accent,6);text(name,420,39,24,cream);
  for(let x of [80,184,576,680])pane(x,16,80,46);
  r(288,272,264,171,accent,14);r(297,281,246,153,'#ffffff35',10);
  for(const [x,y,w,h] of furniture){
    r(x+6,y+7,w,h,shadow,6);r(x,y,w,h,'#895738',6);
    if(x===325){
      r(x,y-12,w,h,'#cd9055',6);r(x+35,y,120,30,accent,5);text(label,420,y+15,17,cream);
      if(school){r(x-18,80,w+36,68,'#986033',5);r(x-13,85,w+26,58,'#275648');text('银杏观察课',447,113,18,cream)}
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
  for(let x of [60,722])planter(x,519,62);
  for(let x of [51,755])planter(x,259,38);
  if(school)for(let x of [122,620])for(let y of [220,410]){
    for(let i=0;i<2;i++)r(x+i*83-12,y-14,30,19,'#a96945',5);
  }
  r(341,497,158,49,accent,6);text('出 口 ↓',420,521,18,cream);
  return b
}
