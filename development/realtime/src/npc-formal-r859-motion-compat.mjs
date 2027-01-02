// R859 compatibility-only candidate for #762 original generated routine owner.
// The current formal guard has additional family/parking/static-reanchor
// cases. Preserve all of those, plus the existing head CAS, byte-for-byte.
import {prepareFormalRoutineMotionMigration} from '../../society/world63-formal-routine-motion-candidate.mjs';
export const r859ActualMotionGuardSHA='eca81934b187335fe6e99325ab0f76131d306883181c0ebcb34d23311232a0d3';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function prepareR859NpcRoutineMotionMigration({actualGuard,legacyGuard,verifiedActualGuardSHA256,verifiedLegacyGuardSHA256}={}){
 if(typeof actualGuard!=='string'||typeof legacyGuard!=='string'||verifiedActualGuardSHA256!==r859ActualMotionGuardSHA||await sha(actualGuard)!==r859ActualMotionGuardSHA||await sha(legacyGuard)!==verifiedLegacyGuardSHA256)throw Error('current exact R859 and original fixture guard hashes required');
 const old=await prepareFormalRoutineMotionMigration(legacyGuard,{verifiedExistingGuardSHA256:verifiedLegacyGuardSHA256});
 const routed="(NEW.subject_kind='generated-npc' AND NEW.expected_seq>=0 AND NEW.source_receipt='routine:'||NEW.request_id)";
 const direction="NEW.source_receipt NOT IN ('direction:north','direction:south','direction:east','direction:west')";
 const admission="NEW.subject_kind<>'player' AND NOT EXISTS(SELECT 1 FROM world63_family_npc_steps_v1";
 const d="(NOT "+routed+" AND "+direction+")",a="NEW.subject_kind<>'player' AND NOT "+routed+" AND NOT EXISTS(SELECT 1 FROM world63_family_npc_steps_v1";
 if(actualGuard.split(direction).length!==2||actualGuard.split(admission).length!==2||!actualGuard.includes('world63_family_npc_crossings_v1')||!actualGuard.includes('world63_family_npc_care_v1')||!actualGuard.includes('static-reanchor-v2:')||!actualGuard.includes("h.seq=NEW.expected_seq"))throw Error('exact current narrow admission anchors required');
 const replacement=actualGuard.replace(direction,d).replace(admission,a);
 if(replacement.replace(a,admission).replace(d,direction)!==actualGuard)throw Error('exact guard inverse failed');
 const added=old.statements.slice(0,-2);if(!added.at(-1)?.includes('world63_formal_routine_motion_guard_v1')||old.statements.at(-2)!=='DROP TRIGGER world63_formal_motion_guard')throw Error('original routine owner candidate drift');
 return Object.freeze({candidateOnly:true,requiresSeparateProductionMigration:true,requiresExplicitMotionGrants:true,priorGuardSHA256:r859ActualMotionGuardSHA,replacementGuardSHA256:await sha(replacement),preservedOriginalHeadCAS:true,preservedFamilyAndPlayerBranches:true,statements:[...added,'DROP TRIGGER world63_formal_motion_guard',replacement],rollbackStatements:['DROP TRIGGER world63_formal_motion_guard',actualGuard,'DROP TRIGGER world63_formal_routine_motion_guard_v1'],preservesCommittedHistoryOnRollback:true});
}
