import {figure} from '/city2d-art.js?v=m44';
// Art primitives from this project's city2d-art.js (M44); no change to the shared scene.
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
const $=s=>document.getElementById(s),canvas=$('scene'),ctx=canvas.getContext('2d');
const captions=['钟亭','石桥','邮局','车站'],marks=['信封','铜钟','水纹'];
const colors=['#ae4c31','#264f72','#126047'];
const fmt=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
const node=(tag,t,style='')=>{const v=document.createElement(tag);v.textContent=t;v.className=style;return v};
const link=(href,t)=>Object.assign(node('a',t,'link primary'),{href});
const button=(t,fn,style)=>Object.assign(node('button',t,style),{onclick:fn});
function emblem(index,x,y,k){
 c.save();c.translate(x,y);
 if(index===0){
  o(0,-7,8,10,k);r(-10,-3,20,4,k,1);o(0,4,3,3,k);
 }else if(index===1){
  for(let i=-8;i<=5;i+=6){line(-11,i,-4,i-3,k,3);line(-4,i-3,4,i,k,3);line(4,i,11,i-3,k,3)}
 }else{r(-12,-11,24,16,k,2);line(-11,-10,0,-2,cream);line(0,-2,11,-10,cream)}
 c.restore();
}
function fixed(){
 const b=document.createElement('canvas');b.width=1680;b.height=1120;c=b.getContext('2d');c.scale(2,2);seed=347;
 r(0,0,840,560,'#adcf78');
 for(let i=0;i<2300;i++){const x=rand()*840,y=rand()*560;o(x,y,1+rand()*2,1,rand()<.5?'#86b053':'#d3de80')}
 for(const [x,y,w,h] of [[73,-10,90,570],[625,-10,90,370],[158,414,164,56],[277,185,60,300],[515,249,50,312],[-10,214,860,94],[527,400,320,38]]){
  r(x,y,w,h,'#bfaa7b',3);r(x+2,y+2,w-4,h-5,'#f6edc2',2);r(x+6,y+6,w-12,h-13,'#e5d2a7',2);
  c.save();c.clip();
  for(let j=0;j<h/18;j++){line(x,y+18*j,x+w,y+18*j,'#c1ac8666',1);for(let a=0;a<w;a+=35)line(x+a+j%2*17,y+18*j,x+a+j%2*17,y+18*j+18,'#baa48066',1)}
  c.restore();
 }
 for(let i=0;i<205;i++){const x=rand()*840,y=rand()*560;poly(i%2?'#e4993aad':'#fbd857bd',x,y,x+3,y-2,x+5,y+2,x+3,y+3)}
 r(342,0,157,560,'#458e83');r(354,0,133,560,'#59b4aa');r(373,0,98,560,'#66c5b6');
 for(let i=0;i<135;i++)r(350+rand()*114,560*rand(),7+rand()*19,2,'#b9e8cc80',1);
 for(const x of [335,489]){
  r(x+6,0,18,560,'#525f4f80');
  for(let i=-2;i<560;i+=25){r(x,i,16,24,'#7b8370',3);r(x+1,i,14,20,'#d4ccb0',3)}
 }
 for(const [x,y] of [[365,89],[460,53],[372,368],[469,457],[447,518],[390,131]]){
  for(let i=0;i<5;i++)o(x+rand()*16-8,y+rand()*17-8,7,4,i%2?'#498657':'#78aa58');
  o(x,y,5,4,'#ffeabe');o(x,y,2,2,'#ea9238');
 }
 // Arched pedestrian bridge spanning the narrow canal.
 r(323,234,194,104,'#12484270',14);
 r(318,223,204,81,'#7f7564',9);r(318,223,204,68,'#e4d2ae',5);
 for(let i=0;i<12;i++)r(320+17*i,224,15,66,i%3?'#f8e6c2':'#efddbb',1);
 for(const y of [213,291]){
  r(323,y,194,11,'#7a624e',2);r(323,y-2,194,6,cream,2);
  for(let i=0;i<6;i++){const x=320+i*40;r(x-6,y-11,12,21,'#9c8570',2);r(x-7,y-14,14,7,'#ffeecc',2)}
 }
 // Clock pavilion on the west bank.
 house(130,360,140,46,'#efa257');roof(123,329,154,41,'#844234','#b75a3b');
 r(174,329,52,76,'#ffdc98');poly('#91412e',160,333,200,305,240,333);
 o(200,350,18,18,'#704633');o(200,350,15,15,cream);line(200,350,198,339,ink);line(200,350,209,353,ink);
 pane(140,375,24,26);pane(236,375,24,26);r(180,372,40,31,cream,5);emblem(0,200,392,colors[0]);
 // Post office and station.
 house(557,76,226,95,'#f3bf78');roof(550,29,240,65,'#15554c','#387660');
 r(597,54,146,35,ink,7);r(601,57,138,28,cream,6);text('石 桥 邮 局',670,71,19);
 for(const x of [570,711]){pane(x,111,53,43);planter(x,169,55)}
 door(670,170,'#216158');for(let i=0;i<14;i++)r(558+i*16,92,16,18,i%2?cream:'#df733e',[0,0,7,7]);
 r(650,95,40,24,cream,4);emblem(2,670,110,colors[2]);
 r(774,220,21,47,'#b7492d',6);r(770,219,30,8,'#853f30',4);r(778,234,14,5,cream);
 r(60,130,124,64,shadow,9);for(const x of [70,170])r(x,127,6,65,ink);
 r(65,122,115,30,'#ffda75',4);roof(66,95,112,30,'#326659','#457e63');text('石 桥 站',122,138,16);
 r(78,168,88,15,'#ac6b42',3);r(75,178,94,6,'#834c32',3);
 for(const x of [565,625,684]){planter(x,375,56);planter(x,395,56)}
 for(const x of [555,616]){r(x+7,448,4,19,ink);r(x+47,448,4,19,ink);r(x,438,58,17,'#9f5a35',3);r(x,445,58,3,'#fcb874')}
 for(const t of [[29,120,1],[37,178,0],[243,162,2],[277,180,0],[300,126,1],[68,404,1],[37,438,0],[304,399,0],[296,357,2],[520,164,0],[805,387,1],[773,371,0],[807,446,2],[275,499,1],[520,503,2]])tree(...t);
 for(const [x,y] of [[49,273],[256,263],[556,285],[746,305]]){
  o(x,y,10,3,shadow);r(x-2,y-47,4,47,ink);r(x-7,y-56,14,20,ink,2);r(x-5,y-54,10,15,'#ffdf87');poly(ink,x-11,y-53,x,y-65,x+11,y-53)
 }
 r(397,179,46,29,cream,5);emblem(1,420,197,colors[1]);
 return b;
}
const background=fixed(),D={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]},api='/api/world/destination-walk';
let data,places,pos,route='',queue='',held='',last=0,step=0,dir=0,busy=false,epoch=0,anim=0;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1],add=([x,y],k)=>[x+D[k][0],y+D[k][1]];
function legal([x,y]){
 const [l,t,r,b]=data.map.limits;
 return x>=l&&y>=t&&x<=r&&y<=b&&!data.map.walls.some(([a,b,h,k])=>x>=a&&x<=h&&y>=b&&y<=k);
}
function go(dest){
 if(busy||!data)return;
 held='';queue='';
 if(!legal(dest)){tell('这里走不通，试着点小路。');return}
 const list=[[pos,'']],seen=new Set([pos.join()]);
 for(const [p,path] of list){
  if(same(p,dest)){queue=path;tell('');return}
  for(const k in D){
   const q=add(p,k);if(legal(q)&&!seen.has(q.join())){seen.add(q.join());list.push([q,path+k])}
  }
 }
}
function tell(t){$('message').hidden=!t;$('message').textContent=t}
function move(k){
 if(busy||!data)return;
 const q=add(pos,k);if(!legal(q)){held='';queue='';return}
 pos=q;step++;dir=D[k][0];
 const prev=route.at(-1);
 if(prev&&D[k][0]+D[prev][0]===0&&D[k][1]+D[prev][1]===0)route=route.slice(0,-1);
 else route+=k;
 if(route.length>440){const start=originPos();let p=start;const history=[p.join()];let s='';
  for(const k of route){p=add(p,k);const i=history.indexOf(p.join());if(i>=0){history.length=i+1;s=s.slice(0,i)}else{history.push(p.join());s+=k}}
  route=s;
 }
 info();
}
function frame(t){
 anim=requestAnimationFrame(frame);
 if(!data)return;
 if(t-last>63&&!busy&&(held||queue)){last=t;const k=held||queue[0];queue=queue.slice(1);move(k)}
 c=ctx;c.setTransform(2,0,0,2,0,0);c.drawImage(background,0,0,840,560);
 for(let i=0;i<20;i++){let y=(t/50+i*59)%560;if(y<175||y>340)r(364+(i*23)%97,y,14,2,'#e3f7db96',1)}
 let p=pos;for(const k of queue){p=add(p,k);o(p[0]*10,p[1]*10,2.4,2.4,'#256558')}
 for(const [i,[x,y]] of places.entries()){
  const a=x*10,b=y*10;
  o(a,b,15,9,'#fffbdb');o(a,b,11,6,i===data.visit?.stage?'#e37a35':'#49765b');
  if(i<3&&!same(pos,[x,y])){r(a-22,b+10,44,21,ink,6);text(captions[i],a,b+21,13,cream)}
 }
 figure(c,pos[0]*10,pos[1]*10,'#b94b32',t-last<100?Math.sin(step*1.5)*3:0,true,dir);
}
function info(){
 const i=places.findIndex(p=>same(p,pos)),box=$('here'),tiles=$('tiles');
 canvas.dataset.position=pos.join();box.replaceChildren();tiles.replaceChildren();
 box.append(node('strong',i<0?'沿河漫步':captions[i]));
 if(i===2)box.append(document.createElement('br'),link('/parcel-post','进石桥邮局'));
 else if(i===3)box.append(document.createElement('br'),link('/transit','查看班次'));
 else box.append(node('p',i===0?'整点时，两岸都能听见钟声。':i===1?'拱洞下的河水绕过桥墩。':'点小路行走，或点上方地标带路。'));
 const n=data.visit?.stage;
 $('guide').textContent=n===undefined?'自由游览。乘车抵达石桥邮局后，可沿途集齐三枚印记。':n===3?'三色印已完成，纪念明信片已保存。':
  i===n?'比对'+captions[n]+'的图案，选一枚印版：':(n+' / 3　下一站：'+captions[n]+'。走到标记处挑选印版。');
 if(i===n&&n<3)marks.forEach((v,j)=>tiles.append(button(v,()=>save({requestId:crypto.randomUUID(),ticket:data.visit.ticket,stage:n,route,plate:j,version:1}))));
}
function album(){
 const root=$('proofs');root.replaceChildren();
 if(!data.album.length)return;
 const b=node('canvas','');b.id='print';b.width=840;b.height=350;c=b.getContext('2d');c.scale(2,2);r(0,0,420,175,'#f8e9bd',12);
 text('石 桥　·　双 岸 邮 路',210,28,19);
 for(let i=0;i<3;i++){
  const x=100+i*110,k=colors[i];
  o(x,88,39,39,k);o(x,88,35,35,cream);c.save();c.translate(x,91);c.scale(1.9,1.9);emblem(i,0,0,k);c.restore();text(captions[i],x,109,11,k);
 }
 text('抵达　'+fmt(data.album[0].arrival)+'　·　石桥邮局',210,151,14);
 const a=link(b.toDataURL('image/png'),'保存明信片');a.download='石桥邮局.png';
 root.append(b,a);
 for(const record of data.album)root.append(node('p','拓印完成 · '+fmt(record.created)));
}
const originPos=()=>data.visit?.stage?places[data.visit.stage-1]:places[3];
function lock(v){busy=v;held=queue='';$('workspace').inert=v;$('workspace').setAttribute('aria-busy',String(v));$('refresh').disabled=v}
async function sync(body){
 if(busy||document.hidden)return;
 const n=epoch;lock(true);tell('');
 try{
  if(body){
    const result=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const r=await result.json();if(n!==epoch)return;
    if(result.status===422){tell(r.error);return}
    if(!result.ok)tell(r.error||'进度已变化。');
  }
  const r=await fetch(api,{cache:'no-store'}),d=await r.json();if(n!==epoch)return;
  if(!r.ok||!d.ok)throw Error();
  data=d;places=[...d.map.stops,d.map.spawn];pos=originPos();route='';
  $('badge').textContent=d.visit?'已抵达 · '+d.visit.stage+'/3':'自由游览';
  $('time').textContent=fmt(d.worldMs)+' · '+d.rate+'×';
  $('route').replaceChildren(...captions.map((t,i)=>button(t,()=>go(places[i]),d.visit?.stage===i&&i<3?'primary':'')));
  album();info();
 }catch{
  if(n===epoch){tell('未确认进度，请重新同步。');if(body)$('message').append(button('重试原操作',()=>save(body)))}
 }finally{lock(false);if(epoch!==n&&!document.hidden)void sync()}
}
const save=body=>sync(body);
canvas.onclick=e=>{
 if(!data)return;
 const b=canvas.getBoundingClientRect(),x=Math.round((e.clientX-b.left)*84/b.width),y=Math.round((e.clientY-b.top)*56/b.height);
 const p=places.find(([u,v])=>Math.hypot(u-x,v-y)<3.4);
 go(p||(x>=12&&x<=28&&y>=32&&y<=41?places[0]:x>=55&&x<=79&&y<=18?places[2]:x>=6&&x<=18&&y<=20?places[3]:[x,y]));
};
function press(k){if(!busy){queue='';held=k;last=performance.now();move(k)}}
for(const b of document.querySelectorAll('#pad button')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.m)};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>held='';
 b.onclick=e=>{if(!e.detail)move(b.dataset.m)};
}
const keys={arrowup:'U',w:'U',arrowdown:'D',s:'D',arrowleft:'L',a:'L',arrowright:'R',d:'R'};
window.onkeydown=e=>{const k=keys[e.key.toLowerCase()];if(k&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();if(!e.repeat)press(k)}};
window.onkeyup=window.onblur=()=>held='';
function clear(){epoch++;held=queue='';data=null;$('proofs').replaceChildren();$('tiles').replaceChildren();$('badge').textContent='';$('here').replaceChildren();$('guide').textContent='';$('route').replaceChildren();tell('');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,1680,1120)}
document.onvisibilitychange=()=>document.hidden?clear():sync();
window.onpagehide=clear;window.onpageshow=e=>{if(e.persisted)void sync()};
$('refresh').onclick=()=>sync();void sync();anim=requestAnimationFrame(frame);
