// Street toys live in the map, with no damage model. Carnival records are
// local souvenirs and never authorize payments or modify other characters.
export const items=[
 ['bubble','泡泡枪','按住 J 自动追逐彩球，或拖动右摇杆控制泡泡。移动中也可以玩。'],
 ['umbrella','银杏伞','撑伞散步，再按一次收起。'],
 ['flute','陶笛','按住吹一首小曲，附近街坊会跟着跳舞。'],
 ['camera','拍立得','给这一刻留影，照片可以存到设备。'],
 ['kite','燕子风筝','放线后试着跑起来，停步时风筝慢慢落下。'],
 ['lantern','纸灯笼','入夜后提灯照亮脚下，按住放出萤火。']
];
const palette=['#ff8063','#ffcd57','#68d9d0','#db91cb','#99d97e'];
const byId=id=>document.getElementById(id);
function oval(c,x,y,r,h,color){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
}
function segment(c,x,y,a,b,color,width=2){
 c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function paper(c,x,y,w,h,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,4);c.fill()
}
function canopy(c){
 segment(c,9,-16,1,-61,'#633d28',3);
 c.fillStyle='#c35a3f';c.beginPath();c.moveTo(-29,-46);c.quadraticCurveTo(-5,-82,29,-46);c.closePath();c.fill();
 for(let i=0;i<5;i++){
  const a=i*12-30,b=a+12;
  c.fillStyle=i%2?'#fef2c3':'#ed7452';
  c.beginPath();c.moveTo(0,-65);c.quadraticCurveTo(a*.9,-58,a,-46);
  c.quadraticCurveTo(a+6,-40,b,-46);c.quadraticCurveTo(b*.9,-58,0,-65);c.fill()
 }
 oval(c,0,-65,3,3,'#7e452c')
}
function bubble(c,x,y,r,color){
 oval(c,x,y,r,r,color+'68');c.strokeStyle=color;c.lineWidth=2;c.stroke();
 oval(c,x-r*.32,y-r*.4,r*.29,r*.19,'#fffdec')
}
function lantern(c,t){
 c.save();c.translate(17,-16);c.rotate(.15*Math.sin(t/210));
 const g=c.createRadialGradient(0,0,3,0,0,105);g.addColorStop(0,'#fff795ed');g.addColorStop(1,'#ffc14e00');
 oval(c,0,0,105,105,g);segment(c,-6,-4,0,-9,'#5a382e');oval(c,0,0,9,10,'#df6240');oval(c,0,0,5,10,'#ffcc5a');
 paper(c,-5,-11,10,3,'#804432');paper(c,-5,8,10,3,'#804432');segment(c,0,11,0,18,'#dd6639',3);c.restore()
}
function tone(audio,index){
 if(!audio)return;
 const note=audio.createOscillator(),level=audio.createGain(),t=audio.currentTime;
 note.frequency.value=[392,440,523,587,659,587,523,440][index%8];
 level.gain.setValueAtTime(.001,t);level.gain.exponentialRampToValueAtTime(.055,t+.035);
 level.gain.exponentialRampToValueAtTime(.001,t+.33);note.connect(level);level.connect(audio.destination);note.start();note.stop(t+.36)
}
export function pocket(canvas,allowed,tell,clear){
 const dialog=byId('inventory'),pad=byId('useItem'),score=byId('carnival'),open=byId('pocket');
 const list=dialog.querySelector('section'),snap=byId('photo');
 let key='',held=false,pointer=null,aim,last=0,elapsed=0,emitted=0,celebrate=0;
 let origin,sequence=0,points=0,high=0,stage=1,audio,shown=false,wind=0,lastX,lastY;
 const balls=[],ribbons=[],sparks=[];
 try{high=Number(localStorage.getItem('ginkgo:fair'))||0}catch{}
 const reset=()=>{
  balls.length=ribbons.length=sparks.length=0;
  held=false;aim=null;pointer=null;points=0;origin=null;elapsed=0;stage=1;celebrate=0;
  pad.firstElementChild.style.transform=''
 };
 function set(item){
  reset();key=item;dialog.close();canvas.dataset.item=key;
  pad.hidden=!key;score.hidden=key!=='bubble';
  open.textContent=key?'换物':'背包';
  if(!key){tell('已收起物品。');return}
  pad.firstElementChild.textContent=({bubble:'发射',umbrella:'收伞',flute:'吹奏',camera:'拍照',kite:'收线',lantern:'萤火'})[key];
  tell(items.find(([id])=>id===key)[2]);
  canvas.focus({preventScroll:true})
 }
 open.onclick=()=>{clear();dialog.showModal()};
 for(const [item,name,hint] of [...items,['','空手','把物品收回背包。']]){
  const b=document.createElement('button'),small=document.createElement('small');
  b.textContent=name;small.textContent=hint;b.append(small);list.append(b);
  b.onclick=()=>set(item)
 }
 function use(){
  if(!key||!allowed())return;
  if(key==='camera'){
   const image=canvas.toDataURL('image/png');
   snap.querySelector('img').src=image;snap.querySelector('a').href=image;
   clear();snap.showModal();return
  }
  if(key==='umbrella'||key==='kite'){set('');return}
  if(key==='flute'&&window.AudioContext){audio??=new AudioContext();audio.resume().catch(()=>{})}
  held=true;emitted=-1000
 }
 function release(){
  held=false;pointer=null;aim=null;pad.firstElementChild.style.transform=''
 }
 function drag(e){
  if(e.pointerId!==pointer||key!=='bubble')return;
  const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,len=Math.hypot(dx,dy);
  aim=len>10?[dx/len,dy/len]:null;
  pad.firstElementChild.style.transform=aim?'translate('+aim[0]*18+'px,'+aim[1]*18+'px)':''
 }
 pad.onpointerdown=e=>{
  if(pointer!=null)return;
  pad.setPointerCapture(e.pointerId);pointer=e.pointerId;drag(e);use()
 };
 pad.onpointermove=drag;
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{if(e.pointerId===pointer)release()};
 pad.onclick=e=>{if(e.detail===0){use();setTimeout(release,220)}};
 addEventListener('keydown',e=>{
  if(!e.repeat&&e.code==='KeyJ'&&allowed()&&!e.ctrlKey&&!e.metaKey)use()
 });
 addEventListener('keyup',e=>{if(e.code==='KeyJ')release()});
 addEventListener('blur',release);
 function scatter(x,y,n){
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n;
   sparks.push({x,y,vx:Math.cos(a)*82,vy:Math.sin(a)*76,life:.48,color:palette[i%5]})
  }
 }
 function wave(x,y){
  balls.length=0;origin={x,y};
  for(let i=0;i<5;i++){
   const a=(i*2/5+stage*.12)*Math.PI;
   balls.push({x:x+Math.cos(a)*124,y:y-30+Math.sin(a)*96,index:i})
  }
 }
 function play(c,x,y,dt,t){
  if(!origin||Math.hypot(origin.x-x,origin.y-y)>380){
   wave(x,y);ribbons.length=0
  }
  for(const ball of balls){
   const bob=Math.sin(t/400+ball.index)*8;
   ball.u=ball.x+Math.sin(t/610+ball.index*2)*18;ball.v=ball.y+bob;
   const {u,v,index}=ball;
   segment(c,u,v+13,u+3,v+26,'#ffe8b7',1.5);
   oval(c,u,v,14,16,'#784538');oval(c,u,v,12.5,14.5,palette[index]);oval(c,u-4,v-6,4,3,'#fff9d7');
   c.fillStyle='#754c32';c.beginPath();c.moveTo(u,v+14);c.lineTo(u-4,v+19);c.lineTo(u+4,v+19);c.fill()
  }
  const target=balls.reduce((best,b)=>!best||Math.hypot(b.u-x,b.v-y+18)<Math.hypot(best.u-x,best.v-y+18)?b:best,null);
  const angle=aim?Math.atan2(aim[1],aim[0]):target?Math.atan2(target.v-y+18,target.u-x):0;
  if(held&&elapsed-emitted>=.17){
   emitted=elapsed;
   ribbons.push({x,y:y-18,vx:Math.cos(angle)*345,vy:Math.sin(angle)*345,life:1.14,index:sequence++%5})
  }
  c.save();c.translate(x,y-18);c.rotate(angle);
  paper(c,7,-6,20,12,'#284e55');paper(c,7,-5,19,9,'#53b5b3');
  oval(c,17,-5,6,6,'#ffcc54');oval(c,27,0,5,8,'#fa8661');oval(c,27,0,2,5,'#f8ffd7');
  if(aim)for(let i=42;i<126;i+=14)oval(c,i,0,2,2,'#fff7ce');
  c.restore();
  for(let i=ribbons.length-1;i>=0;i--){
   const b=ribbons[i];b.x+=dt*b.vx;b.y+=dt*b.vy;b.life-=dt;
   bubble(c,b.x,b.y,7+Math.sin(t/100)*1.4,palette[b.index]);
   const hit=balls.findIndex(a=>Math.hypot(a.u-b.x,a.v-b.y)<21);
   if(hit>=0){
    scatter(b.x,b.y,12);balls.splice(hit,1);b.life=0;points++;
    if(!balls.length){stage++;wave(x,y)}
    if(points>high){high=points;try{localStorage.setItem('ginkgo:fair',String(high))}catch{}}
   }
   if(b.life<=0)ribbons.splice(i,1)
  }
  const line='彩球 '+points+'　·　第 '+stage+' 轮　·　最佳 '+high;
  if(score.textContent!==line)score.textContent=line
 }
 function paint(c,t,x,y,active){
  const ok=!!key&&active;
  if(ok!==shown){pad.hidden=!ok;score.hidden=!ok||key!=='bubble';shown=ok}
  if(!ok){release();last=t;return}
  const dt=Math.min(.06,(t-last)/1000);last=t;elapsed+=dt;
  c.save();c.lineCap='round';
  if(key==='bubble')play(c,x,y,dt,t);
  if(key==='umbrella'){c.save();c.translate(x,y);c.scale(.76,.76);canopy(c);c.restore()}
  if(key==='lantern'){
   c.save();c.translate(x,y);c.scale(.76,.76);lantern(c,t);c.restore();
   if(held&&elapsed-emitted>.17){
    emitted=elapsed;sparks.push({x:x+17,y:y-18,vx:45*Math.sin(sequence++),vy:-72,life:1.6,color:'#ffed82'})
   }
  }
  if(key==='kite'){
   const moving=Math.hypot(x-lastX,y-lastY)>1;
   wind=Math.min(1,Math.max(0,wind+(moving?1.3:-.48)*dt));lastX=x;lastY=y;
   const u=x+49+wind*28+Math.cos(t/740)*14,v=y-58-wind*95+Math.sin(t/430)*9;
   c.strokeStyle='#fff6ce';c.lineWidth=1.5;c.beginPath();c.moveTo(x+9,y-13);c.quadraticCurveTo(x+67,y-13,u,v);c.stroke();
   c.save();c.translate(u,v);c.rotate(Math.sin(t/520)*.33);
   for(const sign of [-1,1]){
    c.fillStyle=sign===1?'#ed6e44':'#fdbf4c';c.beginPath();c.moveTo(0,-22);c.lineTo(sign*23,0);c.lineTo(0,28);c.fill();
    segment(c,0,23,sign*11,44,'#dd6a49',3)
   }
   oval(c,0,0,5,6,'#ffefb9');c.restore()
  }
  if(key==='flute'){
   segment(c,x,y-20,x+15,y-12,'#8e542e',6);
   if(held&&elapsed-emitted>.29){emitted=elapsed;tone(audio,sequence++);celebrate=elapsed+.65}
   if(celebrate>elapsed){
    c.font='bold 24px serif';c.fillStyle='#fff1a0';c.fillText('♪',x+18,y-53+7*Math.sin(t/160))
   }
  }
  for(let i=sparks.length-1;i>=0;i--){
   const p=sparks[i];p.x+=dt*p.vx;p.y+=dt*p.vy;p.life-=dt;
   oval(c,p.x,p.y,3,3,p.color);if(p.life<=0)sparks.splice(i,1)
  }
  c.restore()
 }
 return {paint,release,pose:()=>({item:key,playing:held}),enable:on=>{open.hidden=!on;if(!on&&key)set('')},dancing:()=>key==='flute'&&celebrate>elapsed}
}

export function renderItem(c,p,x,t){
 c.save();c.translate(x,p.y);c.scale(.76,.76);
 if(p.item==='umbrella')canopy(c);
 if(p.item==='lantern')lantern(c,t);
 if(p.item==='kite'){
  segment(c,7,-13,49,-92,'#fff1c5',1.3);
  c.translate(49,-92);c.rotate(.15*Math.cos(t/520));
  c.beginPath();c.moveTo(0,-20);c.lineTo(19,0);c.lineTo(0,23);c.lineTo(-19,0);
  c.fillStyle='#f07340';c.fill();oval(c,0,1,5,6,'#fbe47c')
 }
 if(p.item==='flute'){
  segment(c,0,-26,19,-16,'#8e542e',6);
  if(p.playing){c.font='bold 24px serif';c.fillStyle='#ffeb8c';c.fillText('♪',24,-38)}
 }
 if(p.item==='camera'){
  paper(c,6,-21,18,13,'#293934');oval(c,15,-15,5,5,'#7accc1')
 }
 if(p.item==='bubble'){
  paper(c,9,-22,16,11,'#408b8c');oval(c,25,-18,4,6,'#ff7850');
  if(p.playing)for(let i=0;i<4;i++){
   const f=(t/860+i*.25)%1;
   bubble(c,26+80*f,-20-f*39,5+3*f,palette[i])
  }
 }
 c.restore()
}
