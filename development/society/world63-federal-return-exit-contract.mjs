// Executable interface sketch only. No routing, transactions, auth, or movement.
// The caller is the existing private authoritative delivery/control boundary,
// not an HTTP payload or a browser position assertion. No landing leaves here.
const key='federal-avenue-bus:01',vehicle=key+':vehicle';
const origin='喜乐西站公交站',destination='总统府站';
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const str=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const authorityKeys=['uid','cid','generation','worldEpoch','sessionBinding','topologyRevision'];
const validIdentity=a=>authorityKeys.every(k=>k==='generation'?nat(a?.[k])&&a[k]>0:str(a?.[k]));
const same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>Object.hasOwn(a,k)&&Object.hasOwn(b,k)&&a[k]===b[k]);
const phaseKeys=['motionMs','clockRevision','frameRevision','controlRevision','blockerRevision'];
const toState=(state)=>Object.freeze({state});

export function classifyIsolatedFederalReturnExit({session,seat,motion,pin}={}){
 if(!validIdentity(session)||!validIdentity(seat)||!same(session,seat,authorityKeys)||
  seat.route!==key||seat.vehicleId!==vehicle||seat.from!==origin||seat.to!==destination||
  seat.locomotion!=='bus-seat'||!str(seat.receiptId)||!nat(seat.boardedCycle)||
  !nat(seat.arrivalCycle)||seat.arrivalCycle!==seat.boardedCycle+1||
  !finite(seat.dwellOpenMotionMs)||!finite(seat.dwellCloseMotionMs)||
  seat.dwellCloseMotionMs<=seat.dwellOpenMotionMs)
  return toState('recovering');
 // Current pin comes from the same server read as the original private seat.
 // A signed or otherwise trusted clock alone is insufficient.
 if(!validIdentity(pin)||!same(pin,seat,authorityKeys)||
    !finite(pin.motionMs)||!phaseKeys.slice(1).every(k=>nat(pin[k]))||pin.paused!==false||pin.clockProtocol!=='world63-dual-phase-v1'||
    !validIdentity(motion)||!same(motion,seat,[...authorityKeys,'receiptId','route','vehicleId','boardedCycle','arrivalCycle'])||
    !same(motion,pin,phaseKeys)||motion.completeScene!==true)
  return toState('recovering');
 if(pin.motionMs<seat.dwellOpenMotionMs||pin.motionMs>=seat.dwellCloseMotionMs||
    motion.routeCycle!==seat.arrivalCycle||motion.station!==seat.to||motion.stopped!==true||motion.doorSide!==1)
  return toState('riding');
 if(motion.rightDoorClear!==true)return toState('exit-blocked');
 // Ready for the SAME server exit transaction used by any parcel of this
 // protocol. This is not commit success and must not clear the local seat.
 return toState('awaiting-exit');
}
