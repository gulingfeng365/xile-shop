import {address,jobAt} from '../../site/city2d-jobs.js';

// Stable proposed directory key; this is not a jobAt slot, NPC, or write
// capability. An older saved firm/role pair is never translated to this key.
const candidate=Object.freeze({
 id:'district-0-9:cleaner-lobby:v1', firm:9, role:5, unit:'district-0-9',
 name:'保洁员', state:'directory-only'
});
export function readCleanerRecruitment(state,actor){
 if(typeof actor!=='string'||!actor||!Object.hasOwn(state?.people??{},actor))return null;
 const p=state.people[actor],f=state.firms?.[candidate.firm],site=address(0,9);
 if(!p||p.firm!==candidate.firm||p.suspended||p.incident||
    !f||f.city!==0||f.sector!==9||f.name!==site.name||site.id!==candidate.unit||
    f.owner!=null||f.registry!=null||!Array.isArray(f.staff)||f.sites?.length||
    f.open!==true||f.hiring!==true||f.sealed||
    f.staff.filter(x=>x===actor).length!==1||!Number.isSafeInteger(p.role)||!jobAt(f,p.role))return null;
 return candidate
}
