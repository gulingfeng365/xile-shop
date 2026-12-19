import {address,jobAt} from '../../site/city2d-jobs.js';

// Stable proposed directory key; this is not a jobAt slot, NPC, or write
// capability. An older saved firm/role pair is never translated to this key.
const candidate=Object.freeze({
 id:'district-0-9:cleaner-lobby:v1', firm:9, role:5, unit:'district-0-9',
 name:'保洁员', state:'directory-only', vacancy:'candidate-unassigned'
});
export function readCleanerRecruitment(state,actor){
 if(typeof actor!=='string'||!actor||!Object.hasOwn(state?.people??{},actor))return null;
 const p=state.people[actor],f=state.firms?.[candidate.firm],site=address(0,9);
 if(!p||p.suspended||p.incident||
    !f||f.city!==0||f.sector!==9||f.name!==site.name||site.id!==candidate.unit||
    f.owner!=null||f.registry!=null||!Array.isArray(f.staff)||f.sites?.length||
    f.open!==true||f.hiring!==true||f.sealed||
    new Set(f.staff).size!==f.staff.length)return null;
 // The existing authoritative head's employer roster is the same one used
 // by apply. No registered post, no scan of private payroll or past shifts.
 const roles=new Set();
 for(const id of f.staff){
  if(typeof id!=='string'||!Object.hasOwn(state.people,id))return null;
  const m=state.people[id],role=m?.role;
  if(m?.firm!==candidate.firm||role===candidate.role||roles.has(role)||
     !Number.isSafeInteger(role)||!jobAt(f,role))return null;
  roles.add(role)
 }
 const audience=p.firm===candidate.firm&&f.staff.includes(actor)?'existing-staff':
  p.firm==null&&p.role==null&&!p.work&&!p.assignment&&!f.staff.includes(actor)?'unemployed':null;
 return audience?{...candidate,audience}:null
}
