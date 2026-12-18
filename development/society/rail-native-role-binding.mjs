import {connections} from '../../site/city2d-hubs.js';
import {railwayPassage} from '../../site/city2d-rail-resume.js';

const token=value=>typeof value==='string'&&value.length>0&&value.length<=128&&value===value.trim();
const scopeToken=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

// Run only on the still-uncommitted result of an authenticated official board.
// Use the existing DB actor, never an action-supplied role or world.
export function freshOfficialRailJourneyBinding({formal,role,previous,action,worldScope}={}){
 const ride=role?.railJourney;
 if(formal!==true||action?.type!=='railLife'||action.op!=='board'||previous===undefined||
    !role||!Object.hasOwn(role,'cid')||!token(role.cid)||
    !Object.hasOwn(role,'generation')||!Number.isSafeInteger(role.generation)||role.generation<=0||
    !scopeToken(worldScope)||!ride||ride===previous||
    !token(action.request)||ride.id!==action.request||ride.id===previous?.id||
    Object.hasOwn(ride,'cid')||Object.hasOwn(ride,'worldScope')||
    ride.line!==action.line||ride.from!==action.from||ride.to!==action.to)return null;
 const line=connections.find(c=>c.name===ride.line&&['高铁','普通铁路'].includes(c.mode));
 if(!railwayPassage(ride,line,role.generation))return null;
 return {cid:role.cid,worldScope}
}
