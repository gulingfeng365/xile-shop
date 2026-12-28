// Police held weapons and per-officer animation. Visual only; combat stays server-side.
import {applyHeldWeaponTransform,drawCatalogWeapon,catalogMuzzle} from './city2d-weapon-art.js';
import {drawMuzzleFlash} from './city2d-armory-art.js';

export const POLICE_STATIONARY_SPEED=9;
export const POLICE_SERVICE_PISTOLS=['glock18','usps'];
export const POLICE_TACTICAL_GUNS=['m4a1s','mp5sd'];

export function officerSeed(id,index=0){
 const s=String(id??('officer-'+index));
 let hash=2166136261;
 for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619);
 hash^=Math.imul(index+1,0x9e3779b9);
 return hash>>>0;
}

export function officerPhase(id,index=0){
 return (officerSeed(id,index)%6283)/1000;
}

export function officerCadence(id,index=0){
 return 74+(officerSeed(id,index)%27);
}

export function createPoliceMotionTracker(){
 const prev=new Map();
 return {
  sample(id,x,y,t){
   const key=String(id??'');
   const last=prev.get(key);
   let speed=0,vx=0,vy=0;
   if(last&&Number.isFinite(t)&&t>last.t){
    const dt=Math.max(8,t-last.t)/1000;
    vx=(x-last.x)/dt;vy=(y-last.y)/dt;
    speed=Math.hypot(vx,vy);
    if(speed>220)speed=last.speed||0;
   }else if(last){
    speed=last.speed||0;vx=last.vx||0;vy=last.vy||0;
   }
   prev.set(key,{x,y,t,speed,vx,vy});
   return {speed,vx,vy,moving:speed>POLICE_STATIONARY_SPEED};
  }
 };
}

export function policeIsTactical(officer={},context={}){
 const role=String(officer.role||context.role||'').toLowerCase();
 if(role==='rifle'||role==='heavy'||role==='tactical'||role==='smg')return true;
 const level=Number(officer.level??context.level??1)||1;
 const lead=!!(officer.lead||context.lead);
 if(lead)return false;
 return !!(officer.armed||context.armed)&&(level>=3||role==='armed'&&level>=2);
}

export function policeWeaponFor(officer={},context={}){
 if(officer.down||officer.downed||context.downed)return null;
 const level=Number(officer.level??context.level??1)||1;
 const armed=!!(officer.armed||context.armed||level>=2);
 const pursuing=context.pursuing!==false;
 const standoff=!!context.standoff;
 if(!armed&&!pursuing&&!standoff)return null;
 const seed=officerSeed(officer.id??context.id,context.index||0);
 if(policeIsTactical(officer,context)){
  return {model:POLICE_TACTICAL_GUNS[(seed+(context.index||0))%POLICE_TACTICAL_GUNS.length]};
 }
 return {model:POLICE_SERVICE_PISTOLS[(seed+(context.index||0))%POLICE_SERVICE_PISTOLS.length]};
}

export function policeStride({id,index=0,t=0,speed=0,downed=false}={}){
 if(downed)return 0;
 const phase=officerPhase(id,index);
 const cadence=officerCadence(id,index);
 if(!(speed>POLICE_STATIONARY_SPEED)){
  return Math.sin(t/410+phase)*0.26;
 }
 const amp=Math.min(4.35,1.2+speed/27);
 return Math.sin(t/cadence+phase)*amp;
}

export function policeTacticalState({
 downed=false,firing=false,flinch=false,moving=false,armed=false,
 standoff=false,warning=false,lead=false,pursuing=false
}={}){
 if(downed)return 'downed';
 if(firing)return 'firing';
 if(flinch)return 'flinch';
 if(moving&&(pursuing||armed||standoff))return 'pursue';
 if(armed&&standoff)return 'standoff';
 if(warning&&lead)return 'warn';
 if(warning)return 'ready';
 if(standoff)return 'standoff';
 return moving?'pursue':'ready';
}

export function policeAimAngle(officer,target,state,phase=0,t=0){
 const dx=(target?.x??officer?.x??0)-(officer?.x??0);
 const dy=(target?.y??officer?.y??0)-(officer?.y??0);
 const facing=Math.sign(dx)||1;
 if(state==='pursue'||state==='ready'||state==='warn'){
  return {angle:facing>0?0.32:Math.PI-0.32,face:facing,sway:0};
 }
 const base=Math.atan2(dy,dx);
 const sway=(state==='standoff'||state==='firing'||state==='flinch')
  ?Math.sin(t/230+phase)*0.055:0;
 const angle=base+sway;
 return {angle,face:Math.cos(angle)<0?-1:1,sway};
}

export function policeOfficerVisual({
 officer={},id,index=0,t=0,speed=0,player=null,persist=null,shot=null,
 caseFile=null,lead=false,now=0
}={}){
 const officerId=id||officer.id||('police-'+index);
 const downed=!!(persist?.down||officer.down||officer.combatKnockdown);
 const health=persist?.health??officer.health??100;
 const flinch=!!persist&&health<100&&!downed;
 const firing=!!shot&&Number.isFinite(shot.age)&&shot.age>=0&&shot.age<220&&!downed;
 const level=Number(officer.level??caseFile?.level??1)||1;
 const armed=!!(officer.armed||level>=2);
 const dist=player&&Number.isFinite(player.x)?Math.hypot((officer.x??0)-player.x,(officer.y??0)-player.y):Infinity;
 const moving=speed>POLICE_STATIONARY_SPEED;
 const arrived=!caseFile||!Number.isFinite(caseFile.arrival)||now>=caseFile.arrival;
 const pursuing=arrived&&(moving||dist>48);
 const standoff=arrived&&!moving&&dist<=140;
 const warning=arrived&&level<2&&!armed;
 const phase=officerPhase(officerId,index);
 const state=policeTacticalState({downed,firing,flinch,moving,armed,standoff,warning,lead,pursuing});
 const weapon=state==='warn'?null:policeWeaponFor({...officer,id:officerId,lead,level,armed,down:downed},{
  id:officerId,index,level,armed,lead,downed,pursuing,standoff,role:officer.role
 });
 const aim=policeAimAngle(officer,player,state,phase,t);
 const stride=policeStride({id:officerId,index,t,speed,downed});
 const facing=aim.face||Math.sign((player?.x??0)-(officer.x??0))||1;
 let style;
 if(downed)style={downed:true,hat:true};
 else if(state==='warn')style={gesture:'direct',wave:Math.sin(t/190+phase),hat:true,flinch:flinch?1:0};
 else if(weapon)style={heldSide:facing,hat:true,flinch:flinch?1:0};
 else style={hat:true,flinch:flinch?1:0};
 return {
  id:officerId,state,weapon,stride,phase,speed,facing,aimAngle:aim.angle,
  style,downed,firing,flinch,lead:!!lead,level,armed,
  dropWeapon:downed&&!!policeWeaponFor({...officer,id:officerId,lead,level,armed},{
   id:officerId,index,level,armed,lead,pursuing:true,standoff:true,role:officer.role
  })
 };
}

export function drawPoliceHeldWeapon(ctx,stand,officer,visual,shot=null){
 if(!visual)return;
 const item=visual.weapon|| (visual.dropWeapon?policeWeaponFor({
  id:visual.id,lead:visual.lead,level:visual.level,armed:visual.armed,role:visual.role
 },{id:visual.id,level:visual.level,armed:visual.armed,lead:visual.lead,pursuing:true,standoff:true}):null);
 if(!item)return;
 ctx.save();
 ctx.translate(officer.x,officer.y);
 if(typeof stand==='function')stand(ctx);
 if(visual.downed){
  ctx.translate(visual.facing*7,-1.5);
  ctx.rotate(visual.facing>0?1.42:-1.42);
  ctx.scale(.72,.72);
  drawCatalogWeapon(ctx,item,{age:1000});
  ctx.restore();
  return;
 }
 const age=shot?.age??(visual.firing?40:1000);
 applyHeldWeaponTransform(ctx,{angle:visual.aimAngle,face:visual.facing});
 drawCatalogWeapon(ctx,item,{age});
 if(visual.firing||(shot&&shot.age>=0&&shot.age<180)){
  const [mx,my]=catalogMuzzle(item,age);
  ctx.translate(mx,my);
  drawMuzzleFlash(ctx,item.model==='m4a1s'||item.model==='mp5sd'?11:8);
 }
 ctx.restore();
}

export function paintPoliceOfficer(ctx,{
 figure,stand,officer,id,index=0,t=0,now=0,player=null,persist=null,shot=null,
 caseFile=null,lead=false,motion=null
}={}){
 const sample=motion?motion.sample(id||officer.id,officer.x,officer.y,t):{speed:0};
 const visual=policeOfficerVisual({
  officer,id,index,t,now,speed:sample.speed,player,persist,shot,caseFile,lead
 });
 figure(ctx,officer.x,officer.y,'#365781',visual.stride,true,visual.facing,visual.style);
 drawPoliceHeldWeapon(ctx,stand,officer,visual,shot);
 return visual;
}

export function policePerspectivePerson(officer,visual){
 return {
  ...officer,
  color:'#365781',
  hat:true,
  id:visual.id,
  step:visual.stride,
  dir:visual.facing,
  downed:visual.downed,
  flinch:visual.flinch?1:0,
  gesture:visual.style?.gesture,
  wave:visual.style?.wave,
  heldSide:visual.style?.heldSide,
  weapon:visual.downed?null:visual.weapon,
  dropWeapon:visual.dropWeapon,
  aimAngle:visual.aimAngle,
  firing:visual.firing,
  policeVisual:visual
 };
}
