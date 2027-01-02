// Original signed hospital programme compatibility: no runtime, rights or placement.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {readArtifact} from './artifact.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),check=(b,m)=>{if(!b)throw Error(m)},near=(a,b)=>Math.abs(a-b)<1e-6;
const pins={first:'fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e',second:'0c1b17ce03becc3aaa9ce7d1a4d34502287dbfd47951c5d51aa938e55802be6f'};
const exact=(bytes,d)=>{check(sha(bytes)===d,'exact prior source mismatch');return JSON.parse(bytes)};
const metrics=['grossM2','usableM2','freeM2','walkableM2'];
function compareProgrammes(old,next){
 check(old.type==='hospital-outpatient-and-ward'&&next.type===old.type&&next.levels===old.levels&&next.programLevels===old.programLevels&&same(old.capacity,next.capacity)&&old.beds===next.beds&&old.workstations===next.workstations&&old.operatingCapacity===null&&next.operatingCapacity===null,'source programme changed');
 const byKind=new Map(),pairs=[],measure=[{},{}];
 for(let l=1;l<=old.levels;l++){
  const a=serviceFloor(old,l),b=serviceFloor(next,l);
  for(const [i,s,p] of [[0,old,a],[1,next,b]]){
   const m=measureFloor(s,p),n=measure[i];for(const k of metrics)n[k]=(n[k]??0)+m[k];
   n.beds=(n.beds??0)+p.rooms.reduce((sum,r)=>sum+(r.capacity??0),0);
   n.workstations=(n.workstations??0)+p.fixtures.filter(f=>f.kind==='workstation').length+p.rooms.filter(r=>['production','handling','counter'].includes(r.kind)).reduce((sum,r)=>sum+(r.capacity??0),0);
  }
  check(a.rooms.length===b.rooms.length,'changed room count');
  for(let i=0;i<a.rooms.length;i++){
   const x=a.rooms[i],y=b.rooms[i],u=x.rect[2]*x.rect[3],v=y.rect[2]*y.rect[3];
   check(x.id===y.id&&x.kind===y.kind&&x.capacity===y.capacity&&v>u,'changed room identity/type/capacity or invalid expansion');
   pairs.push({id:x.id,kind:x.kind,oldM2:u/576,targetM2:v/576,deltaM2:(v-u)/576,beds:x.capacity??0});
   const g=byKind.get(x.kind)??{kind:x.kind,rooms:0,oldUnits2:0,targetUnits2:0,designBeds:0};g.rooms++;g.oldUnits2+=u;g.targetUnits2+=v;g.designBeds+=x.capacity??0;byKind.set(x.kind,g);
  }
 }
 check(new Set(pairs.map(r=>r.id)).size===pairs.length,'duplicate original native room ID');
 for(const [i,s] of [[0,old],[1,next]])check(metrics.every(k=>near(measure[i][k],s[k]))&&measure[i].beds===s.beds&&measure[i].workstations===s.workstations,'native measured totals differ');
 check(near(pairs.reduce((n,r)=>n+r.deltaM2,0),next.usableM2-old.usableM2),'usable deficit not reconciled');
 return {levels:old.levels,original:measure[0],target:measure[1],delta:Object.fromEntries(metrics.map(k=>[k,next[k]-old[k]])),roomCount:pairs.length,allRoomsRequireLargerIndividualPhysicalEnclosure:true,byKind:[...byKind.values()].map(g=>({kind:g.kind,rooms:g.rooms,oldM2:g.oldUnits2/576,targetM2:g.targetUnits2/576,deltaM2:(g.targetUnits2-g.oldUnits2)/576,designBeds:g.designBeds})),roomPairs:pairs};
}
export function reviewHospitalDistributedProgramme({parentRoot,firstProofBytes,secondProofBytes}={}){
 const a=exact(firstProofBytes,pins.first),b=exact(secondProofBytes,pins.second),parent=readArtifact(parentRoot),cache=new Map(),profiles=new Map(),targets=[...a.blocks.map(x=>({district:x.district,id:x.removedInstitution,old:x.originalSpec,next:x.requestedExpansionSpec})),...b.rows.map(x=>({district:x.district,id:x.oldHospitalId,old:x.originalSpec,next:x.requestedExpansionSpec}))];
 check(same(parent.pin,a.parentPin)&&same(parent.pin,b.parentPin)&&targets.length===31&&new Set(targets.map(x=>x.id)).size===31&&a.mayActivate===false&&b.mayActivate===false,'wrong original source scope');
 const rows=targets.map(t=>{
  let d=cache.get(t.district);if(!d){d=openDistrict(parent.district(t.district));cache.set(t.district,d);}const lot=d.locate(t.id);check(same(lot.spec,t.old),'original signed lot spec mismatch');
  const k=JSON.stringify([t.old,t.next]);let p=profiles.get(k);if(!p){p=compareProgrammes(t.old,t.next);profiles.set(k,p);}
  return {district:t.district,originalBuildingID:lot.id,originalDoor:lot.point,originalThreshold:lot.threshold,originalLevels:t.old.levels,designBeds:t.old.beds,designWorkstations:t.old.workstations,roomCount:p.roomCount,physicalDeficitsM2:p.delta,additionalActualRoomArea:null,distributedEquivalentCertified:false,actualAnnexSites:null};
 });
 return {scope:'native signed hospital programme area deltas, not distributed design or legal placement',parentPin:parent.pin,priorProofPins:pins,profileCount:profiles.size,profiles:[...profiles.values()].sort((a,b)=>a.levels-b.levels),targetCount:rows.length,rows,designBeds:rows.reduce((n,r)=>n+r.designBeds,0),designWorkstations:rows.reduce((n,r)=>n+r.designWorkstations,0),currentNativeCrossBuildingRoomIdentityOwner:null,currentNativeClinicalCrossBuildingConnection:null,currentNativeDistributedEquivalentCertified:0,actualOperatingCapacity:null,actualLandRights:null,sourceOnly:true,mayActivate:false,authorizesWrite:false};
}
if(import.meta.main)console.log(JSON.stringify(reviewHospitalDistributedProgramme({parentRoot:process.argv[2],firstProofBytes:readFileSync(process.argv[3]),secondProofBytes:readFileSync(process.argv[4])}),null,2));
