import {publicCrewPause} from './public-crew-pause.mjs';
import {capture} from './traffic.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {models} from '../../site/city2d-vehicles.js';
import {waterSweepClear,clearDriveHull,sweptDriveGround,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {nativePositionObservation,commitNativePositionObservation} from '../map-versioning/rebuild/official/registered-park-handoff.mjs';
import {ordinaryHall,markHall,writeHallPresence} from './world63-hall-return.mjs';
import {permittedWaterPose,wetVehicle} from './world63-vehicle-water.mjs';
import {hasVehicleWaterMap,prepareVehicleWaterPresenceWorld} from './world63-vehicle-water-map.mjs';
import {writeWaterFencedPresence} from './world63-vehicle-water-presence-fence.mjs';
import {registeredParkingMotion} from './world63-vehicle-parking.mjs';
let motorWaterMap;
import {playerProfile} from '../../site/city2d-avatar.js';
import {activeHobby,hobbies} from '../../site/city2d-leisure.js';
import {confinement,detentionRoom} from '../../site/city2d-law.js';
import {emotes} from '../../site/city2d-jobs.js';
import {specialPermit,permitted,fleet,colors,liveries} from '../../site/city2d-fleet.js';
import {across,deep,north} from '../../site/city2d-roam.js';
import {layouts} from '../../site/city2d-jobs.js';
import {column,row,height,width,offset} from '../../site/city2d-region.js';
import {RuleError} from './model.mjs';
import {publicCases} from './statutes.mjs';

// Street updates are frequent. Keep the full journal for a room transition,
// but do not resend paused walkers from another city on every heartbeat.
export function localRoutines(notes,room,x,y,now){
 const i=column(x),j=row(y);
 return Object.fromEntries(Object.entries(notes).filter(([id,note])=>{
  if(note.end<=now)return false;
  if(room!=='street')return true;
  if(id.startsWith('ginkgo-'))return i<=2&&Math.abs(j)<=2;
  const m=/^(?:local-|walk-[0-9]-)(\d+)-(-?\d+)-/.exec(id);
  if(m)return Math.abs(i-Number(m[1]))<=4&&Math.abs(j-Number(m[2]))<=3;
  if(id.startsWith('civic-')){
   const sites=layouts[Math.floor(Number(id.slice(6))/60)];
   return sites?.some(([u,v])=>Math.abs(i-u)<=5&&Math.abs(j-v)<=4);
  }
  return false;
 }).map(publicCrewPause));
}
const styles=new Set(['tram',...fleet.map(v=>v[4])]);
// Walking actions used to require a 5s heartbeat. Mobile resume, first load,
// and vehicle dismount often miss that window, so keep a longer walking sample.
export const WALKING_PRESENCE_MS=18000;
export function walkingPresenceSince(now=Date.now()){
 return now-WALKING_PRESENCE_MS;
}

// Positions are ephemeral visual hints, never authority for money or roles.
// The same formal map water contract is used by local driving and presence.
export async function presence(db,user,a,stamp=Date.now(),worldMs,recordCrossing,formalParking=false,nativeEnv=null,hallSession=null){
 if(a.leave===true){
  await db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').bind(user).run();
  return {nearby:[]}
 }
 const {room,x,y}=a,street=room==='street';
 if(typeof room!=='string'||!(/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(room))||
   !Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||x>=(street?width*across:840)||
   y<(street?-north*height:0)||y>=(street?deep*height-offset:560))throw new RuleError('地点错误');
 const own=await db.prepare(`SELECT json_extract(e.body,'$.armory.case') AS legal,
  json_extract(e.body,'$.assembly') AS assembly,json_extract(e.body,'$.avatar') AS avatar,json_extract(e.body,'$.generation') AS generation,json_extract(e.body,'$.cid') AS cid,
  json_extract(e.body,'$.social') AS social,json_extract(e.body,'$.caravan') AS caravan,p.seen,json_extract(o.detail,'$.drive') AS drive,json_extract(o.detail,'$.onlineSince') AS onlineSince,json_extract(o.detail,'$.registeredMotion') AS registeredMotion,
  p.room oldRoom,p.x oldX,p.y oldY,p.vehicle oldVehicle,
  json_extract(o.detail,'$.nativePositionDrive') nativePositionDrive,json_extract(o.detail,'$.nativePositionArrival') nativePositionArrival
  FROM (SELECT ? AS actor) u
  LEFT JOIN society_entities e ON e.kind='people' AND e.entity_id=u.actor
  LEFT JOIN society_presence p ON p.actor=u.actor
  LEFT JOIN society_outfits o ON o.actor=u.actor`).bind(user).first();
 const record=JSON.parse(own?.legal||'null');
 if(confinement(record)&&room!==detentionRoom(record.city)+':1')return {nearby:[],legalStage:record.stage};
 const vehicle=street&&a.vehicle===true;
 const waterFence=vehicle&&a.style!=='tram'&&formalParking&&hasVehicleWaterMap(db);
 let nativeWorld=null;
 if(vehicle&&a.style!=='tram'){
  motorWaterMap??=expand(region(simulate(0)),0,()=>{});
  const prev=a.driving===true&&own?.seen>0&&stamp-own.seen<5000?JSON.parse(own.drive||'null'):null;
  const style=styles.has(a.style)?a.style:'sedan',angle=Number.isFinite(a.angle)?a.angle:0;
  const title=JSON.parse(own?.caravan||'null'),pose={x,y,angle};
  const authorized=permittedWaterPose(title,style,pose);
  if(wetVehicle(title)&&!authorized)throw new RuleError('车辆在水域熄火或涉水中，须使用实际涉水命令');
  if(!authorized){
   const prior=prev?.style===style?prev:null;
   let waterMap=motorWaterMap;
   if(waterFence){
    try{waterMap=await prepareVehicleWaterPresenceWorld(db,pose,prior)}
    catch{throw new RuleError('正式地图涉水地形未核实，请保留当前车辆位置后重试')}
    if(!waterMap)throw new RuleError('正式地图涉水地形未核实，请保留当前车辆位置后重试');
   }
   if(!waterSweepClear(waterMap,models[style]??models.sedan,prior,pose))throw new RuleError('未获服务器涉水位置确认');
   nativeWorld=waterMap;
  }
 }
 if(vehicle){
  const model=fleet.findIndex(v=>v[4]===a.style);
  if(specialPermit(model)){
   const row=await db.prepare(`SELECT p.body AS person,f.body AS firm FROM society_entities p
    LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(json_extract(p.body,'$.firm') AS TEXT)
    WHERE p.kind='people' AND p.entity_id=?`).bind(user).first();
   if(!row||!permitted(model,JSON.parse(row.person),JSON.parse(row.firm||'null')))throw new RuleError('特种车辆驾驶资格无效')
  }
 }
 const item=street&&['bubble','umbrella','flute','camera','kite','lantern','tableKnife','rod','bouquet'].includes(a.item)?a.item:'';
 const detail=vehicle?{
  style:styles.has(a.style)?a.style:'sedan',
  livery:Number.isInteger(a.livery)&&a.livery>=0&&a.livery<liveries.length?a.livery:0,
  paint:Number.isInteger(a.paint)&&a.paint>=0&&a.paint<colors.length?a.paint:0,
  angle:Number.isFinite(a.angle)?Math.round((a.angle%(2*Math.PI))*100)/100:0,
  brake:!!a.brake,working:a.working===true
 }:{item,playing:!!item&&a.playing===true};
 if(vehicle&&recordCrossing&&a.driving===true&&detail.style!=='tram'){
  detail.drive={x,y,at:worldMs,style:detail.style,paint:detail.paint,angle:detail.angle,brake:detail.brake,working:detail.working,livery:detail.livery}
 }
 if(formalParking){
  const motion=registeredParkingMotion(JSON.parse(own?.caravan||'null'),{cid:own?.cid,generation:own?.generation??1},JSON.parse(own?.registeredMotion||'null'),{room,x,y,angle:detail.angle,style:detail.style,vehicle,driving:a.parkingDriving===true,seen:stamp,worldMs});
  if(motion)detail.registeredMotion=motion;
 }
 const crossing=detail.drive&&own?.seen>0&&capture(JSON.parse(own.drive||'null'),detail.drive);
 const hallSample=formalParking&&hallSession&&!street&&ordinaryHall(a);
 if(hallSample){
  const hall=await markHall(db,user,own?.cid,a,stamp,hallSession);
  if(hall)detail._ordinaryHall=hall;
 }
 if(!vehicle&&street&&own?.assembly)detail.assembly=own.assembly;
 if(!vehicle)detail.avatar=playerProfile(user,JSON.parse(own?.avatar||'null'),own?.generation,worldMs);
 // This server sample starts a new interval after an explicit departure
 // or stale presence. Never trust a client-provided connection timestamp.
 if(Number.isSafeInteger(worldMs))detail.onlineSince=own?.seen>0&&stamp-own.seen<5000?
  own.onlineSince??worldMs:worldMs;
 if(!vehicle&&typeof a.emote==='string'&&Object.hasOwn(emotes,a.emote))detail.emote=a.emote;
 let nativeObservation=null;
 if(formalParking&&nativeEnv)try{
  nativeObservation=await nativePositionObservation(nativeEnv,user,own,a,detail,stamp,worldMs,
    {fleet,specialPermit,models,vehicleDoor,clearDriveHull,sweptDriveGround,world:nativeWorld});
  if(nativeObservation)Object.assign(detail,nativeObservation);
 }catch{}
 let row;
 if(hallSample){
  row=await writeHallPresence(db,user,{room,x,y},stamp,own,detail);
  if(!row)return {nearby:[]};
 }else if(waterFence||nativeObservation){
  try{row=await writeWaterFencedPresence(db,user,own,{room,x,y,vehicle,stamp,detail},!!nativeObservation)}
  catch{throw new RuleError('车辆或人物状态已变化，请刷新后重试')}
 }else{
 row=await db.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,
   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias`)
   .bind(user,crypto.randomUUID(),room,x,y,Number(vehicle),stamp).first();
 await db.prepare(`INSERT INTO society_outfits VALUES(?,?)
   ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail`)
   .bind(user,JSON.stringify(detail)).run();
 }
 if(detail.nativePositionArrival)await commitNativePositionObservation(nativeEnv,user,detail.nativePositionArrival);
 let ticket;
 if(crossing){
  const {results:peers}=await db.prepare(`SELECT p.x,p.y,o.detail FROM society_presence p
   JOIN society_outfits o ON o.actor=p.actor WHERE p.vehicle=1 AND p.room='street'
   AND p.actor<>? AND p.seen>? AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ?
   ORDER BY p.seen DESC LIMIT 6`).bind(user,stamp-550,crossing.x-160,crossing.x+160,crossing.y-160,crossing.y+160).all();
  const nearby=peers.flatMap(({x,y,detail})=>{
   const {style,paint,brake,livery,working,angle}=JSON.parse(detail);
   return style==='tram'?[]:[{x,y,style,paint,brake,livery,working,angle}]
  });
  ticket=await recordCrossing({...crossing,plate:row.alias,nearby})
 }
 const {results}=await db.prepare(`SELECT p.alias,p.x,p.y,p.vehicle,o.detail,
  json_extract(e.body,'$.leisure.active') AS leisure,
  json_extract(e.body,'$.carried') AS carried,
  json_extract(e.body,'$.armory') AS armory,
  json_extract(e.body,'$.contests[0]') AS contest,
  json_extract(e.body,'$.incident') AS scene,
  json_extract(e.body,'$.unit.branch') AS team FROM society_presence p
  LEFT JOIN society_outfits o ON o.actor=p.actor
  LEFT JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
  WHERE room=? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND seen>? AND p.actor<>?
  ORDER BY seen DESC LIMIT 64`).bind(room,x-1600,x+1600,y-1200,y+1200,stamp-7000,user).all();
 const head=await db.prepare("SELECT json_extract(body,'$.trafficOrders') AS orders,json_extract(body,'$.armorySignals') AS signals,json_extract(body,'$.legalEvents') AS events,json_extract(body,'$.courtCalls') AS calls,json_extract(body,'$.routines') AS routines FROM society_world").first();
 const signals=JSON.parse(head?.signals||'[]').filter(e=>e.room===room&&worldMs-e.at<300000&&Math.hypot(x-e.x,y-e.y)<1200);
 const legalEvents=publicCases({now:worldMs,legalEvents:JSON.parse(head?.events||'[]')},{room,x,y,alias:row.alias});
 const courtNotice=JSON.parse(head?.calls||'[]').some(q=>q.witness===user&&q.until>worldMs);
 const social=JSON.parse(own?.social||'{}');
 const recent=Object.values(social).sort((a,b)=>b.at-a.at)[0];
 const trafficOrders=JSON.parse(head?.orders||'[]').filter(o=>o.until>worldMs).map(({actor,...o})=>o);
 return {ticket,trafficOrders,alias:row.alias,socialAt:recent?.at,invitation:recent?.incoming&&recent.until>worldMs?recent.message:undefined,routines:localRoutines(JSON.parse(head?.routines||'{}'),room,x,y,worldMs),courtNotice,signals,legalEvents,legalStage:record?.stage,nearby:results.map(({detail,scene,contest,carried,armory,leisure,...p})=>{
  const {onlineSince,drive,registeredMotion,nativePositionDrive,nativePositionArrival,_ordinaryHall,_deskPresenceProof,policeTrace,...appearance}=JSON.parse(detail||'{}');
  const item={...p,...appearance};
  if(leisure&&!p.vehicle){
   const session=JSON.parse(leisure);
   const index=activeHobby(session,{...p,room},worldMs);
   if(index!=null){
    item.hobby=index;
    if(session.open){
     item.joinUntil=session.until;
     if(hobbies[index]?.projects.includes(session.theme))item.hobbyTheme=session.theme
    }
   }
  }
  if(armory&&!p.vehicle){
   const {items,selected,case:police}=JSON.parse(armory);
   if(items[selected])item.sidearm=items[selected];
   if(police?.room===room&&!['custody','criminalHold','sentence'].includes(police.stage))
    item.enforcement={room,arrival:police.arrival,origin:police.origin,target:police.target};

  }
  if(carried){
   const {firm,missing,at,ticket,packed,tool}=JSON.parse(carried);
   if(!packed&&!tool)item.bundle=firm%12;
   if(missing&&room==='district-'+Math.floor(firm/12)+'-'+firm%12+':1'&&worldMs-at<350000)
    item.dispute={kind:'missing',x:166,y:236,key:'counter-'+firm+'-'+ticket}
  }
  if(contest&&Number.isSafeInteger(worldMs)){
   const {time,spot,kind,npc,target,settled}=JSON.parse(contest);
   if(spot?.room===room&&['seize','scuffle'].includes(kind)&&worldMs>=time&&worldMs-time<8200*50&&
      Math.hypot(spot.x-x,spot.y-y)<1200){
    item.dispute={key:'street-'+spot.number,x:spot.x,y:spot.y,kind,target:target||'civic-'+npc,settled:!!settled}
   }
  }
  if(street&&scene){
   const {number,stage,start,station,city,dir,model,roadX,roadY,escortAt,journey,aid,powerAt,team,broadcastUntil}=JSON.parse(scene);
   if(['intercept','driving','lastCall'].includes(stage)||escortAt!=null)
    item.encounter={number,stage,start,station,city,dir,model,roadX,roadY,escortAt,journey,powerAt,broadcastUntil,team:!!team,aid:!!aid}
  }
  return item
 })}
}
