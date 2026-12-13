/* 喜乐便利店 — offline procedural product studio. No external assets or 3D library. */
(()=>{
'use strict';
const PI=Math.PI, TAU=2*PI;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalized=p=>{const l=Math.hypot(...p)||1;return p.map(x=>x/l);};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const sceneCache=new Map(), textCache=new Map();
const letter=(g,s,x,y,size,color='#fff2cd',options={})=>{
 g.save();g.fillStyle=color;g.textAlign=options.align||'center';g.textBaseline='middle';
 g.font=(options.weight||700)+' '+size+'px '+(options.serif?'"Noto Serif CJK SC","Songti SC",SimSun,Georgia,serif':'"Noto Sans CJK SC","PingFang SC","Microsoft Yahei",system-ui,sans-serif');
 g.fillText(s,x,y,options.max||10000);g.restore();
};
const circle=(g,x,y,r,fill,stroke,w=1)=>{
 g.beginPath();g.arc(x,y,r,0,TAU);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
};
function round(g,x,y,w,h,r,fill,edge,line=1){
 r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();
 if(fill){g.fillStyle=fill;g.fill();}if(edge){g.strokeStyle=edge;g.lineWidth=line;g.stroke();}
}
function poly(g,pts,color){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=color;g.fill();}
function line(g,pts,color,w){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=color;g.lineWidth=w;g.lineCap='round';g.stroke();}
function gradient(g,c1,c2,w,h){const a=g.createLinearGradient(0,0,w,h);a.addColorStop(0,c1);a.addColorStop(1,c2);return a;}
function noise(g,w,h,alpha=.12){
 let seed=2491521;for(let i=0;i<w*h/24;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=(seed%8191)/8191*w;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=(seed%32749)/32749*h;
  g.fillStyle=i%2?'rgba(255,255,255,'+alpha+')':'rgba(30,15,7,'+alpha*.45+')';g.fillRect(x,y,1+(i%3),1);
 }
}
function tex(key,w,h,paint){
 if(textCache.has(key))return textCache.get(key);
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d');if(!g)return null;
 paint(g,w,h);textCache.set(key,c);return c;
}
function leaf(g,x,y,r,angle,color){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r);
 g.beginPath();g.moveTo(-1,0);g.bezierCurveTo(-.42,-.80,.68,-.56,1,-.10);
 g.bezierCurveTo(.64,.46,-.4,.55,-1,0);g.fillStyle=color;g.fill();
 line(g,[[-.78,0],[.78,-.07]],'#edf5c08c',.03);g.restore();
}
function citrus(g,x,y,r){
 circle(g,x,y,r,'#f39a32','#ffeab7',6);circle(g,x,y,r*.85,'#ffffc2');
 for(let i=0;i<8;i++){
  g.beginPath();g.moveTo(x,y);g.arc(x,y,r*.80,i*TAU/8+.028,(i+1)*TAU/8-.035);
  g.closePath();g.fillStyle=i%2?'#ef9125':'#f8a640';g.fill();
 }circle(g,x,y,r*.09,'#ffe6a0');
}
function barcode(g,x,y,w,h){
 round(g,x-8,y-7,w+16,h+31,4,'#f8edcc');let off=0;
 for(let i=0;off<w-4;i++){const a=([2,1,5,2,3,1,4,1,2][i%9])*w/160;g.fillStyle='#24252a';g.fillRect(x+off,y,a,h);off+=a+(1+i%3)*w/180;}
 letter(g,'01   0626   XILE',x+w/2,y+h+13,12,'#262528');
}
function labelLines(g,x,y,w,ink='#5a4e3e'){
 for(let i=0;i<4;i++)line(g,[[x,y+i*13],[x+w*(i===3?.65:1),y+i*13]],ink,1.2);
}
function wrap(key){
 return tex('wrap:'+key,1024,512,(g,w,h)=>{
  const tea=key==='tea', noodle=key==='noodles', dark=tea?'#183f31':noodle?'#692c28':'#8c371a', base=tea?'#34835c':noodle?'#9c4c33':'#de6126', light=tea?'#9dc777':noodle?'#ecbf81':'#ffba58';
  g.fillStyle=gradient(g,light,base,550,460);g.fillRect(0,0,w,h);
  for(let j=-1;j<3;j++){
   g.save();g.translate(j*512,0);g.beginPath();g.moveTo(-80,324);g.bezierCurveTo(175,520,300,278,594,368);g.lineTo(594,525);g.lineTo(-80,525);g.fillStyle=dark;g.fill();
   g.beginPath();g.moveTo(-70,315);g.bezierCurveTo(175,501,307,265,574,354);
   g.strokeStyle='#fff0b078';g.lineWidth=5;g.stroke();g.restore();
  }
  g.fillStyle=dark;g.fillRect(0,0,w,29);g.fillRect(0,488,w,24);
  g.fillStyle='#fbe8a769';g.fillRect(0,33,w,2);g.fillRect(0,480,w,2);
  noise(g,w,h,.10);
  const fx=512;
  if(tea){leaf(g,fx-50,288,79,-.92,'#c5df9d');leaf(g,fx+53,259,74,-.48,'#e4eba1');leaf(g,fx+33,322,48,.23,'#86c180');line(g,[[fx-77,359],[fx-23,328],[fx+92,273]],'#ebefad',3);}
  else if(noodle){
   circle(g,fx,299,88,'#f7cd8e','#f8e6bd',4);circle(g,fx,299,75,'#b96846');
   for(let i=0;i<14;i++){g.beginPath();g.ellipse(fx+(i%3-1)*12,297+(i%4)*2,56-i*2.1,42-i*.63,i*.26,0,TAU);g.strokeStyle=i%2?'#f9d17f':'#e89e4c';g.lineWidth=3;g.stroke();}
   circle(g,fx+32,321,26,'#fff1c9');circle(g,fx+32,321,16,'#ee9c35');
  }else{
   citrus(g,fx+12,290,77);citrus(g,fx-53,337,37);leaf(g,fx+80,336,30,.53,'#6d8637');
   for(let i=0;i<14;i++)circle(g,fx+((i*59)%226)-112,212+(i*47)%172,2+i%5,null,'#fff7cfad',1.7);
  }
  letter(g,'喜 乐  小 铺',fx,69,24,'#fff5c8');letter(g,tea?'绿意补给茶':noodle?'夜读热汤面':'柑橘气泡饮',fx,139,62,'#fff7d4',{serif:true,max:282});
  letter(g,tea?'GREEN TEA':noodle?'MIDNIGHT NOODLES':'CITRUS SODA',fx,184,21,'#fff8da');
  letter(g,tea?'清新回甘  ·  虚拟饮品':noodle?'浓香汤底  ·  虚拟食品':'清爽果香  ·  虚拟饮品',fx,437,20,'#fff3ca');
  for(const bx of [55,969]){
   round(g,bx-47,115,94,250,10,'#ffedbf22','#fff1bd88',2);for(let i=0;i<8;i++)line(g,[[bx-30,142+24*i],[bx+30,142+24*i]],'#fff0b186',1.3);
   letter(g,'喜乐',bx,393,20,'#fff0b1');
  }
  round(g,745,144,167,222,10,'#fcf2cc','#6e553a',2);letter(g,'展示标签',829,169,22,dark);
  labelLines(g,762,196,133);labelLines(g,762,250,130);barcode(g,765,316,122,32);
  round(g,145,178,148,174,12,'#ffffd329','#fff6c3a3',2);
  letter(g,'XILE STUDIO',219,205,17,'#fff3c5');letter(g,'虚拟收藏品',219,250,23,'#fff4ca');
  letter(g,noodle?'NIGHT EDITION':'BRIGHT SERIES',219,293,14,'#fff3c5');
 });
}
function mountains(g,w,h,night=false){
 g.fillStyle=night?gradient(g,'#233d5f','#ca8290',0,h):gradient(g,'#70a9a9','#f3d7a2',0,h);
 g.fillRect(0,0,w,h);circle(g,w*.74,h*.28,h*.12,night?'#f1deb5':'#f6c27d');
 poly(g,[[0,h*.69],[w*.16,h*.37],[w*.36,h*.64],[w*.58,h*.31],[w*.82,h*.63],[w,h*.51],[w,h],[0,h]],night?'#404765':'#749794');
 poly(g,[[0,h*.74],[w*.17,h*.63],[w*.35,h*.76],[w*.56,h*.60],[w*.75,h*.79],[w,h*.58],[w,h],[0,h]],night?'#282f53':'#476b63');
 g.fillStyle=night?'#333d57':'#9cbcb0';g.fillRect(0,h*.81,w,h*.19);
 for(let j=0;j<14;j++){
  const x=w*(j/13)+5, bw=w*(.04+((j*5)%7)*.006),bh=h*(.05+((j*11)%17)*.009),y=h*.87-bh;
  g.fillStyle=j%3===0?(night?'#636177':'#c4ad85'):(night?'#33394e':'#617b6d');g.fillRect(x-bw/2,y,bw,bh);
  poly(g,[[x-bw*.6,y],[x,y-h*.027],[x+bw*.6,y]],night?'#242e45':'#967b62');
  for(let k=0;k<3;k++){g.fillStyle='#f9df9f';g.fillRect(x-1,y+6+k*bh*.27,2,2);}
 }
 for(let i=0;i<15;i++){const y=h*(.89+i*.008),x=(i*103)%w;line(g,[[x,y],[x+19+i%3*12,y]],'#f9e6b36d',1);}
}
function bookArt(key,back=false){
 return tex(key+(back?':back':':front'),512,768,(g,w,h)=>{
  const notes=key==='notes', archive=key==='unknown';
  const [ink,dark,accent,cream]=notes?['#183e35','#28634e','#8db68b','#f8edcf']:archive?['#344539','#5e755c','#b2bf9e','#f6edcc']:['#172e4e','#34547a','#c39c5b','#f9e7b8'];
  g.fillStyle=gradient(g,dark,ink,w,h);g.fillRect(0,0,w,h);
  if(!back&&!archive){
   g.save();g.beginPath();g.rect(55,104,402,519);g.clip();mountains(g,w,h,!notes);g.restore();
  }
  noise(g,w,h,.18);
  round(g,34,29,444,710,16,null,accent,4);round(g,48,44,416,681,12,null,'#f7e6b156',1.4);
  if(back){letter(g,'喜乐小铺  ·  纸上收藏',256,340,33,cream);labelLines(g,117,400,278,accent);barcode(g,313,610,121,46);}
  else{
   round(g,64,123,384,206,17,notes?'#213f32eb':archive?'#3e5340':'#202d50ee',accent,2);
   letter(g,'XILE COLLECTORS EDITION',256,164,17,cream);
   letter(g,notes?'纸上旅行':archive?'旧藏品':'同频章节',256,216,65,cream,{serif:true});
   letter(g,notes?'笔记本':archive?'馆藏记录':'纪念封',256,272,40,cream,{serif:true});
   letter(g,notes?'FIELD NOTES':archive?'ARCHIVED ITEM':'CHAPTER EDITION',256,670,29,cream);
  }
 });
}
function pageArt(){
 return tex('paper-edge',256,64,(g,w,h)=>{
  g.fillStyle=gradient(g,'#f8efd4','#b9a985',w,h);g.fillRect(0,0,w,h);
  for(let i=1;i<h;i+=2)line(g,[[0,i],[w*.44,i+.4],[w,i-.18]],i%5===0?'#8f76594c':'#947b6140',.75);
  noise(g,w,h,.08);
 });
}
function cardArt(key,back=false){
 return tex(key+(back?':back':':front'),896,576,(g,w,h)=>{
  const postcard=key==='postcard';
  g.fillStyle=postcard?'#f0deb9':'#e9cdb7';g.fillRect(0,0,w,h);
  if(!back){
   g.save();g.beginPath();g.rect(25,25,846,526);g.clip();
   if(postcard)mountains(g,w,h,false);else{
    g.fillStyle=gradient(g,'#6b555f','#b76e64',w,h);g.fillRect(0,0,w,h);
    circle(g,659,121,61,'#f2d09c');for(let i=0;i<36;i++)circle(g,(19+137*i)%w,(59+97*i)%h,1+i%3,'#f8ddaead');
    round(g,254,174,388,247,12,'#fae7c4','#8e5455',4);poly(g,[[255,178],[642,178],[448,322]],'#dfaa91');
    circle(g,448,321,48,'#a74b46','#783936',4);letter(g,'喜',448,319,43,'#edc49a',{serif:true});
   }g.restore();
   g.fillStyle='#253f37cc';g.fillRect(25,420,846,131);
   letter(g,postcard?'城市漫游明信片':'晚风来信收藏卡',66,471,51,'#fff3ce',{align:'left',serif:true});
   letter(g,postcard?'CITY POSTCARD  ·  XILE':'EVENING MAIL  ·  XILE',66,521,20,'#fff3ce',{align:'left'});
  }else{
   round(g,26,26,844,524,12,null,'#a17a65',3);
   line(g,[[433,115],[433,486]],'#a17a65',2);
   letter(g,postcard?'明信片':'晚风来信',60,86,47,'#77574f',{serif:true,align:'left'});
   letter(g,postcard?'CITY POSTCARD':'EVENING MAIL',63,134,22,'#77574f',{align:'left'}); 
   round(g,711,53,128,151,3,'#d1ac83','#9a7158',2);round(g,720,63,110,131,2,null,'#f9e9ca',3);
   letter(g,'喜乐',775,114,34,'#77574f',{serif:true});letter(g,'XILE',775,155,21,'#77574f');
   for(let i=0;i<4;i++)line(g,[[493,269+i*43],[830,269+i*43]],'#a17a65',2);
   letter(g,postcard?'给漫步过的街巷':'致翻过同一页的人',65,424,24,'#77574f',{align:'left'});
  }
  noise(g,w,h,.14);
 });
}
function markerArt(key,index,back){
 return tex(key+':'+index+':'+back,192,768,(g,w,h)=>{
  const pair=key==='pair-bookmark';const a=pair?index?'#5f4f80':'#746393':'#377658',b=pair?'#322944':'#234f40',shine=pair?'#eed6b4':'#e6d189';
  g.fillStyle=gradient(g,a,b,w,h);g.fillRect(0,0,w,h);noise(g,w,h,.19);
  round(g,14,29,164,709,19,null,shine,3);round(g,22,38,148,691,15,null,'#fff2ca66',1);
  circle(g,96,86,30,null,shine,3);circle(g,96,86,19,b,shine,1);letter(g,back?'喜':pair?'同':'阅',96,86,21,shine);
  if(!back){
   for(let k=0;k<4;k++)letter(g,(pair?'并肩同行':'线索收藏')[k],96,227+k*65,48,shine,{serif:true});
   for(let i=0;i<6;i++)leaf(g,96+(i%2?17:-17),545+i*19,26,i%2?-.71:.71,shine);
  }else{for(let i=0;i<5;i++)line(g,[[35,230+i*65],[157,230+i*65]],'#f2ddb679',1);letter(g,'XILE',96,654,23,shine);}
 });
}
function snackArt(back){
 return tex('snack:'+back,512,768,(g,w,h)=>{
  g.fillStyle=gradient(g,'#de896a','#a24249',w,h);g.fillRect(0,0,w,h);
  g.fillStyle='#762c40';g.fillRect(0,0,w,59);g.fillRect(0,h-62,w,62);
  for(let i=0;i<42;i++){line(g,[[i*13,9],[i*13,48]],'#ffd9a871',1);line(g,[[i*13,h-48],[i*13,h-10]],'#ffd9a866',1);}
  round(g,26,80,460,607,37,null,'#fdda8e8c',4);noise(g,w,h,.12);
  if(back){
   round(g,74,146,364,448,19,'#fae9bc','#663942',3);letter(g,'展示包装',256,185,35,'#6a3740');
   labelLines(g,121,256,270);labelLines(g,121,335,270);labelLines(g,121,410,270);barcode(g,196,490,117,48);
   return;
  }
  letter(g,'XILE  ·  CORNER SHOP',256,118,25,'#fff0c4');
  letter(g,'散步脆脆小食',256,210,60,'#fff3cb',{serif:true,max:412});
  circle(g,256,432,151,'#f7c878','#fbe5ad',5);
  for(const [x,y,a,s] of [[206,442,-.35,1],[276,407,.32,.96],[316,471,-.30,.79]]){
   g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
   g.beginPath();g.moveTo(-80,8);g.bezierCurveTo(-62,-49,44,-57,74,-12);g.bezierCurveTo(115,42,-24,58,-80,8);
   g.fillStyle=gradient(g,'#ffeaa3','#c8802e',65,65);g.fill();g.strokeStyle='#b8752f';g.lineWidth=3;g.stroke();
   for(let i=0;i<8;i++){
    g.beginPath();g.moveTo(-57+i*4,-9+i*5);g.bezierCurveTo(-30,8+i*4,12,12+i*2,45+i*4,-20+i*5);g.strokeStyle='#fff0b679';g.lineWidth=2;g.stroke();
   }g.restore();
  }
  letter(g,'CRISPY STROLL',256,641,26,'#fff0bb');
 });
}
function lidArt(){
 return tex('noodle-lid',512,512,(g,w,h)=>{
  g.fillStyle='#e9b879';g.fillRect(0,0,w,h);circle(g,256,256,242,'#a24637','#f8d693',8);
  circle(g,256,256,214,null,'#f2b98b',3);circle(g,256,300,146,'#f8c880');
  for(let i=0;i<16;i++){g.beginPath();g.ellipse(256,300,130-i*4,111-i*4,i*.17,0,TAU);g.strokeStyle=i%2?'#b66b40':'#efdf9e';g.lineWidth=3;g.stroke();}
  circle(g,322,315,46,'#fff0c5');circle(g,322,315,26,'#e8a239');
  for(let i=0;i<16;i++)circle(g,180+(i*41)%90,255+(i*29)%103,3+i%6,'#6f8842');
  letter(g,'夜读热汤面',256,102,51,'#fff2c6',{serif:true});letter(g,'MIDNIGHT NOODLES',256,145,17,'#fff2c6');
  letter(g,'喜乐小铺',256,462,21,'#fff2c6');noise(g,w,h,.09);
 });
}
const material=(color,shine=0,rough=32,map=null)=>({c:rgb(color),shine,rough,map});
const palette={
 aluminum:material('#acb2b3',.68,48),rim:material('#d6dddd',.82,60),steel:material('#a4a69a',.68,38),
 darkMetal:material('#636b65',.45,53),groove:material('#5e6a6e',.20,38),
 paper:material('#e2d2ad',.06,20),cream:material('#f4e6c8',.08,30),gold:material('#b29a53',.65,42),
 brass:material('#cdb274',.55,22),paperEdge:material('#ffffff',.04,25,pageArt),
 redFilm:material('#9b3948',.52,29),seam:material('#823444',.27,31),crimp:material('#ba6760',.52,40),
 noodleEdge:material('#ceb18c',.47,32),noodleBottom:material('#eee1be',.10,26),
 dogCream:material('#ffe2ae',.18,38), dogTan:material('#ce7f38',.26,34),dogDeep:material('#ab5f2d',.18,39),
 dogEar:material('#b67565',.20,30),dogEarLight:material('#e3a080',.16,38),dogMouth:material('#461e1a',.25,46),
 nose:material('#402b29',.51,49),noseDark:material('#2a1f20',.56,40),eye:material('#322322',.45,55),
 eyeLight:material('#fff1d7',.30,45),eyeBright:material('#fffbef',.43,40),
 tongue:material('#d96668',.32,32), tongueLight:material('#e8817c',.27,37)
};
function meshBuild(id,lite=false){
 const meshKey=id+(lite?':lite':'');
 if(sceneCache.has(meshKey))return sceneCache.get(meshKey);
 const groups=new Map(),paint=(fn,shine=.12,rough=28)=>material('#ffffff',shine,rough,fn);
 let lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
 function tri(m,a,b,c,ns,uv=[[0,0],[0,0],[0,0]]){
  const d=cross(sub(b,a),sub(c,a));if(Math.hypot(...d)<1e-9)return;
  const n=ns?Array.isArray(ns[0])?ns:[ns,ns,ns]:[normalized(d),normalized(d),normalized(d)];
  const expected=n.map((_,j)=>(n[0][j]+n[1][j]+n[2][j])/3);
  const order=d.some((_,i)=>d[i]*expected[i]!==0)&&d.reduce((s,x,i)=>s+x*expected[i],0)<0?[0,2,1]:[0,1,2];
  if(!groups.has(m))groups.set(m,[]);
  const gb=groups.get(m),p=[a,b,c];
  for(const k of order){const v=p[k],nn=n[k],t=uv[k];gb.push(...v,...nn,...t);for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j]);}}
 }
 function quad(m,p,n,uv=[[0,0],[1,0],[1,1],[0,1]]){
  tri(m,p[0],p[1],p[2],n&&Array.isArray(n[0])?[n[0],n[1],n[2]]:n,[uv[0],uv[1],uv[2]]);
  tri(m,p[0],p[2],p[3],n&&Array.isArray(n[0])?[n[0],n[2],n[3]]:n,[uv[0],uv[2],uv[3]]);
 }
 // Angular origin is the back seam; u=.5 always faces the customer at rest.
 const latheDir=(i,num)=>(i/num-.5)*TAU;
 const dir=(t,y,r)=>[Math.sin(t)*r,y,Math.cos(t)*r];
 function lathe(profiles,m,options={}){
  const segments=options.segments||(lite?36:64), from=options.from??profiles[0][0], to=options.to??profiles.at(-1)[0];
  for(let k=0;k<profiles.length-1;k++){
   const [y1,r1]=profiles[k],[y2,r2]=profiles[k+1],dy=y2-y1,dr=r2-r1;
   for(let i=0;i<segments;i++){
    const a=latheDir(i,segments),b=latheDir(i+1,segments);
    const na=normalized([dy*Math.sin(a),-dr,dy*Math.cos(a)]),nb=normalized([dy*Math.sin(b),-dr,dy*Math.cos(b)]);
    quad(m,[dir(a,y1,r1),dir(b,y1,r1),dir(b,y2,r2),dir(a,y2,r2)],[na,nb,nb,na],[[i/segments,(y1-from)/(to-from)],[(i+1)/segments,(y1-from)/(to-from)],[(i+1)/segments,(y2-from)/(to-from)],[i/segments,(y2-from)/(to-from)]]);
   }
  }
 }
 // Horizontal concentric discs and steps preserve the physical depth of lids and bases.
 function disc(m,y,r,top=true,inner=0,oy=y){
  const n=[0,top?1:-1,0];
  const steps=lite?32:64;
  for(let i=0;i<steps;i++){
   const a=TAU*i/steps,b=TAU*(i+1)/steps;
   const pts=[dir(a,y,r),dir(b,y,r),dir(b,oy,inner),dir(a,oy,inner)];
   quad(m,pts,n,pts.map(p=>[.5+p[0]/(2*r),.5-p[2]/(2*r)]));
  }
 }
 function tube(m,path,r,steps=8,ys=1){
  if(lite){steps=Math.min(steps,6);if(path.length>6)path=path.filter((_,i)=>i%2===0||i===path.length-1);}
  const rings=path.map((p,i)=>{
   const t=normalized(sub(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]));
   const u=normalized(cross(t,Math.abs(t[1])>.95?[1,0,0]:[0,1,0])),v=cross(t,u);
   return Array.from({length:steps},(_,i)=>{
    const a=TAU*i/steps,n=u.map((q,j)=>q*Math.cos(a)+v[j]*Math.sin(a));
    return {p:p.map((x,j)=>x+n[j]*r*(j===1?ys:1)),n};
   });
  });
  for(let k=1;k<rings.length;k++)for(let j=0;j<steps;j++){
   const s=(j+1)%steps,ps=[rings[k-1][j],rings[k-1][s],rings[k][s],rings[k][j]];
   quad(m,ps.map(q=>q.p),ps.map(q=>q.n));
  }
 }
 function curve(m,pts,r,segments=30){
  const n=pts.length-1,coords=[];
  for(let j=0;j<=segments;j++){
   const t=j/segments;let b=pts.map(p=>p.slice());
   for(let k=n;k>0;k--)for(let i=0;i<k;i++)b[i]=b[i].map((v,q)=>v*(1-t)+b[i+1][q]*t);
   coords.push(b[0]);
  }
  tube(m,coords,r);
 }
 function ellipsoid(m,c,s,angle=0,steps=24,bands=14){
  if(lite){steps=Math.max(8,Math.round(steps*.69));bands=Math.max(6,Math.round(bands*.67));}
  const sn=Math.sin(angle),cs=Math.cos(angle);
  const rot=([x,y,z])=>[x*cs-y*sn,x*sn+y*cs,z];
  const at=(a,b)=>{
   const d=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],p=rot(d.map((x,i)=>x*s[i]));
   return {p:p.map((q,i)=>c[i]+q),n:normalized(rot(d.map((x,i)=>x/s[i])))};
  };
  for(let j=0;j<bands;j++)for(let i=0;i<steps;i++){
   const a=j*PI/bands-PI/2,b=(j+1)*PI/bands-PI/2,u=i*TAU/steps,v=(i+1)*TAU/steps;
   const qs=[at(u,a),at(v,a),at(v,b),at(u,b)];quad(m,qs.map(q=>q.p),qs.map(q=>q.n));
  }
 }
 function outline(w,h,rad,z,x,y){
  const a=w/2,b=h/2,r=Math.min(rad,a,b);return Array.from({length:32},(_,i)=>{
   const corner=Math.floor(i/8),t=(corner+(i%8)/7)*PI/2;
   const [sx,sy]=[[1,1],[-1,1],[-1,-1],[1,-1]][corner];
   return [x+sx*(a-r)+r*Math.cos(t),y+sy*(b-r)+r*Math.sin(t),z];
  });
 }
 function rounded(w,h,d,r,x,y,z,front,back,edge,bevel=.018,edgePrint=null){
  const b=Math.min(d*.415,bevel);
  const rings=[outline(w-2*b,h-2*b,r-b,z-d/2,x,y),outline(w,h,r,z-d/2+b,x,y),outline(w,h,r,z+d/2-b,x,y),outline(w-2*b,h-2*b,r-b,z+d/2,x,y)];
  const tex2=(p,flip)=>[.5+(flip?-1:1)*(p[0]-x)/(w-2*b),.5+(p[1]-y)/(h-2*b)];
  for(let i=0;i<32;i++){
   const j=(i+1)%32;
   for(let k=0;k<3;k++){
    const p=[rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]];
    const n=normalized([p[0][0]+p[1][0]-2*x,p[0][1]+p[1][1]-2*y,k===0?-.6:k===2?.6:0]);
    const isTopBottom=i===7||i===23;
    // Long edge texture: u along fore-edge, v along paper thickness.
    quad(k===1&&edgePrint&&i%8===7?edgePrint:edge,p,n,isTopBottom?[[0,0],[1,0],[1,1],[0,1]]:[[1,0],[0,0],[0,1],[1,1]]);
   }
   for(const k of [0,3]){
    const p=[[x,y,rings[k][i][2]],rings[k][i],rings[k][j]],flip=k===0;
    tri(flip?back:front,...p,[0,0,flip?-1:1],p.map(q=>tex2(q,flip)));
   }
  }
 }
 function can(which){
  const tea=which==='tea', sx=tea?.83:1.10, vy=tea?1.095:.895;
  const p=(y,r)=>[y*vy,r*sx], mRim=tea?material('#c8b889',.69,43):palette.rim;
  const foil=tea?material('#c4ae75',.54,37):palette.aluminum;
  const tabM=tea?material('#9b854f',.63,37):material('#d78d47',.61,39);
  lathe([[-.879,.442],[-.866,.477],[-.844,.508],[-.808,.523],[-.783,.503],[-.763,.503]].map(a=>p(...a)),mRim);
  const wall=tea?[[-.783,.501],[-.756,.529],[-.719,.561],[-.677,.570],[.615,.57],[.698,.563],[.77,.530],[.837,.502],[.877,.486]]:
    [[-.783,.50],[-.749,.533],[-.684,.562],[-.597,.580],[-.49,.587],[.572,.586],[.654,.579],[.713,.554],[.779,.517],[.85,.494],[.877,.486]];
  lathe(wall.map(a=>p(...a)),paint(()=>wrap(which),tea?.13:.45,tea?21:43));
  lathe([[.845,.484],[.873,.489],[.893,.5],[.911,.494],[.927,.479],[.93,.454],[.921,.44],[.894,.436]].map(a=>p(...a)),mRim);
  disc(palette.darkMetal,.893*vy,.439*sx,true,.401*sx,.879*vy);
  disc(foil,.879*vy,.409*sx);
  disc(palette.darkMetal,-.870*vy,.45*sx,false,.388*sx,-.829*vy);
  disc(foil,-.829*vy,.39*sx,false,.252*sx,-.763*vy);
  disc(palette.darkMetal,-.763*vy,.253*sx,false);
  if(tea){
   const pressed=Array.from({length:37},(_,i)=>{const t=i/36*TAU;return [Math.sin(t)*.342*sx,.886*vy,Math.cos(t)*.342*sx];});
   tube(mRim,pressed,.008,6,.8);
  }
  const tab=Array.from({length:41},(_,i)=>{const t=TAU*i/40;return [Math.sin(t)*.094*sx,.928*vy,(-.07+.135*Math.cos(t))*sx];});
  tube(tabM,tab,tea?.020:.028,8,.57);
  ellipsoid(mRim,[0,.910*vy,.025*sx],[.052*sx,.025,.071*sx],0,24,10);
  ellipsoid(palette.groove,[0,.889*vy,.205*sx],[.087*sx,.005,.111*sx],0,22,10);
  const scored=Array.from({length:33},(_,i)=>{const a=TAU*i/32;return [.091*Math.sin(a)*sx,.895*vy,(.201+.104*Math.cos(a))*sx];});
  tube(foil,scored,.009,6,.69);ellipsoid(mRim,[0,.938*vy,.027*sx],[.029*sx,.012,.030*sx],0,20,8);
 }
 function noodle(){
  lathe([[-.615,.415],[-.596,.456],[-.565,.481],[-.531,.493]],palette.noodleBottom);disc(palette.noodleBottom,-.615,.415,false);
  lathe([[-.542,.486],[-.501,.507],[-.375,.56],[.11,.697],[.31,.757],[.395,.771]],paint(()=>wrap('noodles'),.19,29));
  lathe([[.349,.762],[.394,.780],[.422,.817],[.456,.822],[.481,.801],[.502,.775]],palette.noodleEdge);
  disc(paint(lidArt,.34,30),.502,.778);
  const flap=[[.37,.502,.56],[.45,.519,.738],[.573,.556,.756],[.646,.566,.682],[.594,.524,.582],[.538,.502,.515]];
  tri(palette.noodleEdge,flap[0],flap[1],flap[2],[0,1,0]);tri(palette.noodleEdge,flap[0],flap[2],flap[3],[0,1,0]);tri(palette.noodleEdge,flap[0],flap[3],flap[4],[0,1,0]);tri(palette.noodleEdge,flap[0],flap[4],flap[5],[0,1,0]);
  curve(palette.noodleBottom,flap,.010,19);
 }
 function bag(){
  const wf=(u,v,s)=>{const yy=2*v-1,xx=2*u-1,ap=Math.abs(yy), center=Math.sin(PI*v)**.84;
   const puff=.316*center*((1-xx*xx)**.64), gusset=.043*Math.cos(15*u+8*v)*center*(Math.abs(xx)**1.26);
   const shaping=.052*Math.sin(13*u+8*v)*center**3;
   return [.052*yy+xx*(.630+.049*ap-.047*center),yy*.836+.025*Math.cos((u*3+v)*TAU)*ap**4,s*(.023+puff+gusset+shaping)];};
  function normAt(u,v,s){
   const x=sub(wf(clamp(u+.007,0,1),v,s),wf(clamp(u-.007,0,1),v,s));
   const y=sub(wf(u,clamp(v+.007,0,1),s),wf(u,clamp(v-.007,0,1),s));return normalized(cross(x,y)).map(a=>a*s);
  }
  for(const s of [-1,1]){
   const m=paint(()=>snackArt(s<0),.54,41);
   const div=lite?14:23;
   for(let j=0;j<div;j++)for(let i=0;i<div;i++){
    const u=i/div,v=j/div,d=1/div,xy=[[u,v],[u+d,v],[u+d,v+d],[u,v+d]];
    quad(m,xy.map(([a,b])=>wf(a,b,s)),xy.map(([a,b])=>normAt(a,b,s)),xy.map(([a,b])=>[s>0?a:1-a,b]));
   }
  }
  for(let i=0;i<24;i++){
   const a=i/24,b=(i+1)/24;
   for(const u of [0,1])quad(palette.seam,[wf(u,a,-1),wf(u,a,1),wf(u,b,1),wf(u,b,-1)],[u===0?-1:1,0,0]);
   for(const v of [0,1])quad(palette.crimp,[wf(a,v,-1),wf(b,v,-1),wf(b,v,1),wf(a,v,1)],[0,v===0?-1:1,0]);
  }
  for(const y of [-.817,.814])for(let i=0;i<29;i++){
   const x=-.624+i*.045;const z=.022+(.003*(i%2));
   curve(palette.crimp,[[x,y-.022,z],[x-.002,y,z+.003],[x,y+.023,z]],.003,4);
  }
  // The longitudinal fin-seal is part of the pouch, not ink.
  curve(palette.seam,[[.518,-.793,-.055],[.456,-.468,-.152],[.500,.477,-.164],[.545,.790,-.051]],.016,29);
 }
 function pageBook(){
  const notes=id==='notes',cloth=notes?material('#335a47',.13):id==='chapter-cover'?material('#284360',.15):material('#526654',.14);
  const cover=id==='chapter-cover'?.034:.055,d=id==='chapter-cover'?.176:.234,w=1.22,h=1.73;
  const front=paint(()=>bookArt(id,false),.15,26),back=paint(()=>bookArt(id,true),.13,26);
  rounded(w-.08,h-.065,d,.060,.017,0,0,palette.paper,palette.paper,palette.paper,.016,palette.paperEdge);
  rounded(w,h,cover,.068,0,0,d/2+cover*.28,front,cloth,cloth);
  rounded(w,h,cover,.068,0,0,-(d/2+cover*.28),cloth,back,cloth);
  if(notes)for(let i=0;i<10;i++){
   const y=-.696+i*.154;
   const coil=Array.from({length:27},(_,i)=>{const t=(i/26)*TAU;return [-.609+.101*Math.cos(t),y+.008*(i/26),.160*Math.sin(t)];});
   tube(i%2===0?palette.steel:palette.rim,coil,.015,8);
  }else{
   const spine=paint(()=>tex('spine:'+id,768,128,(g,w,h)=>{
    g.fillStyle=id==='chapter-cover'?'#1b3453':'#425945';g.fillRect(0,0,w,h);
    line(g,[[18,16],[750,16]],'#d1b574',2.4);line(g,[[18,111],[750,111]],'#d1b574',2.4);
    letter(g,id==='chapter-cover'?'同频章节 · CHAPTER EDITION':'旧藏品 · XILE ARCHIVE',384,65,28,'#f0dba3',{serif:true});
   }),.17);
   const dep=d/2+cover*.74,x=-w/2-.009;
   quad(spine,[[x,-h*.47,-dep],[x,h*.47,-dep],[x,h*.47,dep],[x,-h*.47,dep]],[-1,0,0]);
   for(const z of [-dep,dep])curve(cloth,[[x,-h*.47,z],[x,h*.47,z]],.008,4);
  }
 }
 function flatCard(){
  const a=paint(()=>cardArt(id,false),.14,31),b=paint(()=>cardArt(id,true),.09,28);
  rounded(1.77,1.13,.046,.071,0,0,0,a,b,id==='postcard'?palette.paper:palette.cream,.008);
 }
 function bookmark(){
  const paired=id==='pair-bookmark',ms=paired?[-.303,.303]:[0];
  ms.forEach((x,i)=>{
   const y=paired?(i===0?-.080:.030):0,z=i*.06,edge=paired?material('#655379',.22):material('#39634f',.19);
   const a=paint(()=>markerArt(id,i,false),.33,31),b=paint(()=>markerArt(id,i,true),.22,29);
   rounded(paired?.442:.495,1.565,.042,.064,x,y,z,a,b,edge,.009);
   const knot=y+.804, pick=paired?(i?palette.brass:palette.gold):palette.brass;
   curve(pick,[[x+.008,y+.728,z+.018],[x-.115,knot+.159,z+.050],[x+.067,knot+.265,z-.029],[x+.010,y+.728,z-.018]],.016,27);
   for(let j=0;j<5;j++)curve(pick,[[x-.02+j*.010,knot+.102,z],[x+.03+j*.012,knot+.146,z+.016],[x+.083+j*.017,knot+.211,z+.038]],.006,12);
  });
 }
 function dog(){
  // A rounded bas-relief keeps the actual collectible recognizable as a sticker.
  const {dogTan,dogDeep,dogCream,dogEar,dogEarLight,dogMouth,eye,eyeLight,eyeBright,nose,noseDark,tongue,tongueLight}=palette;
  for(const s of [-1,1]){
   ellipsoid(dogDeep,[s*.521,.477,-.013],[.250,.461,.123],-s*.265,36,18);
   ellipsoid(dogTan,[s*.523,.477,.050],[.225,.402,.123],-s*.262,32,17);
   ellipsoid(dogEar,[s*.547,.465,.139],[.137,.292,.062],-s*.258,26,14);
   ellipsoid(dogEarLight,[s*.527,.408,.170],[.083,.180,.048],-s*.307,22,12);
  }
  ellipsoid(dogCream,[0,-.071,-.100],[.864,.649,.084],0,48,24);
  ellipsoid(dogTan,[0,-.049,.014],[.840,.626,.191],0,48,27);
  for(const s of [-1,1])ellipsoid(dogCream,[s*.471,-.234,.139],[.361,.337,.151],-s*.30,32,18);
  ellipsoid(dogMouth,[.011,-.323,.250],[.503,.280,.074],.093,48,22);
  ellipsoid(tongue,[-.096,-.427,.313],[.212,.123,.062],.18,36,18);
  curve(tongueLight,[[-.161,-.416,.370],[-.080,-.365,.369],[.018,-.421,.370]],.010,16);
  for(let i=0;i<7;i++){
   const x=-.189+i*.067, y=-.223+i*.016, z=.300+.027*Math.sin((i+1)/8*PI);
   ellipsoid(eyeLight,[x,y,z],[.040,.070,.031],-.05+i*.045,20,12);
  }
  for(const s of [-1,1])ellipsoid(dogCream,[s*.185,-.142,.236],[.273,.135,.105],s*.145,32,18);
  ellipsoid(nose,[0,-.083,.347],[.133,.081,.077],0,32,16);
  for(const s of [-1,1])ellipsoid(noseDark,[s*.059,-.088,.399],[.041,.027,.024],s*.21,18,10);
  ellipsoid(eyeLight,[-.310,.127,.184],[.165,.104,.104],-.18,32,18);
  ellipsoid(eye,[-.234,.120,.270],[.072,.083,.042],-.06,30,18);ellipsoid(eyeBright,[-.251,.149,.302],[.023,.026,.013],0,18,10);
  for(const s of [-1,1]){
   ellipsoid(dogCream,[s*.299,.283,.157],[.156,.060,.058],s*.22,27,14);
   for(let i=0;i<4;i++)ellipsoid(dogDeep,[s*(.218+.040*(i%2)), -.102-.032*i,.326-.008*i],[.012,.009,.009],0,10,8);
  }
  curve(eye,[[.169,.131,.184],[.327,.257,.205],[.453,.188,.172]],.027,23);
  curve(eye,[[-.473,.262,.165],[-.326,.374,.211],[-.172,.262,.169]],.023,23);
  curve(dogMouth,[[-.478,-.204,.278],[-.509,-.127,.270],[-.456,-.108,.261]],.018,12);
  curve(dogMouth,[[.455,-.189,.299],[.498,-.118,.289],[.538,-.108,.274]],.019,14);
 }
 if(id==='tea'||id==='soda')can(id);
 else if(id==='noodles')noodle();
 else if(id==='snack')bag();
 else if(id==='dog')dog();
 else if(id==='postcard'||id==='letter-card')flatCard();
 else if(id==='bookmark'||id==='pair-bookmark')bookmark();
 else pageBook();
 const record={groups:new Map(Array.from(groups,([m,b])=>[m,new Float32Array(b)])),lo,hi}; sceneCache.set(meshKey,record);return record;
}
const surface=(m)=>m.map?.()||null;
function webgl(canvas,getMesh){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,powerPreference:'low-power'});
 if(!gl)return null;
 const mesh=getMesh();
 function sh(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const reason=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(reason);}
  return s;
 }
 function link(a,b){
  const p=gl.createProgram(),vs=sh(gl.VERTEX_SHADER,a),fs=sh(gl.FRAGMENT_SHADER,b);
  gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const reason=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(reason);}
  return p;
 }
 let state=null;
 function init(){
  const program=link(`
attribute vec3 aPosition; attribute vec3 aNormal; attribute vec2 aUV;
uniform vec2 uYaw; uniform vec2 uPitch; uniform vec2 uScale; uniform vec3 uCenter;
varying vec3 n; varying vec2 uv; varying vec3 pos;
vec3 rot(vec3 p) {
 float X=p.x*uYaw.x+p.z*uYaw.y; float Z=-p.x*uYaw.y+p.z*uYaw.x;
 return vec3(X, p.y*uPitch.x-Z*uPitch.y, p.y*uPitch.y+Z*uPitch.x);
}
void main(){
 pos=rot(aPosition-uCenter); n=rot(aNormal); uv=aUV; float w=4.7-pos.z;
 gl_Position=vec4(pos.xy*uScale+vec2(0.,.055*w),.92*w-1.65,w);
}`,`
precision mediump float;
uniform vec3 uColor; uniform float uGloss; uniform float uPower; uniform bool uMapped;
uniform sampler2D uPrint;
varying vec3 n; varying vec2 uv; varying vec3 pos;
void main(){
 vec3 N=normalize(n), view=normalize(vec3(0.,0.,4.7)-pos);
 vec3 key=normalize(vec3(-.43,.64,.71)), fill=normalize(vec3(.80,-.13,.57)), rim=normalize(vec3(.39,.43,-.82));
 vec3 base=uColor;
 if(uMapped) base*=texture2D(uPrint,clamp(uv,0.,1.)).rgb;
 float front=max(dot(N,key),0.), side=max(dot(N,fill),0.), edge=max(dot(N,rim),0.);
 float lobe=pow(max(dot(N,normalize(key+view)),0.),uPower);
 float soft=pow(max(dot(N,normalize(fill+view)),0.),7.);
 float facing=1.-clamp(dot(N,view),0.,1.);
 vec3 shade=base*(.53+.51*front+.17*side+.17*edge);
 shade+=vec3(1.,.95,.82)*uGloss*(.65*lobe+.16*soft+.08*facing*facing*edge);
 gl_FragColor=vec4(clamp(shade,0.,1.),1.);
}`);
  const shadow=link(`
attribute vec2 quad; uniform vec2 extent; uniform vec2 anchor; varying vec2 st;
void main(){st=quad;gl_Position=vec4(anchor+quad*extent,.8,1.);}
`,`
precision mediump float; varying vec2 st;
void main(){float d=length(st); float a=.54*exp(-4.3*d*d)*(1.-smoothstep(.7,1.,d));gl_FragColor=vec4(.02*a,.031*a,.026*a,a);}
`);
  const a=k=>gl.getAttribLocation(program,k),u=k=>gl.getUniformLocation(program,k),su=k=>gl.getUniformLocation(shadow,k);
  const l={p:a('aPosition'),n:a('aNormal'),uv:a('aUV'),yaw:u('uYaw'),pitch:u('uPitch'),scale:u('uScale'),center:u('uCenter'),col:u('uColor'),shine:u('uGloss'),power:u('uPower'),mapped:u('uMapped'),print:u('uPrint')};
  const shadowQuad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,shadowQuad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const batches=[];
  for(const [m,verts] of mesh.groups){
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
   const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
   const map=surface(m);
   if(map){
    // All artwork is local Canvas pixels. NPOT textures get clamped linear sampling.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
    const pot=(v)=>!(v&(v-1));
    if(pot(map.width)&&pot(map.height))gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,pot(map.width)&&pot(map.height)?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
   }else{
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   }
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   batches.push({b,tex,m,size:verts.length/8,mapped:!!map});
  }
  state={program,shadow,l,shadowQuad,batches,sAttr:gl.getAttribLocation(shadow,'quad'),sExtent:su('extent'),sAnchor:su('anchor')};
 }
 const center=mesh.lo.map((x,i)=>(x+mesh.hi[i])/2);
 const span=mesh.hi.map((x,i)=>x-mesh.lo[i]),extent=Math.max(span[0],span[1],span[2]);
 const fit=Math.min(1.12,1.78/extent);
 init();
 return {
  restore:init,
  draw(w,h,yaw,pitch,zoom){
   if(gl.isContextLost()||!state)return;
   const {program,shadow,l,shadowQuad,batches,sAttr,sExtent,sAnchor}=state,min=Math.min(w,h);
   gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
   gl.useProgram(shadow);gl.bindBuffer(gl.ARRAY_BUFFER,shadowQuad);gl.enableVertexAttribArray(sAttr);gl.vertexAttribPointer(sAttr,2,gl.FLOAT,false,0,0);
   const shadowY=clamp(-.19-span[1]*.285*zoom*fit,-.85,-.37);
   const shadowX=clamp((span[0]*(.54+Math.abs(Math.cos(yaw))*.13)+span[2]*.18)*zoom*fit,.32,1.05);
   gl.uniform2f(sExtent,min/w*shadowX,min/h*.101*clamp(zoom,.8,1.5));
   gl.uniform2f(sAnchor,0,shadowY);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(sAttr);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CCW);
   gl.useProgram(program);
   gl.uniform2f(l.yaw,Math.cos(yaw),Math.sin(yaw));gl.uniform2f(l.pitch,Math.cos(pitch),Math.sin(pitch));
   gl.uniform3fv(l.center,center);gl.uniform2f(l.scale,min/w*3.82*fit*zoom,min/h*3.82*fit*zoom);gl.uniform1i(l.print,0);
   for(const attr of [l.p,l.n,l.uv])gl.enableVertexAttribArray(attr);
   gl.activeTexture(gl.TEXTURE0);
   for(const {b,tex,m,size,mapped} of batches){
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(l.p,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(l.n,3,gl.FLOAT,false,32,12);gl.vertexAttribPointer(l.uv,2,gl.FLOAT,false,32,24);
    gl.uniform3fv(l.col,m.c);gl.uniform1f(l.shine,m.shine);gl.uniform1f(l.power,m.rough);gl.uniform1i(l.mapped,mapped?1:0);
    gl.bindTexture(gl.TEXTURE_2D,tex);gl.drawArrays(gl.TRIANGLES,0,size);
   }
   for(const attr of [l.p,l.n,l.uv])gl.disableVertexAttribArray(attr);
  },
  dispose(){if(!state||gl.isContextLost())return;for(const {b,tex} of state.batches){gl.deleteBuffer(b);gl.deleteTexture(tex);}gl.deleteBuffer(state.shadowQuad);gl.deleteProgram(state.program);gl.deleteProgram(state.shadow);state=null;}
 };
}
function software(canvas,mesh){
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const centers=mesh.lo.map((x,i)=>(x+mesh.hi[i])/2),dims=mesh.lo.map((x,i)=>mesh.hi[i]-x),fit=Math.min(1.12,1.78/Math.max(...dims));
 const artwork=new Map();
 for(const [m] of mesh.groups){
  const print=surface(m);if(!print)continue;
  const thumb=document.createElement('canvas');const shrink=Math.min(1,320/Math.max(print.width,print.height));
  thumb.width=Math.ceil(print.width*shrink);thumb.height=Math.ceil(print.height*shrink);
  const t=thumb.getContext('2d');if(t){t.drawImage(print,0,0,thumb.width,thumb.height);artwork.set(m,thumb);}else artwork.set(m,print);
 }
 const tintCache=new Map();
 function shaded(image,l){
  const level=Math.round(clamp(l,.63,1.20)*12)/12;
  if(Math.abs(level-1)<.04)return image;
  let variants=tintCache.get(image);if(!variants){variants=new Map();tintCache.set(image,variants);}
  if(variants.has(level))return variants.get(level);
  const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const g=c.getContext('2d');
  if(!g)return image;
  g.drawImage(image,0,0);g.fillStyle=level<1?'rgba(14,20,18,'+(1-level)+')':'rgba(255,247,225,'+Math.min(.11,level-1)+')';
  g.fillRect(0,0,c.width,c.height);variants.set(level,c);return c;
 }
 function textureTriangle(q,uv,image,l){
  const [x0,y0]=q[0],[x1,y1]=q[1],[x2,y2]=q[2];
  const [u0,v0]=uv[0],[u1,v1]=uv[1],[u2,v2]=uv[2];
  const du1=u1-u0,dv1=v1-v0,du2=u2-u0,dv2=v2-v0,det=du1*dv2-du2*dv1;
  if(Math.abs(det)<1e-6)return false;
  const a=((x1-x0)*dv2-(x2-x0)*dv1)/det,b=((y1-y0)*dv2-(y2-y0)*dv1)/det;
  const c=((x2-x0)*du1-(x1-x0)*du2)/det,d=((y2-y0)*du1-(y1-y0)*du2)/det;
  const e=x0-a*u0-c*v0,f=y0-b*u0-d*v0;
  const area=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
  if(Math.abs(area)<.13)return true;
  const edges=q.map(([x,y],i)=>{
   const [xx,yy]=q[(i+1)%3],n=normalized([yy-y,x-xx]);
   return n.map(a=>a*Math.sign(area));
  });
  ctx.save();ctx.beginPath();
  q.forEach(([x,y],i)=>{
   const a=edges[(i+2)%3],b=edges[i],shift=Math.min(1.7,.48/Math.max(.10,1+a[0]*b[0]+a[1]*b[1]));
   ctx[i?'lineTo':'moveTo'](x+shift*(a[0]+b[0]),y+shift*(a[1]+b[1]));
  });
  ctx.closePath();ctx.clip();
  ctx.transform(a,b,c,d,e,f);ctx.drawImage(shaded(image,l),0,0);
  ctx.restore();return true;
 }
 return {draw(w,h,yaw,pitch,zoom){
  const dpr=canvas.width/w,min=Math.min(w,h),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),proj=min*1.91*fit*zoom;
  const tr=(x,y,z)=>{const X=x*cy+z*sy,Z=-x*sy+z*cy;return [X,y*cp-Z*sp,y*sp+Z*cp];};
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();
  ctx.translate(w*.5,h*(.5-clamp(-.19-dims[1]*.285*zoom*fit,-.85,-.37)/2));ctx.scale(min*.28*fit*zoom,min*.05*zoom);
  const shadow=ctx.createRadialGradient(0,0,0,0,0,1);shadow.addColorStop(0,'#091210a6');shadow.addColorStop(1,'#09121000');
  ctx.beginPath();ctx.arc(0,0,1,0,TAU);ctx.fillStyle=shadow;ctx.fill();ctx.restore();
  const faces=[];
  for(const [m,arr] of mesh.groups)for(let i=0;i<arr.length;i+=24){
   const n=tr((arr[i+3]+arr[i+11]+arr[i+19])/3,(arr[i+4]+arr[i+12]+arr[i+20])/3,(arr[i+5]+arr[i+13]+arr[i+21])/3);
   if(n[2]<-.06)continue;
   const p=[];
   for(let j=0;j<3;j++){const o=i+j*8;p.push(tr(arr[o]-centers[0],arr[o+1]-centers[1],arr[o+2]-centers[2]));}
   const depth=(p[0][2]+p[1][2]+p[2][2])/3;
   const img=artwork.get(m),uv=img?[[arr[i+6],arr[i+7]],[arr[i+14],arr[i+15]],[arr[i+22],arr[i+23]]].map(([u,v])=>[u*img.width,(1-v)*img.height]):null;
   const l=.61+.47*Math.max(0,-.43*n[0]+.64*n[1]+.64*n[2])+.18*Math.max(0,.8*n[0]-.13*n[1]+.57*n[2]);
   const s=m.shine*.32*Math.max(0,n[2]-.41);
   const c=m.c.map(k=>Math.round(clamp(k*l+s,0,1)*255)).join(',');
   faces.push([depth,p,'rgb('+c+')',img,uv,l]);
  }
  faces.sort((a,b)=>a[0]-b[0]);ctx.lineJoin='round';ctx.lineWidth=.45;
  for(const [,p,c,img,uv,l] of faces){
   const q=p.map(([x,y,z])=>{const scl=proj/(4.7-z);return [w*.5+x*scl,h*.4725-y*scl];});
   if(img&&textureTriangle(q,uv,img,l))continue;
   ctx.beginPath();q.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));ctx.closePath();ctx.fillStyle=ctx.strokeStyle=c;ctx.fill();ctx.stroke();
  }
 }};
}
const ids=new Set(['tea','soda','snack','noodles','postcard','letter-card','bookmark','pair-bookmark','dog','notes','chapter-cover']);
function mount(container,id){
 if(!container||typeof container.append!=='function')return null;
 id=ids.has(id)?id:'unknown';
 const makeCanvas=()=>document.createElement('canvas');
 let canvas=makeCanvas(), renderer, isSoftware=false;
 try{renderer=webgl(canvas,()=>meshBuild(id));}catch{}
 if(!renderer){canvas=makeCanvas();isSoftware=true;try{renderer=software(canvas,meshBuild(id,true));}catch{}}
 if(!renderer)return null;
 canvas.className='turntable-canvas';canvas.tabIndex=0;
 canvas.setAttribute('aria-label','物品立体检视。拖动或按方向键旋转；加减号键可缩放，按零键复位。');
 container.append(canvas);
 const initialYaw=({tea:-.55,soda:-.46,snack:-.60,noodles:-.64,notes:.48,'chapter-cover':-.56,postcard:-.33,'letter-card':-.36,bookmark:-.39,'pair-bookmark':-.43,dog:-.32})[id]||-.42;
 const initialPitch=({tea:.34,soda:.41,snack:.34,noodles:.62,notes:.36,'chapter-cover':.32,postcard:.30,'letter-card':.26,bookmark:.32,'pair-bookmark':.34,dog:.28})[id]||.30;
 let yaw=initialYaw,pitch=initialPitch,zoom=1,frame=0,last=0,observer=null,spinning=false,disposed=false,drag=null,lost=false;
 const handlers=[];
 function on(type,fn,opts){canvas.addEventListener(type,fn,opts);handlers.push([type,fn,opts]);}
 function schedule(){if(!disposed&&!frame&&!lost)frame=requestAnimationFrame(draw);}
 function draw(at){
  frame=0;
  if(disposed||lost)return;
  if(spinning&&!drag){const elapsed=last?Math.min(at-last,42):0;yaw=(yaw+elapsed*.00069)%TAU;}
  last=spinning?at:0;
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,isSoftware?1.5:2.5);
  if(w>0&&h>0){
   const dw=Math.max(1,Math.round(w*dpr)),dh=Math.max(1,Math.round(h*dpr));
   if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh;}
   renderer.draw(w,h,yaw,pitch,zoom);
  }
  if(spinning)schedule();
 }
 const api={
  reset(){yaw=initialYaw;pitch=initialPitch;zoom=1;schedule();},
  step(a=0,b=0){if(Number.isFinite(a))yaw=(yaw+a)%TAU;if(Number.isFinite(b))pitch=clamp(pitch+b,-1.29,1.29);schedule();},
  zoom(z){if(Number.isFinite(z)&&z>0){zoom=clamp(zoom*z,.58,2.35);schedule();}},
  spin(on){spinning=!!on;last=0;schedule();},
  destroy(){if(disposed)return;disposed=true;if(frame)cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',schedule);for(const args of handlers)canvas.removeEventListener(...args);renderer.dispose?.();canvas.remove();}
 };
 on('pointerdown',e=>{
  if(drag||e.isPrimary===false||e.pointerType==='mouse'&&e.button!==0)return;
  drag={pid:e.pointerId,x:e.clientX,y:e.clientY};canvas.focus({preventScroll:true});if(Number.isInteger(e.pointerId))try{canvas.setPointerCapture?.(e.pointerId);}catch{}
 });
 on('pointermove',e=>{if(!drag||drag.pid!==e.pointerId)return;
  api.step((e.clientX-drag.x)*.011,(e.clientY-drag.y)*.010);drag.x=e.clientX;drag.y=e.clientY;
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(type,e=>{if(drag?.pid===e.pointerId)drag=null;});
 on('wheel',e=>{e.preventDefault();api.zoom(Math.exp(clamp(-e.deltaY*.0025,-.24,.24)));},{passive:false});
 on('keydown',e=>{const keys={ArrowLeft:[-.23,0],ArrowRight:[.23,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]};
  if(keys[e.key]){e.preventDefault();api.step(...keys[e.key]);}
  else if(['+','=','-','0'].includes(e.key)){e.preventDefault();e.key==='0'?api.reset():api.zoom(e.key==='-'?.86:1.16);}
 });
 on('webglcontextlost',e=>{e.preventDefault();lost=true;if(frame)cancelAnimationFrame(frame);frame=0;});
 on('webglcontextrestored',()=>{try{renderer.restore?.();lost=false;schedule();}catch{}});
 if(typeof ResizeObserver==='function'){observer=new ResizeObserver(schedule);observer.observe(canvas);}
 else window.addEventListener('resize',schedule);
 schedule();return api;
}
window.XileTurntable={mount};
})();
