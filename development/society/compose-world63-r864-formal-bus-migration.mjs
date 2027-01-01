// Source-only migration composer. Never calls Cloudflare or executes SQL.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const priorGuardSHA='eca81934b187335fe6e99325ab0f76131d306883181c0ebcb34d23311232a0d3',originalBusSHA='6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a',candidateSHA='e78b0dc5edd32813c17c50f938d7fd8a61446ed4028bd7795313525e45fb8b23';
export const absentObjects=[
  "world63_confirmed_bus_rides",
  "world63_confirmed_bus_rides_active",
  "world63_confirmed_bus_seat_active",
  "world63_bus_motion",
  "world63_bus_board",
  "world63_bus_exit",
  "world63_birth_motion_origin",
  "world63_motion_origin",
  "world63_bus_vehicle_frames",
  "world63_bus_wait",
  "world63_wait_on_arrival",
  "world63_leave_platform",
  "world63_bus_surfaces",
  "world63_bus_seat_active_all_cycles",
  "world63_bus_board_evidence",
  "world63_commit_seat",
  "world63_bus_arrival_windows",
  "world63_note_verified_exit",
  "world63_bus_formal_handoff_v1",
  "world63_bus_formal_handoff_active_v1",
  "world63_bus_formal_arrival_v1",
  "world63_bus_formal_handoff_guard_v1",
  "world63_bus_formal_handoff_apply_v1",
  "world63_bus_formal_exclusive_v1",
  "world63_bus_formal_arrival_source_v1",
  "world63_bus_formal_exit_guard_v1",
  "world63_bus_formal_exit_apply_v1",
  "world63_bus_formal_retired_cursor_v1"
];
export const expectedCreate=absentObjects.filter(n=>n!=='world63_motion_origin');
export function composeFormalBusMigration({actualObjects,originalBusSql,formalBusSql}){
 if(!Array.isArray(actualObjects)||sha(originalBusSql)!==originalBusSHA||sha(formalBusSql)!==candidateSHA)throw Error('wrong exact migration source');
 const guard=actualObjects.find(x=>x.name==='world63_formal_motion_guard');
 if(!guard||sha(guard.sql)!==priorGuardSHA||actualObjects.some(x=>absentObjects.includes(x.name)))throw Error('migration requires original exact guard and absent 28 objects');
 // The original birth enrollment trigger is unnecessary: this candidate
 // attaches only a current actual formal head. Leave official enrollment untouched.
 const start=originalBusSql.indexOf('CREATE TRIGGER IF NOT EXISTS world63_motion_origin AFTER UPDATE OF body ON society_entities'),tail=originalBusSql.indexOf('\nEND;',start);
 if(start<0||tail<0||originalBusSql.indexOf('CREATE TRIGGER IF NOT EXISTS world63_motion_origin',start+1)!==-1)throw Error('unexpected birth origin trigger');
 const dormant=originalBusSql.slice(0,start)+originalBusSql.slice(tail+5);
 return {sql:dormant+'\n'+formalBusSql,objects:expectedCreate,oldGuard:guard.sql,writes:0,rollback:'restore previous Worker and retain schema; guard must be preserved while active handoffs or durable transit receipts exist; only an explicitly approved empty-schema rollback is safe'};
}
