// Development-only, exact one-route pilot. No production router, grant or wallet access.
import {readPublicClock} from '../../site/city2d-world-calendar.js';
import {visibleStreetBusBoarding,streetBusStandingPoint} from '../../site/city2d-traffic.js';

export const handuRoute='city-physical-bus:ne-civic-campus:36';
export const handuVehicle=handuRoute+':vehicle';
export const handuFrom='寒渡市市政厅站',handuTo='寒渡市·松泉旧坊小学站';
export const handuDestination='road-759785448';
const stopA={x:14722122,y:6550205},stopB={x:14726340,y:6555245};
const goal={x:14733763.5,y:6565307,name:'寒渡市初霜学苑科创中心23号楼'};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const name=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim();
const keyRE=/^[A-Za-z0-9_-]{1,64}$/;
const pt=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const gap=(a,b)=>pt(a)&&pt(b)?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
const modes=new Set(['begin','wait','board','alight','continue']);
const same=(a,b)=>gap(a,b)<.01;
const reply=(state,extra={})=>({state,...extra});

export function makeHanduBusFinderPilot({enabled=false,owner,transact,readCommittedFrame,
  nativeWalkable,walkAccess,walkEgress}={}){
 if(enabled!==true||!owner||[transact,readCommittedFrame,nativeWalkable,walkAccess,walkEgress].some(f=>typeof f!=='function'))
  return ()=>reply('disabled');
 // The embedding app resolves current auth and motion inside this txn. No
 // public presence or client-reported identity is accepted.
 const trusted=(tx,auth)=>{
   const f=readCommittedFrame(tx,auth),a=f?.actor;
   if(f?.owner!==owner||f.source!=='authoritative-world63-motion'||!name(a?.uid)||!name(a.cid)||
      !nat(a.generation)||a.generation===0||!name(a.worldEpoch)||!name(a.topologyVersion)||a.restricted!==false||
      typeof f.seatSessionBinding!=='string'||!/^[a-f0-9]{64}$/.test(f.seatSessionBinding))
    return {failed:reply('identity-unavailable')};
   const scope=JSON.stringify([a.uid,a.cid,a.generation,a.worldEpoch,a.topologyVersion,f.seatSessionBinding]);
   const clock=readPublicClock(f.clock);
   if(!clock||clock.paused||!nat(f.controlRevision)||!nat(f.frameRevision)||
     !nat(f.blockerRevision)||!nat(f.clockRevision)||f.clockRevision!==clock.revision||
     f.motionMs!==clock.phase||f.worldMs!==clock.worldMs||f.blockersKnown!==true||!Array.isArray(f.bodies))
    return {failed:reply('wait-for-authority')};
   return {f,a,scope,snapshot:{frameRevision:f.frameRevision,controlRevision:f.controlRevision,
    blockerRevision:f.blockerRevision,clockRevision:f.clockRevision,motionMs:f.motionMs,worldMs:f.worldMs}};
 };
 const nonStale=(f,s)=>!!s&&['frameRevision','controlRevision','blockerRevision','clockRevision','motionMs','worldMs']
  .every(k=>f[k]>=s[k]);
 function handle(auth,request){
  if(!request||!modes.has(request.action)||typeof request.requestId!=='string'||!keyRE.test(request.requestId)||
     Object.keys(request).some(k=>!['action','requestId','destinationId'].includes(k))||
     (request.action==='begin'?request.destinationId!==handuDestination:Object.hasOwn(request,'destinationId')))
   return reply('invalid-request');
  const action=request.action,requestId=request.requestId;
  return transact(tx=>{
   const c=trusted(tx,auth);
   if(c.failed)return c.failed;
   const {f,a,scope,snapshot}=c;
   const trip=tx.getTrip(scope),saved=tx.getReplay(scope,requestId);
   if(saved)return saved.action===action
    ?reply('already-applied',{action,current:trip?.state??null,replayed:true}):reply('request-conflict');
   const walking=f.locomotion==='street-foot'&&f.room==='street'&&pt(f.foot);
   const liveFoot=(x,y)=>nativeWalkable(x,y,f);
   const certifiedDoor=(bus,stop)=>bus?.route===handuRoute&&bus.vehicleId===handuVehicle&&bus.stopped===true&&
    bus.atStop===(stop===stopA?handuFrom:handuTo)&&bus.nextStop===(stop===stopA?handuTo:handuFrom)&&
    bus.motionMs===snapshot.motionMs&&bus.frameRevision===snapshot.frameRevision&&bus.clockRevision===snapshot.clockRevision&&
    bus.blockerRevision===snapshot.blockerRevision&&nat(bus.cycle)&&same(streetBusStandingPoint(bus),stop)&&
    visibleStreetBusBoarding(bus,bus,stop.x,stop.y,{walkable:liveFoot,bodies:f.bodies});
   const save=(record,result)=>{
    tx.putTrip(scope,{...record,lastAck:{action,requestId}});
    tx.putReplay(scope,requestId,{action,result});
    return result;
   };
   // Failed or pending work changes neither the route nor the committed feet.
   if(action==='begin'){
    if(trip&&trip.state!=='finished')return reply('trip-already-open');
    const access=walking?walkAccess(f.foot,stopA,f):null;
    if(!Number.isFinite(access)||access<gap(f.foot,stopA)-1e-6||access>750||!liveFoot(stopA.x,stopA.y))
     return reply('unreachable-first-stop');
    return save({state:'approach',snapshot},
     reply('walk-to-approved-stop',{stop:handuFrom,walkTo:{...stopA}}));
   }
   if(!trip||!nonStale(f,trip.snapshot))return reply('trip-unavailable');
   if(action==='wait'){
    if(trip.state!=='approach'||!walking||gap(f.foot,stopA)>=29||!liveFoot(f.foot.x,f.foot.y))
     return reply('not-at-approved-stop');
    return save({state:'waiting',snapshot},reply('waiting',{stop:handuFrom}));
   }
   if(action==='board'){
    if(trip.state!=='waiting'||!walking||gap(f.foot,stopA)>=29||!certifiedDoor(f.bus,stopA)||
       !Number.isFinite(f.bus.arrivalPhase)||f.bus.arrivalPhase<=f.motionMs)
     return reply('keep-waiting');
    const seat={id:requestId,cycle:f.bus.cycle,arrivalPhase:f.bus.arrivalPhase,vehicleId:handuVehicle,
      topologyVersion:a.topologyVersion,groundRevision:f.bus.groundRevision};
    if(!name(seat.groundRevision)&&!nat(seat.groundRevision))return reply('keep-waiting');
    tx.commitLocomotion(scope,{locomotion:'bus-seat',seatId:seat.id,...snapshot});
    return save({state:'riding',snapshot,seat},reply('riding',{vehicleId:handuVehicle,stop:handuTo,seat:seat.id}));
   }
   if(action==='alight'){
    const {seat}=trip;
    if(trip.state!=='riding'||!seat||f.locomotion!=='bus-seat'||f.seatId!==seat.id||
       f.frameRevision<=trip.snapshot.frameRevision||f.motionMs<seat.arrivalPhase||
       !certifiedDoor(f.bus,stopB)||f.bus.vehicleId!==seat.vehicleId||f.bus.cycle!==seat.cycle||
       f.bus.groundRevision!==seat.groundRevision||a.topologyVersion!==seat.topologyVersion)
     return reply('keep-riding');
    const land={...stopB};
    tx.commitLocomotion(scope,{locomotion:'street-foot',room:'street',foot:land,exitSeatId:seat.id,...snapshot});
    return save({state:'alighted',snapshot,seat,land},reply('alighted',{stop:handuTo,landing:land}));
   }
   if(trip.state!=='alighted'||!walking||f.exitSeatId!==trip.seat.id||
      !same(f.foot,trip.land)||!same(trip.land,stopB)||!liveFoot(goal.x,goal.y))
    return reply('no-committed-exit-foot');
   const proof=walkEgress(f.foot,goal,f),last=proof?.points?.at?.(-1);
   if(!Array.isArray(proof?.points)||proof.points.length>2048||proof.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))||
      !Array.isArray(last)||last[0]!==goal.x||last[1]!==goal.y||!Number.isFinite(proof.distance)||
      proof.distance<gap(f.foot,goal)-1e-6||proof.distance>48000)return reply('no-ground-path');
   return save({...trip,state:'finished',snapshot},reply('continue-on-foot',
    {destination:{...goal},origin:{...trip.land},walkingPoints:proof.points.map(p=>p.slice()),metres:proof.distance/24}));
  });
 };
 // Reads only the last transition recorded atomically with this exact current
 // trip. It never accepts a public actor, position, vehicle or receipt query.
 handle.readCurrent=function(auth){
  return transact(tx=>{
   const c=trusted(tx,auth);
   if(c.failed)return c.failed;
   const {f,scope}=c,trip=tx.getTrip(scope);
   if(!trip?.lastAck||!nonStale(f,trip.snapshot))return reply('no-current-trip');
   const expected={
    approach:['begin','walk-to-approved-stop'],waiting:['wait','waiting'],
    riding:['board','riding'],alighted:['alight','alighted'],finished:['continue','continue-on-foot']
   }[trip.state];
   if(!expected||trip.lastAck.action!==expected[0])return reply('no-current-trip');
   const rec=tx.getReplay(scope,trip.lastAck.requestId);
   if(!rec||rec.action!==expected[0]||rec.result?.state!==expected[1])return reply('no-current-trip');
   if(trip.state==='riding'&&(f.locomotion!=='bus-seat'||f.seatId!==trip.seat?.id)||
      ['approach','waiting','alighted','finished'].includes(trip.state)&&(f.locomotion!=='street-foot'||f.room!=='street')||
      ['alighted','finished'].includes(trip.state)&&f.exitSeatId!==trip.seat?.id)
    return reply('no-current-trip');
   return reply('current-trip',{route:handuRoute,phase:trip.state,
    ack:{action:trip.lastAck.action,requestId:trip.lastAck.requestId}});
  });
 };
 return handle;
}
