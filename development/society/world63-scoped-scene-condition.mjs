import {sceneCondition} from './player-scene-condition.mjs';
import {inspectIsolatedSameRoleWornEvidence} from './world63-scoped-worn-readonly.mjs';

const validKey=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim();
const rev=v=>Number.isSafeInteger(v)&&v>0;
const worldScope=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);

// Isolated response projection only. The caller supplies its authenticated
// latest world and role snapshot. Do not retain the result across generations
// or stale reads. No new endpoint, equipment command, durability or life write.
export function projectScopedSceneCondition(world,active,worldMs){
 const {uid,cid,generation,worldScope:scope,epochKey,worldVersion}=active??{};
 if(![uid,cid,epochKey].every(validKey)||!rev(generation)||!worldScope(scope)||!rev(worldVersion)||
    world?.state?.format!==2||world.epochKey!==epochKey||world.version!==worldVersion)return null;
 const people=world.state.people,actor=people&&Object.hasOwn(people,uid)?people[uid]:null;
 if(!actor||actor.cid!==cid||actor.generation!==generation||actor.suspended)return null;
 const lifetime=actor.vitals?.protectionWear;
 if(lifetime&&(lifetime.uid!==uid||lifetime.cid!==cid||lifetime.generation!==generation||lifetime.worldScope!==scope))return null;
 const worn=inspectIsolatedSameRoleWornEvidence(world,active);
 if(worn.state==='same-role-read')return sceneCondition(actor,worldMs);
 // The existing display knows how to render natural shield with no equipment.
 // Remove the stale display evidence on a projection copy, never from the row.
 const {protection,protectionSlots,...vitals}=actor.vitals??{};
 return sceneCondition({...actor,vitals},worldMs);
}
