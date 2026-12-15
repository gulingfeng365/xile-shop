import {drawSidearm,drawMuzzleFlash,finishes,models,nearMarket,officerAt,seconds,throwRange} from './city2d-armory.js';

export function armoryUI({snapshot,clock,position,submit,available,clear,notice,aimPoint,walkable,ordinary,facing}){
 const panel=document.getElementById('armory');
 const open=document.getElementById('armoryOpen');
 const pad=document.getElementById('useItem');
 const status=document.getElementById('orderStatus');
 const controls=document.getElementById('armoryControls');
 const cases=document.getElementById('armoryCases');
 let aim=null, cursor=null, aimRoom='', tossing=false, pending=false, lastResult='', lastSound='', lastPursuit=0, audio;
 const flashes=new Map();
 const inventory=()=>snapshot()?.me.armory;
 const held=()=>{
  const a=inventory();
  return a?.items[a.selected];
 };
 const carried=()=>snapshot()?.me.carried;
 const canUse=()=>available()&&(held()||tossing&&carried());
 const aiming=()=>available()&&(held()||carried()||ordinary());
 const throwMode=document.getElementById('throwMode');
 throwMode.onclick=()=>{tossing=!tossing;update()};
 function targetPoint(){
  const pos=position(), cursorPoint=aimRoom===pos.room&&(aim||(cursor&&aimPoint(cursor)));
  const angle=facing();
  return cursorPoint||[pos.x+Math.cos(angle)*92,pos.y+Math.sin(angle)*92];
 }
 function drawReticle(ctx,cam,x,y,w,h,d){
  if(!aiming())return;
  const [u,v]=targetPoint();
  const {dx,dy}=tossing?trajectory():{dx:u-x,dy:v-y};
  const cs=Math.cos(cam.a),sn=Math.sin(cam.a);
  const sx=Math.max(15,Math.min(w-15,cam.sx+cam.scale*(cs*dx-sn*dy)));
  const sy=Math.max(15,Math.min(h-15,cam.sy+cam.scale*cam.pitch*(sn*dx+cs*dy)));
  ctx.save();ctx.setTransform(d,0,0,d,0,0);
  const shape=()=>{
   ctx.beginPath();ctx.arc(sx,sy,9,0,Math.PI*2);
   for(const [ax,ay] of [[0,1],[0,-1],[1,0],[-1,0]]){
    ctx.moveTo(sx+ax*6,sy+ay*6);ctx.lineTo(sx+ax*14,sy+ay*14)
   }
   ctx.stroke();
  };
  ctx.lineWidth=4;ctx.strokeStyle='#29282bc9';shape();
  ctx.lineWidth=1.5;ctx.strokeStyle=tossing?'#ffde8c':'#ffffff';shape();
  ctx.restore();
 }
 const button=(label,action)=>{
  const node=document.createElement('button');
  node.textContent=label;
  node.onclick=action;
  return node;
 };
 function beep(){
  try{
   audio??=new AudioContext();
   audio.resume().catch(()=>{});
   return ()=> {
    const now=audio.currentTime;
    const tone=audio.createOscillator(), volume=audio.createGain();
    tone.type='triangle';tone.frequency.setValueAtTime(380,now);
    tone.frequency.exponentialRampToValueAtTime(98,now+.12);
    volume.gain.setValueAtTime(.13,now);
    volume.gain.exponentialRampToValueAtTime(.001,now+.14);
    tone.connect(volume);volume.connect(audio.destination);tone.start();tone.stop(now+.15);
   };
  }catch{return ()=>{}}
 }
 async function post(op,fields={}){
  if(pending)return null;
  pending=true;
  try{
   const result=await submit({type:'armory',op,...fields});
   lastResult=result?.error||result?.me.history[0]||'正在同步，请再试一次';
   if(panel.open)render();
   else if(op!=='police'||result?.error)notice(lastResult);
   return result;
  }finally{pending=false}
 }
 function render(){
  const data=snapshot(), a=inventory();
  controls.replaceChildren();
  cases.replaceChildren();
  document.getElementById('armoryResult').textContent=lastResult;
  document.getElementById('armorySummary').textContent=!data?'共享世界未连接':data.paused?'世界时钟已暂停':
   '通用零件 '+(a?.parts||0)+' · 社会信誉 '+(a?.reputation??100)+' · 通缉 '+(a?.case?.level??0);
  if(!data||data.paused)return;
  for(const [model,spec] of Object.entries(models)){
   const item=a?.items[model], group=document.createElement('section');
   const name=document.createElement('h3');
   name.textContent=spec.name+(a?.selected===model?' · 手持':'');
   group.append(name);
   if(item){
    const palette=document.createElement('select');
    palette.setAttribute('aria-label',spec.name+'涂装');
    for(const [index,finish] of finishes.entries())palette.add(new Option(finish,index,index===item.finish,index===item.finish));
    palette.onchange=()=>post('finish',{model,finish:Number(palette.value),trim:item.trim});
    group.append(button(a.selected===model?'收纳':'装备',()=>post(a.selected===model?'stow':'equip',{model})),palette,
     button(item.trim?'卸下外壳':'装上外壳 · 1 零件',()=>post('finish',{model,finish:item.finish,trim:!item.trim})),
     button('丢弃',()=>post('drop',{model})));
   }else{
    group.append(button('组装 · '+spec.parts+' 零件',()=>post('assemble',{model})));
    if(nearMarket(position()))group.append(button('地下购买 · '+spec.cost+' 元',()=>post('buy',{model})),
     button('从储物箱偷取',()=>post('steal',{model})));
   }
   controls.append(group);
  }
  if(nearMarket(position()))controls.append(button('购买 2 份零件 · 36 元',()=>post('parts')));
  else{
   const hint=document.createElement('p');hint.textContent='地下交易点在银杏路的家门口。';controls.append(hint);
  }
  const pos=position();
  for(const drop of data.armoryDrops){
   if(drop.expires>clock()&&drop.room===pos.room&&Math.hypot(drop.x-pos.x,drop.y-pos.y)<=44)
    controls.append(button('拾取'+models[drop.item.model].name,()=>post('pick',{key:drop.key})));
  }
  for(const entry of a?.records||[]){
   const row=document.createElement('li');row.textContent=entry.label;cases.append(row);
  }
 }
 open.onclick=()=>{clear();render();panel.showModal()};
 function choose(point){aim=point;aimRoom=position().room}
 function trajectory(){
  const pos=position(),target=targetPoint();
  let dx=target[0]-pos.x,dy=target[1]-pos.y;
  const limit=tossing?throwRange(snapshot()?.me.fitness):235;
  const ratio=Math.min(1,limit/Math.max(1,Math.hypot(dx,dy)));
  dx*=ratio;dy*=ratio;
  let hit=false;
  const steps=Math.ceil(Math.hypot(dx,dy)/4);
  for(let i=1;i<=steps;i++){
   if(walkable(pos.x+dx*i/steps,pos.y+dy*i/steps))continue;
   const stop=tossing?(i-1)/steps:i/steps;
   dx*=stop;dy*=stop;hit=true;break;
  }
  return {dx,dy,hit};
 }
 function fire(){
  if(!canUse()||pending)return;
  const item=held(),{dx,dy,hit}=trajectory();
  if(tossing){
   if(Math.hypot(dx,dy)<8){notice('这里太近了，换一个落点');return}
   const {firm,ticket}=carried();
   pending=true;
   submit({type:'throwObject',firm,ticket,dx,dy}).then(result=>{
    notice(result?.error||result?.me.history[0]||'正在同步，请再试一次');
   }).finally(()=>{pending=false});
   return;
  }
  const play=beep();
  post('fire',{model:item.model,dx,dy,hit}).then(r=>{
   if(r&&!r.error){play();lastSound=r.armorySignals.at(-1)?.key}
  });
 }
 pad.addEventListener('pointerdown',e=>{if(canUse())e.stopImmediatePropagation()},true);
 pad.addEventListener('click',e=>{if(canUse()){e.stopImmediatePropagation();fire()}},true);
 addEventListener('keydown',e=>{
  if(e.code==='Escape'&&tossing&&available()){tossing=false;update();return}
  if(!canUse()||e.code!=='KeyJ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return;
  e.preventDefault();e.stopImmediatePropagation();fire()
 },true);
 document.getElementById('game').addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){cursor={clientX:e.clientX,clientY:e.clientY};aimRoom=position().room;aim=null}});
 const surrender=document.getElementById('surrender');
 surrender.onclick=()=>post(inventory()?.case?.stage==='custody'?'release':'surrender');
 function update(){
  const a=inventory(), now=clock(), c=a?.case, pos=position();
  open.hidden=!snapshot()||!available();
  if(!carried()||held())tossing=false;
  throwMode.hidden=!available()||!carried()||!!held();
  throwMode.setAttribute('aria-pressed',String(tossing));
  const canvas=document.getElementById('game');
  const state=String(!!aiming());
  if(canvas.dataset.aiming!==state)canvas.dataset.aiming=state;
  if(canUse()){
   pad.hidden=false;
   pad.toggleAttribute('data-sidearm',!tossing);
   pad.toggleAttribute('data-throw',tossing);
   pad.firstElementChild.textContent=tossing?'投掷':'发射';
   pad.setAttribute('aria-label',pad.firstElementChild.textContent);
  }else if(pad.hasAttribute('data-sidearm')||pad.hasAttribute('data-throw')){
   delete pad.dataset.sidearm;delete pad.dataset.throw;
   pad.hidden=true;pad.firstElementChild.textContent='使用';pad.setAttribute('aria-label','使用手持物品')
  }
  surrender.hidden=true;status.hidden=!c;
  if(!c)return;
  let label;
  if(c.stage==='custody'){
   label=now<c.until?'拘留 · '+Math.ceil((c.until-now)/seconds)+' 秒':'拘留期满';
   surrender.hidden=now<c.until;surrender.textContent='办理离所';
  }else{
   const same=c.room===pos.room, officer=officerAt(c,now), range=Math.hypot(officer.x-pos.x,officer.y-pos.y);
   label='通缉 '+c.level+' 级 · '+(!same?'请返回事发地点':now<c.arrival?'报警已受理，警员赶来中':'警员到场');
   surrender.hidden=!same||now<c.arrival||range>64||!available();
   surrender.textContent='停下配合';
   if(!pending&&same&&available()&&now>=c.arrival+5*seconds&&now-lastPursuit>=3*seconds){
    lastPursuit=now;post('police')
   }
  }
  if(status.textContent!==label)status.textContent=label;
 }
 function effects(ctx,events,now){
  for(const ev of events){
   if(ev.kind!=='shot')continue;
   const age=(now-ev.at)/seconds;
   if(age<0||age>.95)continue;
   const {x,y,dx,dy}=ev;
   const fraction=Math.min(1,age/.15), tail=Math.max(0,fraction-.25);
   ctx.save();ctx.globalAlpha=Math.max(0,1-age/.95);
   ctx.strokeStyle='#f9a256';ctx.lineWidth=3;
   ctx.beginPath();ctx.moveTo(x+dx*tail,y+dy*tail);ctx.lineTo(x+dx*fraction,y+dy*fraction);ctx.stroke();
   if(fraction===1&&ev.hit){
    ctx.strokeStyle='#f6ba54';
    for(let n=0;n<6;n++){
     const angle=n*Math.PI/3;
     ctx.beginPath();ctx.moveTo(x+dx,y+dy);
     ctx.lineTo(x+dx+Math.cos(angle)*age*23,y+dy+Math.sin(angle)*age*23);ctx.stroke();
    }
   }
   ctx.restore();
  }
 }
 function paint(ctx,item,dir,time=1000){
  if(!item)return;
  ctx.save();ctx.scale(dir<0?-1:1,1);ctx.translate(8,-17);
  drawSidearm(ctx,item,time);ctx.restore();
 }
 function muzzle(ctx,events,stand,t,screenDirection,canvas){
  let lit=false;
  for(const ev of events){
   if(ev.kind!=='shot'||clock()-ev.at>seconds*2)continue;
   if(!flashes.has(ev.key))flashes.set(ev.key,t);
   const age=t-flashes.get(ev.key);
   if(age>230)continue;
   const dir=screenDirection(ev.dx,ev.dy);
   const radius=age<70?14:Math.max(3,14*(230-age)/160);
   ctx.save();ctx.translate(ev.x,ev.y);stand(ctx);
   ctx.translate((ev.item.trim?31:27)*dir,-18);
   ctx.globalAlpha=age<90?1:Math.max(0,1-(age-90)/140);
   drawMuzzleFlash(ctx,radius);ctx.restore();
   lit=true;
  }
  canvas.dataset.muzzleFlash=String(lit);
  for(const [key,seen] of flashes)if(t-seen>8000)flashes.delete(key);
 }
 function recoil(events){
  const hit=events.findLast(e=>e.kind==='shot'&&e.key===lastSound);
  return hit?(clock()-hit.at)/seconds*1000:1000;
 }
 return {held,canUse,aiming,choose,update,effects,paint,recoil,muzzle,drawReticle};
}
