import {outsideCrowd,indoorCrowd} from './city2d-crowd.js?v=r61';
import {background,figure,shelves,trees,blockArt,lobby,furniture} from '/city2d-art.js?v=r61';
import {region,simulate,services,width,column,row} from './city2d-region.js?v=r61';

const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
// The map tracks walking coordinates only. Linked venues own their operations.
const clerk={uid:'NPC-150',name:'乔粒',role:'理货员',key:'desk'},
  manager={uid:'NPC-148',name:'周栗',role:'值班店长',key:'manager'},
  customer={uid:'NPC-001',name:'岚见',role:'常客',key:'customer'};
const residents={desk:clerk,manager,customer};
let talkTo=()=>{};
let locationId='street';
const indoor=()=>locationId!=='street';
let years=0,room,roomArt,city,world;
try{years=Math.max(0,Math.min(200,parseInt(localStorage.getItem('ginkgoYears'),10)||0))}catch{}
const cache=new Map();
const here=()=>locationId,inStore=()=>locationId==='shop';
const tell=s=>{$('status').textContent=s};
const street={
  home:[160,200,'家','回家',[62,27,193,152]],
  school:[190,520,'学校','看校门公告',[68,357,245,140]],
  shop:[640,200,'超市','进入超市',[510,27,264,157]],
  bus:[290,170,'车站','看站牌',[251,73,92,70]],
  bank:[640,520,'银行','查看银行入口',[521,359,238,138]]
};
const store={
  shelf:[180,190,'货架','看商品',shelves[0]],
  desk:[640,400,'服务台','找'+clerk.name+'聊聊',shelves[6]],
  manager:[300,460,'周栗','找周栗聊聊',[279,348,43,73]],
  customer:[510,230,'岚见','找岚见聊聊',[479,130,43,72]],
  exit:[420,490,'出口','走出超市',[341,495,158,60]]
};
const npc=[[642,310,clerk,'#347554'],[300,420,manager,'#436790'],[500,199,customer,'#ab5949']];
const boxes=[Object.values(street).map(a=>a[4]).concat(trees.map(([x,y])=>[x-11,y-12,22,16]),[[26,189,19,32],[803,189,19,32]]),
  shelves.concat(npc.map(([x,y])=>[x-10,y-9,20,12]),[[60,502,62,22],[722,502,62,22]])];
const inside=(x,y,[l,t,w,h],m=0)=>x>=l-m&&x<=l+w+m&&y>=t-m&&y<=t+h+m;
function walkable(x,y,i=+indoor()){
  if(!i){
    if(!inside(x,y,[20,50,world.w-40,world.h-70]))return false;
    const tile=world.at(x,y);
    if(!tile.key)return !boxes[0].some(b=>inside(x,y,b,8));
    const u=x-tile.x,v=y-tile.y;
    if(tile.water){
      const [cx,cy,rx,ry]=tile.water;
      if(((u-cx)/rx)**2+((v-cy)/ry)**2<1)return false;
    }
    return !tile.boxes.some(b=>inside(u,v,b,8));
  }
  if(!inStore())return inside(x,y,[30,90,780,435])&&!furniture.some(b=>inside(x,y,b,10));
  return inside(x,y,i?[30,90,780,435]:[20,50,800,490])&&!boxes[i].some(b=>inside(x,y,b,8));
}
const pois=()=>inStore()?store:indoor()?room:street;
const local=()=>indoor()?pois():world.at(x,y).stops;
let x=160,y=200,nav='',path=[],dir=0,phase=0,overview=false,last=0,stick=[0,0],stickPointer=null;
const down=new Set();
const near=()=>Object.keys(local()).find(k=>Math.hypot(pois()[k][0]-x,pois()[k][1]-y)<29);
function target(){
  if(indoor())return inStore()?'desk':'service';
  if(!world.at(x,y).key)return 'shop';
  return near()||Object.keys(local())[0]
}
const back=[background(false),background(true)];
const modal=$('placeNote'),talk=$('npcTalk');
const paused=()=>growth.open||modal.open||!!talk?.open;
const locNames={home:'家门口',street:'银杏路',shop:'喜乐超市',shelf:'超市货架',school:'银杏中学',bank:'原耽银行',bus:'银杏路站',desk:'超市服务台',manager:'店长周栗',customer:'常客岚见',exit:'超市出口'};
const guideLines={home:'回家看看家人，或管理自己的住所。',school:'学校门口有一块公告栏。',bus:'去银杏路站查看交通信息。',bank:'前往原耽银行办理业务。',shop:'进店逛货架，或去服务台找乔粒。',desk:'到服务台和理货员乔粒聊聊。',manager:'找值班店长周栗聊聊。',customer:'和常来这里的岚见聊聊。',shelf:'打开超市，查看商品和价格。',exit:'走出超市，回到银杏路。'};
// Every route and every manual step use the same obstacle test. Grid edges are
// axis-aligned and validated at their midpoint. No teleport to the destination.
// A* expands only the visible route corridor, even on the regional grid.
function route(tx,ty){
  const stride=Math.ceil(world.w/10)+2;
  const point=n=>[n%stride*10,Math.floor(n/stride)*10];
  function snap(a,b){
    let best=Infinity,key;
    for(let j=Math.round(b/10)-2;j<=Math.round(b/10)+2;j++)
      for(let i=Math.round(a/10)-2;i<=Math.round(a/10)+2;i++){
        const d=(a-i*10)**2+(b-j*10)**2;
        if(d<best&&walkable(i*10,j*10)){best=d;key=j*stride+i}
      }
    return key
  }
  const start=snap(x,y),end=snap(tx,ty);
  if(start==null||end==null)return [];
  const queue=[[start,0]],prev=new Map([[start,null]]),closed=new Set();
  while(queue.length){
    const [n,cost]=queue.pop();
    if(n===end)break;
    const [a,b]=point(n);
    for(const d of [stride,-stride,1,-1]){
      const p=n+d;
      if(prev.has(p)||closed.has(p))continue;
      const [i,j]=point(p);
      if(!walkable(i,j)){closed.add(p);continue}
      if(!walkable((a+i)/2,(b+j)/2))continue;
      prev.set(p,n);
      const score=cost+10+1.15*(Math.abs(i-tx)+Math.abs(j-ty));
      let l=0,r=queue.length;
      while(l<r){const m=(l+r)>>1;if(queue[m][2]>score)l=m+1;else r=m}
      queue.splice(l,0,[p,cost+10,score]);
    }
  }
  if(!prev.has(end))return [];
  const result=[];for(let n=end;n!==null;n=prev.get(n))result.push(point(n));
  return result.reverse()
}
function plan(k,tx,ty){
  if(paused())return;
  if(k)[tx,ty]=pois()[k];
  if(!walkable(tx,ty)){tell('这里走不通，试试门口的空地。');return}
  nav=k;path=route(tx,ty);
  if(!path.length){nav='';tell('这条路暂时不通。')}
  else tell(k?'步行到'+pois()[k][2]+'，可随时手动转向。':'正在步行，方向键可接管。');
  refresh()
}
const buttons=new Map();
const oldStreet={...street};
const favorites=['plot-ginkgo-124','plot-ginkgo-003','plot-ginkgo-004','plot-ginkgo-008','plot-ginkgo-006','plot-ginkgo-242','入口','plot-ginkgo-241','plot-ginkgo-246'];
function rebuild(){
  city=simulate(years);world=region(city);cache.clear();
  for(const k of Object.keys(street))delete street[k];
  Object.assign(street,oldStreet);world.at(0,0).stops=oldStreet;
  for(const tile of world.tiles.values())if(tile.key){
    Object.assign(street,tile.stops);
    for(const [id,[,,name,action]] of Object.entries(tile.stops)){
      locNames[id]=id==='入口'?'湖畔公园':name;
      guideLines[id]=action+'。';
    }
  }
  lastPaint='';
}
function chooseRoute(){
  const ids=new Set([...Object.keys(oldStreet),...favorites,...city.projects.slice(-2).map(p=>p.plotId)]);
  $('far').replaceChildren(new Option('跨区步行…',''));
  for(const id of ids)if(street[id])$('far').add(new Option(locNames[id],id));
}
$('far').onchange=e=>{if(e.target.value)plan(e.target.value);e.target.value='';canvas.focus({preventScroll:true})};

function destinations(){
  $('routes').hidden=indoor();
  $('places').replaceChildren();buttons.clear();
  for(const [k,[,,name]] of Object.entries(local())){
    let b=document.createElement('button');b.textContent=name;b.dataset.place=k;b.setAttribute('aria-label','步行到'+name);b.onclick=()=>plan(k);buttons.set(k,b);$('places').append(b)
  }
}
function refresh(){
  const k=near(),point=nav||target();
  $('step').textContent=path.length&&!nav?'地图标记':locNames[point];
  const tile=world.at(x,y);
  $('pin').textContent=indoor()&&!inStore()?locNames[here()]:locNames[k]||(!indoor()&&tile.key?'街区 '+(column(x)+1)+' · '+(row(y)+1):locNames[here()]);
  $('routeMode').textContent=path.length?'正在步行':point===k?'已到达':'推荐目的地';
  $('routeIntro').textContent=path.length&&!nav?'点击停下或手动转向。':guideLines[point];
  $('guide').disabled=false;
  $('guide').textContent=path.length?'停下':point===k?'互动':'带路';
  for(let [id,b] of buttons)b.classList.toggle('selected',id===(nav||k));
  const action=$('action');action.disabled=!k||!!path.length;
  action.textContent=path.length?'步行中…':k?pois()[k][3]:'靠近入口互动';
  canvas.dataset.location=here();canvas.dataset.near=k||'';canvas.dataset.route=path.length?'walking':'idle';
  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
}
function stop(){path=[];nav='';refresh()}
function dialogAt(id){
  const bus=id==='bus'||id.startsWith('stop');
  const [msg,link,label]={
    service:indoor()&&!inStore()?[services[world.venues.get(here()).use][1]]:null,
    school:['校门外的银杏叶落了一地。公告栏目前没有开放报名的活动。'],
    home:['推开这扇门，回家看看。','/home','前往我的家 ↗'],
    bank:['开户、存取款和信用卡业务请到原耽银行办理。','/bank','进入原耽银行 ↗'],
    bus:['选择本地图的免费巴士站点，或查看正式交通信息。','/transit','查看交通信息 ↗'],
    shelf:['挑选商品或查看最新价格。','/shop#shop','逛超市 ↗']
  }[bus?'bus':id]||[world.venues.get(id)?.site?'工地已经围起，竣工后可进入。':'沿着木桥与风铃亭之间的湖岸散步。'];
  $('rides').replaceChildren();
  const routes={bus:'银杏路',stop1:'大学与医院',stop120:'东湖花市',stop121:'湖畔公园',stop122:'南湾客运站',stop2:'石桥街',stop4:'城东新街',stop1800:'郊野'};
  for(const project of city.projects.slice(-2)){
    const [u,v]=street[project.plotId];
    routes['stop'+world.at(u,v).key]=project.plotId.split('-').pop()+' 号地附近';
  }
  if(bus)for(const k of Object.keys(routes)){
    if(k===id)continue;
    const button=document.createElement('button');
    button.textContent=routes[k];
    button.onclick=()=>{[x,y]=street[k];destinations();modal.close();setOverview(false);refresh()};
    $('rides').append(button);
  }
  $('title').textContent=locNames[id];$('body').textContent=msg;
  const v=$('visit');v.hidden=!link;if(link){v.href=link;v.textContent=label}else{v.removeAttribute('href');v.textContent=''}
  clearInput();modal.showModal()
}
modal.addEventListener('close',()=>{tell('回到'+locNames[here()]+'。');refresh()});
function setOverview(value){overview=value;$('overview').textContent=overview?'跟随':'缩小';$('overview').setAttribute('aria-pressed',String(value))}
function interact(){
  if(paused()||path.length||$('action').disabled)return;
  const k=near();if(!k)return;
  clearInput();
  const lot=world.venues.get(k);
  if(lot&&!lot.site){
    const label=services[lot.use][0];
    room={service:[420,250,label,'查看'+label,furniture[4]],exit:[420,490,'出口','走出'+lot.name,store.exit[4]]};
    locNames.service=label;guideLines.service='走到'+label+'前查看。';
    locNames.exit='出口';guideLines.exit='回到'+lot.name+'门前。';
    roomArt=lobby(lot,label);locationId=k;x=420;y=490;destinations();setOverview(false);tell('走近'+label+'互动。')
  }
  else if(k==='shop'){locNames.exit='超市出口';guideLines.exit='回到银杏路。';locationId='shop';x=420;y=490;destinations();setOverview(false);tell('去货架选商品，或到服务台聊天。')}
  else if(k==='exit'){[x,y]=street[locationId];locationId='street';roomArt=null;destinations();setOverview(false);tell('回到银杏路。')}
  else if(residents[k])talkTo(k);
  else dialogAt(k);
  refresh()
}
$('overview').onclick=()=>setOverview(!overview);
$('action').onclick=interact;
$('guide').onclick=()=>{if(path.length){stop();tell('已停下，点「带路」继续。')}else if(near()===target()){
  interact()
}else plan(target())};
function steer(a,b){
  if(!a&&!b)return;
  if(a)dir=Math.sign(a);
  let nx=x+a,ny=y+b;
  if(walkable(nx,y))x=nx;
  if(walkable(x,ny))y=ny
}
function update(dt){
  if(paused())return;
  const a=stick[0]+Number(down.has('ArrowRight')||down.has('KeyD'))-Number(down.has('ArrowLeft')||down.has('KeyA')),
    b=stick[1]+Number(down.has('ArrowDown')||down.has('KeyS'))-Number(down.has('ArrowUp')||down.has('KeyW'));
  const before=near(),px=x,py=y,old=local();
  if(a||b){
    if(path.length)stop();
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
  const dist=Math.hypot(px-x,py-y);phase=dist?phase+dist*.15:0;
  if(old!==local())destinations();
  if(old!==local()||before!==k||canvas.dataset.location!==here()) {
    refresh();if(!path.length)tell(k?'到了。'+$('action').textContent+'。':'请走近入口，或点「带路」。')
  }
  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
}
let size,cam,lastTick,lastPaint='',crowd=[];
const clamp=(n,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,n));
function resize(){
  const {width:w,height:h}=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
  canvas.width=w*d;canvas.height=h*d;size={w,h,d};lastPaint=''
}
new ResizeObserver(resize).observe(canvas);
function draw(t){
  const {w,h,d}=size,scale=overview?(indoor()?Math.min(w/840,h/560):Math.max(w/1850,h/1420)):Math.min(2.15,Math.max(w/840,h/560,.93));
  const ox=clamp(w/2-x*scale,w-(indoor()?840:world.w)*scale,0);
  const oy=clamp(h/2-y*scale,h-(indoor()?560:world.h)*scale,0);
  cam={ox,oy,scale};ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#264f43';ctx.fillRect(0,0,w,h);
  ctx.translate(ox,oy);ctx.scale(scale,scale);
  const visible=[];
  crowd=indoor()&&!inStore()?indoorCrowd(world.venues.get(here()),t):[];
  if(indoor()){ctx.drawImage(inStore()?back[1]:roomArt,0,0,840,560);visible.push(pois())}
  else for(let j=row(-oy/scale);j<=row((h-oy)/scale)&&j<city.region.rows/2;j++)
    for(let i=column(-ox/scale);i<=column((w-ox)/scale)&&i<city.region.columns/2;i++){
      const tile=world.tiles.get(j*city.region.columns+i);
      let img=tile.key?cache.get(tile.key):back[0];
      if(!img){
        img=blockArt(tile);cache.set(tile.key,img);
        if(cache.size>12)cache.delete(cache.keys().next().value);
      }
      ctx.drawImage(img,tile.x,tile.y,width,560+tile.dy);visible.push(tile.stops);
      crowd.push(...outsideCrowd(tile,t));
    }
  ctx.save();ctx.beginPath();ctx.moveTo(x,y);for(const p of path.slice(0,450))ctx.lineTo(...p);
  ctx.lineWidth=4;ctx.lineCap='round';ctx.strokeStyle='#fff4bf';ctx.setLineDash([2,10]);ctx.stroke();ctx.restore();
  for(const group of visible)for(const [id,[u,v]] of Object.entries(group)){
    const focus=(nav||target())===id;
    ctx.fillStyle=focus?'#ffcf50':'#fff2c9';ctx.strokeStyle=focus?'#815815':'#486951';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(u,v,focus?20:13,focus?8:5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(focus&&near()!==id){
      ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke()
    }
  }
  if(inStore())for(let [u,v,p,color] of npc){
    figure(ctx,u,v,color,0,p===clerk);ctx.fillStyle='#164437';ctx.beginPath();ctx.roundRect(u-26,v-69,52,21,6);ctx.fill();
    ctx.fillStyle='#fff5d5';ctx.font='bold 14px "Noto Sans CJK SC",sans-serif';ctx.textAlign='center';ctx.fillText(p.name,u,v-54)
  }
  // Let the player pass without losing the NPC's click target.
  for(const p of crowd){
    const dx=p.x-x,dy=p.y-y,dist=Math.hypot(dx,dy);
    if(dist<30){
      const turn=dx<0?-1:1;
      p.x+=turn*(30-dist);
    }
  }
  crowd.sort((a,b)=>a.y-b.y);
  for(const p of crowd)figure(ctx,p.x,p.y,p.color,p.step,p.hat,p.dir,p);
  ctx.beginPath();ctx.ellipse(x,y,16,6,0,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
  figure(ctx,x,y,'#2468b6',Math.sin(phase)*2.6,false,dir);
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
function greet(p){
  stop();clearInput();
  $('title').textContent=p.name+' · '+p.job;
  $('body').textContent=p.greeting;
  $('visit').hidden=true;$('visit').removeAttribute('href');
  const ask=document.createElement('button');
  ask.textContent='附近有什么好去处？';
  ask.onclick=()=>{$('body').textContent=p.reply;ask.hidden=true};
  $('rides').replaceChildren(ask);
  modal.showModal()
}
canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),a=(e.clientX-rect.left-cam.ox)/cam.scale,b=(e.clientY-rect.top-cam.oy)/cam.scale;
  if(!inside(a,b,[0,0,indoor()?840:world.w-1,indoor()?560:world.h-1]))return;
  const person=crowd.findLast(p=>Math.abs(a-p.x)<14&&b>=p.y-44&&b<=p.y+2);
  if(person)return greet(person);
  const k=Object.keys(indoor()?pois():world.at(a,b).stops).find(k=>inside(a,b,pois()[k][4])||Math.hypot(a-pois()[k][0],b-pois()[k][1])<24);
  if(inStore()&&inside(a,b,[621,240,45,70])){if(near()==='desk'&&!path.length)interact();else plan('desk');return}
  if(k&&k===near()&&!path.length)interact();else plan(k,a,b)
};
addEventListener('keydown',e=>{
  if(e.target===document.activeElement&&e.target.tagName==='SELECT'&&e.code.startsWith('Arrow'))return;
  if(paused()||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact()}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();down.add(e.code)}
  if(e.code==='Escape')stop()
});
addEventListener('keyup',e=>down.delete(e.code));
addEventListener('blur',clearInput);document.addEventListener('visibilitychange',clearInput);
function frame(t){
  const active=!paused()&&(down.size||stickPointer!==null||path.length||phase);
  if(active)update(Math.min((t-last)/1000,.04));last=t;
  const paint=[x,y,phase,dir,locationId,nav,overview].join(':');
  if(active||paint!==lastPaint||(!inStore()&&!paused()&&Math.floor(t/50)!==lastTick)){draw(t);lastPaint=paint;lastTick=Math.floor(t/50)}
  requestAnimationFrame(frame)
}
rebuild();chooseRoute();
const growth=$('growth');
function report(){
  const {population,jobs}=city.metrics;
  $('stats').textContent='第 '+years+' 年 · 人口 '+population.toLocaleString()+' · 岗位 '+jobs.toLocaleString()+' · 已建 '+city.buildings.length+' 栋'+(years>=200?' · 本轮模拟结束':'');
  $('projects').replaceChildren();
  for(const p of city.projects.slice(-2)){
    const button=document.createElement('button');
    button.textContent=p.plotId.split('-').pop()+' 号地 · '+locNames[p.plotId]+' · 步行前往';
    button.onclick=()=>{growth.close();plan(p.plotId)};
    $('projects').append(button)
  }
  $('advance').disabled=years>=200;
}
$('grow').onclick=()=>{clearInput();stop();report();growth.showModal()};
$('advance').onclick=()=>{
  years++;rebuild();chooseRoute();
  if(!walkable(x,y)){
    const tile=world.at(x,y);
    const door=Object.values(tile.stops).find(p=>inside(x,y,p[4],8));
    [x,y]=door||tile.stops['stop'+tile.key];
  }
  try{localStorage.setItem('ginkgoYears',years)}catch{$('saveNote').textContent='此次进度仅在本页有效。'}
  destinations();refresh();report()
};
destinations();resize();refresh();tell('点地点步行，走近门口互动。');requestAnimationFrame(frame);


// Map movements never write to an account. Only this
// explicitly opened dialog can communicate with the server. No chat history,
// account IDs, credentials or movement coordinates are sent by this client.
function setupNpcDialog(){
  const open=$('npcOpen'),close=$('npcClose'),reply=$('npcReply'),status=$('npcStatus');
  const form=$('npcForm'),message=$('npcMessage'),send=$('npcSend'),count=$('npcCount');
  const login=$('npcLogin'),reload=$('npcReload'),endpoint='/api/world/npc';
  const choices=[...$('npcWho').querySelectorAll('button')];
  let controller,session=0,ready=false,busy=false,recipient=clerk;
  const pending=new Map();
  const text=()=>message.value.normalize('NFC').replace(/\s+/gu,' ').trim();
  const current=id=>id===session&&talk.open;
  function state(){
    const n=Array.from(text()).length;
    count.textContent=n+' / 240';
    for(const el of choices)el.disabled=busy;
    message.readOnly=busy;
    message.setAttribute('aria-invalid',String(n>240));
    count.style.color=n>240?'#a1371b':'';
    send.disabled=!ready||busy||!n||n>240;
    send.textContent=busy?'正在发送…':n>240?'请缩短至 240 字以内':'发送给'+recipient.name
  }
  function show(s){reply.textContent=s;reply.hidden=!s}
  function clear(){
    session++;controller?.abort();controller=null;
    ready=false;busy=false;status.textContent='';message.value='';show('');
    form.hidden=reload.hidden=login.hidden=true;state()
  }
  function fail(code,posting){
    const loginRequired=code===401;
    if(loginRequired){message.value='';if(posting)show('')}
    const unavailable=[401,403,404,405,503].includes(code);
    ready=posting&&!unavailable;
    login.hidden=!loginRequired;
    reload.hidden=ready;
    form.hidden=!ready;
    const problem={
      401:'请先登录，回来后点「重新连接」。',403:'当前账号无法发送消息。',
      404:'对话服务暂未开通，仍可继续逛街。',405:'对话服务暂未开通，仍可继续逛街。',
      409:'消息编号冲突，请修改内容后重新发送。',413:'这条消息太长了，请缩短后再试。',
      400:'消息格式不符合要求，请修改后再试。',422:'这条消息无法发送，请修改后再试。',
      429:'消息太频繁，请稍后再试。',503:'对话服务暂不可用，请稍后重新连接。'
    };
    status.textContent=problem[code]||(posting?'暂时无法确认是否送达。可用原文重试。':'暂时连不上对话服务，仍可继续逛街。')
  }
  async function call(id,payload){
    const ctrl=new AbortController();controller=ctrl;
    const timer=setTimeout(()=>ctrl.abort(),12000);
    try{
      const res=await fetch(payload?endpoint:endpoint+'?uid='+encodeURIComponent(recipient.uid),{
        signal:ctrl.signal,credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
        method:payload?'POST':'GET',
        headers:payload?{Accept:'application/json','Content-Type':'application/json'}:{Accept:'application/json'},
        body:payload?JSON.stringify(payload):undefined
      });
      if(!current(id))return;
      if(!res.ok){
        fail(res.status,!!payload);
        const wait=Number(res.headers.get('retry-after'));
        if(res.status===429&&Number.isSafeInteger(wait)&&wait>0&&wait<=86400){
          status.textContent=wait<60?'消息太频繁，请 '+wait+' 秒后再试。':'消息太频繁，请约 '+Math.ceil(wait/60)+' 分钟后再试。'
        }
        return
      }
      if(!res.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('response_type');
      const body=await res.json();
      if(!current(id))return;
      const line=payload?body.reply:body.greeting;
      if(body.ok!==true||body.npc?.uid!==recipient.uid||typeof line!=='string'||!line.trim()||line.length>2400)throw Error('invalid_reply');
      show(line);
      if(!payload&&body.authenticated===false){fail(401,false);return}
      if(!window.crypto?.subtle||!window.crypto.randomUUID){
        status.textContent='当前浏览器无法安全发送，请通过 HTTPS 打开本站。';return
      }
      if(payload){
        pending.delete(recipient.uid);message.value='';status.textContent=body.replayed?'已确认上次送达，未重复发送。':'已收到'+recipient.name+'的回复。'
      }else status.textContent=pending.has(recipient.uid)?'上次发送未确认，重发原文可核对。':'';
      ready=true;form.hidden=false;login.hidden=reload.hidden=true
    }catch{
      if(current(id))fail(0,!!payload)
    }finally{
      clearTimeout(timer);
      if(current(id)){busy=false;controller=null;state()}
    }
  }
  function connect(){
    const draft=message.value;
    clear();message.value=draft;
    status.textContent='正在联系'+recipient.name+'…';
    call(session,null)
  }
  function select(key){
    if(!Object.hasOwn(residents,key)||busy)return;
    recipient=residents[key];
    for(const el of choices)el.setAttribute('aria-pressed',String(el.dataset.actor===key));
    $('npcTitle').textContent=recipient.name;
    $('npcRole').textContent='喜乐超市 · '+recipient.role+' · NPC';
    document.querySelector('#npcTalk .portrait').dataset.person=key;
    message.placeholder=key==='desk'?'比如：今天店里忙吗？':key==='manager'?'比如：当店长是什么感觉？':'比如：你喜欢看什么书？';
    message.value='';connect()
  }
  for(const el of choices)el.onclick=()=>{
    if(recipient.key===el.dataset.actor||busy)return;
    if(!form.hidden&&text()){
      status.textContent='请先发送或清空草稿，再换一位街坊。';message.focus();return
    }
    select(el.dataset.actor)
  };
  talkTo=key=>{
    if(talk.open||modal.open)return;
    clearInput();talk.showModal();select(key)
  };
  open.onclick=()=>talkTo('desk');
  close.onclick=()=>{clear();talk.close()};
  talk.addEventListener('cancel',clear);
  talk.addEventListener('close',()=>{if(!talk.open)clear()});
  addEventListener('pagehide',()=>{if(talk.open)talk.close();clear()});
  reload.onclick=connect;
  message.addEventListener('input',state);
  form.onsubmit=async e=>{
    e.preventDefault();state();
    if(!talk.open||send.disabled)return;
    const id=session,value=text();busy=true;state();status.textContent='正在发送…';
    try{
      // Keep only an ephemeral digest and nonce after an ambiguous response;
      // retries reuse the original id for the same message, even after closing.
      const hash=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
      if(!current(id))return;
      const fingerprint=Array.from(new Uint8Array(hash)).join('.');
      if(pending.get(recipient.uid)?.fingerprint!==fingerprint)pending.set(recipient.uid,{fingerprint,id:window.crypto.randomUUID()});
      await call(id,{uid:recipient.uid,message:value,requestId:pending.get(recipient.uid).id})
    }catch{
      if(current(id)){busy=false;status.textContent='无法准备消息，未发送。';state()}
    }
  };
  open.disabled=false
}
if(talk)setupNpcDialog();

