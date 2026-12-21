import {boulevard} from './city2d-boulevard.js';
import {ownershipLabel} from './city2d-vehicle-owner.js';
import {catalog} from './city2d-catalog.js';
import {region,simulate} from './city2d-region.js';
import {expand} from './city2d-roam.js';
import {streetStops} from './city2d-geometry.js';
import {streetTop,national} from './city2d-grid.js';
import {installation} from './city2d-junction.js';
import {signalPhase,streetSurface,junctionLights} from './city2d-streets.js';
import {createAmbientMotion} from './city2d-ambient-motion.js';
import {replayRoadLevel,drawTraffic,createRoadClearance,roadVehicleFootprint,flows,junctionTraffic,ordinaryApproachGuard} from './city2d-traffic.js';
import {clearDriveHull,sweptDriveGround} from './city2d-drive-ground.js';
import {wards} from './city2d-atlas.js';
import {cityNames} from './city2d-cities.js';

// Private, deterministic street simulation. No character, wallet, shared
// clock, or network writes. Uses the same map, lights and traffic solver.
export function* streetReplay(city,slot=0){
 if(!national||!Number.isInteger(city)||!cityNames[city])throw Error('无效的城市');
 if(!Number.isInteger(slot)||slot<0||slot>=30)throw Error('无效的演练片区');
 const index=city*30+slot,sampleId=slot===0?city:index+63;
 const anchor=wards[index],i=anchor.i+1,j=anchor.j+2;
 const fps=25,seconds=300,start=1800000000000+sampleId*127,lag=sampleId%4*45;
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const footprint=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',route:v.route,level:replayRoadLevel(w,v)});
const resumeGround=(from,to,body)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=w.at(x,y);
 return !tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(w,[body.halfLength,body.halfWidth],x,y,a)
});
const sample=(i,j)=>w.at(i*840+420,streetTop(j)+280);

 const tile=sample(i,j),n=installation(tile),tiles=[];
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)tiles.push(sample(i+u,j+v));
 const rules=new Map(tiles.map(t=>[t,{node:installation(t),mode:'自动'}]).filter(([,r])=>r.node?.signal));
 const visible=c=>Math.abs(c.x-n.x)<780&&Math.abs(c.y-n.y)<690;
 const widths=new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 const q=junctionTraffic(),clear=createRoadClearance(),move=createAmbientMotion();
 let last=new Map(),stats={i,j,signal:n.signal,wide:!!tile.fourLane,fps,seconds,entry:0,red:0,busRed:0,insideSpawn:0,exit:0,lost:0,peak:0,stall:0,maxWait:0,maxInside:0};
 for(let frame=0;frame<=fps*seconds;frame++){
  const time=start+1000*frame/fps,lights=signalPhase(time-lag);
  for(const rule of rules.values())rule.lights=lights;
  const traffic=tiles.flatMap(t=>flows(t,time,undefined,widths));
  const desired=clear(q(traffic,rules,time,w,visible),[],time,footprint,null,w,[]);
  const cars=move(desired,time,{world:w,footprint,resumeGround,isVisible:visible,canAdvance:ordinaryApproachGuard(rules)});
  const next=new Map();let occupied=0;
  for(const c of cars){
   const a=c.axis,d=c.d,u=a?'y':'x',v=a?'x':'y',b=footprint(c),p=last.get(c.route);
   const dist=(c[u]-n[u])*d,side=Math.abs(c[v]-n[v]),ext=a?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
   const front=dist+ext,back=dist-ext,bar=n.bars[a],inside=side<n.widths[a]+8&&front>-bar&&back<bar;
   const since=p&&Math.abs(p.dist-dist)<.01?p.since:time;
   next.set(c.route,{front,back,dist,inside,since});
   if(side>n.widths[a]+8||Math.abs(dist)>500)continue;
   if(p&&p.front<=-bar&&front>-bar){stats.entry++;if(n.signal&&lights[a]!==2)stats[c.bus?'busRed':'red']++}
   if(p&&p.back<bar&&back>=bar)stats.exit++;
   if(inside&&!p&&frame)stats.insideSpawn++;
   stats.maxWait=Math.max(stats.maxWait,Math.floor((time-since)/1000));
   if(inside){
    if(time-since>5000)stats.stall++;
    occupied++;stats.maxInside=Math.max(stats.maxInside,(time-since)/1000)
   }
  }
  stats.peak=Math.max(stats.peak,occupied);
  for(const [key,p] of last)if(p.inside&&!next.has(key))stats.lost++;
  yield {tile,n,cars:cars.filter(c=>replayRoadLevel(w,c)!=='underpass'),lights,time,elapsed:frame/fps,occupied,stats};
  last=next;
 }
 return stats
}

export function openRoadView(city=0){
 const create=(tag,text='')=>{
  const el=document.createElement(tag);el.textContent=text;return el
 };
 const popup=create('dialog'),title=create('h2','路口车流演练'),pick=create('select');
 popup.style.cssText='box-sizing:border-box;width:min(560px,96vw);max-height:94dvh;overflow:auto;padding:14px;background:#112e34;color:#f4f6ea;border:1px solid #699b96;border-radius:18px;font:15px/1.5 system-ui';
 title.style.cssText='font-size:19px;margin:0';
 popup.setAttribute('aria-label',title.textContent);
 pick.setAttribute('aria-label','选择演练城市');
 for(const [id,name] of cityNames.entries()){
  const item=create('option',name);item.value=id;pick.append(item)
 }
 pick.value=cityNames[city]?city:0;
 const ward=create('select');
 ward.setAttribute('aria-label','选择演练片区');
 function resetWard(){
  ward.replaceChildren();
  for(let slot=0;slot<30;slot++){
   const area=wards[Number(pick.value)*30+slot];
   const option=create('option',String(slot+1).padStart(2,'0')+' · '+area.name);
   option.value=slot;ward.append(option)
  }
 }
 resetWard();
 const head=create('div'),row=create('div'),canvas=create('canvas'),base=create('canvas');
 head.style.cssText=row.style.cssText='display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap';
 canvas.width=base.width=840;canvas.height=base.height=680;
 canvas.style.cssText='display:block;position:static;width:100%;height:auto;border-radius:12px;margin:6px 0 10px;pointer-events:none';
 canvas.setAttribute('aria-label','城市道路俯视图');
 const ctx=canvas.getContext('2d'),bg=base.getContext('2d');
 const status=create('div'),summary=create('div'),counts=create('div');
 status.style.cssText='color:#abe0ce;font-size:14px;margin-top:7px';
 summary.style.cssText='margin-bottom:10px;font-variant-numeric:tabular-nums';
 const pause=create('button','暂停'),again=create('button','重新演练'),pace=create('button','1×'),close=create('button','返回');
 const inspect=create('button','查看车主'),details=create('div');
 const fast=create('button','快速统计'),progress=create('progress'),report=create('div');
 progress.max=300;progress.style.cssText='width:100%;height:6px;accent-color:#77dfb5;display:block;margin:6px 0';
 progress.setAttribute('aria-label','演练进度');
 report.setAttribute('role','status');
 report.style.cssText='color:#b6efda;font-size:14px;margin-top:6px';
 details.style.cssText='margin:8px 0;font-size:13px;color:#dcebe1;line-height:1.65';
 details.hidden=true;
 for(const b of [pause,again,pace,close,pick,ward,inspect,fast]){
  b.style.cssText='position:static;width:auto;min-height:40px;padding:7px 12px;background:#dbefe4;color:#153a36;border:0;border-radius:10px;font:600 14px system-ui;cursor:pointer';
  if(b!==pick&&b!==ward)b.type='button'
 }
 close.style.background='#f6d48a';
 const caption=create('p','每个片区选取一处路口，演练 5 分钟。只模拟街道车流，不含玩家、行人和公交优先调度。快速统计会减少画面刷新，仍逐帧计算。');
 caption.style.cssText='font-size:13px;color:#acc8c6;margin:10px 0 0';
 ward.style.maxWidth='100%';head.append(title,pick,ward);row.append(pause,pace,fast,again,inspect,close);
 popup.append(head,status,progress,canvas,counts,summary,row,report,details,caption);
 let raf,timer,run,scene,speed=1,paused=false,then=0,debt=0,quick=false,lastPaint=0;
 function cancel(){
  cancelAnimationFrame(raf);clearTimeout(timer);
  raf=timer=undefined
 }
 function schedule(){
  if(!popup.open||paused||document.hidden||scene.elapsed>=300)return;
  if(quick)timer=setTimeout(batch,0);
  else raf=requestAnimationFrame(tick)
 }
 function mode(value){
  quick=value;
  fast.textContent=quick?'恢复播放':'快速统计';
  pace.disabled=quick||scene.elapsed>=300;
  then=debt=0
 }
 function paint(){
  const {tile,n,cars,lights,time,elapsed,stats:s}=scene;
  ctx.drawImage(base,0,0);
  ctx.save();ctx.translate(420-n.x,340-n.y);
  drawTraffic(ctx,cars.filter(c=>Math.abs(c.x-n.x)<610&&Math.abs(c.y-n.y)<530),time);
  junctionLights(ctx,tile,time,lights);ctx.restore();
  const stamp=Math.floor(elapsed/60)+'′ '+String(Math.floor(elapsed%60)).padStart(2,'0')+'″';
  progress.value=elapsed;
  if(elapsed===300){
   pause.disabled=pace.disabled=fast.disabled=true;
   fast.textContent='快速统计';
   report.textContent='5 分钟统计 · 路口内最多 '+s.peak+' 辆 · 结束时 '+scene.occupied+' 辆'+
    (s.insideSpawn||s.lost?' · 路口内新增 '+s.insideSpawn+' 辆、消失 '+s.lost+' 辆':'')
  }
  status.textContent=[tile.place?.street||cityNames[+pick.value],s.i+' · '+s.j,stamp,elapsed===300?'完成':paused?'暂停':quick?'快速统计中':tile.network?.tunnel?'立体交叉':n.signal?'信号灯路口':'无灯路口'].join('　');
  counts.textContent='进入 '+s.entry+'　驶离 '+s.exit+'　'+(n.signal?'红黄灯越线 '+(s.red+s.busRed):'路口内 '+scene.occupied);
  summary.textContent='最长等候 '+s.maxWait+' 秒　路口内最长停滞 '+s.maxInside.toFixed(1)+' 秒';
 }
 function showOwners(){
  const {cars,n}=scene;
  const visible=cars.filter(v=>Math.abs(v.x-n.x)<420&&Math.abs(v.y-n.y)<340)
   .sort((a,b)=>a.y-b.y||a.x-b.x);
  details.replaceChildren(create('strong',visible.length?'当前画面 · 从上到下':'当前画面暂无车辆'));
  for(const v of visible){
   const label=ownershipLabel(v)||'归属待核实';
   const model=v.bus?'公交车':catalog[v.shape]?.name||'街道车辆';
   details.append(create('div',model+'　'+label))
  }
 }
 function hideOwners(){
  details.hidden=true;inspect.textContent='查看车主';inspect.setAttribute('aria-expanded','false')
 }
 inspect.onclick=()=>{
  if(!details.hidden){hideOwners();return}
  if(!paused&&scene.elapsed<300)pause.click();
  showOwners();details.hidden=false;inspect.textContent='收起车主';inspect.setAttribute('aria-expanded','true')
 };
 // Bound CPU work per turn and let input, close and visibility changes
 // interrupt a long run. Advance the exact same generator, never skip ticks.
 function batch(){
  if(!popup.open||paused||document.hidden||!quick)return;
  const deadline=performance.now()+12;
  for(let i=0;i<40&&scene.elapsed<300;i++){
   scene=run.next().value;
   if(performance.now()>=deadline)break
  }
  const now=performance.now();
  if(now-lastPaint>=240||scene.elapsed===300){paint();lastPaint=now}
  schedule()
 }
 function tick(now){
  if(!popup.open||paused||document.hidden||quick)return;
  if(then)debt+=Math.min(160,now-then)*speed;
  then=now;
  let update=false;
  while(debt>=40&&scene.elapsed<300){debt-=40;scene=run.next().value;update=true}
  if(update)paint();
  schedule()
 }
 function start(){
  cancel();
  hideOwners();run?.return();run=streetReplay(+pick.value,+ward.value);scene=run.next().value;
  const {n,tile}=scene;
  bg.fillStyle='#839879';bg.fillRect(0,0,840,680);
  bg.save();bg.translate(tile.x-n.x+420,tile.y-n.y+340);if(tile.avenue)boulevard(bg,tile,true);else streetSurface(bg,tile);bg.restore();
  paused=false;mode(false);pause.textContent='暂停';pause.disabled=fast.disabled=false;
  report.textContent='';
  paint();schedule()
 }
 pause.onclick=()=>{
  hideOwners();paused=!paused;pause.textContent=paused?'继续':'暂停';then=0;
  cancel();if(paused)mode(false);paint();schedule()
 };
 fast.onclick=()=>{
  cancel();hideOwners();paused=false;pause.textContent='暂停';
  mode(!quick);lastPaint=performance.now();paint();schedule()
 };
 const visibility=()=>{cancel();then=0;schedule()};
 pace.onclick=()=>{speed=speed===1?2:speed===2?4:1;pace.textContent=speed+'×'};
 pick.onchange=()=>{resetWard();start()};again.onclick=ward.onchange=start;close.onclick=()=>popup.close();
 popup.onclose=()=>{
  cancel();document.removeEventListener('visibilitychange',visibility);
  run?.return();popup.remove()
 };
 document.body.append(popup);popup.showModal();
 document.addEventListener('visibilitychange',visibility);
 try{start()}catch(err){popup.close();throw err}
}
