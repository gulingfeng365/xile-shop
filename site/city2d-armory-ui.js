import {confinement,goodsPrice,illegalGoods,inCustody,qualities} from './city2d-law.js';
import {createDisplayCueAges,displayCueAge,displayFxReducedMotion,displayResidueMs,drawDisplayResidue,drawImpact,drawSidearm,sidearmMuzzle} from './city2d-armory-art.js';
import {finishes,models,nearMarket,officerAt,seconds,throwRange,weaponSpec} from './city2d-armory.js';
import {gearCatalog,gearFilters,readGearSave,gearEffectActive} from './city2d-gear-catalog.js';
import {createCasingPool,spawnCasing,stepCasings,drawCasings,drawTracer,drawImpactSparks,createExplosionPool,spawnExplosion,stepExplosions,drawExplosions,cameraShakeOffset,drawLayeredMuzzleFlash} from './city2d-weapon-fx.js';

export function armoryUI({snapshot,clock,position,submit,available,clear,notice,aimPoint,walkable,ordinary,facing,solid,lockPoint,refreshWorld,firstPerson,standalone=true}){
 const panel=document.getElementById('armory');
 const open=document.getElementById('armoryOpen');
 const pad=document.getElementById('useItem');
 const status=document.getElementById('orderStatus');
 const controls=document.getElementById('armoryControls');
 const cases=document.getElementById('armoryCases');
 let aim=null, cursor=null, aimRoom='', tossing=false, pending=false, lastResult='', lastPursuit=0, audio;
 const cueAge=createDisplayCueAges();
 const hitNotice=document.getElementById('hitNotice');
 const filters=document.getElementById('armoryFilters');
 let family='全部', lastSync=-Infinity, receivedHit, activeMuzzle=false;
 const casings=createCasingPool();
 const blasts=createExplosionPool();
 let lastFx=0, flashbangUntil=0;
 const gearState=()=>readGearSave(inventory());
 for(const button of filters.querySelectorAll('button')){
  button.onclick=()=>{family=button.textContent;render();controls.scrollIntoView({block:'nearest'})};
 }
 const inventory=()=>snapshot()?.me.armory;
 const held=()=>{
  const a=inventory();
  return a?.items[a.selected];
 };
 const carried=()=>{
  const item=snapshot()?.me.carried;
  return item?.packed?undefined:item;
 };
 const canUse=()=>available()&&(held()||tossing&&carried());
 const aiming=()=>available()&&(held()||carried()||ordinary());
 const throwMode=document.getElementById('throwMode');
 throwMode.onclick=()=>{tossing=!tossing;update()};
 function targetPoint(){
  const pos=position(),angle=facing();
  if(firstPerson())return [pos.x+Math.cos(angle)*240,pos.y+Math.sin(angle)*240];
  const cursorPoint=aimRoom===pos.room&&(aim||(cursor&&aimPoint(cursor)));
  return cursorPoint||[pos.x+Math.cos(angle)*92,pos.y+Math.sin(angle)*92];
 }
 function drawReticle(ctx,cam,x,y,w,h,d){
  if(!aiming()||firstPerson())return;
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
  const adjunct=document.getElementById('armoryTrade');
  adjunct.replaceChildren();
  const data=snapshot(), a=inventory();
  controls.replaceChildren();
  for(const button of filters.querySelectorAll('button'))button.setAttribute('aria-pressed',String(family===button.textContent));
  cases.replaceChildren();
  document.getElementById('armoryResult').textContent=lastResult;
  document.getElementById('armorySummary').textContent=!data?'共享世界未连接':data.paused?'世界时钟已暂停':
   '通用零件 '+(a?.parts||0)+' · 社会信誉 '+(a?.reputation??100)+' · 通缉 '+(a?.case?.level??0);
  if(!data||data.paused)return;
  for(const row of Object.values(a?.records||[])){
   const card=document.createElement('li');
   card.textContent=(row.classification?row.classification+' · ':'')+row.label;
   if(row.judgment?.factors){
    const details=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='查看量刑依据';details.append(summary);
    const j=row.judgment;
    const lines=[j.charged.join('、'),...j.factors.map(([name,n])=>name+' '+(n>0?'+':'')+n+' 秒')];
    if(j.reviewSeconds!=null)lines.push(j.reviewSeconds?'复核减刑 '+Number(j.reviewSeconds.toFixed(2))+' 秒':'复核维持原判');
    for(const text of lines){
     const entry=document.createElement('div');entry.textContent=text;details.append(entry);
    }
    card.append(details);
   }
   cases.append(card);
  }
  const local=nearMarket(position());
  const supply=document.getElementById('armorySupply');
  supply.replaceChildren(local?button('购买 2 份零件 · 36 元',()=>post('parts')):'地下交易点在银杏路的家门口。');
  const gearFamily=gearFilters.includes(family)&&family!=='全部';
  for(const [model,spec] of Object.entries(models)){
   if(gearFamily)continue;
   if(family!=='全部'&&family!==spec.family)continue;
   const item=a?.items[model],group=document.createElement('section');
   const art=document.createElement('canvas');
   art.width=208;art.height=104;art.dataset.model=model;art.setAttribute('aria-hidden','true');
   const brush=art.getContext('2d');
   brush.translate(72,53);
   brush.scale(2.42,2.42);
   drawSidearm(brush,item||{model},{preview:true});
   const name=document.createElement('h3'), badge=document.createElement('span');
   name.textContent=spec.name+(a?.selected===model?' · 手持':'');
   badge.textContent=spec.family;
   badge.className='armory-family';
   group.append(art,badge,name);
   const tools=document.createElement('div');
   tools.className='armory-card-actions';
   if(item){
    const palette=document.createElement('select');
    palette.setAttribute('aria-label',spec.name+'涂装');
    for(const [index,finish] of finishes.entries())palette.add(new Option(finish,index,index===item.finish,index===item.finish));
    palette.onchange=()=>post('finish',{model,finish:Number(palette.value),trim:item.trim});
    tools.append(button(a.selected===model?'收纳':'装备',()=>post(a.selected===model?'stow':'equip',{model})),palette,
     button(item.trim?'卸下外壳':'装上外壳 · 1 零件',()=>post('finish',{model,finish:item.finish,trim:!item.trim})),
     button('丢弃',()=>post('drop',{model})));
   }else{
    tools.append(button('组装 · '+spec.parts+' 零件',()=>post('assemble',{model})));
    if(local)tools.append(button('地下购买 · '+spec.cost+' 元',()=>post('buy',{model})),
     button('从储物箱偷取',()=>post('steal',{model})));
   }
   group.append(tools);controls.append(group);
  }
  if(family==='全部'||gearFamily){
   const save=gearState();
   for(const [id,spec] of Object.entries(gearCatalog)){
    if(spec.ownerOnly)continue;
    if(gearFamily&&family!==spec.family)continue;
    const owned=!!save.owned[id],group=document.createElement('section');
    const name=document.createElement('h3'),badge=document.createElement('span');
    const worn=Object.values(save.equipped).includes(id);
    name.textContent=spec.name+(worn?' · 已装备':'');
    badge.textContent=spec.family;badge.className='armory-family';
    group.append(badge,name);
    const tools=document.createElement('div');tools.className='armory-card-actions';
    if(owned){
     tools.append(button(worn?'卸下':'装备',()=>post(worn?'gearStow':'gearEquip',{gear:id})));
     if(spec.slot==='consumable')tools.append(button('使用 · 余 '+(save.charges[id]??0),()=>post('gearUse',{gear:id})));
    }else{
     tools.append(button('组装 · '+spec.parts+' 零件',()=>post('gearAssemble',{gear:id})));
     if(local)tools.append(button('地下购买 · '+spec.cost+' 元',()=>post('gearBuy',{gear:id})));
    }
    group.append(tools);controls.append(group);
   }
  }
  const pos=position();
  for(const drop of data.armoryDrops){
   if(drop.expires>clock()&&drop.room===pos.room&&Math.hypot(drop.x-pos.x,drop.y-pos.y)<=44)
    controls.append(button('拾取'+models[drop.item.model].name,()=>post('pick',{key:drop.key})));
  }
  if(local){
   if(!(a?.contactUntil>clock())){
    adjunct.append(button('向街坊打听违禁品',()=>post('contact')));
   }else{
    const stock=document.createElement('p');
    stock.textContent='材料 '+(a.materials||0)+' · 制作经验 '+(a.craftSkill||0);
    adjunct.append(stock,button('购入 1 份通用材料 · 45 元',()=>post('illicitMaterials')));
    for(const [goods,spec] of Object.entries(illegalGoods)){
     const box=document.createElement('section'), name=document.createElement('h3'), icon=document.createElement('span');
     icon.className='illicit-icon illicit-'+goods;
     icon.style.color=spec.color;icon.setAttribute('aria-hidden','true');
     name.append(icon,document.createTextNode(spec.name+' · '+spec.form));
     const caption=document.createElement('small');
     caption.textContent='基础难度 '+spec.difficulty+' · '+(spec.risk==='一般'?'一般风险':spec.risk+'风险');
     const quality=document.createElement('select');
     quality.setAttribute('aria-label',spec.name+'纯度');
     qualities.forEach(({name},n)=>quality.add(new Option(name,n,n===1,n===1)));
     const detail=document.createElement('output');
     const fields=()=>({goods,quality:Number(quality.value)});
     quality.onchange=()=>{
      const n=Number(quality.value),level=qualities[n];
      detail.textContent='难度 '+(spec.difficulty+level.challenge)+' · 材料 '+level.materials+
       ' · 持有 '+(a.goods?.[goods]?.[n]||0)+' · 买 '+goodsPrice(goods,n,'buy')+' / 卖 '+goodsPrice(goods,n,'sell')+' 元';
     };
     quality.onchange();
     box.append(name,caption,quality,detail,button('买入',()=>post('illicitBuy',fields())),
      button('卖出',()=>post('illicitSell',fields())),button('尝试制作',()=>post('illicitMake',fields())));
     adjunct.append(box);
    }
   }
  }
 }
 open.onclick=standalone?()=>{clear();render();panel.showModal()}:null;
 function choose(point){aim=point;aimRoom=position().room}
 function trajectory(){
  const pos=position(),raw=targetPoint(),target=tossing||firstPerson()?raw:lockPoint(raw);
  let dx=target[0]-pos.x,dy=target[1]-pos.y;
  const limit=tossing?throwRange(snapshot()?.me.fitness):models[held().model].range;
  const ratio=Math.min(1,limit/Math.max(1,Math.hypot(dx,dy)));
  dx*=ratio;dy*=ratio;
  const steps=Math.ceil(Math.hypot(dx,dy)/3);
  for(let i=1;i<=steps;i++){
   const u=pos.x+dx*i/steps,v=pos.y+dy*i/steps;
   if(tossing?walkable(u,v):!solid(u,v))continue;
   const stop=(tossing?i-1:i)/steps;
   dx*=stop;dy*=stop;break;
  }
  return {dx,dy};
 }
 function fire(){
  if(!canUse()||pending)return;
  const item=held(),{dx,dy}=trajectory();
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
  post('fire',{model:item.model,dx,dy}).then(r=>{
   if(r&&!r.error&&!r.replay)play();
  });
 }
 pad.addEventListener('pointerdown',e=>{if(canUse())e.stopImmediatePropagation()},true);
 pad.addEventListener('click',e=>{if(canUse()){e.stopImmediatePropagation();fire()}},true);
 addEventListener('keydown',e=>{
  if(e.code==='Escape'&&tossing&&available()){tossing=false;update();return}
  if(available()&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches('input,select,textarea')&&/^Digit[1-9]$/.test(e.code)){
   const owned=Object.keys(inventory()?.items||{});
   const model=owned[Number(e.code.slice(5))-1];
   if(model){e.preventDefault();post('equip',{model});return}
  }
  if(!canUse()||e.code!=='KeyJ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return;
  e.preventDefault();e.stopImmediatePropagation();fire()
 },true);
 document.getElementById('game').addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){cursor={clientX:e.clientX,clientY:e.clientY};aimRoom=position().room;aim=null}});
 const surrender=document.getElementById('surrender');
 surrender.onclick=()=>post(inCustody(inventory()?.case)?'release':'surrender');
 function update(){
  const a=inventory(), now=clock(), c=a?.case, pos=position();
  open.hidden=!standalone||!snapshot()||!available();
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
   const heldSpec=weaponSpec(models,held()?.model);
   pad.firstElementChild.textContent=tossing?'投掷':heldSpec?.kind==='melee'?'挥击':heldSpec?.kind==='throwable'?'投出':'发射';
   pad.setAttribute('aria-label',pad.firstElementChild.textContent);
  }else if(pad.hasAttribute('data-sidearm')||pad.hasAttribute('data-throw')){
   delete pad.dataset.sidearm;delete pad.dataset.throw;
   pad.hidden=true;pad.firstElementChild.textContent='使用';pad.setAttribute('aria-label','使用手持物品')
  }
  surrender.hidden=true;status.hidden=!c;
  if(!c)return;
  let label;
  if(inCustody(c)){
   if(c.stage==='criminalHold'){
    label='刑事拘留 · '+Math.max(0,Math.ceil((c.hearing-now)/seconds))+' 秒后审理';
   }else{
    const what=c.stage==='sentence'?'服刑':'拘留';
    label=now<c.until?what+' · '+Math.ceil((c.until-now)/seconds)+' 秒':what+'期满';
    surrender.hidden=now<c.until;
    surrender.textContent='办理离所';
   }
   if(confinement(c)&&performance.now()-lastSync>2200){
    lastSync=performance.now();refreshWorld()
   }
  }else{
   const same=c.room===pos.room, officer=officerAt(c,now), range=Math.hypot(officer.x-pos.x,officer.y-pos.y);
   label=(c.criminal?'刑事案件 · ':'违法事件 · ')+'通缉 '+c.level+' 级 · '+(!same?'请返回事发地点':now<c.arrival?'报警已受理，警员赶来中':'警员到场');
   surrender.hidden=!same||now<c.arrival||range>64||!available();
   surrender.textContent='停下配合';
   if(!pending&&same&&available()&&now>=c.arrival+5*seconds&&now-lastPursuit>=3*seconds){
    lastPursuit=now;post('police')
   }
  }
  if(status.textContent!==label)status.textContent=label;
 }
 function frameEffects(events,t,now,alias,visualClock){
  const hits=new Map(), shots=new Map(), drawing=[];
  for(const ev of events){
   if(ev.kind!=='shot'||now-ev.at>seconds*3)continue;
   const age=cueAge(ev.key,t),since=t-age;
   if(!Number.isFinite(age))continue;
   const visualAge=displayCueAge(age,ev.at,visualClock);
   const shot={...ev,age:visualAge};
   if(ev.source&&(visualClock===undefined||visualAge<displayResidueMs))shots.set(ev.source,shot);
   if(ev.impact?.id){
    const hit={...ev.impact,age,dx:ev.dx,dy:ev.dy};
    const isMe=alias===hit.id;
    if(isMe&&hit.damage&&age<80&&receivedHit?.key!==ev.key){
     receivedHit={key:ev.key,t:since,damage:hit.damage};
    }
    if((isMe&&hit.damage||hit.to)&&age<500&&t-lastSync>550){
     lastSync=t;refreshWorld()
    }
    hits.set(hit.id,hit);
   }
   if(visualAge<=680)drawing.push(shot);
   if(visualAge<40&&ev.item){
    const spec=weaponSpec(models,ev.item.model)||{};
    spawnCasing(casings,{...ev,side:1},spec);
    if(ev.blast)spawnExplosion(blasts,{key:ev.key+'-blast',kind:ev.blast.kind,x:ev.blast.x,y:ev.blast.y,radius:ev.blast.radius});
    if(spec.daze)flashbangUntil=t+420;
   }
  }
  const nowFx=t;
  if(lastFx){stepCasings(casings,nowFx-lastFx);stepExplosions(blasts,nowFx-lastFx)}
  lastFx=nowFx;
  // The added cues have a per-frame mobile budget. The viewer's own cue
  // takes the first slot when present, then the newest distinct people.
  let remaining=5;
  const ownCue=shots.get(alias);
  if(ownCue?.age<displayResidueMs){ownCue.displayResidue=true;remaining--}
  const ordered=[...shots.values()];
  for(let i=ordered.length-1;i>=0&&remaining>0;i--){
   const cue=ordered[i];
   if(cue===ownCue||cue.age>=displayResidueMs)continue;
   cue.displayResidue=true;remaining--
  }
  const show=receivedHit&&t-receivedHit.t<1900;
  hitNotice.hidden=!show;
  if(show){
   const feedback='受到击中 · 生命 −'+receivedHit.damage;
   if(hitNotice.textContent!==feedback)hitNotice.textContent=feedback;
  }
  activeMuzzle=false;
  return {hits,shots,drawing};
 }
 function weapon(ctx,item,dir,shot){
  if(!item)return;
  const age=shot?.age??1000;
  ctx.save();ctx.scale(dir<0?-1:1,1);ctx.translate(7.5,-17);
  drawSidearm(ctx,item,{age});
  if(shot&&age>=0&&(age<230||shot.displayResidue&&age<displayResidueMs)){
   const [u,v]=sidearmMuzzle(item,age),reduced=displayFxReducedMotion();
   ctx.translate(u,v);
   if(shot.displayResidue)drawDisplayResidue(ctx,shot,{reduced});
   if(age<230){
    const spec=weaponSpec(models,item.model)||item;
    ctx.globalAlpha=(age<75?1:1-(age-75)/155)*(reduced?.24:1);
    drawLayeredMuzzleFlash(ctx,spec,age,reduced);
    activeMuzzle=true;
   }
  }
  ctx.restore();
 }
 function groundItem(ctx,item){
  ctx.save();ctx.translate(-10,-5);ctx.scale(.76,.76);
  drawSidearm(ctx,item);ctx.restore();
 }
 function flight(ctx,shot,stand,side){
  const {age,dx,dy,x,y,impact}=shot;
  if(age<155&&Math.hypot(dx,dy)>3){
   drawTracer(ctx,shot,weaponSpec(models,shot.item?.model)||{});
   const progress=Math.min(1,.24+age/140),tail=Math.max(0,progress-.38);
   const height=[16,impact?.kind==='player'||impact?.kind==='npc'||impact?.kind==='protected'?15:5];
   const [muzzle]=sidearmMuzzle(shot.item,age);
   const points=[tail,progress].map(f=>{
    const lift=height[0]+(height[1]-height[0])*f;
    // At the start, align the streak with the hand and the painted muzzle.
    const hand=(7.5+muzzle)*side*(1-f);
    const a=ctx.orbit||0,pitch=a?.62:1;
    return [x+dx*f+Math.cos(a)*hand-Math.sin(a)*lift/pitch,
     y+dy*f-Math.sin(a)*hand-Math.cos(a)*lift/pitch];
   });
   ctx.save();ctx.globalAlpha=1-age/175;ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);
   ctx.strokeStyle='#e79441';ctx.lineWidth=3.6;ctx.stroke();
   ctx.strokeStyle='#fff2bd';ctx.lineWidth=1.8;ctx.stroke();ctx.restore();
  }
  if(!impact||age<65||age>600)return;
  const human=impact.kind==='player'||impact.kind==='npc'||impact.kind==='protected';
  ctx.save();ctx.translate(impact.x,impact.y);stand(ctx);
  ctx.translate(0,human?-17:impact.id?-5:-1);
  drawImpact(ctx,impact.kind,age-65);
  drawImpactSparks(ctx,impact.kind,age-65);
  ctx.restore();
 }
 function finishFrame(canvas){
  const next=String(activeMuzzle);
  if(canvas.dataset.muzzleFlash!==next)canvas.dataset.muzzleFlash=next;
 }
 function paintWorldFx(ctx){
  drawCasings(ctx,casings);
  drawExplosions(ctx,blasts);
 }
 function visionOverlay(ctx,w,h,d,nightMix,people=[]){
  const save=gearState();
  ctx.save();ctx.setTransform(d,0,0,d,0,0);
  if(gearEffectActive(inventory(),'nvg')&&nightMix>.2){
   ctx.fillStyle='#1dff6a33';ctx.fillRect(0,0,w,h);
  }
  if(gearEffectActive(inventory(),'thermal')){
   ctx.fillStyle='#ff6a3322';ctx.fillRect(0,0,w,h);
  }
  if(performance.now()<flashbangUntil){
   ctx.fillStyle='#fffef2cc';ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
  return cameraShakeOffset(blasts,performance.now());
 }
 function loadout(){
  return {gear:gearState(),quick:Object.keys(inventory()?.items||{}).slice(0,9)};
 }
 return {held,canUse,aiming,choose,update,frameEffects,weapon,groundItem,flight,finishFrame,drawReticle,post,paintWorldFx,visionOverlay,loadout};
}
