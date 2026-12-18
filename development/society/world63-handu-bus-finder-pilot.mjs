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
 return function handle(auth,request){
  if(!request||!modes.has(request.action)||typeof request.requestId!=='string'||!keyRE.test(request.requestId)||
     Object.keys(request).some(k=>!['action','requestId','destinationId'].includes(k))||
     (request.action==='begin'?request.destinationId!==handuDestination:Object.hasOwn(request,'destinationId')))
   return reply('invalid-request');
  const action=request.action,requestId=request.requestId;
  return transact(tx=>{
   // The embedding app owns authorization and resolves the current principal
   // and motion control within this transaction. No public presence fallback.
   const f=readCommittedFrame(tx,auth),a=f?.actor;
   if(f?.owner!==owner||f.source!=='authoritative-world63-motion'||!name(a?.uid)||!name(a.cid)||
      !nat(a.generation)||a.generation===0||!name(a.worldEpoch)||!name(a.topologyVersion)||a.restricted!==false||
      typeof f.seatSessionBinding!=='string'||!/^[a-f0-9]{64}$/.test(f.seatSessionBinding))
    return reply('identity-unavailable');
   const scope=JSON.stringify([a.uid,a.cid,a.generation,a.worldEpoch,a.topologyVersion,f.seatSessionBinding]);
   const committedClock=readPublicClock(f.clock);
   if(!committedClock||committedClock.paused||!nat(f.controlRevision)||!nat(f.frameRevision)||
     !nat(f.blockerRevision)||!nat(f.clockRevision)||f.clockRevision!==committedClock.revision||
     f.motionMs!==committedClock.phase||f.worldMs!==committedClock.worldMs||f.blockersKnown!==true||!Array.isArray(f.bodies))
    return reply('wait-for-authority');
   const trip=tx.getTrip(scope),saved=tx.getReplay(scope,requestId);
   if(saved)return saved.action===action
    ?reply('already-applied',{action,current:trip?.state??null,replayed:true}):reply('request-conflict');
   const snapshot={frameRevision:f.frameRevision,controlRevision:f.controlRevision,blockerRevision:f.blockerRevision,
    clockRevision:f.clockRevision,motionMs:f.motionMs,worldMs:f.worldMs};
   const walking=f.locomotion==='street-foot'&&f.room==='street'&&pt(f.foot);
   const liveFoot=(x,y)=>nativeWalkable(x,y,f);
   const certifiedDoor=(bus,stop)=>bus?.route===handuRoute&&bus.vehicleId===handuVehicle&&bus.stopped===true&&
    bus.atStop===(stop===stopA?handuFrom:handuTo)&&bus.nextStop===(stop===stopA?handuTo:handuFrom)&&
    bus.motionMs===snapshot.motionMs&&bus.frameRevision===snapshot.frameRevision&&bus.clockRevision===snapshot.clockRevision&&
    bus.blockerRevision===snapshot.blockerRevision&&nat(bus.cycle)&&same(streetBusStandingPoint(bus),stop)&&
    visibleStreetBusBoarding(bus,bus,stop.x,stop.y,{walkable:liveFoot,bodies:f.bodies});
   const save=(record,result)=>{
    tx.putTrip(scope,record);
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
   if(!trip||f.frameRevision<trip.snapshot.frameRevision||f.controlRevision<trip.snapshot.controlRevision||
      f.blockerRevision<trip.snapshot.blockerRevision||f.clockRevision<trip.snapshot.clockRevision||
      f.motionMs<trip.snapshot.motionMs||f.worldMs<trip.snapshot.worldMs)return reply('trip-unavailable');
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
}
