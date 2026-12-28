import {boulevard,trackScene} from './city2d-boulevard.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {ownershipLabel} from './city2d-vehicle-owner.js?v=w63-r312';
import {fleet} from './city2d-fleet.js?v=w63owner2-r149-pr71';
import {region,simulate} from './city2d-region.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {expand} from './city2d-roam.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {streetStops} from './city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {streetTop,national} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {installation} from './city2d-junction.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {signalPhase,streetSurface,junctionLights,pedestrianRoadPlace,streetZebraOffset,streetLightPoints,drawStreetLight} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {createAmbientMotion} from './city2d-ambient-motion.js?v=w63-r319-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {stationaryRoadOverlap,roadVehicleContact,replayRoadLevel,drawTraffic,createRoadClearance,roadVehicleFootprint,flows,junctionTraffic,ordinaryApproachGuard} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r838-transport-ready8-v1';
import {clearDriveHull,sweptDriveGround} from './city2d-drive-ground.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {wards} from './city2d-atlas.js?v=w63owner2-r149-pr71';
import {cityNames} from './city2d-cities.js?v=w63owner2-r149-pr71';

// One walker, one surveyed crossing. Launch on a parallel green and
// finish a crossing already started, even after the light changes.
export function replayCrossing(tile,n){
 if(!n?.signal||tile.avenue||tile.busCourt||tile.network?.spine||tile.place?.promenade)return null;
 const x=n.x+(tile.fourLane?166:streetZebraOffset);
 if(pedestrianRoadPlace(tile,x,n.y)!=='zebra')return null;
 let half=0;
 while(half<=160&&pedestrianRoadPlace(tile,x,n.y+half))half++;
 if(half>160)return null;
 const low=n.y-half-16,high=n.y+half+16;
 if(pedestrianRoadPlace(tile,x,low)||pedestrianRoadPlace(tile,x,high))return null;
 return {x,low,high}
}
function crossingTrial(lane,stats,n){
 let y=lane.low,d=1,ready=2,walking=false,bodies=[],touching=new Set();
 const {x}=lane;
 const foot=y=>({x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,id:'trial',kind:'pedestrian',level:'surface'});
 // Use the explicit hull here. A tab opened before the pedestrian
 // update can still have the old, smaller walking probe in memory
 // when it first imports this dialog. Both engines support hull sweeps.
 const blocked=v=>roadVehicleContact(bodies,foot(y),foot(v));
 // Let vehicles which entered legally on the preceding phase clear
 // the box. Test the full length of long vehicles, not just the nose.
 const occupied=b=>Math.abs(b.c)>.6&&
  Math.abs(b.x-n.x)<n.bars[0]+Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth&&
  Math.abs(b.y-n.y)<n.widths[0]+b.halfWidth;
 return {
  step(elapsed,dt,lights){
   const end=d>0?lane.high:lane.low;
   if(!walking&&elapsed>=ready&&lights[1]===2&&!bodies.some(occupied)&&!blocked(end))walking=true;
   if(walking){
    const next=y+d*Math.min(Math.abs(y-end),36*dt);
    if(!blocked(next))y=next;
    if(y===end){stats.crossed++;d=-d;walking=false;ready=elapsed+6}
   }
   return {...foot(y),walking}
  },
  record(person,cars,footprint){
   const surface=cars.map(footprint).filter(b=>b.level!=='underpass');
   bodies=surface;
   const contacts=new Set();
   for(const b of surface)if(stationaryRoadOverlap(b,person)){
    contacts.add(b.route);
    if(!touching.has(b.route))stats.contacts++
   }
   touching=contacts
  }
 }
}

// Private, deterministic street simulation. No character, wallet, shared
// clock, or network writes. Uses the same map, lights and traffic solver.
export function* streetReplay(city,slot=0,mixed=false){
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
 const lane=mixed&&replayCrossing(tile,n);
 const trial=lane?crossingTrial(lane,Object.assign(stats,{crossed:0,contacts:0}),n):null;
 for(let frame=0;frame<=fps*seconds;frame++){
  const time=start+1000*frame/fps,lights=signalPhase(time-lag);
  for(const rule of rules.values())rule.lights=lights;
  const traffic=tiles.flatMap(t=>flows(t,time,undefined,widths));
  const person=trial?.step(frame/fps,1/fps,lights);
  // Match the controlled character. Feet remain solid on the pavement.
  if(person)person.roadPlace=pedestrianRoadPlace(tile,person.x,person.y);
  const solid=person?[person]:[];
  const desired=clear(q(traffic,rules,time,w,visible),solid,time,footprint,null,w,[]);
  const cars=move(desired,time,{world:w,solid,footprint,resumeGround,isVisible:visible,canAdvance:ordinaryApproachGuard(rules)});
  trial?.record(person,cars,footprint);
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
  yield {tile,tiles,n,person,cars:cars.filter(c=>replayRoadLevel(w,c)!=='underpass'),lights,time,elapsed:frame/fps,occupied,stats};
  last=next;
 }
 return stats
}

// A junction can be off-centre in its block. The visible ends of the roads
// and spill from nearby lamps belong to the same nine tiles as the cars.
function replayBackground(c,{tiles,n},night){
 c.save();c.translate(420-n.x,340-n.y);
 c.fillStyle='#839879';c.fillRect(n.x-420,n.y-340,840,680);
 const posts=[];
 for(const tile of tiles){
  const {x,y}=tile,h=560+tile.dy;
  if(x<n.x+420&&x+840>n.x-420&&y<n.y+340&&y+h>n.y-340){
   c.save();c.translate(x,y);
   c.beginPath();c.rect(0,0,840,h);c.clip();
   if(tile.avenue)boulevard(c,tile,true);else streetSurface(c,tile);
   c.restore()
  }
  for(const p of tile.streetLights??[]){
   const u=x+p.x,v=y+p.y;
   if(Math.abs(u-n.x)>420+p.reach||Math.abs(v-n.y)>340+p.reach)continue;
   posts.push({fixture:p,x:u,y:v})
  }
 }
 if(night){
  c.fillStyle='#152354a6';c.fillRect(n.x-420,n.y-340,840,680);
  c.globalCompositeOperation='screen';
  const glow=([x,y],r,tint)=>{
   const g=c.createRadialGradient(x,y,4,x,y,r);
   g.addColorStop(0,tint);g.addColorStop(1,'#ffd36b00');
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  };
  for(const {fixture:p,x,y} of posts){
   const {ground,bulb}=streetLightPoints(p,x,y);
   glow(ground,p.reach,'#ffdb7594');glow(bulb,33,'#ffdb75cc')
  }
 }
 c.restore();
 return posts
}

export function openRoadView(city=0){
 const create=(tag,text='')=>{
  const el=document.createElement(tag);el.textContent=text;return el
 };
 const popup=create('dialog'),title=create('h2','路口车流演练'),pick=create('select');
 popup.style.cssText='box-sizing:border-box;max-width:96vw;max-height:94dvh;overflow:auto;overscroll-behavior:contain;padding:clamp(10px,2.5vw,14px);background:#112e34;color:#f4f6ea;border:1px solid #699b96;border-radius:18px;font:15px/1.5 system-ui';
 title.style.cssText='font-size:clamp(17px,5vw,19px);margin:0;flex:1';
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
 const top=create('div'),head=create('div'),places=create('div'),bottom=create('div');
 const row=create('div'),playback=create('div'),options=create('div'),canvas=create('canvas'),base=create('canvas');
 head.style.cssText=row.style.cssText='display:flex;align-items:center;gap:6px;flex-wrap:wrap';
 places.style.cssText='display:grid;grid-template-columns:2fr 3fr;gap:6px;margin:8px 0 0';
 playback.style.cssText=options.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);flex:1 1 250px;gap:6px';
 canvas.width=base.width=840;canvas.height=base.height=680;
 canvas.style.cssText='display:block;inset:auto;width:100%;height:auto;border-radius:12px;pointer-events:none;align-self:start;justify-self:center';
 const ctx=canvas.getContext('2d'),bg=base.getContext('2d');
 const status=create('div'),summary=create('div'),counts=create('div');
 status.style.cssText='color:#abe0ce;font-size:14px;margin-top:7px';
 summary.style.cssText='margin-bottom:10px;font-variant-numeric:tabular-nums';
 const pause=create('button','暂停'),again=create('button','重新演练'),pace=create('button','1×'),close=create('button','返回');
 const lighting=create('div'),day=create('button','白天'),dusk=create('button','夜间');
 lighting.setAttribute('role','group');lighting.setAttribute('aria-label','演练光照');
 lighting.style.cssText='display:flex;gap:2px;padding:2px;background:#081e25;border-radius:12px';
 lighting.append(day,dusk);
 const switchMode=create('button','加入行人'),walkingInfo=create('div');
 walkingInfo.style.cssText='color:#ffe4a4;font-size:14px;margin:0 0 8px';
 let mixed=false;
 const inspect=create('button','查看车主'),details=create('div');
 const fast=create('button','快速统计'),progress=create('progress'),report=create('div');
 progress.max=300;progress.style.cssText='width:100%;height:6px;accent-color:#77dfb5;display:block;margin:6px 0';
 progress.setAttribute('aria-label','演练进度');
 report.setAttribute('role','status');
 report.style.cssText='color:#b6efda;font-size:14px;margin-top:6px';
 details.style.cssText='margin:8px 0;font-size:13px;color:#dcebe1;line-height:1.65';
 details.hidden=true;
 for(const b of [pause,again,pace,close,pick,ward,inspect,fast,switchMode,day,dusk]){
  b.style.cssText='position:static;width:auto;min-width:0;min-height:44px;margin:0;padding:6px 8px;background:#dbefe4;color:#153a36;border:0;border-radius:10px;font:600 14px system-ui;cursor:pointer';
  if(b!==pick&&b!==ward)b.type='button'
 }
 close.style.background='#29545a';close.style.color='#f4f6ea';
 day.style.minWidth=dusk.style.minWidth=close.style.minWidth='46px';
 pause.style.background='#79ffe0';
 const caption=create('p','每次演练 5 分钟。切换光照只改变画面，加入或移除行人会重新计时。快速统计仍逐帧计算。演练不含玩家和公交优先调度。');
 caption.style.cssText='font-size:13px;color:#acc8c6;margin:10px 0 0';
 head.append(title,lighting,close);places.append(pick,ward);
 playback.append(pause,pace,fast);options.append(again,switchMode,inspect);row.append(playback,options);
 top.append(head,places,status,progress);
 bottom.append(counts,summary,walkingInfo,row,report,details,caption);
 popup.append(top,canvas,bottom);
 const landscape=globalThis.matchMedia?.('(orientation:landscape) and (min-width:640px) and (max-height:600px)');
 function layout(){
  const wide=landscape?.matches;
  popup.style.width=wide?'min(980px,96vw)':'min(560px,96vw)';
  popup.style.display=wide?'grid':'block';
  popup.style.gridTemplateColumns='minmax(0,1fr) minmax(284px,44%)';
  popup.style.columnGap='12px';
  canvas.style.gridArea='1 / 1 / span 2';
  canvas.style.maxWidth=wide?'calc((94dvh - 30px) * 840 / 680)':'100%';
  canvas.style.position=wide?'sticky':'static';
  canvas.style.top='0';
  canvas.style.margin=wide?'0':'6px 0 10px'
 }
 layout();
 let raf,timer,run,scene,speed=1,paused=false,then=0,debt=0,quick=false,lastPaint=0;
 let night=false,posts,shown;
 function prepareLighting(){
  day.setAttribute('aria-pressed',String(!night));dusk.setAttribute('aria-pressed',String(night));
  day.style.background=night?'transparent':'#f6d48a';day.style.color=night?'#c6dad8':'#153a36';
  dusk.style.background=night?'#b5dbfb':'transparent';dusk.style.color=night?'#153a36':'#c6dad8';
  canvas.setAttribute('aria-label','城市道路俯视图 · '+(night?'夜间':'白天'));
  posts=replayBackground(bg,scene,night)
 }
 function setNight(value){
  if(night===value)return;
  // Fast statistics may be several ticks ahead of the displayed frame.
  // Repaint only that frame. Never publish partial counters or run a tick.
  night=value;prepareLighting();drawScene(shown)
 }
 day.onclick=()=>setNight(false);
 dusk.onclick=()=>setNight(true);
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
 function drawScene({tile,n,cars,lights,time,person:p}){
  ctx.drawImage(base,0,0);
  ctx.save();ctx.translate(420-n.x,340-n.y);
  // Keep a coach whose nose is outside the frame while its cones still
  // reach the road. Only the render list is sorted, never the solver's cars.
  const pad=night?300:190;
  const actors=cars.filter(c=>Math.abs(c.x-n.x)<420+pad&&Math.abs(c.y-n.y)<340+pad);
  for(const v of actors.concat(posts).sort((a,b)=>a.y-b.y)){
   if(v.fixture)drawStreetLight(ctx,v.fixture,v.x,v.y,night);
   else drawTraffic(ctx,[v],time,{lowBeam:night})
  }
  if(n.signal){
   if(tile.avenue)trackScene(ctx,tile,time,undefined,[],lights);
   else junctionLights(ctx,tile,time,lights)
  }
  if(p){
   ctx.save();ctx.translate(p.x,p.y);
   ctx.lineWidth=3;ctx.strokeStyle='#122b34';
   ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);
   ctx.fillStyle=p.walking?'#79ffe0':'#ffda76';ctx.fill();ctx.stroke();
   ctx.fillStyle='#112e34';ctx.font='bold 20px system-ui';ctx.textAlign='center';ctx.fillText('人',0,7);
   ctx.restore();
  }
  ctx.restore()
 }
 function paint(){
  shown=scene;drawScene(shown);
  const {tile,n,elapsed,stats:s,person:p}=scene;
  if(p)walkingInfo.textContent=(p.walking?'正在过街':'路边等候')+'　完成 '+s.crossed+' 次　人车接触 '+s.contacts+' 次';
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
   const model=v.bus?(v.mode==='大巴'||v.shape==='v-coach'||v.style==='v-coach'?'大巴':'公交车'):
    fleet.find(row=>row[4]===(v.shape??v.style))?.[0]||'街道车辆';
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
  hideOwners();run?.return();run=streetReplay(+pick.value,+ward.value,mixed);scene=run.next().value;
  const {n,tile}=scene;
  const available=!!replayCrossing(tile,n);
  if(!available)mixed=false;
  switchMode.disabled=!available;
  switchMode.textContent=mixed?'仅看车流':'加入行人';
  switchMode.style.opacity=available?'1':'.55';
  switchMode.style.background=mixed?'#79ffe0':'#dbefe4';
  walkingInfo.hidden=available&&!mixed;
  walkingInfo.textContent=available?'':'该路口不支持行人演练，请换有信号灯和地面斑马线的普通路口。';
  paused=false;mode(false);pause.textContent='暂停';pause.disabled=fast.disabled=false;
  report.textContent='';
  prepareLighting();paint();schedule()
 }
 switchMode.onclick=()=>{mixed=!mixed;start()};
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
  landscape?.removeEventListener('change',layout);
  run?.return();popup.remove()
 };
 document.body.append(popup);popup.showModal();
 landscape?.addEventListener('change',layout);
 document.addEventListener('visibilitychange',visibility);
 try{start()}catch(err){popup.close();throw err}
}
