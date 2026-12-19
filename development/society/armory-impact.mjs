import {fillScene,roomTile} from '../../site/city2d-routine.js';
import {blocker,isClassroom,metroRiders,shopStaff} from '../../site/city2d-geometry.js';
import {classmates} from '../../site/city2d-lesson.js';
import {outsideCrowd,indoorCrowd,rosterPeople} from '../../site/city2d-crowd.js';
import {column,row,originY,width,region,simulate} from '../../site/city2d-region.js';
import {address,frontage} from '../../site/city2d-jobs.js';
import {post} from '../../site/city2d-service.js';
import {blockCoords} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {inCustody} from '../../site/city2d-law.js';
import {seconds} from '../../site/city2d-armory.js';
import {profile} from '../../site/city2d-reactions.js';
import {rosterEntry} from './workforce.mjs';
import {applyGearArmor} from './gear.mjs';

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
 return blocker(spot.room,x,y,map);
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
const hpFloor=1;
function bruise(person,now,value){
 const health=person.health??100;
 // Development mortality stays disabled: HP stops at 1 and never writes death.
 const after=Math.max(hpFloor,health-value);
 if(after===health)return 0;
 person.health=after;
 person.lastGameHit=now;
 return health-after;
}
function absorbArmor(person,value,location='torso'){
 applyGearArmor(person);
 const armor=person.vitals?.armor?.[location]||person.vitals?.protection;
 if(!armor||!(armor.durability>0)||!(value>0))return value;
 const spent=Math.min(armor.durability,value);
 armor.durability-=spent;
 if(person.armory?.gear?.durability&&armor.key)person.armory.gear.durability[armor.key]=armor.durability;
 return value-spent;
}
function shieldBlocks(person,spot,body){
 if(person?.armory?.gear?.equipped?.offhand!=='riot-shield')return false;
 const facing=person.dir||person.facing||1;
 const incoming=Math.sign((spot.x-body.x)||facing);
 return incoming===Math.sign(facing)||Math.abs(spot.x-body.x)<8;
}

export function resolveArmoryImpact(s,spot,dx,dy,value,peers,personFor){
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
 for(const npc of people)test(npc,'npc',npc.id,npc.child?8:10);

 let impact;
 if(target){
  const {kind,body,id}=target;
  impact={kind,id,x:body.x,y:body.y};
  if(kind==='player'){
   const person=personFor(body.actor);
   const immune=person.incident||person.tram||inCustody(person.armory?.case)||
    s.firms[person.firm]?.sector===4||person.unit?.branch===2||(person.lastGameHit??-Infinity)+safetyWindow>s.now;
   let incoming=value;
   if(!immune&&shieldBlocks(person,spot,body))incoming=Math.ceil(incoming*.35);
   if(!immune)incoming=absorbArmor(person,incoming,value>=14?'head':'torso');
   const damage=immune?0:bruise(person,s.now,incoming);
   impact.kind=damage?'player':'protected';
   if(damage){
    impact.damage=damage;
    if(person.health<=hpFloor)impact.down=true;
   }
  }else if(kind==='npc'){
   const index=/^civic-(\d+)$/.exec(id)?.[1],citizen=index==null?null:s.npcs[index];
   if(roleProtected(body)||(citizen?.lastGameHit??-Infinity)+safetyWindow>s.now)impact.kind='protected';
   else if(citizen){
    impact.damage=bruise(citizen,s.now,value);
    if(citizen.health<=hpFloor){
     citizen.knockedOutUntil=s.now+25*seconds;
     impact.down=true;
     citizen.memory='我在枪击中失去意识，恢复后再回到工作。';
    }else citizen.memory='刚才被击中，我得先缓一缓。';
   }
  }else impact.to=moveProp(target,dx,dy,spot,map,Math.hypot(dx,dy));
 }else if(wall.kind){
  impact={kind:wall.kind,x:spot.x+dx*closest,y:spot.y+dy*closest};
 }
 return {dx:dx*closest,dy:dy*closest,impact,people};
}

export function snapshotBuildingState(map){
 const tiles=[];
 if(!map?.at)return tiles;
 for(let j=-2;j<=2;j++){
  for(let i=-2;i<=2;i++){
   const tile=map.at(i*840,j*560);
   if(!tile)continue;
   tiles.push({key:tile.key,lots:(tile.lots||tile.homes||[]).map(lot=>({id:lot.id,u:lot.u,v:lot.v,w:lot.w,use:lot.use}))});
  }
 }
 return tiles;
}

export function resolveAreaBlast(s,spot,dx,dy,spec,peers,personFor){
 const map=currentMap(s);
 const before=snapshotBuildingState(map);
 const x=spot.x+dx,y=spot.y+dy;
 const radius=spec.blast||48;
 const people=scenePeople(s,spot,map,radius+40);
 const hits=[];
 const hurt=(person,body,kind,id)=>{
  if(!person||distance({x,y},body)>radius)return;
  const falloff=1-distance({x,y},body)/radius;
  const raw=Math.max(0,Math.round((spec.impact||0)*falloff));
  if(spec.smoke||spec.daze){
   hits.push({kind,id,x:body.x,y:body.y,damage:0,daze:!!spec.daze,smoke:!!spec.smoke});
   return;
  }
  let incoming=raw;
  if(kind==='player'){
   incoming=absorbArmor(person,incoming,'torso');
   const damage=bruise(person,s.now,incoming);
   if(damage){
    const push=10*falloff,len=Math.max(1,distance(spot,body));
    person.blastKnock=(person.blastKnock||0)+push;
    hits.push({kind:'player',id,x:body.x,y:body.y,damage,down:person.health<=hpFloor,knock:{x:(body.x-x)/len*push,y:(body.y-y)/len*push}});
   }
  }else if(kind==='npc'){
   const damage=bruise(person,s.now,incoming);
   if(person.health<=hpFloor){person.knockedOutUntil=s.now+25*seconds;person.health=Math.max(hpFloor,person.health)}
   hits.push({kind:'npc',id,x:body.x,y:body.y,damage,down:person.health<=hpFloor});
  }
 };
 for(const peer of peers||[]){
  const person=personFor(peer.actor);
  hurt(person,peer,'player',peer.alias);
 }
 for(const npc of people){
  const index=/^civic-(\d+)$/.exec(npc.id)?.[1],citizen=index==null?null:s.npcs[index];
  if(citizen&&!roleProtected(npc))hurt(citizen,npc,'npc',npc.id);
 }
 for(const ride of s.fleet||s.vehicles||[]){
  if(ride?.room&&ride.room!==spot.room)continue;
  if(!Number.isFinite(ride?.x)||distance({x,y},ride)>radius)continue;
  ride.condition=Math.max(8,(ride.condition??80)-Math.round((spec.impact||8)*.45));
  hits.push({kind:'vehicle',id:ride.id||ride.plate||'vehicle',x:ride.x,y:ride.y,damage:Math.round((spec.impact||8)*.45)});
 }
 const after=snapshotBuildingState(map);
 return {x,y,radius,hits,buildingsIntact:JSON.stringify(before)===JSON.stringify(after),buildingSnapshot:after,people,
  destroyBuildings:false,kind:spec.class||'frag'};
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
