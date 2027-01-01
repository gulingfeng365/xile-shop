// Deterministic source audit against the actual historical reports. No game,
// no signed map, no production owner, no modifications of the inputs.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {projectJointDistrict} from './joint-institution-replay.mjs';
const [landFile,schoolFile,jointFile]=process.argv.slice(2);
assert(landFile&&schoolFile&&jointFile,'pass actual pinned original report paths');
const read=(p,h)=>{const b=readFileSync(p);assert.equal(createHash('sha256').update(b).digest('hex'),h);return JSON.parse(b);};
const l=read(landFile,'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97'),s=read(schoolFile,'bdff4923a9834629a2082cf6b00be4ccff8e206ff56baa6fd630227026021b75'),j=read(jointFile,'b83ccc17674e84569350aa2127875e5e1f8db0faa0ea613dcf0a7e0e885bb035');
const map=(v)=>new Map(v.map(d=>[d.district,d]));const school=map(s.districts),joint=map(j.districts),land=map(l.districts);
assert.equal(land.size,296);assert.equal(school.size,296);assert.equal(joint.size,53);
let resolved=0,changed=0;
for(const d of l.districts){const a=projectJointDistrict(d,school.get(d.district),joint.get(d.district));resolved+=a.resolved;changed+=a.changed;}
assert.equal(resolved,111);assert.equal(changed,57);
const k=j.districts[0].district,a=land.get(k),b=school.get(k),c=joint.get(k);const reject=mut=>{const m=structuredClone(c);mut(m);assert.throws(()=>projectJointDistrict(a,b,m));};
assert.throws(()=>projectJointDistrict(a,b,null));
reject(m=>m.selected.pop());
reject(m=>m.selected[0].option.actualLandRights={fabricated:true});
reject(m=>m.selected[0].option.proof.prospectiveAddressAndParking=[]);
reject(m=>m.nodes[0].originalPlan.actualPlacement={fabricated:true});
reject(m=>m.nodes.push(m.nodes[0]));
reject(m=>m.pairs.pop());
reject(m=>m.sourceDigest='0'.repeat(64));
console.log(JSON.stringify({sourceOnly:true,districts:296,jointDistricts:53,resolved,changed,negativeGuards:8,gameRuntime:false,formalWrites:0}));
