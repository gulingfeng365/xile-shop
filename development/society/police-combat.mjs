import {caseSecond} from './world63-case-timing.mjs';
// Wanted police response: spawn, pursue, return fire, and stay damageable.
import {inCustody} from '../../site/city2d-law.js';
import {seconds,officerAt,policeStandoff,policeChaseDest,POLICE_PURSUIT_SPEED,POLICE_ARMED_STANDOFF} from '../../site/city2d-armory.js';
import {blocker} from '../../site/city2d-geometry.js';
import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {applyWorld63CombatHit,markWorld63NpcCombatInjury,markWorld63CombatInjury} from './world63-combat.mjs';
import {world63NpcCombatPolicy} from './world63-life-policy.mjs';
import {sceneCondition} from './player-scene-condition.mjs';

let streets;
function streetWorld(){
 streets??=expand(region(simulate(0)),0,()=>{});
 return streets;
}
function streetBlocked(x,y){
 try{
  const world=streetWorld();
  if(!world?.at?.(x,y))return false;
  return !!blocker('street',x,y,world,true);
 }catch{return false}
}

const distance=(a,b)=>Math.hypot((a?.x??0)-(b?.x??0),(a?.y??0)-(b?.y??0));

export function wantedStars(level){
 return Math.max(0,Math.min(5,Number(level)||0));
}

export function policeUnitCount(level){
 const stars=wantedStars(level);
 if(stars<=0)return 0;
 if(stars===1)return 1;
 if(stars===2)return 2;
 return 3;
}

function freshUnit(id,x,y,armed){
 return {
  id,x,y,health:100,fitness:62,vitals:{natural:36},armed:!!armed,
  hat:true,color:'#365781',job:'警员',kind:'police'
 };
}

export function ensurePoliceUnits(s,p,actor,spot){
 const c=p?.armory?.case;
 if(!c||inCustody(c))return [];
 const stars=wantedStars(c.level);
 const count=policeUnitCount(stars);
 c.leadId=c.leadId||('police-lead-'+actor);
 c.units??=[];
 const origin=c.origin||spot||{x:0,y:0};
 const anchor=spot||c.target||origin;
 const radius=(stars>=2?POLICE_ARMED_STANDOFF:70)+10;
 while(c.units.length<count){
  const i=c.units.length;
  const angle=(i/Math.max(1,count))*Math.PI*2+0.55;
  let x=anchor.x+Math.cos(angle)*radius, y=anchor.y+Math.sin(angle)*radius;
  if(streetBlocked(x,y)){x=origin.x+(i-1)*28;y=origin.y+14+i*10}
  c.units.push(freshUnit('police-'+actor+'-'+i,x,y,stars>=2));
 }
 if(stars>=3)c.cruiser??={x:origin.x-28,y:origin.y+16,siren:true};
 else delete c.cruiser;
 c.units.length=Math.min(c.units.length,count);
 return c.units;
}

function leadOfficer(p,actor){
 const c=p?.armory?.case;
 if(!c||inCustody(c))return null;
 c.leadId=c.leadId||('police-lead-'+actor);
 c.leadOfficer??={
  id:c.leadId,health:100,fitness:62,vitals:{natural:36},armed:wantedStars(c.level)>=2,
  hat:true,color:'#365781',job:'警员',kind:'police'
 };
 if(!Number.isFinite(c.leadOfficer.x)||!Number.isFinite(c.leadOfficer.y)){
  const pose=c.origin||c.target||{x:0,y:0};
  c.leadOfficer.x=pose.x;c.leadOfficer.y=pose.y;
 }
 c.leadOfficer.id=c.leadId;
 return c.leadOfficer;
}
export function policeUnitsNear(s,spot){
 const units=[];
 for(const [actor,p] of Object.entries(s.people||{})){
  const c=p?.armory?.case;
  if(!c||inCustody(c)||c.room!==spot.room)continue;
  const lead=leadOfficer(p,actor);
  if(lead&&!(lead.health<=1&&lead.combatKnockdown)&&distance(lead,spot)<=255)
   units.push({...lead,actor,kind:'police'});
  for(const unit of c.units||[]){
   if(unit.health<=1&&unit.combatKnockdown)continue;
   if(distance(unit,spot)<=255)units.push({...unit,actor,kind:'police'});
  }
 }
 for(const n of s.npcs||[]){
  const c=n?.armory?.case;
  if(!c||inCustody(c)||c.room!==spot.room)continue;
  const pose=officerAt(c,s.now);
  if(pose&&distance(pose,spot)<=255)units.push({id:'police-npc-'+(n.id||units.length),x:pose.x,y:pose.y,health:n.health??100,kind:'police',npc:n});
 }
 return units;
}

export function policeCombatant(s,id){
 for(const [actor,p] of Object.entries(s.people||{})){
  const lead=leadOfficer(p,actor);
  if(lead?.id===id)return lead;
  const unit=(p?.armory?.case?.units||[]).find(u=>u.id===id);
  if(unit)return unit;
 }
 if(String(id).startsWith('police-npc-')){
  const npc=(s.npcs||[]).find(n=>'police-npc-'+(n.id||'')===id);
  if(npc)return npc;
 }
 return null;
}

function playerSpot(p,fallback){
 return p?.armory?.lastSpot||fallback||null;
}

function stepToward(unit,dest,maxStep){
 const dx=dest.x-unit.x,dy=dest.y-unit.y,dist=Math.hypot(dx,dy);
 if(!(dist>1)||!(maxStep>0))return false;
 const step=Math.min(dist,maxStep);
 const next={x:unit.x+dx/dist*step,y:unit.y+dy/dist*step};
 if(!streetBlocked(next.x,next.y)){
  unit.x=next.x;unit.y=next.y;
  return true;
 }
 const px=-dy/dist,py=dx/dist;
 for(const sign of [1,-1]){
  const side={x:unit.x+px*sign*step,y:unit.y+py*sign*step};
  if(!streetBlocked(side.x,side.y)){
   unit.x=side.x;unit.y=side.y;
   return true;
  }
 }
 return false;
}

function flankPoint(spot,index,count,radius){
 const angle=(index/Math.max(1,count))*Math.PI*2+0.55;
 return {x:spot.x+Math.cos(angle)*radius,y:spot.y+Math.sin(angle)*radius};
}

function separateUnits(units,minGap=32){
 for(let i=0;i<units.length;i++){
  for(let j=i+1;j<units.length;j++){
   const a=units[i],b=units[j];
   const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy)||0.01;
   if(dist>=minGap)continue;
   const push=(minGap-dist)/2;
   a.x-=dx/dist*push;a.y-=dy/dist*push;
   b.x+=dx/dist*push;b.y+=dy/dist*push;
  }
 }
}

export function progressPoliceCombat(s,downAtStart){
 let changed=false;
 for(const [actor,p] of Object.entries(s.people||{})){
  const a=p.armory,c=a?.case;
  if(!c||inCustody(c))continue;
  // The simulated response is advanced by committed world time, never by
  // the number of reads/retries. A newly accepted dispatch waits for its
  // modeled arrival; an old or equal sample must not generate movement.
  const last=Math.max(Number.isFinite(c.arrival)?c.arrival:-Infinity,
   Number.isFinite(c.policeAt)?c.policeAt:-Infinity);
  if(!Number.isFinite(last)||!Number.isFinite(s.now)||s.now<=last)continue;
  const dt=Math.min(8,(s.now-last)/seconds);
  const stars=wantedStars(c.level);
  const spot=playerSpot(p,{x:c.target?.x,y:c.target?.y,room:c.room});
  if(!spot)continue;
  ensurePoliceUnits(s,p,actor,spot);
  const moved=Math.hypot((c.target?.x??spot.x)-spot.x,(c.target?.y??spot.y)-spot.y);
  const cooperating=moved<10;
  c.target={x:spot.x,y:spot.y};
  c.policeAt=s.now;
  const maxStep=POLICE_PURSUIT_SPEED*dt;
  const standoff=policeStandoff(c);
  const lead=officerAt(c,s.now);
  c.chaseFrom={x:lead.x,y:lead.y};
  c.chaseAt=s.now;
  const leadState=leadOfficer(p,actor);
  if(leadState&&lead&&!(leadState.combatKnockdown&&s.now<(leadState.combatKnockdown.until??0))){
   const leadGap=distance(leadState,spot);
   const hold=policeChaseDest(c,leadState);
   if(leadGap<standoff-6){
    if(stepToward(leadState,hold,maxStep))changed=true;
   }else if(cooperating&&leadGap<=standoff+10){
    // Hold the arrest ring while the player stands still to cooperate.
   }else if(stepToward(leadState,cooperating?hold:lead,maxStep))changed=true;
  }
  const live=(c.units||[]).filter(unit=>!(unit.combatKnockdown&&s.now<(unit.combatKnockdown.until??0)));
  for(const [i,unit] of live.entries()){
   const dest=flankPoint(spot,i,live.length,standoff+(unit.armed?8:0));
   const gap=distance(unit,spot);
   if(gap<standoff-6){
    if(stepToward(unit,dest,maxStep))changed=true;
    continue;
   }
   if(cooperating&&gap<=standoff+16)continue;
   if(stepToward(unit,dest,maxStep))changed=true;
  }
  separateUnits([leadState,...live].filter(Boolean));
  if(c.cruiser){
   const hold=Math.max(118,standoff+26);
   if(distance(c.cruiser,spot)>hold){
    if(stepToward(c.cruiser,flankPoint(spot,2,3,hold),Math.min(maxStep,64*dt)))changed=true;
   }
   c.cruiser.siren=true;
  }
  // A repeat hit at the HP floor used to restart the rescue timer forever.
  // Pursuit and surrender remain live throughout the knockdown.
  if(stars<2||p.incident||p.combatKnockdown||downAtStart?.has(p))continue;
  if((c.nextReturnFire??0)>s.now)continue;
  const shooters=[leadState,...(c.units||[])].filter(Boolean);
  const shooter=shooters.find(u=>u.armed&&!(u.combatKnockdown&&s.now<u.combatKnockdown.until)&&distance(u,spot)<=210);
  if(!shooter)continue;
  c.nextReturnFire=s.now+Math.round(seconds*(stars>=3?.55:.85));
  const dx=spot.x-shooter.x,dy=spot.y-shooter.y;
  const hit=applyWorld63CombatHit(p,{weapon:'pistol',location:'torso',at:s.now},{fitness:62});
  if(hit.applied){
   p.health=hit.actor.health;
   p.vitals=hit.actor.vitals;
   if(hit.actor.combatKnockdown)p.combatKnockdown=hit.actor.combatKnockdown;
   if(caseSecond(s,p,0))markWorld63CombatInjury(p,s.now);
  }
  const key='armory-'+(s.armorySequence=(s.armorySequence||0)+1);
  const signals=s.armorySignals=(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now).slice(-47);
  signals.push({
   key,kind:'shot',room:c.room,x:shooter.x,y:shooter.y,at:s.now,dx,dy,
   source:shooter.id,item:{model:'glock18'},weapon:'pistol',
   impact:{
    kind:'player',id:spot.alias||actor,x:spot.x,y:spot.y,
    damage:(hit.absorbed?.health||0)+(hit.absorbed?.natural||0),
    health:hit.absorbed?.health||0,shield:hit.absorbed?.natural||0,
    injury:hit.injury,down:!!hit.requiresCare
   }
  });
  changed=true;
 }
 return changed;
}

export function notePoliceAssault(s,p,actor,spot){
 const c=p.armory?.case;
 if(!c)return;
 c.level=Math.min(5,Math.max(c.level||1,3));
 c.engaged=true;
 c.lastSeen=s.now;
 ensurePoliceUnits(s,p,actor,spot);
}

export function combatSnapshot(actor){
 if(!actor)return null;
 const condition=sceneCondition(actor,0);
 return {
  health:actor.health??100,
  shield:condition.shield?.value??actor.vitals?.natural??30,
  shieldMax:condition.shield?.max??30,
  injury:condition.injury||null,
  down:!!actor.combatKnockdown,
  recoverAt:actor.combatRecoverAt||actor.combatKnockdown?.until||null,
  recoverRealMs:10000
 };
}

export function markStreetCombatant(npc,now){
 markWorld63NpcCombatInjury(npc,now,world63NpcCombatPolicy);
 return npc;
}
