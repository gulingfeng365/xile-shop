// A read-only diagram of the resident service. The only command it can
// send is the same stop selection the platform already offers. A shunting
// preview never occupies a real train, changes the clock or moves its rider.
import {compileMetroLine,nextMetroDeparture} from './city2d-rebuild-metro.js';
import {railYardGeometry,yardBody,yardMove} from './city2d-rebuild-yard.js';
import {metre} from './city2d-grid.js';

const tag=(type,cls,text)=>{
  const el=document.createElement(type);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
};
const btn=(label,action,cls='')=>{
  const el=tag('button',cls,label);
  el.type='button';el.addEventListener('click',action);
  return el;
};
const km=value=>value<1000?Math.round(value)+' 米':(value/1000).toFixed(1)+' 公里';
const clock=ms=>Math.floor(ms/60000)+'分'+Math.floor(ms/1000%60)+'秒';
const num=n=>String(n).padStart(2,'0');
function entrances(s){
  const gates=[s,...s.exits];
  if(gates.length===1)return '1 个出入口';
  const [x,y]=[0,1].map(k=>gates.reduce((n,g)=>n+g.point[k],0)/gates.length);
  const directions=['东','东南','南','西南','西','西北','北','东北'];
  return gates.map((g,i)=>{
    const angle=Math.atan2(g.point[1]-y,g.point[0]-x);
    return (i+1)+'号口'+directions[(Math.round(4*angle/Math.PI)+8)%8];
  }).join(' / ');
}
function metrics(values){
  const row=tag('div','xlRailNumbers');
  for(const [label,value] of values){
    const item=tag('div');
    item.append(tag('b','',value),tag('small','',label));row.append(item);
  }
  return row;
}
function stopList(panel,line,pose,available,choose){
  const current=line.stations.find(s=>s.id===pose.stationId);
  panel.append(metrics([['单程里程',km(line.lengthM)],['全线车站',line.stations.length+' 站'],
    ['可换乘',line.stations.filter(s=>s.transfers?.length).length+' 站'],['发车间隔',clock(line.headwayMs)]]));
  const list=tag('ol','xlRailStops');
  for(const [i,station] of line.stations.entries()){
    const item=tag('li');
    const here=station===current,selected=station.id===pose.toId;
    if(here)item.dataset.here='1';
    if(selected)item.dataset.selected='1';
    const detail=tag('div'),text=tag('div','xlRailStopName');
    text.append(tag('b','',station.name));
    if(here||selected)text.append(tag('span','xlRailBadge',here?(pose.reference?'起点':'本站'):'已选'));
    detail.append(text);
    const desc=[km(station.atM),entrances(station)];
    if(!here){
      const train=nextMetroDeparture(line,current.id,station.id,0);
      desc.push('车程 '+clock(train.rideMs));
    }
    const info=tag('small','xlRailDetails');
    for(const text of desc)info.append(tag('span','',text));
    detail.append(info);
    for(const q of station.transfers??[]){
      detail.append(tag('div','xlRailLink','换乘　'+q.lineName+(q.stationName===station.name?'':'　'+q.stationName)));
    }
    item.append(tag('span','xlRailRound',num(i+1)),detail);
    const id='choose:'+station.id;
    if(!here&&!selected&&available.has(id))item.append(btn('选站',()=>choose(id),'xlRailSet'));
    list.append(item);
  }
  panel.append(list);
}

// Orthographic view in the existing horizontal game frame, rotated only
// to keep the longest siding readable. All tracks, pit outlines and the
// centre, tangent and size of the moving body are physical map geometry.
function drawYard(canvas,geometry,bay,metres,work=false,back=false){
  const span=canvas.getBoundingClientRect(),w=span.width,h=span.height;
  if(!w||!h)return;
  const ratio=Math.min(3,window.devicePixelRatio||1);
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const c=canvas.getContext('2d');
  c.setTransform(ratio,0,0,ratio,0,0);
  c.fillStyle='#0a3332';c.fillRect(0,0,w,h);
  c.strokeStyle='#24504a';c.lineWidth=.5;
  c.beginPath();
  for(let x=16;x<w;x+=20){c.moveTo(x,0);c.lineTo(x,h)}
  for(let y=16;y<h;y+=20){c.moveTo(0,y);c.lineTo(w,y)}
  c.stroke();
  const {tracks,bays,staff,polygon,origin,rear:end}=geometry.feeds.find(f=>f.lineId===bay.lineId);
  const line=tracks.find(t=>t.id===bay.trackId);
  const theta=Math.atan2(end[1]-origin[1],end[0]-origin[0]);
  const u=Math.cos(theta),v=Math.sin(theta);
  const rotate=([x,y])=>[(x-origin[0])*u+(y-origin[1])*v,(y-origin[1])*u-(x-origin[0])*v];
  const points=[...polygon,...staff.walk,...tracks.flatMap(t=>t.points),...bays.flatMap(b=>b.polygon)].map(rotate);
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const a=Math.min(...xs),b=Math.max(...xs),f=Math.min(...ys),g=Math.max(...ys);
  const scale=Math.min((w-44)/(b-a+12*metre),(h-92)/(g-f+7*metre));
  const xy=p=>{
    const [x,y]=rotate(p);
    return [w/2+(x-(a+b)/2)*scale,h/2+(y-(f+g)/2)*scale];
  };
  function path(points,color,width,fill){
    c.beginPath();points.forEach((p,i)=>i?c.lineTo(...xy(p)):c.moveTo(...xy(p)));
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  c.lineJoin='round';c.lineCap='round';
  path(polygon,'#518d81',1,'#164640');
  for(const track of tracks)path(track.points,'#062524',Math.max(6,scale*96));
  for(const track of tracks)path(track.points,'#8eb5a6',2);
  path(line.points,'#8eefd2',2.7);
  for(const b of bays){
    const inspect=b.kind==='inspection';
    const color=inspect?'#ffc16b':'#97c5b6';
    const empty=bay.clearFirst.includes(b.id);
    path(b.polygon,b===bay?'#fffde3':empty?'#90edc7':color,b===bay?2:1,b===bay?'#f4c56d5c':
      inspect?'#89522f88':empty?'#216a5e':'#51757466');
    if(b.pit)path(b.pit,'#ffd494',Math.max(1,b.pitWidthM*metre*scale));
  }
  if(work){
    c.save();c.setLineDash([3,2]);
    const lane=tracks.indexOf(line),aisle=staff.aisles[lane];
    path([...staff.walk,aisle[0],bay.staffPoint],'#ffe291',2);
    c.restore();
    for(const p of [staff.platform,bay.staffPoint]){
      c.beginPath();c.arc(...xy(p),3.5,0,2*Math.PI);c.fillStyle='#ffe291';c.fill();
    }
  }
  const pose=yardMove(geometry,bay.id,metres);
  const [cx,cy]=xy(pose.carCenter);
  const length=yardBody.length*scale,width=yardBody.width*scale;
  c.save();c.translate(cx,cy);c.rotate(pose.angle-theta);
  c.fillStyle='#fff7da';c.strokeStyle='#17312a';c.lineWidth=1;
  c.beginPath();c.roundRect(-length/2,-width/2,length,width,Math.min(2,width/2));c.fill();c.stroke();
  c.fillStyle='#0e5d5b';
  for(const sign of [-1,1])c.fillRect(sign*length*.37-length*.035,-width*.38,length*.07,width*.76);
  c.restore();
  c.font='600 12px system-ui,sans-serif';c.fillStyle='#b9e1d2';c.textAlign='left';
  c.fillText('地下 '+bay.depthM+' 米 · '+tracks.length+' 股道',14,22);
  c.textAlign='right';c.fillStyle='#ffcf84';
  c.fillText('第 '+(tracks.indexOf(line)+1)+' 股道 · '+(bay.kind==='inspection'?'检修位':'停车位'),w-14,22);
  const [ox,oy]=xy(origin);c.fillStyle='#fff';c.textAlign='left';
  c.fillText('正线',Math.max(8,Math.min(ox-8,w-45)),Math.min(h-36,oy+24));
  const remaining=back?metres:bay.distanceM-metres;
  c.fillStyle='#bee6d9';c.fillText((back?'出段':'入段')+' · 余 '+remaining.toFixed(1)+' 米',14,h-12);
  const mark=metre*scale*10>90?5:metre*scale*10<23?20:10,tick=metre*scale*mark;
  c.textAlign='right';c.fillText(mark+' 米',w-16,h-16);
  c.strokeStyle='#d7f0d8';c.beginPath();c.moveTo(w-tick-16,h-10);c.lineTo(w-16,h-10);c.stroke();
}
function yardPanel(panel,area,line,site){
  const geometry=railYardGeometry(site,area.lines);
  const options=geometry.bays.filter(b=>b.lineId===line.id);
  let bay=options[0],distance=0,raf=0,last=0,work=false,back=false;
  const canvas=tag('canvas','xlRailCanvas');
  canvas.setAttribute('aria-label','按实际轨道和库位绘制的调车演示');
  const select=tag('select');select.setAttribute('aria-label','选择停车或检修位置');
  let n=0;
  for(const b of options){
    const title=b.kind==='storage'?'停车位 '+num(Number(b.vehicleId.split('/').at(-1))):'检修位 '+num(++n);
    select.add(new Option(title+' · '+km(b.distanceM),b.id));
  }
  const slider=tag('input');
  slider.type='range';slider.min='0';slider.step='.1';slider.setAttribute('aria-label','调车里程');
  const draw=()=>drawYard(canvas,geometry,bay,distance,work,back);
  function stop(){
    cancelAnimationFrame(raf);raf=0;last=0;
    play.textContent=distance>=bay.distanceM?'出段演示':distance===0?'入段演示':back?'继续出段':'继续入段';
  }
  function move(now){
    if(!canvas.isConnected)return stop();
    const elapsed=last?Math.min(100,now-last)/1000:0;
    last=now;
    // Accelerate and brake on the actual approach. The preview clock
    // runs at 4x real time and cannot change service or player clocks.
    const v=Math.min(4.2,Math.sqrt(1.4*Math.max(.08,Math.min(distance,bay.distanceM-distance))));
    distance=Math.max(0,Math.min(bay.distanceM,distance+(back?-1:1)*elapsed*v*4));
    slider.value=String(distance);draw();
    if(back?distance===0:distance===bay.distanceM)stop();else raf=requestAnimationFrame(move);
  }
  const play=btn('调车演示',()=>{
    if(raf)return stop();
    if(distance===0||distance===bay.distanceM)back=distance!==0;
    play.textContent='暂停演示';raf=requestAnimationFrame(move);
  },'xlRailPlay');
  const info=tag('small','xlRailNote');
  function pick(){
    bay=options.find(q=>q.id===select.value);
    distance=0;back=false;stop();slider.max=String(bay.distanceM);slider.value='0';
    info.textContent='演示按 4 倍速度播放。'+(bay.clearFirst.length?'入库前需先腾空前方 '+bay.clearFirst.length+' 个车位。':'');
    draw();
  }
  select.onchange=pick;
  slider.oninput=()=>{
    const value=Number(slider.value);
    distance=value>=bay.distanceM-.1?bay.distanceM:Math.max(0,value);
    if(distance===0||distance===bay.distanceM)back=distance!==0;
    stop();draw();
  };
  const tools=tag('div','xlRailTools');tools.append(select,play);
  const walk=btn('工务通道',()=>{
    work=!work;walk.setAttribute('aria-pressed',String(work));draw();
  },'xlRailWalk');
  walk.setAttribute('aria-pressed','false');
  const title=tag('div','xlRailYardName');
  title.append(tag('b','',geometry.name),walk);
  const feed=site.feeds.find(f=>f[0]===line.id),stopName=line.stations[feed[1]].name;
  panel.append(metrics([['全场停车位',geometry.capacity+' 个'],['检修位',geometry.inspection+' 个'],
    ['本线接入',stopName],['地下用地',Math.round(geometry.areaM2).toLocaleString('zh-CN')+' ㎡']]),
    title,canvas,tools,slider,info);
  const resize=new ResizeObserver(draw);resize.observe(canvas);pick();
  return ()=>{stop();resize.disconnect()};
}
export function openLinePanel(viewport,area,pose,actions,onChoose){
  const raw=area.lines.find(l=>l.id===pose.lineId);
  if(!raw||document.getElementById('xlRailPanel'))return;
  const line=compileMetroLine(raw),site=area.yards?.find(q=>q.feeds.some(f=>f[0]===line.id));
  const modal=tag('dialog');modal.id='xlRailPanel';
  modal.setAttribute('aria-labelledby','xlRailTitle');
  const top=tag('div','xlRailHead'),name=tag('h2','',line.name);
  name.id='xlRailTitle';
  const close=btn('关闭',()=>modal.close(),'xlRailClose');
  top.append(name,close);
  const panel=tag('div','xlRailBody'),tabs=tag('div','xlRailTabs');
  let dispose=null;
  const all=btn('沿线车站',()=>show(false)),yards=btn('车辆段与停车库',()=>show(true));
  function show(yard){
    dispose?.();dispose=null;
    panel.replaceChildren();panel.scrollTop=0;
    all.setAttribute('aria-pressed',String(!yard));yards.setAttribute('aria-pressed',String(yard));
    if(yard)dispose=yardPanel(panel,area,line,site);
    else stopList(panel,line,pose,new Set(actions.filter(a=>!a.disabled).map(q=>q.id)),id=>{modal.close();onChoose(id)});
  }
  tabs.append(all);if(site)tabs.append(yards);
  modal.append(top,tabs,panel);
  modal.addEventListener('close',()=>{dispose?.();modal.remove()},{once:true});
  modal.addEventListener('keydown',e=>e.stopPropagation());
  viewport.append(modal);modal.showModal();show(false);
}
