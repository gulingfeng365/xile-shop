import {confinement,custodyExpired,goodsPrice,illegalGoods,inCustody,qualities,weaponConfiscated} from './city2d-law.js';
import {createDisplayCueAges,displayCueAge,displayFxReducedMotion,displayResidueMs,drawDisplayResidue,drawImpact,drawMuzzleFlash,drawSidearm,sidearmMuzzle} from './city2d-armory-art.js';
import {finishes,models,nearMarket,officerAt,seconds,throwRange,nearestPoliceDistance,SURRENDER_RANGE} from './city2d-armory.js';
import {catalogCategories,catalogItem,catalogOwnershipLabel,itemsByCategory,reserveAmmo} from './city2d-gear-catalog.js';
import {
 bindTapAim,AUTO_TARGET_DEFAULT,fireButtonState,
 isAutoFire,isCombatHeld,isMeleeHeld,isThrowableHeld,isVehicleItem,mapTapIntent,
 magazineSize,resolveCombatAim,selectAutoTarget,throwPreview,weaponFireDelayMs
} from './city2d-combat-controls.js?v=street-pinned-1178';
import {groundPitch,heightFactor} from './city2d-projection.js';
import {cannonPoints} from './city2d-rebuild-armor-art.js';
import {arrivalTime,createImpactDisplay} from './city2d-rebuild-impact-art.js';
import {cameraShakeOffset,createCasingPool,createExplosionPool,drawBloodlessImpact,drawImpactSpark,drawLayeredMuzzleFlash,drawMeleeArc,drawThrowArc,drawTracer,muzzleFlashSpec,MUZZLE_FLASH_MS,TRACER_MS} from './city2d-combat-fx.js';
import {weaponClassOf} from './city2d-gear-catalog.js';
import {mountedCannonDisplay} from './city2d-combat-vehicles.js';
import {illustratedModels,drawAmmoPack} from './city2d-rebuild-weapon-detail.js';
import {automobile} from './city2d-vehicles.js';
import {armorPanelState,catalogEquipmentCards,equippedSlots,filterEquipmentTab} from './city2d-equipment-panel.js';
import {applyHeldWeaponTransform,drawCatalogWeapon,WEAPON_HAND} from './city2d-weapon-art.js';

export function drawConfirmedFlight(ctx,shot,stand,light=()=>{}){
 const {age,dx,dy,x,y,impact}=shot;
 const reduced=displayFxReducedMotion(),model=shot.item?.model;
 const spec=catalogItem(model),hitAt=arrivalTime(shot);
 const human=impact?.kind==='player'||impact?.kind==='npc'||impact?.kind==='protected';
 if(shot.kind==='throw'){
  if(!reduced&&age<hitAt)drawThrowArc(ctx,shot,age);
 }else if(age<TRACER_MS&&Math.hypot(dx,dy)>3&&spec?.kind!=='melee'&&model!=='fists'){
  const aim=Math.atan2(dy,dx),a=ctx.orbit||0,c=Math.cos(a),s=Math.sin(a);
  const pitch=ctx.orbit&&!ctx.flatOrbit?groundPitch:1;
  const barrel=spec?.cannon?cannonPoints(model,aim,age):null;
  const angle=aim+a,side=Math.cos(angle)<0?-1:1;
  const [nx,ny]=barrel?[0,0]:sidearmMuzzle(shot.item||{model},shot.poseAge??age);
  const muzzle={
   x:WEAPON_HAND.x*side+nx*Math.cos(angle)-side*ny*Math.sin(angle),
   y:WEAPON_HAND.y+nx*Math.sin(angle)+side*ny*Math.cos(angle)
  };
  // Convert the projected hand offset back to a point on the same ground
  // plane as the confirmed hit. Vehicle geometry is already in world axes.
  const lift=barrel?barrel.nose[2]*heightFactor(ctx.orbit?groundPitch:.54):0;
  const mx=barrel?barrel.nose[0]:c*muzzle.x+s*muzzle.y/pitch;
  const my=barrel?barrel.nose[1]*(ctx.orbit?1:.54):-s*muzzle.x+c*muzzle.y/pitch;
  const u=x+mx-s*lift/pitch,v=y+my-c*lift/pitch;
  const end=(human?15:impact?.id?5:1)/pitch;
  // Render the flash at the confirmed firing point. The player may already
  // have moved or dragged the reticle away while the receipt was in flight.
  if(!barrel&&shot.poseAge!=null&&(age<MUZZLE_FLASH_MS||shot.displayResidue&&age<displayResidueMs)){
   ctx.save();ctx.translate(u,v);stand(ctx);ctx.rotate(angle);ctx.scale(1,side);
   if(shot.displayResidue)drawDisplayResidue(ctx,shot,{reduced,fleck:!model});
   if(age<MUZZLE_FLASH_MS){
    if(spec)drawLayeredMuzzleFlash(ctx,age,muzzleFlashSpec(spec.class,{suppressed:spec.suppressed}),{reduced});
    else drawMuzzleFlash(ctx,(reduced?8:14)*(.65+.35*(1-age/MUZZLE_FLASH_MS)));
    light();
   }
   ctx.restore();
  }
  if(barrel&&age<MUZZLE_FLASH_MS){
   ctx.save();ctx.translate(u,v);stand(ctx);
   ctx.rotate(Math.atan2(Math.sin(aim+a)*(ctx.orbit?groundPitch:.54),Math.cos(aim+a)));
   drawLayeredMuzzleFlash(ctx,age,muzzleFlashSpec('tank'),{reduced});ctx.restore();
   light();
  }
  // Leave a short luminous wake on the confirmed segment only. This
  // keeps fast tracers legible on mobile even when frames skip the head.
  const tx=x+dx-s*end-u,ty=y+dy-c*end-v;
  if(shot.acknowledged&&!reduced&&!barrel&&!spec?.explosive&&dx*tx+dy*ty>0){
   const fraction=Math.min(1,(age+12)/hitAt);
   ctx.save();ctx.translate(u,v);ctx.rotate(Math.atan2(ty,tx));
   const length=Math.hypot(tx,ty)*fraction;
   const tail=ctx.createLinearGradient(0,0,length,0);
   tail.addColorStop(0,'#ffb34f00');tail.addColorStop(.34,'#ffa0399e');tail.addColorStop(1,'#fff4bd');
   ctx.globalAlpha*=Math.pow(1-age/TRACER_MS,1.4);
   ctx.fillStyle=tail;ctx.fillRect(0,-1.1,length,2.2);ctx.restore();
  }
  if(!reduced&&(barrel?Math.hypot(dx,dy)>Math.hypot(mx,my):dx*tx+dy*ty>0))drawTracer(ctx,{
   x:u,y:v,dx:tx,dy:ty,
   pellets:spec?.pellets||1,airgun:weaponClassOf(model)==='airgun',
   duration:hitAt,heavy:!!spec?.explosive
  },age);
 }
 const since=age-hitAt;
 if(!impact||since<0||since>1400||![impact.x,impact.y].every(Number.isFinite))return;
 ctx.save();ctx.translate(impact.x,impact.y);stand(ctx);
 ctx.translate(0,human?-17:impact.id?-5:-1);
 if(!reduced&&!spec?.explosive&&since<200)drawImpactSpark(ctx,since);
 if(human)drawBloodlessImpact(ctx,impact.kind,since);
 else if(!spec?.explosive)drawImpact(ctx,impact.kind,since);
 ctx.restore();
}

export function armoryUI({ownerScope=()=>null,mapScope=()=>null,canMapPress=()=>false,snapshot,clock,caseClock=()=>null,position,submit,available,clear,notice,aimPoint,projectAim,walkable,ordinary,facing,solid,lockPoint,refreshWorld,firstPerson,standalone=true,combatTargets=()=>[],combatViewport=()=>null,drivingCannon=()=>null,parkVehicle=()=>{},guideVehicle=()=>{},vehicleBay=()=>null,onStreetShot=()=>null}){
 const panel=document.getElementById('armory');
 const open=document.getElementById('armoryOpen');
 const pad=document.getElementById('useItem');
 const status=document.getElementById('orderStatus');
 const controls=document.getElementById('armoryControls');
 const cases=document.getElementById('armoryCases');
 let aim=null, cursor=null, aimRoom='', tossing=false, pending=false, lastResult='', lastPursuit=0, audio;
 document.getElementById('combatFire')?.remove();
 const reloadPad=document.getElementById('combatReload');
 // Older page shells can survive an asset update. Retire their control too.
 document.getElementById('combatAutoTarget')?.remove();
 const field=createImpactDisplay({cases:createCasingPool(),blasts:createExplosionPool()});
 let burst=0,autoTimer=0,holdingFire=false,fireSource=null,lastFxShot=null,lastFxAt=0,shakeAt=-Infinity,localSeq=0;
 const combatQueue=[];
 const heldShots=new Set();
 let readingOverview=null;
 const pendingArmor=new Map();
 const pendingSupply=new Set();
 const pendingUse=new Set();
 const useKey=id=>JSON.stringify([bagOwner(),id]);
 // A hand has one server-selected item. In particular, stow clears
 // the current selection, even when it came from a previous item's card.
 let handChange=null,lastHandOwner=null;
 const bagOwner=(data=snapshot())=>JSON.stringify([ownerScope(),data?.me?.cid,data?.me?.generation??data?.life?.generation]);
 const pendingHand=()=>handChange&&handChange.owner===bagOwner()?handChange:null;
 const handItem=id=>Object.hasOwn(models,id);
 function handControl(button,id){
  button.dataset.handItem=id;
  const change=pendingHand();
  if(change){
   button.disabled=true;
   if(change.model===id)button.textContent=change.label;
  }
  return button;
 }
 let combatPumping=false,ownedTab='weapon';
 // Official street play follows the pointer. Do not scan nearby actors
 // or move the crosshair to a different person between input and dispatch.
 const autoTargetEnabled=standalone&&AUTO_TARGET_DEFAULT;
 let manualPinned=false,lockTarget=null,sightPulseUntil=0;
 // Only fresh shots returned to this foreground player start a new
 // presentation. Background snapshots still use their world-clock age.
 const receipts=new Map(),presented=new Set();
 let viewEpoch=0,inputEpoch=0;
 function clearReceipts(){viewEpoch++;receipts.clear();lastFxShot=null;shakeAt=-Infinity}
 addEventListener('pagehide',clearReceipts);
 let optimistic=null,nextLocalShot=0,combatInFlight=0,nextServerShot=0;
 const cueAge=createDisplayCueAges();
 const hitNotice=document.getElementById('hitNotice');
 const filters=document.getElementById('armoryFilters');
 let family='全部', lastSync=-Infinity, receivedHit, activeMuzzle=false, armoryTab='owned', nextCaseAttempt=0,caseSubmitting=false;
 let renderedEquipmentSnapshot,renderedArmorStamp,renderedBag;
 // Keep DOM identity only within this open panel and verified role.
 const panelOwner=data=>{
  const scope=ownerScope(),generation=data?.me?.generation??data?.life?.generation;
  // POSTs may omit the scope. Never adopt one from a write response.
  if(standalone||!data?.me?.cid||data.paused||!scope||!Number.isSafeInteger(generation)||
     data.visualReturnScope!=null&&data.visualReturnScope!==scope)return null;
  return JSON.stringify([scope,data.me.cid,generation,viewEpoch]);
 };
 for(const button of filters?.querySelectorAll('button')||[]){
  button.onclick=()=>{family=button.textContent;render();controls.scrollIntoView({block:'nearest'})};
 }
 for(const button of document.getElementById('armoryTabs')?.querySelectorAll('[data-armory-tab]')||[]){
  button.onclick=()=>{
   armoryTab=button.dataset.armoryTab;
   for(const other of document.getElementById('armoryTabs').querySelectorAll('[data-armory-tab]'))
    other.setAttribute('aria-pressed',String(other===button));
   render();
  };
 }
 for(const button of document.getElementById('kitCategoryTabs')?.querySelectorAll('[data-kit-tab]')||[]){
  button.onclick=()=>{
   ownedTab=button.dataset.kitTab;
   for(const other of document.getElementById('kitCategoryTabs').querySelectorAll('[data-kit-tab]'))
    other.setAttribute('aria-pressed',String(other===button));
   render();
  };
 }
 const rawInventory=()=>snapshot()?.me?.armory;
 const inventory=()=>{
  const raw=rawInventory(),change=pendingHand();
  // Only the current actor can predict a pose. Never predict the bag.
  const a=raw&&change&&change.epoch===viewEpoch?{...raw,selected:change.selected}:raw;
  if(!a||!optimistic)return a;
  if(combatInFlight<=0&&performance.now()>optimistic.until){optimistic=null;return a}
  const items={};
  for(const [id,item] of Object.entries(a.items||{}))items[id]={...item};
  for(const [id,rounds] of Object.entries(optimistic.rounds||{})){
   if(items[id]&&Number.isFinite(rounds))items[id].rounds=rounds;
  }
  return {...a,items};
 };
 const touchOptimistic=(patch={})=>{
  optimistic={
   seq:++localSeq,
   selected:rawInventory()?.selected,
   rounds:{...(optimistic?.rounds||{}),...(patch.rounds||{})},
   until:performance.now()+1600
  };
 };
 const actor=()=>snapshot()?.me;
 const held=()=>{
  if(drivingCannon())return undefined;
  const a=inventory();
  const selected=a?.selected;
  if(!selected)return undefined;
  const raw=a.items?.[selected]||Object.values(a.items||{}).find(entry=>entry?.model===selected||entry?.id===selected);
  const spec=catalogItem(selected);
  if(!raw){
   // Keep an already selected silhouette during a split inventory refresh.
   // A missing magazine cannot provide a predicted round.
   if(spec&&spec.kind!=='vehicle')return {model:selected,rounds:0,pending:true};
   return undefined;
  }
  const item=raw.model?raw:{...raw,model:selected};
  if(isVehicleItem(item.model))return undefined;
  return item;
 };
 const mounted=()=>mountedCannonDisplay(rawInventory(),drivingCannon());
 const combatHeld=()=>mounted()||held();
 const throwing=()=>!drivingCannon()&&isThrowableHeld(inventory());
 const melee=()=>!drivingCannon()&&isMeleeHeld(inventory());
 const carried=()=>{
  const item=snapshot()?.me?.carried;
  return item?.packed?undefined:item;
 };
 const canUse=()=>available()&&(combatHeld()||tossing&&carried());
 const aiming=()=>available()&&(combatHeld()||carried()||ordinary());
 const holdingCombat=()=>available()&&(drivingCannon()?!!mounted():isCombatHeld(inventory()));
 const throwMode=document.getElementById('throwMode');
 throwMode.onclick=()=>{cancelInput();tossing=!tossing;update()};
 function weaponReach(){
  const item=combatHeld();
  if(throwing())return throwPreview(position(),position(),snapshot()?.me.fitness??50).maxRange;
  return models[item?.model]?.range||catalogItem(item?.model)?.range||200;
 }
 function currentAutoTarget(){
  if(!autoTargetEnabled||manualPinned||!holdingCombat())return null;
  return selectAutoTarget({
   from:position(),targets:combatTargets()||[],range:weaponReach(),viewport:combatViewport?.()||null
  });
 }
 function targetPoint(){
  const pos=position();
  const first=firstPerson();
  if(!first&&!autoTargetEnabled&&aimRoom===pos.room&&aim&&
     Number.isFinite(aim[0])&&Number.isFinite(aim[1]))return [aim[0],aim[1]];
  const angle=facing();
  if(first)return [pos.x+Math.cos(angle)*240,pos.y+Math.sin(angle)*240];
  const pinned=aimRoom===pos.room&&aim?{x:aim[0],y:aim[1]}:null;
  const cursorPoint=!pinned&&aimRoom===pos.room&&cursor?aimPoint(cursor):null;
  const reach=holdingCombat()?weaponReach():92;
  const facingAim={x:pos.x+Math.cos(angle)*reach,y:pos.y+Math.sin(angle)*reach};
  lockTarget=currentAutoTarget();
  const resolved=resolveCombatAim({
   autoTargetEnabled,
   manualCrosshair:pinned|| (cursorPoint?{x:cursorPoint[0],y:cursorPoint[1]}:null),
   autoTarget:lockTarget,
   facingAim
  });
  return resolved.point;
 }
 function aimAngle(){
  if(!holdingCombat()&&!aiming())return null;
  const pos=position(),[ax,ay]=targetPoint();
  if(![pos?.x,pos?.y,ax,ay].every(Number.isFinite))return null;
  return Math.atan2(ay-pos.y,ax-pos.x);
 }
 function turretAge(model,shot){
  if(displayFxReducedMotion())return Infinity;
  if(lastFxShot?.triggered&&lastFxShot.model===model&&lastFxShot.owner===ownerScope()&&
     lastFxShot.room===position().room&&lastFxShot.sameActor?.(snapshot()))
   return Math.max(0,performance.now()-lastFxAt);
  return shot?.age;
 }
 function displayedAngle(shot,item,orbit){
  if(shot?.acknowledged&&shot.poseAge==null&&shot.age<MUZZLE_FLASH_MS&&shot.item?.model===item?.model)
   return Math.atan2(shot.dy,shot.dx)+orbit;
  const angle=aimAngle();
  return angle==null?null:angle+orbit;
 }
 function aimFacing(shot,item,orbit=0){
  const angle=displayedAngle(shot,item,orbit);
  if(angle==null)return null;
  return Math.cos(angle)<0?-1:1;
 }
 function drawReticle(ctx,cam,x,y,w,h,d){
  if(!aiming()||firstPerson())return;
  const [u,v]=targetPoint();
  if(lockTarget){
   const cs=Math.cos(cam.a),sn=Math.sin(cam.a);
   const lx=lockTarget.x-x,ly=lockTarget.y-y;
   const sx=cam.sx+cam.scale*(cs*lx-sn*ly);
   const sy=cam.sy+cam.scale*cam.pitch*(sn*lx+cs*ly);
   ctx.save();ctx.setTransform(d,0,0,d,0,0);
   ctx.strokeStyle='#ffef9a';ctx.lineWidth=2;
   ctx.strokeRect(sx-16,sy-28,32,40);
   ctx.restore();
  }
  if(throwing()){
   const preview=throwPreview(position(),{x:u,y:v},snapshot()?.me.fitness??50);
   const cs=Math.cos(cam.a),sn=Math.sin(cam.a);
   const lx=preview.landing.x-x,ly=preview.landing.y-y;
   const sx=cam.sx+cam.scale*(cs*lx-sn*ly);
   const sy=cam.sy+cam.scale*cam.pitch*(sn*lx+cs*ly);
   ctx.save();ctx.setTransform(d,0,0,d,0,0);
   ctx.strokeStyle='#ffd27a';ctx.lineWidth=1.6;
   ctx.beginPath();ctx.arc(sx,sy,Math.max(8,preview.ring*cam.scale),0,Math.PI*2);ctx.stroke();
   ctx.restore();
  }
  const {dx,dy}=tossing?trajectory():{dx:u-x,dy:v-y};
  const cs=Math.cos(cam.a),sn=Math.sin(cam.a);
  // Use the same unshaken ground transform as the input. Cosmetic
  // recoil may move the world, never the player's sight or drag origin.
  const pinned=manualPinned&&aimRoom===position().room&&aim&&twoStep()?projectAim(aim):null;
  const sx=Math.max(15,Math.min(w-15,pinned?.[0]??(cam.sx+cam.scale*(cs*dx-sn*dy))));
  const sy=Math.max(15,Math.min(h-15,pinned?.[1]??(cam.sy+cam.scale*cam.pitch*(sn*dx+cs*dy))));
  ctx.save();ctx.setTransform(d,0,0,d,0,0);
  // Contact contracts the sight on the next paint, independently of
  // dispatch. A drag, a cancelled touch or an empty weapon never reports a hit.
  const primed=mapTrigger?.armed();
  const pressed=mapTrigger?.pressed()||(primed&&performance.now()<sightPulseUntil);
  const shape=()=>{
   ctx.beginPath();ctx.arc(sx,sy,pressed?7:9,0,Math.PI*2);
   for(const [ax,ay] of [[0,1],[0,-1],[1,0],[-1,0]]){
    ctx.moveTo(sx+ax*6,sy+ay*6);ctx.lineTo(sx+ax*14,sy+ay*14)
   }
   ctx.stroke();
  };
  ctx.lineWidth=4;ctx.strokeStyle='#29282bc9';shape();
  const command=combatQueue[0]?.command;
  if(command?.mounted&&command.op==='fire'&&command.model===drivingCannon()){
   // Trigger acknowledgement only. No hit marker or ammunition change.
   ctx.beginPath();ctx.arc(sx,sy,17,0,Math.PI*2);
   ctx.strokeStyle='#fff0bc';ctx.lineWidth=1.5;ctx.stroke()
  }
  ctx.lineWidth=1.5;ctx.strokeStyle=pressed?'#80fff1':tossing||primed?'#ffde8c':'#ffffff';shape();
  if(primed){
   ctx.fillStyle=holdingFire?'#ff894c':'#ffde8c';
   ctx.beginPath();ctx.arc(sx,sy,holdingFire?3:1.8,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
 const button=(label,action)=>{
  const node=document.createElement('button');
  node.textContent=label;
  node.onclick=action;
  return node;
 };
 function gearIntent(spec,a,me){
  if(spec.kind==='ammo')return 'issue';
  if(spec.kind==='vehicle')return Number(a?.gear?.owned?.[spec.id]||0)>0?'guide':'issue';
  if(spec.kind==='consumable'&&a?.gear?.owned?.[spec.id])return 'use';
  if(spec.kind==='immunity'&&a?.gear?.worn?.immunity===spec.id||
     armorPanelState(me,spec).worn||a?.selected===spec.id)return 'stow';
  if(a?.items?.[spec.id])return 'equip';
  return weaponConfiscated(spec,a)?'seized':'issue';
 }
 function checkedControl(matches,run){
  const who=bagOwner(),epoch=viewEpoch;
  return event=>{
   const data=snapshot();
   if(!panel.open||document.hidden||!event.currentTarget.isConnected||event.currentTarget.disabled)return;
   if(!data?.me||data.paused||who!==bagOwner(data)||epoch!==viewEpoch||
      !standalone&&(!ownerScope()||data.visualReturnScope!=null&&data.visualReturnScope!==ownerScope())||
      !matches(data.me.armory,data.me)){
    render();
    return;
   }
   return run();
  };
 }
 function gearPortrait(spec){
  const art=document.createElement('canvas');
  art.width=360;art.height=124;art.setAttribute('aria-hidden','true');
  // The world canvas is absolute. A catalog thumbnail must occupy its own
  // grid row so it cannot hide behind the dialog or absorb a tap.
  Object.assign(art.style,{position:'static',display:'block',objectFit:'contain',width:'100%',
   height:'auto',aspectRatio:'360 / 124',maxHeight:'96px',pointerEvents:'none',cursor:'auto'});
  const brush=art.getContext('2d');
  const illustration=illustratedModels[spec.id];
  brush.scale(2,2);
  if(illustration){
   const {nose,back}=illustration;
   const scale=Math.min(1.61,149/(nose+back));
   brush.translate(90-scale*(nose-back)*.47,29);
   brush.scale(scale,scale);
   drawCatalogWeapon(brush,{model:spec.id},{preview:true});
  }else if(spec.kind==='ammo'){
   brush.translate(22,36);brush.scale(1.7,1.7);drawAmmoPack(brush,spec);
  }else if(spec.kind==='vehicle'){
   brush.translate(84,48);brush.scale(.84,.84);
   automobile(brush,0,0,-.13,'#738467',false,spec.garageStyle);
  }else if(spec.kind==='melee'||spec.kind==='throwable'){
   brush.translate(spec.kind==='throwable'?83:59,32);brush.scale(1.5,1.5);
   drawCatalogWeapon(brush,{model:spec.id},{preview:true});
  }else {art.hidden=true;art.style.display='none'}
  return art;
 }
 function gearCard(spec,a,me,catalogMode,previous){
  const card=previous||document.createElement('article');
  if(!previous){
   card.className='combat-gear-card';
   card.dataset.model=spec.id;
   const title=document.createElement('strong');
   title.textContent=spec.name;
   card.append(gearPortrait(spec),title);
  }
  const sub=document.createElement('small');
  const seized=weaponConfiscated(spec,a);
  const armor=armorPanelState(me,spec);
  const owned=!seized&&(spec.kind==='ammo'?reserveAmmo(a,spec.ammo)>0:
   !!(armor.worn||a?.items?.[spec.id]||Number(a?.gear?.owned?.[spec.id]||0)>0));
  const bay=spec.kind==='vehicle'&&owned?vehicleBay(spec.id):null;
  sub.textContent=(spec.kind==='ammo'?'库存 '+reserveAmmo(a,spec.ammo)+' 发':(spec.category||''))
   +(seized?' · 已扣押':armor.worn?' · 已装备':catalogMode?(owned?catalogOwnershipLabel(spec,a,me):' · 未拥有'):catalogOwnershipLabel(spec,a,me))
   +(armor.durability?' · 耐久 '+armor.durability.value+'/'+armor.durability.max:'')
   +(bay?.label?' · 停靠点：'+bay.label:'');
  const separate=spec.explosive&&spec.ammo;
  if(separate){
   const gun=spec.cannon?a?.gear?.vehicles?.[spec.id]:a?.items?.[spec.id];
   sub.textContent+=' · '+spec.ammo+' · '+(gun?'已装 '+(gun.rounds??0)+' / '+magazineSize(spec.id):'弹药另领')+
    ' · 备弹 '+reserveAmmo(a,spec.ammo);
  }
  const action=document.createElement('button');
  action.type='button';
  const worn=armor.worn||a?.selected===spec.id||a?.gear?.worn?.immunity===spec.id;
  action.textContent=seized?'已扣押':spec.kind==='vehicle'?(owned?(bay?.driving?'驾驶中':'去停靠点取车'):'领取'):worn?'卸下':owned?(spec.kind==='consumable'?'使用':'装备'):'领取';
  if(spec.kind==='ammo')action.textContent=pendingSupply.has(spec.id)?'领取中…':'领取 ×'+spec.pack;
  if(pendingArmor.has(spec.id))action.textContent=pendingArmor.get(spec.id).slice(2,4)+'中…';
  action.disabled=seized||pendingArmor.has(spec.id)||pendingSupply.has(spec.id)||!!bay?.driving;
  if(handItem(spec.id))handControl(action,spec.id);
  const intent=gearIntent(spec,a,me);
  action.dataset.gearOp=intent;
  if(intent==='use'&&pendingUse.has(useKey(spec.id))){
   action.disabled=true;
   action.textContent='使用中…';
  }
  action.onclick=checkedControl((bag,actor)=>!weaponConfiscated(spec,bag)&&gearIntent(spec,bag,actor)===intent,()=>{
   if(intent==='guide')return guideVehicle(spec.id);
   if(intent==='seized')return;
   return post(intent,{model:spec.id});
  });
  // The portrait depends only on the model. Always recompute live ownership,
  // ammo, seizure and button semantics, even when keeping that canvas.
  if(previous){
   const prior=card.children[3];
   const oldSub=card.children[2];
   if(oldSub.textContent!==sub.textContent)oldSub.replaceWith(sub);
   if(prior.dataset.gearOp===intent&&prior.textContent===action.textContent&&prior.disabled===action.disabled)
    prior.onclick=action.onclick;
   else prior.replaceWith(action);
  }else card.append(sub,action);
  const refill=previous?.querySelector('button[data-supply]');
  if(separate&&owned){
   const pack=itemsByCategory('弹药').find(row=>row.ammo===separate);
   if(pack){
    if(refill?.dataset.supply===pack.id){
     refill.disabled=pendingSupply.has(pack.id);
     return card;
    }
    const supply=button('领配套弹药 ×'+pack.pack,checkedControl(
     bag=>!pendingSupply.has(pack.id)&&!weaponConfiscated(spec,bag)&&
      !!(bag?.items?.[spec.id]||Number(bag?.gear?.owned?.[spec.id]||0)>0),
     ()=>post('issue',{model:pack.id})));
    supply.type='button';supply.dataset.supply=pack.id;supply.disabled=pendingSupply.has(pack.id);
    card.append(supply);
   }
  }
  refill?.remove();
  return card;
 }
 function fillGearGrid(host,cards,a,me,retain){
  const specs=cards.map(card=>catalogItem(card.id)).filter(Boolean);
  const gridBefore=retain&&host.firstElementChild;
  if(specs.length&&gridBefore?.classList?.contains('combat-catalog-grid')&&
     gridBefore.children.length===specs.length&&specs.every((spec,i)=>{
      const row=gridBefore.children[i];
      return row.dataset.model===spec.id&&row.children[2]?.tagName==='SMALL'&&
       row.children[3]?.tagName==='BUTTON';
     })){
   specs.forEach((spec,i)=>gearCard(spec,a,me,false,gridBefore.children[i]));
   return;
  }
  host.replaceChildren();
  const grid=document.createElement('div');
  grid.className='combat-catalog-grid';
  if(!specs.length){
   const empty=document.createElement('p');
   empty.className='combat-gear-empty';
   empty.textContent='还没有已拥有的作战装备。打开「军械库」领取。';
   host.append(empty);
   return;
  }
  for(const spec of specs)grid.append(gearCard(spec,a,me,false));
  host.append(grid);
 }
 function renderEquippedBar(a,me,retain){
  const host=document.getElementById('equippedSlots');
  if(!host)return;
  const slots=equippedSlots(a,me);
  if(!retain||host.children.length!==slots.length)host.replaceChildren();
  for(const [i,slot] of slots.entries()){
   const prior=host.children[i];
   const model=slot.id||'';
   if(prior&&prior.dataset.slot===slot.slot&&prior.dataset.modelKey===model&&
      (prior.firstElementChild?.textContent===slot.name||slot.slot==='weapon'&&!slot.equipped)&&
      !!prior.querySelector('button')===slot.equipped){
    const off=prior.querySelector('button');
    if(off){
     off.textContent='卸下';
     off.disabled=pendingArmor.has(slot.id);
     if(slot.slot==='weapon')handControl(off,slot.id);
    }
    continue;
   }
   const row=document.createElement('div');
   row.dataset.modelKey=model;
   row.className='equipped-slot';
   row.dataset.slot=slot.slot;
   const label=document.createElement('span');
   label.textContent=slot.name;
   row.append(label);
   if(slot.equipped){
    const off=document.createElement('button');
    off.type='button';
    off.textContent='卸下';
    off.disabled=pendingArmor.has(slot.id);
    if(slot.slot==='weapon')handControl(off,slot.id);
    off.onclick=checkedControl((bag,actor)=>equippedSlots(bag,actor).some(current=>
     current.slot===slot.slot&&current.equipped&&current.id===slot.id),
     ()=>post('stow',{model:slot.id||undefined}));
    row.append(off);
   }
   if(prior)prior.replaceWith(row);else host.append(row);
  }
 }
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
 const combatShotOp=op=>op==='fire'||op==='throw'||op==='strike';
 const fireSyncGapMs=command=>{
  const delay=weaponFireDelayMs(command?.model);
  return Math.max(80,delay-20);
 };
 async function pumpCombat(){
  if(combatPumping||heldShots.size)return;
  combatPumping=true;
  try{
   while(combatQueue.length){
    const job=combatQueue[0];
    const op=job.command?.op;
    if(!job.command.mounted&&combatShotOp(op)&&(!job.valid||job.valid())){
     const wait=nextServerShot-performance.now();
     if(wait>0){await new Promise(r=>setTimeout(r,job.valid?Math.min(40,wait):wait));continue}
    }
    let result;
    try{result=(!job.sameOwner()||job.valid&&!job.valid())?{cancelled:true}:await submit(job.command,job.valid,job.flight,job.sameOwner)}catch{result={error:'未能确认本次操作，请核对库存后再试'}}
    if(result==null&&job.flight?.single)result={error:'本次操作未确认，请核对弹量。'};
    if(result==null&&job.command.mounted)result={error:'主炮操作未确认，请核对弹量。'};
    if(result==null){
     if((job.unsent=(job.unsent||0)+1)<25){await new Promise(r=>setTimeout(r,40));continue}
     result={error:'同步繁忙，请核对库存后再试'};
    }
    if(!job.flight?.single&&!job.command.mounted&&result?.error&&/发射动作/.test(result.error)&&combatShotOp(op)){
     job.tries=(job.tries||0)+1;
     nextServerShot=Math.max(nextServerShot,performance.now()+80);
     if(job.tries<10){await new Promise(r=>setTimeout(r,80));continue}
    }
    combatQueue.shift();
    combatInFlight=Math.max(0,combatInFlight-1);
    if(result?.cancelled||job.hand&&!job.sameOwner()){
     if(!combatQueue.length)optimistic=null;
     job.resolve(null);update();continue;
    }
    if(combatShotOp(op)&&!result?.error){
     // Time already spent awaiting the accepted POST counts towards its interval.
     nextServerShot=job.flight?.sent?job.flight.sentAt+weaponFireDelayMs(job.command.model):
      performance.now()+fireSyncGapMs(job.command);
    }
    if(result?.error){
     if(!combatQueue.length)optimistic=null;
     notice(result.error);
    }
    else if(result?.me?.armory&&optimistic){
     const server=result.me.armory;
     if(!combatQueue.length)optimistic=null;
     else if(server.selected===optimistic.selected){
      const model=server.selected,serverRounds=server.items?.[model]?.rounds;
      if(!Number.isFinite(optimistic.rounds?.[model])||serverRounds===optimistic.rounds[model])optimistic=null;
     }
    }
    job.resolve(result);
    if(job.command.type==='armory'&&!panel.open)update(true);
   }
  }finally{combatPumping=false}
 }
 // A held pulse is either sent while still held, or discarded. No
 // automatic retries and no unsent backlog behind a slow acknowledgement.
 async function sendHeld(command,valid,flight){
  if(combatInFlight||heldShots.size>=2||!valid())return null;
  if(heldShots.size&&(!(combatHeld()?.rounds>1)||
     [...heldShots].some(f=>!f.sent||!f.current()||f.burstKey!==flight.burstKey)))return null;
  heldShots.add(flight);
  try{
   const result=await submit(command,valid,flight);
   if(result?.cancelled){
    // Release only this unsent reservation. Preserve the dispatch floor
    // even if an earlier shot is still returning under the same sight.
    if(!flight.sent&&result.readingOverview&&flight.reservedUntil===nextLocalShot&&flight.current()){
     readingOverview=result.readingOverview;
     nextLocalShot=nextServerShot;
    }
    return null;
   }
   // A definite cooldown refusal consumes this input, not the hold.
   if(result?.error==='请等发射动作结束')return flight.single?result:null;
   if(!result||result.error){
    if(valid()){
     if(!flight.single||flight.burstKey.joined===burst)stopAuto('map');
     notice(result?.error||'发射未确认，正在核对弹量。')
    }
    return result||null;
   }
   return result;
  }catch{
   if(valid()){
    if(!flight.single||flight.burstKey.joined===burst)stopAuto('map');
    notice('发射未确认，正在核对弹量。')
   }
   return null;
  }finally{
   heldShots.delete(flight);
   if(!heldShots.size)pumpCombat();
   update(true);
  }
 }
 function queueCombat(command,valid,flight,hand=false){
  if(flight?.burstKey)return sendHeld(command,valid,flight);
  return new Promise(resolve=>{
   const initial=snapshot(),owner=ownerScope(),epoch=viewEpoch;
   const cid=initial?.me?.cid,generation=initial?.me?.generation??initial?.life?.generation;
   const sameOwner=()=>{
    const data=snapshot();
    return standalone||!!owner&&ownerScope()===owner&&cid===data?.me?.cid&&epoch===viewEpoch&&
     generation===(data?.me?.generation??data?.life?.generation)&&!document.hidden;
   };
   combatQueue.push({command,resolve,valid,flight,sameOwner,hand});
   combatInFlight++;
   pumpCombat();
  });
 }
 async function post(op,fields={},valid,flight){
  const combat=['fire','throw','strike','reload'].includes(op);
  const queued=combat||['equip','stow','issue','use','unequip'].includes(op);
  if(!queued&&pending){
   if(op==='surrender'||op==='release'){
    notice('正在同步，马上停下配合…');
    const started=performance.now();
    while(pending&&performance.now()-started<2500)await new Promise(resolve=>setTimeout(resolve,40));
    if(pending){notice('正在同步，请再点一次停下配合');return null}
   }else return null;
  }
  const spec=catalogItem(fields.model);
  const armor=(spec?.kind==='armor'||spec?.kind==='immunity'||spec?.id==='riotshield')&&['issue','equip','stow','unequip'].includes(op);
  const supply=op==='issue'&&spec?.kind==='ammo';
  if(supply&&pendingSupply.has(spec.id))return null;
  if(armor&&pendingArmor.has(spec.id))return null;
  const hand=handItem(fields.model)&&['equip','issue','stow','unequip'].includes(op);
  if(hand&&pendingHand())return null;
  const using=op==='use'&&spec?.kind==='consumable'?useKey(spec.id):null;
  if(using&&pendingUse.has(using))return null;
  let change;
  if(!queued)pending=true;
  try{
   if(using){
    pendingUse.add(using);
    if(panel.open)render();
   }
   if(supply){
    pendingSupply.add(spec.id);
    if(panel.open)render();
   }
   if(armor){
    const verb=op==='stow'||op==='unequip'?'卸下':'穿戴';
    const progress='正在'+verb+spec.name+'…';
    pendingArmor.set(spec.id,progress);
    if(panel.open){
     // Mark the tapped control now. Repainting every catalog canvas here
     // would block both the next frame and the actual POST.
     const card=panel.querySelector('.combat-gear-card[data-model="'+spec.id+'"] button');
     if(card){card.disabled=true;card.textContent=verb+'中…'}
     const row=equippedSlots(rawInventory(),actor()).find(slot=>slot.id===spec.id);
     const off=row&&panel.querySelector('.equipped-slot[data-slot="'+row.slot+'"] button');
     if(off){off.disabled=true;off.textContent=verb+'中…'}
     document.getElementById('armoryResult').textContent=progress;
    }
   }
   if(hand){
    const stow=op==='stow'||op==='unequip';
    const verb=stow?'卸下':op==='issue'?'领取':'装备';
    const model=fields.model;
    change=handChange={model,owner:bagOwner(),epoch:viewEpoch,label:verb+'中…',
     message:'正在'+verb+models[model].name+'…',selected:stow?null:model};
    lastResult='';
    if(panel.open){
     for(const b of panel.querySelectorAll('button[data-hand-item]'))handControl(b,b.dataset.handItem);
     document.getElementById('armoryResult').textContent=handChange.message;
    }
   }
   if(op==='surrender')notice('正在停下配合…');
   const result=queued?await queueCombat({type:'armory',op,...fields},valid,flight,hand):await submit({type:'armory',op,...fields});
   if(using){
    pendingUse.delete(using);
    if(using!==useKey(spec.id))return null;
   }
   if(hand&&(change!==pendingHand()||change.epoch!==viewEpoch||!result))return null;
   lastHandOwner=change?.owner??null;
   lastResult=result?.error||result?.me?.history?.[0]||(!result?.error&&result?.me
    ?(op==='stow'||op==='unequip'?'已卸下':op==='use'?'已使用 '+(spec?.name||fields.model||'物品'):op==='equip'||op==='issue'?'已装备 '+(spec?.name||fields.model||'装备'):'已完成')
    :queued?(result?.error||lastResult||''):'正在同步，请再试一次');
   if(supply){
    pendingSupply.delete(spec.id);
    if(!result?.error&&result?.me?.armory)lastResult=spec.name+' · 库存 '+reserveAmmo(result.me.armory,spec.ammo)+' 发';
   }
   if(!result?.error&&op==='issue'&&catalogItem(fields.model)?.kind==='vehicle')parkVehicle(fields.model);
   if(armor)pendingArmor.delete(spec.id);
   if(hand&&handChange===change)handChange=null;
   if(panel.open)render();
   else if(!combat&&(op!=='police'||result?.error)&&lastResult&&lastResult!=='已发射')notice(lastResult);
   if((op==='surrender'||op==='release')&&result?.error)notice(result.error);
   if((op==='surrender'||op==='release')&&!result)notice('案件状态尚未确认，请稍后重试');
   return result;
  }finally{
   if(!queued)pending=false;
   if(using&&pendingUse.delete(using)&&panel.open)render();
   if(supply&&pendingSupply.delete(spec.id)&&panel.open)render();
   if(armor&&pendingArmor.delete(spec.id)&&panel.open)render();
   if(hand&&handChange===change){handChange=null;if(panel.open)render()}
  }
 }
 function armorStamp(data){
  const me=data?.me;
  if(!me||data.paused)return null;
  const worn=me.wornArmor??me.vitals;
  const pieces=[worn?.armor?.head?.key,worn?.armor?.torso?.key,worn?.riotShield?.key];
  return JSON.stringify([data.visualReturnScope,me.cid,me.generation??data.life?.generation,me.armory?.selected,
   !!me.armory?.items?.[me.armory?.selected],me.armory?.gear?.worn?.immunity,...pieces.map(id=>{
   const state=armorPanelState(me,catalogItem(id));
   return [id,state.durability?.value,state.durability?.max];
  })]);
 }
 function render(){
  const adjunct=document.getElementById('armoryTrade');
  adjunct.replaceChildren();
  const data=snapshot(), a=data?.me?.armory;
  if(lastHandOwner&&lastHandOwner!==bagOwner(data))lastResult='';
  const owner=panelOwner(data);
  const retain=panel.open&&!!owner&&owner===renderedBag;
  renderedBag=owner;
  renderedEquipmentSnapshot=data;renderedArmorStamp=armorStamp(data);
  controls.replaceChildren();
  for(const button of filters.querySelectorAll('button'))button.setAttribute('aria-pressed',String(family===button.textContent));
  cases.replaceChildren();
  document.getElementById('armoryResult').textContent=pendingHand()?.message??pendingArmor.values().next().value??lastResult;
  document.getElementById('armorySummary').textContent=!data?.me?'共享世界未连接':data.paused?'世界时钟已暂停':
   '通用零件 '+(a?.parts||0)+' · 社会信誉 '+(a?.reputation??100)+' · 通缉 '+(a?.case?.level??0)+(a?.gear?.worn?.immunity?' · 免通缉':'');
  if(!data?.me||data.paused){
   if(!data?.me)lastResult='';
   // A signed-out/loading frame cannot leave the prior private loadout on
   // screen. Wait for the next current-character snapshot instead.
   for(const id of ['equippedSlots','ownedGear','combatCatalog','armorySupply','armoryResult'])
    document.getElementById(id)?.replaceChildren();
   return;
  }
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
  const wearer=data.me;
  renderEquippedBar(a,wearer,retain);
  const ownedHost=document.getElementById('ownedGear');
  const catalogHost=document.getElementById('combatCatalog');
  const catalogTab=armoryTab==='catalog';
  const kitTabs=document.getElementById('kitCategoryTabs');
  if(kitTabs)kitTabs.hidden=catalogTab;
  if(ownedHost){
   ownedHost.hidden=catalogTab;
   if(catalogTab)ownedHost.replaceChildren();
   else{
    const cards=filterEquipmentTab(catalogEquipmentCards(a,wearer,{ownedOnly:true}),ownedTab==='pocket'?'none':ownedTab);
    fillGearGrid(ownedHost,cards,a,wearer,retain);
   }
  }
  const kitTools=document.getElementById('kitTools');
  if(kitTools)kitTools.hidden=ownedTab!=='pocket'||catalogTab;
  const ownedHostEl=document.getElementById('ownedGear');
  if(ownedHostEl&&!catalogTab)ownedHostEl.hidden=ownedTab==='pocket';
  for(const id of ['kitLoans','kitOther','armoryMarket','armoryCases','armorySupply']){
   const node=document.getElementById(id);
   if(node)node.hidden=ownedTab!=='pocket'||catalogTab;
  }
  if(catalogHost){
   catalogHost.hidden=!catalogTab;
   catalogHost.replaceChildren();
   if(catalogTab){
    for(const category of catalogCategories){
     const title=document.createElement('h3');title.textContent=category;catalogHost.append(title);
     const row=document.createElement('div');row.className='combat-catalog-grid';
     for(const spec of itemsByCategory(category)){
      if(spec.id==='superwalk'||spec.id==='fists')continue;
      row.append(gearCard(spec,a,wearer,true));
     }
     catalogHost.append(row);
    }
   }
  }
  if(filters)filters.hidden=!catalogTab;
  controls.hidden=!catalogTab;
  if(catalogTab){
   for(const [model,spec] of Object.entries(models)){
    if(family!=='全部'&&family!==spec.family)continue;
    if(!['制式','土制'].includes(spec.family)&&!a?.items[model])continue;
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
     tools.append(handControl(button(a.selected===model?'卸下':'装备',()=>post(a.selected===model?'stow':'equip',{model})),model),palette,
      button(item.trim?'卸下外壳':'装上外壳 · 1 零件',()=>post('finish',{model,finish:item.finish,trim:!item.trim})),
      button('丢弃',()=>post('drop',{model})));
    }else if(['制式','土制'].includes(spec.family)){
     tools.append(button('组装 · '+spec.parts+' 零件',()=>post('assemble',{model})));
     if(local)tools.append(button('地下购买 · '+spec.cost+' 元',()=>post('buy',{model})),
      button('从储物箱偷取',()=>post('steal',{model})));
    }else{
     tools.append(handControl(button('领取并装备',()=>post('issue',{model})),model));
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
 panel.addEventListener('close',()=>update(true));
 open.onclick=()=>{if(inCustody(inventory()?.case))return;cancelInput();clear();render();panel.showModal()};
 function choose(point){
  aim=[point[0],point[1]];
  aimRoom=position().room;
  manualPinned=true;
  lockTarget=null;
  cursor=null;
 }
 const twoStep=()=>!standalone&&(!drivingCannon()||!!mounted())&&!throwing()&&!melee()&&!tossing;
 const tapScope=()=>{
  if(!twoStep()||!canUse()||!holdingCombat())return null;
  const owner=mapScope(),item=combatHeld();
  if(!owner||!item||item.pending)return null;
  const data=snapshot();
  return JSON.stringify([owner,data?.me?.cid,data?.me?.generation??data?.life?.generation,position().room,item.model,item.id??null])
 };
 // A tap can lead directly into a sweep within the same armed sight.
 // Invalidate the handoff on every new sight, even for the same weapon.
 const blockedShot='状态核对中，本次未发射。';
 const pendingShot='上一发尚未确认，本次未发射。';
 let blockedSequence=0;
 const showBlockedShot=()=>{blockedSequence++;notice(
  [...heldShots].some(f=>f.sent)||combatQueue[0]?.flight?.sent?pendingShot:blockedShot)};
 const aimHint=()=>isAutoFire(combatHeld()?.model)?'已瞄准，点画面任意处开火，按住拖动扫射。':'已瞄准，点画面任意处开火。';
 let sight=null;
 const mapTrigger=standalone?null:bindTapAim(document.getElementById('game'),{
  scope:tapScope,primaryOnly:false,canPress:()=>canMapPress()&&(!holdingFire||fireSource==='map'),auto:()=>isAutoFire(combatHeld()?.model),
  reticle:()=>manualPinned&&aim&&aimRoom===position().room?projectAim(aim):null,
  aim:e=>{
   if(holdingFire&&fireSource!=='map')return false;
   const point=aimPoint(e);
   if(!point?.every(Number.isFinite))return false;
   sightPulseUntil=performance.now()+80;
   choose(point);return true
  },
  fire:pressInfo=>{
   sightPulseUntil=performance.now()+80;
   // Traverse the turret without spending a shell on release.
   if(drivingCannon()&&(!pressInfo||pressInfo.dragged||!(pressInfo.duration>=0&&pressInfo.duration<400)))return;
   const key=tapScope(),epoch=viewEpoch,gesture=inputEpoch,origin=sight;
   const valid=()=>!!key&&origin===sight&&mapTrigger.armed()&&key===tapScope()&&canMapPress()&&!document.hidden&&epoch===viewEpoch&&gesture===inputEpoch;
   if(!valid())return;
   if(!isAutoFire(combatHeld()?.model)){
    // Single shots are never buffered behind another command.
    fire(valid,true);return
   }
   const lead=singleLead();
   if(combatInFlight||heldShots.size&&(!lead?.sent||!(combatHeld()?.rounds>1))){
    showBlockedShot();return
   }
   fire(valid,true,lead?.burstKey??{sight:origin})
  },start:()=>startAuto('map'),stop:()=>stopAuto('map'),
  ready:()=>{sight={};notice(aimHint());update()}
 });
 function trajectory(){
  const pos=position(),raw=targetPoint(),target=tossing||firstPerson()||manualPinned||!autoTargetEnabled?raw:lockPoint(raw);
  let dx=target[0]-pos.x,dy=target[1]-pos.y;
  const limit=tossing||throwing()?throwPreview(pos,{x:target[0],y:target[1]},snapshot()?.me.fitness??50).maxRange:(models[combatHeld()?.model]?.range||catalogItem(combatHeld()?.model)?.range||200);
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
 // A trigger press may animate the hands immediately. Only an accepted
 // event can produce a projectile, muzzle light, case or environmental mark.
 function trigger(item){
  const spec=catalogItem(item.model);
  if(!spec?.cannon&&!spec?.explosive&&spec?.kind!=='throwable'){
   lastFxShot={model:item.model,triggered:true,owner:ownerScope(),room:position().room};lastFxAt=performance.now();
   if(!displayFxReducedMotion())shakeAt=lastFxAt;
   return lastFxAt;
  }
 }
 function fire(valid,single=false,burstKey=null){
  if(!canUse())return;
  // A footing refresh may move actual dispatch later than the tap.
  // Do not reserve a new interval before the previous one expires.
  if(drivingCannon()&&(combatInFlight||heldShots.size||performance.now()<Math.max(nextLocalShot,nextServerShot))){
   notice('主炮尚未就绪。');return
  }
  // Keyboard and button taps use the same live ownership checks as map
  // taps. No key repeat or late dispatch after a blur, exit or role change.
  if(!standalone&&!burstKey&&!tossing&&!throwing()&&!melee()){
   if(combatInFlight||heldShots.size){showBlockedShot();return}
   if(typeof valid!=='function'){
    const view=viewEpoch,input=inputEpoch,who=ownerScope(),room=position().room,
     model=combatHeld()?.model,mount=drivingCannon();
    single=true;
    valid=()=>!document.hidden&&viewEpoch===view&&inputEpoch===input&&who===ownerScope()&&
     room===position().room&&combatHeld()?.model===model&&mount===drivingCannon()&&canUse();
   }
  }
  if(performance.now()<((burstKey||single)?Math.max(nextLocalShot,nextServerShot):nextLocalShot))return;
  if(burstKey&&readingOverview){
   if(readingOverview()){
    if(single)showBlockedShot();
    return;
   }
   readingOverview=null;
  }
  const item=combatHeld(),{dx,dy}=trajectory();
  if(item?.pending){notice('正在核对已装备物品');return}
  if(tossing){
   if(Math.hypot(dx,dy)<8){notice('这里太近了，换一个落点');return}
   const {firm,ticket}=carried();
   queueCombat({type:'throwObject',firm,ticket,dx,dy}).then(result=>{
    if(result?.error)notice(result.error);
   });
   return;
  }
  if(throwing()){
   nextLocalShot=performance.now()+weaponFireDelayMs(item.model);
   post('throw',{model:item.model,dx,dy,seed:item.model+':'+Math.round(dx)+':'+Math.round(dy)+':'+localSeq});
   return;
  }
  if(melee()){
   nextLocalShot=performance.now()+weaponFireDelayMs(item.model);
   lastFxShot={model:item.model,dx,dy,x:position().x,y:position().y,at:performance.now(),item,melee:true};
   lastFxAt=performance.now();
   onStreetShot?.({model:item.model,dx,dy,x:position().x,y:position().y,melee:true});
   post('strike',{model:item.model,dx,dy});
   return;
  }
  if(!item)return;
  if(item.mounted&&Math.hypot(dx,dy)<1){notice('请把准星移出车身中心。');return}
  if(!Number.isSafeInteger(item.rounds)||item.rounds<1){
   stopAuto();
   const ammo=catalogItem(item.model)?.ammo||item.ammo;
   notice(reserveAmmo(inventory(),ammo)>0?'请先装填'+ammo:'请在军械库单独领取'+(ammo||'弹药'));
   return;
  }
  nextLocalShot=performance.now()+weaponFireDelayMs(item.model);
  if(typeof valid!=='function')trigger(item);
  // In a sustained burst use confirmed ammunition. A cancelled pulse
  // must not show an extra spent round or overwrite an in-flight reload.
  if(typeof valid!=='function'&&!item.mounted&&item.model)touchOptimistic({rounds:{[item.model]:Math.max(0,item.rounds-1)}});
  const epoch=viewEpoch,sound=beep(),place=position().room,owner=ownerScope(),actor=snapshot();
  const prior=actor?.me?.armory?.lastShot,cid=actor?.me?.cid,generation=actor?.me?.generation??actor?.life?.generation;
  const sameActor=data=>data?.me?.cid===cid&&(data?.me?.generation??data?.life?.generation)===generation;
  // Keep the request id and feedback local to this input across a footing
  // refresh or an explicit rate refusal. Never predict damage or ammunition.
  const flight=typeof valid==='function'?{id:crypto.randomUUID(),sent:false,burstKey,reservedUntil:nextLocalShot,blockedSequence,
   // A tap fires along its own sight. A live sweep samples its newest
   // position immediately before the actual POST.
   single,direction:single?()=>({dx,dy}):trajectory,
   ready:()=>!(single||burstKey)||performance.now()>=nextServerShot,
   accepts:data=>sameActor(data)&&!!data?.me?.armory&&data?.paused===false,
   current:()=>epoch===viewEpoch&&owner===ownerScope()&&position().room===place&&
    combatHeld()?.model===item.model&&sameActor(snapshot()),
   dispatch(){
    const first=!this.sent;
    this.sent=true;
    this.sentAt=performance.now();
    if(burstKey)nextServerShot=this.sentAt+weaponFireDelayMs(item.model);
    if(first&&valid()&&this.current()){
     // A later dispatch supersedes only our own rejection. Leave
     // new street, custody and other action messages untouched.
     if(this.blockedSequence===blockedSequence&&[blockedShot,pendingShot].includes(document.getElementById('status')?.textContent))
      notice(aimHint());
     if(item.mounted){
      // Move the barrel as soon as fetch accepts this input. Keep the
      // shell, blast, smoke and spent round on the original receipt.
      lastFxShot={model:item.model,triggered:true,owner,room:place,sameActor};
      lastFxAt=this.sentAt;
     }else this.recoilAt=trigger(item);
     sound();
    }
   }
  }:null;
  post('fire',{model:item.model,dx,dy,mounted:!!item.mounted,seq:optimistic?.seq},flight?valid:null,flight).then(result=>{
   // A cancelled, never-dispatched tap did not spend a firing interval.
   if(single&&flight&&!flight.sent&&flight.current()&&flight.reservedUntil===nextLocalShot)
    nextLocalShot=nextServerShot;
   if(single&&valid()){
    if(result?.error==='请等发射动作结束')notice(result.error);
    else if(!result&&!flight?.sent)showBlockedShot();
   }
   if(!result||result.error||ownerScope()!==owner||position().room!==place)return;
   if(!standalone&&(!sameActor(result)||!sameActor(snapshot())))return;
   const key=result.me?.armory?.lastShot;
   if(!key||key===prior)return;
   let confirmed=result.armorySignals?.find(e=>e.key===key);
   if(!confirmed||confirmed.kind!=='shot'||confirmed.room!==place)return;
   // Legacy owned records may carry their identity only in the catalog
   // key. Never infer a model from nearby shots or a different selection.
   const a=result.me.armory,owned=a.items?.[item.model];
   if(!item.mounted&&confirmed.item&&confirmed.item.model==null&&confirmed.model==null&&
      a.selected===item.model&&owned&&owned.model==null&&Number.isSafeInteger(owned.rounds)&&
      owned.rounds===item.rounds-1){
    confirmed={...confirmed,item:{...confirmed.item,model:item.model}};
   }
   if(confirmed.item?.model!==item.model)return;
   if(epoch===viewEpoch&&!document.hidden&&owner&&!item.mounted&&
      !presented.has(key)&&!receipts.has(key)&&[confirmed.x,confirmed.y,confirmed.dx,confirmed.dy].every(Number.isFinite)){
    if(receipts.size>=12)receipts.delete(receipts.keys().next().value);
    receipts.set(key,{owner,place,confirmed,recoilAt:flight?.recoilAt,received:performance.now(),sameActor});
   }
   if(!flight?.sent)sound();
   if(!flight?.older)onStreetShot?.({...confirmed,model:item.model,melee:false});
  });
  update();
 }
 function reload(){
  if(drivingCannon()&&(combatInFlight||heldShots.size)){notice('主炮操作确认中。');return}
  cancelInput();
  const item=combatHeld();
  if(!item||throwing()||melee())return;
  const size=magazineSize(item.model),have=item.rounds??0,ammo=catalogItem(item.model)?.ammo||item.ammo;
  const loaded=Math.min(Math.max(0,size-have),reserveAmmo(inventory(),ammo)||0);
  if(loaded>0&&!item.mounted){
   touchOptimistic({rounds:{[item.model]:have+loaded}});
   update();
  }
  post('reload',{model:item.model,mounted:!!item.mounted,seq:optimistic?.seq});
 }
 // Only an outstanding tap under this exact sight may be followed
 // by another deliberate tap or handed to one subsequent hold.
 function singleLead(){
  if(!sight||heldShots.size!==1)return null;
  const [lead]=heldShots;
  return lead.single&&lead.current()&&lead.burstKey?.sight===sight&&
   !lead.burstKey.joined?lead:null;
 }
 // Schedule against the actual local cooldown.
 function startAuto(source){
  if(holdingFire||!canUse()||document.hidden||(source!=='map'&&mapTrigger?.pressed()))return;
  const model=combatHeld()?.model,room=position().room,scope=source==='map'?tapScope():null;
  if(!model||!isAutoFire(model)||tossing||throwing()||melee()){fire();return}
  const token=++burst,owner=ownerScope(),mount=drivingCannon();
  // Reserve the tap even if it is waiting for a footing read. The
  // pulse still requires dispatch, ammunition and the weapon interval.
  const lead=source==='map'?singleLead():null;
  const burstKey=source==='map'?(lead?.burstKey??{}):null;
  if(lead)burstKey.joined=token;
  holdingFire=true;fireSource=source;
  const valid=()=>token===burst&&holdingFire&&fireSource===source&&!document.hidden&&
   owner===ownerScope()&&mount===drivingCannon()&&position().room===room&&canUse()&&
   combatHeld()?.model===model&&!tossing&&!throwing()&&!melee()&&
   (source!=='map'||!!scope&&scope===tapScope()&&canMapPress());
  const pulse=()=>{
   if(token!==burst||!holdingFire||fireSource!==source)return;
   // Bound prediction under slow acknowledgements. No queued burst on release.
   if(!valid()){stopAuto(source);return}
   const active=heldShots.size;
   // The second pulse must use a different real input interval and a
   // confirmed spare round under this sight and trigger sequence.
   if(!combatInFlight&&performance.now()>=Math.max(nextLocalShot,nextServerShot)&&
      (!active||active===1&&burstKey&&combatHeld()?.rounds>1&&
       [...heldShots].every(f=>f.sent&&f.burstKey===burstKey)))fire(valid,false,burstKey);
   if(holdingFire&&fireSource===source){
    // Observe a released reservation on the next held pulse. A tap
    // never schedules a pulse. No new input work while the read is busy.
    const checking=burstKey&&(readingOverview||[...heldShots].some(f=>!f.sent));
    const delay=Math.max(16,Math.ceil(nextLocalShot-performance.now()));
    autoTimer=setTimeout(pulse,checking?80:delay);
   }
  };
  pulse()
 }
 function stopAuto(source){
  if(source!=null&&source!==fireSource)return;
  burst++;holdingFire=false;fireSource=null;clearTimeout(autoTimer);autoTimer=0
 }
 const directAim=()=>twoStep()&&canMapPress()&&holdingCombat();
 const canvasSurface=document.getElementById('game');
 const defaultLabel=canvasSurface.getAttribute('aria-label')||'';
 let controlMode='';
 function describeControls(){
  const mode=!directAim()?'walk':isAutoFire(combatHeld()?.model)?'auto':'single';
  if(mode===controlMode)return;
  controlMode=mode;
  canvasSurface.setAttribute('aria-label',mode==='walk'?defaultLabel:
   '点地图瞄准，再点画面任意处朝准星开火。'+(mode==='auto'?'按住拖动扫射，松手停火。':'')+'左侧摇杆移动。');
 }
 pad.addEventListener('pointerdown',e=>{
  if(!canUse()||directAim()||e.button>0||holdingFire||mapTrigger?.pressed())return;
  e.stopImmediatePropagation();
  pad.setPointerCapture?.(e.pointerId);
  if(isAutoFire(combatHeld()?.model)&&!throwing()&&!melee())startAuto(e.pointerId);
  else fire();
 },true);
 pad.addEventListener('pointerup',e=>{if(fireSource===e.pointerId){e.stopImmediatePropagation();stopAuto(e.pointerId)}},true);
 for(const type of ['pointercancel','lostpointercapture'])pad.addEventListener(type,e=>stopAuto(e.pointerId),true);
 pad.addEventListener('click',e=>{if(canUse())e.stopImmediatePropagation()},true);
 if(reloadPad)reloadPad.onclick=()=>reload();
 addEventListener('keydown',e=>{
  if(e.code==='Escape')cancelInput();
  if(e.code==='Escape'&&tossing&&available()){tossing=false;update();return}
  if(!canUse()||e.code!=='KeyJ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.isContentEditable||e.target?.matches?.('input,select,textarea'))return;
  e.preventDefault();e.stopImmediatePropagation();startAuto('keyboard')
 },true);
 addEventListener('keyup',e=>{if(e.code==='KeyJ')stopAuto('keyboard')},true);
 function cancelInput(){
  sightPulseUntil=0;inputEpoch++;sight=null;readingOverview=null;mapTrigger?.reset();stopAuto();
 }
 addEventListener('blur',cancelInput);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearReceipts();cancelInput()}});
 document.getElementById('game').addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||mapTrigger?.pressed()||mapTrigger?.armed())return;
  if(manualPinned&&holdingCombat()&&Math.hypot(e.movementX||0,e.movementY||0)>0)manualPinned=false;
  cursor={clientX:e.clientX,clientY:e.clientY};
  aimRoom=position().room;
  if(!manualPinned)aim=null;
 });
 const surrender=document.getElementById('surrender');
 async function cooperate(){
  if(caseSubmitting||pending||document.hidden)return;
  const c=inventory()?.case;
  if(!c)return;
  const leave=inCustody(c);
  const hearing=c.stage==='criminalHold';
  const due=hearing?c.hearing:leave?c.until:c.arrival;
  const sample=caseClock();
  if(!standalone&&(!sample||sample.paused||!Number.isFinite(due)||sample.confirmed<due))return;
  cancelInput();clear();caseSubmitting=true;
  notice(hearing?'正在核对审理结果…':leave?'正在办理离所…':'正在停下配合…');
  try{
   const help=c.stage==='custody'?document.getElementById('custodyHelp'):null;
   if(help)help.textContent='正在办理离所…';
   let result;
   try{
    result=await post(leave?'release':'surrender',hearing?{hearing:due}:{});
   }catch(error){
    if(!help)throw error;
   }
   if(help?.isConnected&&(!result||result.error)){
    help.textContent=(result?.error||'暂未收到离所确认')+'，稍后自动重试。';
   }
   if(!result||result.error)refreshWorld();
  }finally{
   caseSubmitting=false;
   nextCaseAttempt=performance.now()+4000;
  }
 }
 surrender.onclick=cooperate;
 for(const id of ['pocket','equipmentShortcut']){
  document.getElementById(id)?.addEventListener('click',event=>{
   if(!inCustody(inventory()?.case))return;
   event.preventDefault();event.stopImmediatePropagation();
  },true);
 }
 function update(hudOnly=false){
  mapTrigger?.check();describeControls();
  const frame=snapshot();
  if(panel.open&&frame!==renderedEquipmentSnapshot){
   renderedEquipmentSnapshot=frame;
   if(armorStamp(frame)!==renderedArmorStamp||panelOwner(frame)!==renderedBag)render();
  }
  const a=inventory(),c=a?.case,pos=position();
  const sample=c&&!standalone?caseClock():null;
  const now=sample?.world??(standalone?clock():frame?.now);
  const confirmed=sample?.confirmed??(standalone?now:null);
  const unit=sample?sample.rate*1000:standalone?seconds:0;
  const ready=Number.isFinite(confirmed)&&unit>0&&!document.hidden;
  const detained=inCustody(c);
  document.body.classList.toggle('case-held',detained);
  const restricted=c?.stage==='custody';
  document.body.classList.toggle('case-admin',restricted);
  const foot=document.getElementById('status');
  if(!restricted)document.getElementById('custodyHelp')?.remove();
  if(restricted&&foot&&!document.getElementById('custodyHelp')){
   const help=document.createElement('p');help.id='custodyHelp';help.setAttribute('role','status');
   help.textContent='暂时不能移动或使用装备。到期自动办理离所。';
   foot.after(help);
  }
  if(detained){if(holdingFire||mapTrigger?.pressed())cancelInput();optimistic=null}
  surrender.disabled=caseSubmitting||pending;
  open.hidden=true;
  if(!carried()||combatHeld())tossing=false;
  throwMode.hidden=!available()||!carried()||!!combatHeld();
  throwMode.setAttribute('aria-pressed',String(tossing));
  const canvas=document.getElementById('game');
  const state=String(!!aiming());
  if(canvas.dataset.aiming!==state)canvas.dataset.aiming=state;
  if(canUse()&&!directAim()){
   pad.hidden=false;
   pad.toggleAttribute('data-sidearm',!tossing);
   pad.toggleAttribute('data-throw',tossing);
   pad.firstElementChild.textContent=tossing||throwing()?'投掷':melee()?'挥击':'发射';
   pad.setAttribute('aria-label',pad.firstElementChild.textContent);
  }else if(pad.hasAttribute('data-sidearm')||pad.hasAttribute('data-throw')){
   delete pad.dataset.sidearm;delete pad.dataset.throw;
   pad.hidden=true;pad.firstElementChild.textContent='使用';pad.setAttribute('aria-label','使用手持物品')
  }
  const cannon=mounted();
  const fireState=cannon||fireButtonState(inventory());
  const combatHud=!!available()&&!!fireState.visible;
  // Keep driving controls (notably brake) and ordinary exit layout on
  // the tank. Keep the reload control clear of the brake.
  const driverHud=!!cannon&&combatHud&&directAim();
  const handHud=combatHud&&!driverHud;
  const world=document.querySelector?.('.world');
  world?.classList?.toggle('combat-armed',handHud);
  document.body?.classList?.toggle('combat-armed',handHud);
  const thumb=document.getElementById('thumb');
  if(thumb){
   if(handHud){thumb.hidden=true;thumb.dataset.combatHidden='1'}
   else if(thumb.dataset?.combatHidden==='1'){thumb.hidden=false;delete thumb.dataset.combatHidden}
  }
  if(reloadPad){
   reloadPad.hidden=!combatHud||!fireState.reload;
   const reloadBottom=driverHud?'calc(var(--base) + 112px)':directAim()?'calc(var(--base) + 54px)':'';
   if(reloadPad.style.bottom!==reloadBottom)reloadPad.style.bottom=reloadBottom;
   if(!reloadPad.hidden){
    const ammo=fireState.rounds+'/'+(fireState.reserve||0);
    const sending=cannon&&combatQueue[0]?.command?.mounted||combatQueue[0]?.flight?.sent&&combatQueue[0].flight.current()||
     heldShots.size&&[...heldShots].some(f=>f.sent&&f.current());
    const firing=cannon&&combatQueue[0]?.command?.mounted&&combatQueue[0].command.op==='fire';
    const label=firing?(combatQueue[0].flight?.sent?'发射中':'准备中')+' · '+ammo:'装填'+(sending?' … ':' · ')+ammo;
    if(reloadPad.textContent!==label)reloadPad.textContent=label;
    const description='装填'+(fireState.ammo||'弹药')+'，弹匣 '+fireState.rounds+'，备弹 '+(fireState.reserve||0);
    if(reloadPad.getAttribute('aria-label')!==description)reloadPad.setAttribute('aria-label',description);
   }
  }
  const canvasAim=document.getElementById('game');
  if(canvasAim)canvasAim.dataset.combatAim=combatHud?'aim':mapTapIntent(inventory());
  if(hudOnly===true)return;
  if(!c||detained)surrender.hidden=true;
  status.hidden=!c;
  const wantedHud=document.getElementById('wantedHud');
  const detentionBanner=document.getElementById('detentionBanner');
  const stars=Math.max(0,Math.min(5,c?.level||0));
  if(wantedHud){
   wantedHud.hidden=!c||inCustody(c);
   const rating=c&&!detained?('★'.repeat(stars)+'☆'.repeat(Math.max(0,5-stars))):'';
   if(wantedHud.textContent!==rating)wantedHud.textContent=rating;
   if(!rating&&wantedHud.hasAttribute('data-pursuit'))delete wantedHud.dataset.pursuit;
  }
  const detainedRoom=String(pos?.room||'').startsWith('detention-');
  if(!c&&!detainedRoom){
   if(detentionBanner)detentionBanner.hidden=true;
   nextCaseAttempt=0;
   return;
  }
  let label;
  if(inCustody(c)||detainedRoom){
   const hearing=c?.stage==='criminalHold',sentence=c?.stage==='sentence';
   const title=hearing?'待审':sentence?'服刑':'拘留';
   const due=hearing?c.hearing:c?.until;
   const known=detained&&ready&&Number.isSafeInteger(due);
   const remain=known?Math.max(0,Math.ceil((due-now)/unit)):null;
   const dueConfirmed=known&&confirmed>=due;
   const text=remain>59?Math.floor(remain/60)+' 分 '+remain%60+' 秒':remain+' 秒';
   label=title+' · '+(sample?.paused?'时钟暂停':!known?'核对期限中':remain>0?
    (hearing?text+'后审理':'剩余 '+text):hearing?'核对判决中':'核对离所中');
   surrender.hidden=true;
   if(detentionBanner){
    detentionBanner.hidden=false;
    const copy=detentionBanner.querySelector('[data-detention-copy]');
    const line=label+(hearing?' · 可到值班台陈述':'');
    if(detentionBanner.getAttribute('role')==='alertdialog')detentionBanner.setAttribute('role','group');
    if(copy.textContent!==line)copy.textContent=line;
    const leave=detentionBanner.querySelector('[data-detention-leave]');
    if(leave){
     leave.hidden=!dueConfirmed||hearing;
     leave.disabled=caseSubmitting||pending;
     leave.onclick=cooperate;
    }
   }
   if(dueConfirmed&&!caseSubmitting&&!pending&&performance.now()>=nextCaseAttempt){
    nextCaseAttempt=performance.now()+4000;void cooperate();
   }else if(!caseSubmitting&&!pending&&performance.now()-lastSync>(!known||!remain?2500:12000)){
    lastSync=performance.now();refreshWorld()
   }
  }else{
   if(detentionBanner)detentionBanner.hidden=true;
   const same=c.room===pos.room, range=nearestPoliceDistance(c,now,pos,[c.leadOfficer,...(c.units||[])]);
   const arrived=ready&&confirmed>=c.arrival;
   if(!arrived&&(!ready||now>=c.arrival)&&performance.now()-lastSync>3000){
    lastSync=performance.now();refreshWorld();
   }
   label=(c.criminal?'刑事案件 · ':'违法事件 · ')+'通缉 '+stars+' 星 · '+(!same?'请返回事发地点':!arrived?'报警已受理，警员赶来中':'警员正在追捕');
   surrender.hidden=!same||!arrived||range>SURRENDER_RANGE||!available();
   if(wantedHud&&!surrender.hidden){
    const pursuit=c.criminal?'刑事追捕':'追捕中';
    if(wantedHud.dataset.pursuit!==pursuit)wantedHud.dataset.pursuit=pursuit;
   }
   surrender.textContent=caseSubmitting?'正在配合…':'停下配合';
   const confirmedNow=snapshot()?.now;
   if(arrived&&same&&available()&&!caseSubmitting&&!holdingFire&&!combatInFlight&&!pending&&
      Number.isFinite(confirmedNow)&&confirmedNow>=c.arrival&&
      now>=c.arrival+5*seconds&&now-lastPursuit>=3*seconds){
    lastPursuit=now;post('police')
   }
  }
  if(status.textContent!==label)status.textContent=label;
 }
 function frameEffects(events,t,now,alias,visualClock){
  const hits=new Map(), shots=new Map(), drawing=[],ownShotKey=snapshot()?.me?.armory?.lastShot;
  const cues=[];
  const here=position().room,viewer=ownerScope();
  for(const [key,r] of receipts){
   if(viewer!==r.owner||here!==r.place||!r.sameActor(snapshot())||t-r.received>1200||visualClock?.paused!==false)receipts.delete(key);
   else if(!events.some(ev=>ev.key===key))events=[...events,r.confirmed];
  }
  for(const event of events){
   const ev=receipts.get(event.key)?.confirmed??event;
   if(!['shot','throw','wreck'].includes(ev.kind)||now-ev.at>seconds*3||ev.key?.startsWith?.('local-'))continue;
   const age=cueAge(ev.key,t),since=t-age;
   if(!Number.isFinite(age))continue;
   const receipt=receipts.get(ev.key);
   const visualAge=receipt?Math.max(0,t-(receipt.start??=t)):displayCueAge(age,ev.at,visualClock);
   if(visualAge<TRACER_MS&&ev.kind==='shot'&&ev.item?.model&&!presented.has(ev.key)){
    if(presented.size>=160)presented.delete(presented.values().next().value);
    presented.add(ev.key);
   }
   if(Number.isFinite(visualAge))cues.push({...ev,age:visualAge});
   if(ev.kind==='wreck')continue;
   // Separate the already-played recoil from the lifetime of confirmed effects.
   // Presence can bring our authoritative signal before the POST. Use
   // the current local hand pose for that alias too, without assigning
   // a receipt or inferring a hit from a pending request.
   const localPose=alias&&ev.source===alias&&ev.kind==='shot'&&lastFxShot?.triggered&&
    ev.item?.model===lastFxShot.model&&lastFxShot.owner===viewer&&lastFxShot.room===here;
   const recoilAt=localPose?lastFxAt:receipt?.recoilAt;
   const poseAge=Number.isFinite(recoilAt)?Math.max(0,t-recoilAt):null;
   const shot={...ev,age:visualAge,acknowledged:!!receipt,poseAge};
   if(ev.source&&(visualClock===undefined||visualAge<displayResidueMs))shots.set(ev.source,shot);
   if(ev.impact?.id){
    const hit={...ev.impact,age,dx:ev.dx,dy:ev.dy};
    const isMe=alias===hit.id;
    if(isMe&&hit.damage&&age<80&&receivedHit?.key!==ev.key){
     receivedHit={key:ev.key,t:since,damage:hit.damage};
    }
    // Our acknowledged shot already arrived with this society snapshot.
    // Do not start another full read ahead of the next held input.
    const currentShot=ev.kind==='shot'&&ev.key&&ev.key===ownShotKey;
    if(!currentShot&&(isMe&&hit.damage||hit.to||hit.feedback)&&age<500&&t-lastSync>550){
     lastSync=t;refreshWorld()
    }
    hits.set(hit.id,hit);
    if(hit.feedback&&age<80&&receivedHit?.key!==ev.key){
     receivedHit={key:ev.key,t:since,damage:hit.damage||0,feedback:hit.feedback,label:hit.label||hit.feedback.label};
    }
   }
   if(visualAge<=680)drawing.push(shot);
  }
  const reduced=displayFxReducedMotion();
  field.frame(t,now,position?.().room??events[0]?.room,snapshot?.()?.combatSurface,visualClock?.paused===true,cues,reduced);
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
   const loc=receivedHit.feedback?.location;
   const locLabel=loc==='head'||loc==='头部'?'头部':loc==='thigh'||loc==='大腿'?'大腿':loc==='arm'||loc==='手臂'?'手臂':(loc||'躯干');
   const feedback=receivedHit.feedback
    ?('命中 · '+locLabel+' · '+(receivedHit.label||receivedHit.feedback.label)+' · 无血伤势')
    :('受到击中 · 生命 −'+receivedHit.damage);
   if(hitNotice.textContent!==feedback)hitNotice.textContent=feedback;
  }
  activeMuzzle=false;
  return {hits,shots,drawing,reduced};
 }
 function weapon(ctx,item,dir,shot,remote=false){
  if(!item)return;
  if(!item.model&&item.id)item={...item,model:item.id};
  const flashAge=shot?.age??1000;
  const angle=remote
   ?shot&&Number.isFinite(shot.dy)&&Number.isFinite(shot.dx)?Math.atan2(shot.dy,shot.dx)+(ctx.orbit||0):null
   :displayedAngle(shot,item,ctx.orbit||0);
  const face=angle==null?(dir<0?-1:1):(Math.cos(angle)<0?-1:1);
  ctx.save();
  applyHeldWeaponTransform(ctx,{angle,face});
  const localAge=!remote&&lastFxShot&&lastFxShot.model===item.model?performance.now()-lastFxAt:1000;
  const age=!remote&&shot?.poseAge!=null?localAge:Math.min(flashAge,localAge);
  drawSidearm(ctx,item,{age});
  if(shot&&shot.poseAge==null&&flashAge>=0&&shot.kind!=='throw'&&(flashAge<MUZZLE_FLASH_MS||shot.displayResidue&&flashAge<displayResidueMs)&&
     (!shot.item?.model||shot.item.model===item.model)){
   const [u,v]=sidearmMuzzle(item,flashAge),reduced=displayFxReducedMotion();
   ctx.translate(u,v);
   if(shot?.displayResidue)drawDisplayResidue(ctx,shot,{reduced,fleck:!shot.item?.model});
   if(flashAge<MUZZLE_FLASH_MS){
    const spec=catalogItem(item.model);
    if(spec)drawLayeredMuzzleFlash(ctx,flashAge,muzzleFlashSpec(spec.class,{suppressed:spec.suppressed}),{reduced});
    else drawMuzzleFlash(ctx,(reduced?8:14)*(.65+.35*(1-flashAge/MUZZLE_FLASH_MS)));
    activeMuzzle=true;
   }
  }
  if(!remote&&lastFxShot?.melee&&localAge<220)drawMeleeArc(ctx,localAge);
  ctx.restore();
 }
 function groundItem(ctx,item){
  ctx.save();ctx.translate(-10,-5);ctx.scale(.76,.76);
  drawSidearm(ctx,item);ctx.restore();
 }
 function flight(ctx,shot,stand){
  drawConfirmedFlight(ctx,shot,stand,()=>{activeMuzzle=true});
 }
 function cameraShake(now=performance.now()){
  return cameraShakeOffset(now-shakeAt,1);
 }
 function finishFrame(canvas){
  const next=String(activeMuzzle);
  if(canvas.dataset.muzzleFlash!==next)canvas.dataset.muzzleFlash=next;
 }
 return {held,canUse,aiming,holdingCombat,tapMode:()=>twoStep()&&holdingCombat(),choose,update,frameEffects,weapon,groundItem,flight,finishFrame,drawReticle,post,fire,reload,field,cameraShake,mapTapIntent:()=>holdingCombat()?'aim':'walk',autoTargetEnabled:()=>autoTargetEnabled,aimAngle,aimFacing,targetPoint,turretAge};
}
