// Trusted server context, never read from HTTP input or a Worker setting.
// The existing legacy entry does not receive this marker.
export const existingWorld63 = Symbol('world63-existing-world-only');
export const validWorld63 = state => Array.isArray(state?.firms)&&state.firms.length>=63*12&&
 Array.from({length:63*12},(_,i)=>state.firms[i]).every((firm,i)=>
  firm?.city===Math.floor(i/12)&&firm.sector===i%12);

// Only the official entry creates this request-local object. HTTP fields
// cannot supply a snapshot. Recheck its version with the normal session read.
const xlGearEntry=Symbol('armory-entry');
const xlGearSession='SELECT user_id,(SELECT version FROM society_world WHERE singleton=1) AS gear_version FROM sessions WHERE token_hash=? AND expires_at>?';
function xlGearHandoff(user,command){
 if(command?.type!=='armory'||!['issue','equip','stow','unequip','reload','fire'].includes(command.op)||
    typeof command.request!=='string')return null;
 return {user,op:command.op,request:command.request,start:performance.now()};
}
function xlGearTake(entry,session,command){
 if(!entry)return null;
 const row=entry.row;
 entry.row=null;
 return entry.user===session.user_id&&entry.op===command.op&&entry.request===command.request&&
  Number.isSafeInteger(row?.version)&&row.version>0&&row.version===session.gear_version?row:null;
}
export {xlGearEntry,xlGearSession,xlGearHandoff,xlGearTake};
