// Wanted police response: spawn, pursue, return fire, and stay damageable.
import {inCustody} from '../../site/city2d-law.js';
import {seconds,officerAt} from '../../site/city2d-armory.js';
import {applyWorld63CombatHit,markWorld63NpcCombatInjury} from './world63-combat.mjs';
import {world63NpcCombatPolicy} from './world63-life-policy.mjs';
import {sceneCondition} from './player-scene-condition.mjs';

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
 c.units??=[];
 const origin=c.origin||spot||{x:0,y:0};
 while(c.units.length<count){
  const i=c.units.length;
  c.units.push(freshUnit('police-'+actor+'-'+i,origin.x+(i-1)*18,origin.y+10+i*6,stars>=2));
 }
 if(stars>=3)c.cruiser??={x:origin.x-28,y:origin.y+16,siren:true};
 else delete c.cruiser;
 c.units.length=Math.min(c.units.length,count);
 return c.units;
}

export function policeUnitsNear(s,spot){
 const units=[];
 for(const [actor,p] of Object.entries(s.people||{})){
  const c=p?.armory?.case;
  if(!c||inCustody(c)||c.room!==spot.room)continue;
  for(const unit of c.units||[]){
   if(unit.health<=1&&unit.combatKnockdown)continue;
   if(distance(unit,spot)<=255)units.push({...unit,actor,kind:'police'});
  }
 }
 return units;
}

export function policeCombatant(s,id){
 for(const p of Object.values(s.people||{})){
  const unit=(p?.armory?.case?.units||[]).find(u=>u.id===id);
  if(unit)return unit;
 }
 return null;
}

function playerSpot(p,fallback){
 return p?.armory?.lastSpot||fallback||null;
}

export function progressPoliceCombat(s){
 let changed=false;
 for(const [actor,p] of Object.entries(s.people||{})){
  const a=p.armory,c=a?.case;
  if(!c||inCustody(c))continue;
  const stars=wantedStars(c.level);
  const spot=playerSpot(p,{x:c.target?.x,y:c.target?.y,room:c.room});
  if(!spot)continue;
  ensurePoliceUnits(s,p,actor,spot);
  c.target={x:spot.x,y:spot.y};
  const lead=officerAt(c,s.now);
  for(const [i,unit] of (c.units||[]).entries()){
   if(unit.combatKnockdown&&s.now<(unit.combatKnockdown.until??0))continue;
   const dest=i===0?lead:{x:spot.x+(i-1)*22,y:spot.y+16};
   const dx=dest.x-unit.x,dy=dest.y-unit.y,dist=Math.hypot(dx,dy);
   const step=Math.min(dist,stars>=2?7.4:5.2);
   if(dist>2){unit.x+=dx/dist*step;unit.y+=dy/dist*step;changed=true}
  }
  if(c.cruiser){
   const dx=spot.x-c.cruiser.x,dy=spot.y-c.cruiser.y,dist=Math.hypot(dx,dy)||1;
   const step=Math.min(dist,9);
   c.cruiser.x+=dx/dist*step;c.cruiser.y+=dy/dist*step;c.cruiser.siren=true;
   changed=true;
  }
  if(stars<2)continue;
  if((c.nextReturnFire??0)>s.now)continue;
  const shooter=(c.units||[]).find(u=>u.armed&&!(u.combatKnockdown&&s.now<u.combatKnockdown.until)&&distance(u,spot)<=210);
  if(!shooter)continue;
  c.nextReturnFire=s.now+Math.round(seconds*(stars>=3?.55:.85));
  const dx=spot.x-shooter.x,dy=spot.y-shooter.y;
  const hit=applyWorld63CombatHit(p,{weapon:'pistol',location:'torso',at:s.now},{fitness:62});
  if(hit.applied){
   p.health=hit.actor.health;
   p.vitals=hit.actor.vitals;
   if(hit.actor.combatKnockdown)p.combatKnockdown=hit.actor.combatKnockdown;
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
