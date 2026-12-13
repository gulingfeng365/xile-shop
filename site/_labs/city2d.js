import {people,createWorld,act} from '/_labs/city2d-world.js';
import {snapshot} from '/_labs/city2d-fixture.js';
import {background,figure,shelves,trees} from '/_labs/city2d-art.js';

const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
const me=people.find(p=>p.role==='player').cid;
const clerk=people.find(p=>p.role==='clerk'),manager=people.find(p=>p.role==='manager'),customer=people.find(p=>p.role==='customer');
const world=createWorld(snapshot);
const here=()=>world.position[me],carrying=()=>world.carry[me],inStore=()=>['shop','stockroom'].includes(here());
const tell=s=>{$('status').textContent=s};
let seq=0;
function apply(action,to){
  const cmd={actorCid:me,action,requestId:'ui:'+ ++seq};
  if(to!==undefined)cmd.to=to;
  return act(world,cmd,snapshot);
}
const go=to=>{if(here()!==to)apply('move',to)};
const street={
  home:[160,200,'家','回家',[62,27,193,152]],
  school:[190,520,'学校','到校门口',[68,357,245,140]],
  shop:[640,200,'超市','进入超市',[510,27,264,157]],
  bus:[290,170,'车站','看站牌',[251,73,92,70]],
  bank:[640,520,'银行','到银行门口',[521,359,238,138]]
};
const store={
  stockroom:[180,190,'后仓','取一箱货',shelves[0]],
  desk:[640,400,'柜台','交给'+clerk.name,shelves[6]],
  exit:[420,490,'出口','走出超市',[341,495,158,60]]
};
const npc=[[642,310,clerk,'#347554'],[300,420,manager,'#436790'],[500,199,customer,'#ab5949']];
const boxes=[Object.values(street).map(a=>a[4]).concat(trees.map(([x,y])=>[x-11,y-12,22,16]),[[26,189,19,32],[803,189,19,32]]),
  shelves.concat(npc.map(([x,y])=>[x-10,y-9,20,12]),[[60,502,62,22],[722,502,62,22]])];
const inside=(x,y,[l,t,w,h],m=0)=>x>=l-m&&x<=l+w+m&&y>=t-m&&y<=t+h+m;
function walkable(x,y,i=+inStore()){
  return inside(x,y,i?[30,90,780,435]:[20,50,800,490])&&!boxes[i].some(b=>inside(x,y,b,8));
}
const pois=()=>inStore()?store:street;
let x=160,y=200,nav='',path=[],dir=0,phase=0,overview=false,last=0,stick=[0,0],stickPointer=null;
const down=new Set();
const near=()=>Object.keys(pois()).find(k=>Math.hypot(pois()[k][0]-x,pois()[k][1]-y)<29);
const target=()=>inStore()?carrying()?'desk':'stockroom':'shop';
const back=[background(false),background(true)];
const modal=document.querySelector('dialog');
const locNames={home:'家门口',street:'银杏路',shop:'喜乐超市',stockroom:'超市后仓',school:'银杏中学',bank:'原耽银行',bus:'银杏路站'};
// Every route and every manual step use the same obstacle test. Grid edges are
// axis-aligned and validated at their midpoint. No teleport to the destination.
const cell=(a,b)=>b*100+a, point=n=>[(n%100)*10,Math.floor(n/100)*10];
function route(tx,ty){
  const snap=(a,b)=>{
    let best=Infinity,key;
    for(let j=5;j<=54;j++)for(let i=2;i<=82;i++){
      let d=(a-i*10)**2+(b-j*10)**2;
      if(d<best&&walkable(i*10,j*10)){best=d;key=cell(i,j)}
    }
    return key
  };
  const start=snap(x,y),end=snap(tx,ty),queue=[start],prev=new Map([[start,null]]);
  for(let k=0;k<queue.length;k++){
    const n=queue[k];if(n===end)break;
    const [a,b]=point(n);
    const dirs=[100,-100,1,-1].sort((l,r)=>{
      const [i,j]=point(n+l),[u,v]=point(n+r);
      return Math.hypot(i-tx,j-ty)-Math.hypot(u-tx,v-ty)
    });
    for(const d of dirs){
      let p=n+d;if(prev.has(p))continue;
      const [i,j]=point(p);
      if(walkable(i,j)&&walkable((a+i)/2,(b+j)/2)){prev.set(p,n);queue.push(p)}
    }
  }
  if(!prev.has(end))return [];
  const result=[];for(let n=end;n!==null;n=prev.get(n))result.push(point(n));
  return result.reverse()
}
function outsideHome(){if(here()==='home')go('street')}
function plan(k,tx,ty){
  if(modal.open)return;
  if(k)[tx,ty]=pois()[k];
  if(!walkable(tx,ty)){tell('这里走不通，试试门口的空地。');return}
  outsideHome();nav=k;path=route(tx,ty);
  if(!path.length){nav='';tell('这条路暂时不通。')}
  else tell(k?'步行到'+pois()[k][2]+'，可随时手动转向。':'正在步行，方向键可接管。');
  refresh()
}
const buttons=new Map();
function destinations(){
  $('places').replaceChildren();buttons.clear();
  for(const [k,[,,name]] of Object.entries(pois())){
    let b=document.createElement('button');b.textContent=name;b.dataset.place=k;b.setAttribute('aria-label','步行到'+name);b.onclick=()=>plan(k);buttons.set(k,b);$('places').append(b)
  }
}
function refresh(){
  const k=near(),n=world.deliveries[me],full=world.stock.stockroom===0&&!carrying(),completed=n>0&&!carrying();
  $('step').textContent=full?'今日补货完成':completed?'已补货 '+n+' 箱':!inStore()?'步行到喜乐超市':carrying()?'把货交给'+clerk.name:'到后仓取一箱货';
  $('pin').textContent=here()==='street'&&k?locNames[k]:locNames[here()];
  $('guide').disabled=full;
  $('guide').textContent=path.length?'停下':completed&&!full?'再送一箱':'带路';
  $('stock').textContent=world.stock.stockroom;$('carry').textContent=carrying();$('done').textContent=n;
  document.querySelectorAll('.meter i').forEach((e,i)=>e.classList.toggle('on',i<(completed?3:carrying()?2:inStore()?1:0)));
  for(let [id,b] of buttons)b.classList.toggle('selected',id===(nav||k));
  const action=$('action');action.disabled=!k||!!path.length;
  action.textContent=path.length?'步行中…':here()==='home'?'出门':k?pois()[k][3]:'靠近入口互动';
  if(!path.length&&k==='stockroom'&&(carrying()||full)){action.disabled=true;action.textContent=carrying()?'已取货，去柜台':'后仓已空'}
  if(!path.length&&k==='desk'&&!carrying()){action.disabled=true;action.textContent=n?'已交付':'请先到后仓'}
  canvas.dataset.location=here();canvas.dataset.near=k||'';canvas.dataset.route=path.length?'walking':'idle';
  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
}
function stop(){path=[];nav='';refresh()}
function dialogAt(id){
  const [msg,link,label]={
    school:['校门口的公告栏贴着本周社团活动：周三放学后，在图书馆一起做银杏叶书签。'],
    home:['玄关摆着一双沾了落叶的鞋。离开本页会重置这次试玩。','/home','前往我的家 ↗'],
    bank:['这里不办理存取款。离开本页会重置这次试玩。','/bank','进入原耽银行 ↗'],
    bus:['站牌上写着：银杏路站 → 银杏中学 → 原耽银行。这里只能查看站牌。']
  }[id];
  go(id);$('title').textContent=locNames[id];$('body').textContent=msg;
  const v=$('visit');v.hidden=!link;if(link){v.href=link;v.textContent=label}else v.removeAttribute('href');
  clearInput();modal.showModal()
}
modal.addEventListener('close',()=>{go('street');tell('回到银杏路。');refresh()});
function setOverview(value){overview=value;$('overview').textContent=overview?'跟随':'全景';$('overview').setAttribute('aria-pressed',String(value))}
function interact(){
  if(modal.open||path.length||$('action').disabled)return;
  const k=near();if(!k)return;
  clearInput();
  if(here()==='home'){outsideHome();tell('出门了！点「带路」走到超市。')}
  else if(k==='shop'){go('shop');x=420;y=490;destinations();setOverview(false);tell(carrying()?'货还在手里，去柜台吧。':manager.name+'：来帮忙搬一箱货吧！')}
  else if(k==='exit'){go('street');x=640;y=200;destinations();setOverview(false);tell('回到银杏路，手里的货会保留。')}
  else if(k==='stockroom'){go('stockroom');apply('collect');tell('拿到一箱货。去柜台找'+clerk.name+'。')}
  else if(k==='desk'){go('shop');apply('deliver');tell(clerk.name+'：收到了，谢谢你！')}
  else dialogAt(k);
  refresh()
}
$('overview').onclick=()=>setOverview(!overview);
$('action').onclick=interact;
$('guide').onclick=()=>{if(path.length){stop();tell('已停下，点「带路」继续。')}else if(near()===target()){
  tell('已到达，点「'+$('action').textContent+'」。');$('action').focus()
}else plan(target())};
function steer(a,b){
  if(!a&&!b)return;
  if(a)dir=Math.sign(a);
  let nx=x+a,ny=y+b;
  if(walkable(nx,y))x=nx;
  if(walkable(x,ny))y=ny
}
function update(dt){
  if(modal.open)return;
  const a=stick[0]+Number(down.has('ArrowRight')||down.has('KeyD'))-Number(down.has('ArrowLeft')||down.has('KeyA')),
    b=stick[1]+Number(down.has('ArrowDown')||down.has('KeyS'))-Number(down.has('ArrowUp')||down.has('KeyW'));
  const before=near(),px=x,py=y;
  if(a||b){
    if(path.length)stop();outsideHome();
    const d=dt*160/Math.max(1,Math.hypot(a,b));steer(a*d,b*d);
  }else if(path.length){
    let m=dt*206;
    while(m>0&&path.length){
      const [i,j]=path[0],d=Math.hypot(i-x,j-y);
      if(d<.01){path.shift();continue}
      const s=Math.min(m,d,4);
      let x0=x,y0=y;steer((i-x)*s/d,(j-y)*s/d);m-=s;
      if(x0===x&&y0===y){stop();tell('这里走不通，请换个方向。');return}
    }
    if(!path.length){nav='';refresh();tell(near()?'到了。'+$('action').textContent+'。':'已到达。')}
  }else{phase=0;return}
  const k=near();
  if(here()==='stockroom'&&k!=='stockroom')go('shop');
  const dist=Math.hypot(px-x,py-y);phase=dist?phase+dist*.15:0;
  if(before!==k||canvas.dataset.location!==here()) {
    refresh();if(!path.length)tell(k?'到了。'+$('action').textContent+'。':'请走近入口，或点「带路」。')
  }
  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
}
let size,cam,lastPaint='';
const clamp=(n,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,n));
function resize(){
  const {width:w,height:h}=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
  canvas.width=w*d;canvas.height=h*d;size={w,h,d};lastPaint=''
}
new ResizeObserver(resize).observe(canvas);
function draw(t){
  const {w,h,d}=size,scale=overview?Math.min(w/840,h/560):Math.min(2.15,Math.max(w/840,h/560,.93));
  const ox=clamp(w/2-x*scale,w-840*scale,0),oy=clamp(h/2-y*scale,h-560*scale,0);
  cam={ox,oy,scale};ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#264f43';ctx.fillRect(0,0,w,h);
  ctx.translate(ox,oy);ctx.scale(scale,scale);ctx.drawImage(back[+inStore()],0,0,840,560);
  ctx.save();ctx.beginPath();ctx.moveTo(x,y);for(const p of path)ctx.lineTo(...p);
  ctx.lineWidth=4;ctx.lineCap='round';ctx.strokeStyle='#fff4bf';ctx.setLineDash([2,10]);ctx.stroke();ctx.restore();
  for(const [id,[u,v]] of Object.entries(pois())){
    const focus=(nav||target())===id&&(world.stock.stockroom||carrying());
    ctx.fillStyle=focus?'#ffcf50':'#fff2c9';ctx.strokeStyle=focus?'#815815':'#486951';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(u,v,focus?20:13,focus?8:5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(focus&&near()!==id){
      ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke()
    }
  }
  if(inStore())for(let [u,v,p,color] of npc){
    figure(ctx,u,v,color,0,false,p===clerk);ctx.fillStyle='#164437';ctx.beginPath();ctx.roundRect(u-26,v-69,52,21,6);ctx.fill();
    ctx.fillStyle='#fff5d5';ctx.font='bold 14px "Noto Sans CJK SC",sans-serif';ctx.textAlign='center';ctx.fillText(p.name,u,v-54)
  }
  ctx.beginPath();ctx.ellipse(x,y,16,6,0,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
  figure(ctx,x,y,'#2468b6',Math.sin(phase)*2.6,carrying(),false,dir);
  ctx.beginPath();ctx.moveTo(x-6,y-56);ctx.lineTo(x+6,y-56);ctx.lineTo(x,y-48);ctx.closePath();ctx.fillStyle='#2366b6';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()
}
const stickEl=$('stick');
function release(){stickPointer=null;stick=[0,0];stickEl.firstElementChild.style.transform=''}
function clearInput(){release();down.clear()}
function joystick(e){
  if(stickPointer!==e.pointerId)return;
  const rect=stickEl.getBoundingClientRect(),r=rect.width/2,dx=e.clientX-rect.left-r,dy=e.clientY-rect.top-r,len=Math.hypot(dx,dy);
  stick=len<6?[0,0]:[dx/Math.max(len,r*.6),dy/Math.max(len,r*.6)];
  stickEl.firstElementChild.style.transform='translate('+stick[0]*r*.5+'px,'+stick[1]*r*.5+'px)'
}
stickEl.onpointerdown=e=>{if(stickPointer!==null)return;stickPointer=e.pointerId;stickEl.setPointerCapture(e.pointerId);joystick(e)};
stickEl.onpointermove=joystick;
stickEl.onpointerup=stickEl.onpointercancel=stickEl.onlostpointercapture=e=>{if(e.pointerId===stickPointer)release()};
canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),a=(e.clientX-rect.left-cam.ox)/cam.scale,b=(e.clientY-rect.top-cam.oy)/cam.scale;
  if(!inside(a,b,[0,0,840,560]))return;
  const k=Object.keys(pois()).find(k=>inside(a,b,pois()[k][4])||Math.hypot(a-pois()[k][0],b-pois()[k][1])<24);
  if(k&&k===near()&&!path.length)interact();else plan(k,a,b)
};
addEventListener('keydown',e=>{
  if(modal.open||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact()}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();down.add(e.code)}
  if(e.code==='Escape')stop()
});
addEventListener('keyup',e=>down.delete(e.code));
addEventListener('blur',clearInput);document.addEventListener('visibilitychange',clearInput);
function frame(t){
  const active=down.size||stickPointer!==null||path.length||phase;
  if(active)update(Math.min((t-last)/1000,.04));last=t;
  const paint=[x,y,phase,dir,seq,nav,overview].join(':');
  if(active||paint!==lastPaint){draw(t);lastPaint=paint}
  requestAnimationFrame(frame)
}
destinations();resize();refresh();tell('从家门口出发，帮超市补一箱货。');requestAnimationFrame(frame);

