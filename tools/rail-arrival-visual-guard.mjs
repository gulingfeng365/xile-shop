// WIP pure decision policy. No browser, storage, account, or ticket access.
const safeInt=n=>Number.isSafeInteger(n)&&n>=0;
const hasText=s=>typeof s==='string'&&s.length>0;
const exactPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const hasRailMode=mode=>mode==='高铁'||mode==='普通铁路';

/**
 * The caller must independently prove an authenticated snapshot, the same
 * browsing context (not just copied sessionStorage), and unchanged hall
 * occupancy. No production caller is wired. The receipt authenticates the
 * arrival, not the player's continued presence in the hall.
 */
export function decideRailArrivalVisualRecovery({stamp,identity,tabProof,receipts,station}={}){
 if(stamp?.state!=='confirmed-in-hall'||identity?.authenticated!==true||identity.hasActiveJourney!==false||
    tabProof?.sameContext!==true||tabProof.reloaded!==true||tabProof.hallContinuity!==true||
    !hasText(stamp.tabNonce)||tabProof.nonce!==stamp.tabNonce||
    !/^[a-f0-9]{64}$/.test(identity.scope??'')||stamp.scope!==identity.scope||
    !hasText(identity.cid)||stamp.cid!==identity.cid||
    !safeInt(identity.generation)||stamp.generation!==identity.generation)return null;
 const {id,line,mode,from,to,departedAt,arrivedAt,stationKey}=stamp;
 if(!hasText(id)||!hasText(line)||!hasRailMode(mode)||!hasText(from)||!hasText(to)||from===to||
    !safeInt(departedAt)||!safeInt(arrivedAt)||arrivedAt<departedAt||
    !/^metro-[1-9]\d*$/.test(stationKey??'')||!Array.isArray(receipts))return null;
 const matches=receipts.filter(r=>r&&r.id===id&&r.generation===identity.generation&&r.line===line&&
  r.from===from&&r.to===to&&r.departedAt===departedAt&&r.arrivedAt===arrivedAt&&!Object.hasOwn(r,'legacyBoardReceipt'));
 if(matches.length!==1)return null;
 const route=station?.route;
 if(station?.key!==stationKey||station.name!==to||station.terminalMode!=='高铁'||
    route?.line!==line||route.mode!==mode||route.from!==from||route.to!==to)return null;
 if(station.hallAvailable===true)return {kind:'station-hall',stationKey};
 const door=station.door;
 if(door?.key!==stationKey||door.verifiedWalkable!==true||!exactPoint(door.point))return null;
 return {kind:'station-street-door',stationKey,point:door.point.slice()};
}
