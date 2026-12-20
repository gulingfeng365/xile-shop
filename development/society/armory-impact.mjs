import {fillScene,roomTile} from '../../site/city2d-routine.js';
import {blocker,isClassroom,metroRiders,projectileBlocker,shopStaff} from '../../site/city2d-geometry.js';
import {classmates} from '../../site/city2d-lesson.js';
import {outsideCrowd,indoorCrowd,rosterPeople} from '../../site/city2d-crowd.js';
import {column,row,originY,width,region,simulate} from '../../site/city2d-region.js';
import {address,frontage} from '../../site/city2d-jobs.js';
import {post} from '../../site/city2d-service.js';
import {blockCoords} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {inCustody} from '../../site/city2d-law.js';
import {seconds} from '../../site/city2d-armory.js';
import {combatRecoverWorldMs,world63NpcCombatPolicy} from './world63-life-policy.mjs';
import {profile} from '../../site/city2d-reactions.js';
import {rosterEntry} from './workforce.mjs';
import {applyWorld63CombatHit,combatFeedbackLine,hitLocationLabel,markWorld63CombatInjury,markWorld63NpcCombatInjury,npcHitFeedbackLabel,previewWorld63NpcHit} from './world63-combat.mjs';
import {policeCombatant,policeUnitsNear} from './police-combat.mjs';
import {weaponClassOf} from '../../site/city2d-gear-catalog.js';

let world;
const safetyWindow=2.4*seconds;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function currentMap(s){
 world??=expand(region(simulate(0)),0,()=>{});
 world.syncFronts(s.firms);
 return world;
}
function scenePeople(s,spot,map,range){
 const hour=Math.floor(s.now/3600000+8)%24, time=s.now/50;
 const companies=s.firms.map((f,i)=>({...f,crew:[0,1,2,3,4].map(role=>rosterEntry(s,i,role))}));
 if(spot.room==='street'){
  const people=[],tiles=[];
  for(let j=row(spot.y-range);j<=row(spot.y+range);j++){
   for(let i=column(spot.x-range);i<=column(spot.x+range);i++){
    const tile=map.at(i*width,originY(j));
    if(!tile)continue;
    tiles.push(tile);
    people.push(...outsideCrowd(tile,time,hour,false,true).filter(p=>!p.id.startsWith('civic-')||
     !tile.key&&p.id==='civic-32'&&companies[6]?.open&&!companies[6].sealed));
    people.push(...rosterPeople(tile,null,companies,time));
   }
  }
  return fillScene(map,tiles,spot.room,companies,s.now,s.routines,people);
 }
 const populate=people=>fillScene(map,[roomTile(map,spot.room)],spot.room,companies,s.now,s.routines,people);
 if(spot.room==='shop:1')return populate(shopStaff.map(([x,y],i)=>({id:['NPC-150','NPC-148','NPC-001'][i],x,y})));
 if(spot.room.startsWith('metro-'))return metroRiders.map(([x,y],i)=>({id:'rider-'+i,x,y,attendant:true}));
 const [key,level]=spot.room.split(':'),floor=Number(level);
 if(!map.venues.has(key)){
  const [kind,city,index]=key.split('-');
  const planned=Number.isInteger(Number(city))&&Number(city)>=0&&Number(city)<3&&Number.isInteger(Number(index))&&Number(index)>=0;
  const coordinate=!planned?null:kind==='district'&&Number(index)<12?address(Number(city),Number(index)):
   kind==='front'?frontage(Number(city),Number(index)):kind==='post'?post(Number(city),Number(index)):null;
  if(coordinate)map.at(coordinate.i*width,originY(coordinate.j));
  else if(kind==='road'){
   const pos=blockCoords(Math.floor(Number(city)/4));
   if(pos)map.at(pos.i*width,originY(pos.j));
  }
 }
 const lot=map.venues.get(key);
 if(isClassroom(spot.room))return classmates(Number(key.split('-')[1]));
 if(!lot)return [];
 let people=indoorCrowd(lot,time,hour,floor);
 if(lot.sector!=null&&!lot.tower&&floor!==2)
  people=[...rosterPeople(null,lot,companies,time,floor),...people.filter(p=>!p.id.startsWith('civic-'))];
 return floor===2?people.slice(0,3):populate(people);
}
function wallAt(spot,x,y,map){
 return projectileBlocker(spot.room,x,y,map);
}
function firstWall(spot,dx,dy,map){
 const steps=Math.ceil(Math.hypot(dx,dy)/3);
 for(let i=1;i<=steps;i++){
  const along=i/steps;
  const material=wallAt(spot,spot.x+dx*along,spot.y+dy*along,map);
  if(material)return {along,kind:material};
 }
 return {along:1,kind:null};
}
function hitCircle(spot,dx,dy,target,radius){
 const length2=dx*dx+dy*dy;
 if(length2<1)return Infinity;
 const u=target.x-spot.x,v=target.y-spot.y;
 const centre=(u*dx+v*dy)/length2;
 if(centre<=0)return Infinity;
 const cross2=(u-dx*centre)**2+(v-dy*centre)**2;
 if(cross2>radius*radius)return Infinity;
 return Math.max(0,centre-Math.sqrt((radius*radius-cross2)/length2));
}
const roleProtected=p=>p.child||p.nurse||p.attendant||/医生|医师|护士|药师/.test(p.job||'');
function inferHitLocation(spot,body){
 const dy=(body?.y??0)-(spot?.y??0),dx=(body?.x??0)-(spot?.x??0);
 if(dy<-10)return 'head';
 if(dy>12)return 'thigh';
 if(Math.abs(dx)>Math.abs(dy)*1.6)return 'arm';
 return 'torso';
}
export function combatantFor(s,id,kind='npc'){
 if(kind==='police'||String(id).startsWith('police-'))return policeCombatant(s,id);
 const civic=/^civic-(\d+)$/.exec(id);
 if(civic){
  const citizen=s.npcs[civic[1]];
  if(citizen){
   citizen.health??=100;
   citizen.fitness??=50;
   citizen.vitals??={natural:30};
   return citizen;
  }
 }
 s.streetCombat??={};
 const stored=s.streetCombat[id]??={id,health:100,fitness:50,vitals:{natural:30}};
 stored.health??=100;
 stored.fitness??=50;
 stored.vitals??={natural:30};
 return stored;
}
const firmSector=n=>n.firm%12;
const material=n=>firmSector(n)===5?'paper':firmSector(n)===3?'metal':'wood';

function moveProp(target,shotX,shotY,spot,map,length){
 const force=target.kind==='paper'?25:target.kind==='wood'?17:12;
 const dirX=shotX/length,dirY=shotY/length;
 let {x,y}=target.body;
 for(let i=3;i<=force;i+=3){
  const u=target.body.x+dirX*i,v=target.body.y+dirY*i;
  if(wallAt(spot,u,v,map))break;
  x=u;y=v;
 }
 target.body.x=x;target.body.y=y;
 return {x,y};
}
function bruise(person,now,value){
 const health=person.health??100;
 const after=Math.max(0,health-value);
 if(after===health)return 0;
 person.health=after;
 person.lastGameHit=now;
 return health-after;
}
function applyCombat(person,now,strike,attacker){
 const beforeHealth=person.health??100;
 const beforeShield=person.vitals?.natural;
 const hit=applyWorld63CombatHit(person,{...strike,at:now},attacker);
 if(!hit.applied){
  const damage=bruise(person,now,strike?.fallback??8);
  return {damage,shield:0,health:damage,knockdown:person.health<=1};
 }
 person.health=hit.actor.health;
 person.vitals=hit.actor.vitals;
 if(hit.actor.combatKnockdown)person.combatKnockdown=hit.actor.combatKnockdown;
 person.lastGameHit=now;
 markWorld63CombatInjury(person,now);
 const healthLost=Math.max(0,beforeHealth-(person.health??beforeHealth));
 const shieldLost=Math.max(0,(beforeShield??hit.natural?.max??30)-(person.vitals?.natural??0));
 return {damage:healthLost+shieldLost,health:healthLost,shield:shieldLost,knockdown:!!hit.requiresCare||!!hit.lethalThreshold,injury:hit.injury,bars:hit.condition};
}

export function resolveArmoryImpact(s,spot,dx,dy,value,peers,personFor,combat={}){
 const map=currentMap(s);
 const wall=firstWall(spot,dx,dy,map);
 const people=scenePeople(s,spot,map,255);
 let closest=wall.along, target;
 function test(body,kind,id,radius){
  if(distance(spot,body)<2)return;
  const along=hitCircle(spot,dx,dy,body,radius);
  if(along>=closest)return;
  closest=along;
  target={body,kind,id};
 }
 for(const peer of peers)test(peer,'player',peer.alias,12);
 for(const o of s.lostObjects||[]){
  if(o.room===spot.room&&(!o.landing||o.landing<=s.now)&&o.until>s.tick)test(o,material(o),'parcel:'+o.number,10);
 }
 for(const o of s.armoryDrops||[]){
  if(o.room===spot.room&&o.expires>s.now)test(o,'metal','drop:'+o.key,13);
 }
 for(const npc of people)test(npc,'npc',npc.id,npc.child?10:12);
 for(const officer of policeUnitsNear(s,spot))test(officer,'police',officer.id,14);

 let impact;
 if(target){
  const {kind,body,id}=target;
  impact={kind,id,x:body.x,y:body.y};
  if(kind==='player'){
   const person=personFor(body.actor);
   const immune=person.incident||person.tram||inCustody(person.armory?.case)||
    s.firms[person.firm]?.sector===4||person.unit?.branch===2||(person.lastGameHit??-Infinity)+safetyWindow>s.now;
   const strike={weapon:combat.weapon||weaponClassOf(combat.model)||'pistol',location:combat.location||'torso',
    frontal:combat.frontal===true,damage:combat.damage,fallback:value};
   const hit=immune?{damage:0}:applyCombat(person,s.now,strike,combat.attacker);
   const damage=hit.damage;
   impact.kind=damage?'player':'protected';
   if(damage){
    impact.damage=damage;
    impact.health=hit.health;
    impact.shield=hit.shield;
    impact.injury=hit.injury;
    impact.bars=hit.bars;
    if(hit.knockdown||person.health<=1){
     impact.down=true;
     person.health=Math.max(1,person.health??1);
     person.combatKnockdown??={at:s.now,until:s.now+combatRecoverWorldMs,reason:'emergency-rescue'};
     markWorld63CombatInjury(person,s.now);
    }
   }
  }else if(kind==='npc'||kind==='police'){
   const citizen=combatantFor(s,id,kind);
   if(roleProtected(body)||(citizen?.lastGameHit??-Infinity)+safetyWindow>s.now)impact.kind='protected';
   else if(citizen){
    const location=combat.location||inferHitLocation(spot,body);
    const strike={weapon:combat.weapon||weaponClassOf(combat.model)||'pistol',location,
     frontal:combat.frontal===true,damage:combat.damage,fallback:value};
    const preview=previewWorld63NpcHit(citizen,{...strike,at:s.now},combat.attacker,combat.npcPolicy||world63NpcCombatPolicy);
    const theoretical=preview.theoretical;
    impact.kind=kind==='police'?'npc':'npc';
    impact.police=kind==='police';
    impact.feedback={...preview.feedback,location:hitLocationLabel(location)};
    impact.location=hitLocationLabel(location);
    impact.injury=preview.feedback.injury;
    impact.label=preview.feedback.label;
    impact.theoretical={
     health:theoretical.actor?.health,shield:theoretical.condition?.shield,
     injury:theoretical.injury,lethal:preview.feedback.lethal,
     absorbed:theoretical.absorbed
    };
    impact.npcDamage='applied';
    if(theoretical.applied){
     const hit=applyCombat(citizen,s.now,strike,combat.attacker);
     markWorld63NpcCombatInjury(citizen,s.now,combat.npcPolicy||world63NpcCombatPolicy);
     impact.damage=hit.damage;
     impact.health=hit.health;
     impact.shield=hit.shield;
     impact.injury=hit.injury||preview.feedback.injury;
     impact.label=npcHitFeedbackLabel(theoretical);
     impact.line=combatFeedbackLine({...theoretical,location,shield:hit.shield,health:citizen.health});
     impact.bars={health:citizen.health??100,shield:citizen.vitals?.natural??0};
     if(hit.knockdown||citizen.health<=1){
      citizen.health=Math.max(1,citizen.health??1);
      citizen.knockedOutUntil=citizen.combatRecoverAt;
      citizen.combatKnockdown={at:s.now,until:citizen.combatRecoverAt,reason:'incapacitated'};
      impact.down=true;
      impact.label='倒地';
      impact.line='倒地 · '+hitLocationLabel(location);
      citizen.memory='我被击倒了，10秒后会恢复，身份不变。';
     }else citizen.memory='刚才被击中，'+(impact.label||'轻伤')+'，稍后会恢复。';
    }
   }
  }else impact.to=moveProp(target,dx,dy,spot,map,Math.hypot(dx,dy));
 }else if(wall.kind){
  impact={kind:wall.kind,x:spot.x+dx*closest,y:spot.y+dy*closest};
 }
 return {dx:dx*closest,dy:dy*closest,impact,people};
}

export function noteArmoryWitnesses(s,p,spot,people,kind){
 const map=currentMap(s);
 const notes=p.armory.witnesses??={};
 const global=s.armoryWitnesses??={};
 const nearby=people.filter(n=>distance(n,spot)<=195&&!firstWall(spot,n.x-spot.x,n.y-spot.y,map).kind)
  .sort((a,b)=>distance(a,spot)-distance(b,spot)).slice(0,12);
 for(const npc of nearby){
  const old=notes[npc.id];
  if(old&&old.at+12*seconds>s.now)continue;
  const note={at:s.now,kind};
  delete notes[npc.id];
  notes[npc.id]={...note,trust:Math.max(-12,(old?.trust||0)-(kind==='shot'?2:1))};
  delete global[npc.id];
  global[npc.id]=note;
 }
 for(const [list,limit] of [[notes,120],[global,160]]){
  const keys=Object.keys(list);
  for(const id of keys.slice(0,Math.max(0,keys.length-limit)))delete list[id];
 }
}
export function noteArmoryTheft(s,p,spot){
 const map=currentMap(s);
 noteArmoryWitnesses(s,p,spot,scenePeople(s,spot,map,195),'theft');
}

export function stationExit(s,city){
 const station=address(city,1);
 const tile=currentMap(s).at(station.i*width,originY(station.j));
 const [x,y]=tile.stops[station.id];
 return {x,y};
}

export function participantsNear(s,spot){
 const map=currentMap(s);
 return scenePeople(s,spot,map,195).filter(n=>distance(n,spot)<=195&&!firstWall(spot,n.x-spot.x,n.y-spot.y,map).kind);
}
export function selectNpcReporter(s,spot,target){
 const candidates=participantsNear(s,spot).filter(n=>n.id!==target&&!roleProtected(n));
 const witness=candidates.find(n=>profile(n).impulse>.66||/警|调度|保安/.test(n.job||''));
 return witness?.id;
}

export function courtObservers(s,spot,peers){
 const map=currentMap(s);
 const visible=n=>distance(n,spot)<=195&&!firstWall(spot,n.x-spot.x,n.y-spot.y,map).kind;
 const residents=participantsNear(s,spot).filter(n=>!roleProtected(n))
  .sort((a,b)=>distance(a,spot)-distance(b,spot)).slice(0,3);
 return {residents,players:peers.filter(visible).map(n=>n.actor)};
}
