// Explicit synthetic provider fixture. Never deploy this worker.
import {readState} from '../development/society/storage.mjs';
import {createNamedSchoolFormalAuthority,namedSchoolAuthorityInstallation} from '../development/society/world63-g07-school-formal-authority.mjs';
import {expand} from '../site/city2d-roam.js';import {region,simulate} from '../site/city2d-region.js';
const map=expand(region(simulate(0)),0,()=>{}),school='road-964043736',room=school+':1',seat=room+'/student',desk=room+'/teacher',service=room+'/service',registration=room+'/registration-staff';
export default {async fetch(req,env){
 const mode=new URL(req.url).pathname.slice(1),{state,version}=await readState(env.XILE_DB),actor='test-parent';
 const q={state,actor,person:mode==='self-avatar'?'self':'child',school,version,worldMs:state.now,operation:'enroll'};
 if(mode==='stale')q.version--;if(mode==='wrong-generation')state.people[actor].generation++;if(mode==='wrong-time')q.worldMs++;
 const base={school,worldVersion:version,worldMs:state.now},student={...base,source:'formal-school-birth-identity-owner-v1',cid:'child',generation:1,birthVerified:mode!=='self-avatar',birthReceipt:'birth-proof',birthMs:Date.UTC(2018,5,1),age:8,schoolCity:0,bookOwnerUid:actor,bookPerson:q.person};
 if(mode==='young'){student.birthMs=Date.UTC(2022,5,1);student.age=4}
 const guardian={cid:'parent',generation:1,studentCid:student.cid,studentGeneration:student.generation,relationshipReceipt:'guardian-proof',active:true};
 const pos=(p,station)=>({source:mode==='street'?'formal-street-evidence-v1':'authoritative-school-presence-v1',cid:p.cid,generation:p.generation,room,stationId:station,x:420,y:250,worldVersion:version,sampleWorldMs:state.now});
 const duty=kind=>({...base,source:'formal-school-duty-owner-v1',kind,cid:kind,generation:1,firmId:'0',firmRevision:1,stationId:kind==='teacher'?desk:registration,roleKey:kind==='teacher'?'extra:primary-teacher':'extra:campus-administrator',assignmentId:'assignment-'+kind,assignmentRevision:1,shiftId:'shift',receiptId:'duty',active:true,onDuty:true,qualified:true,startsAt:state.now-60000,endsAt:state.now+3600000,sampleWorldMs:state.now,presence:pos({cid:kind,generation:1},kind==='teacher'?desk:registration)});
 const owners={capacity:async()=>({...base,source:'formal-named-school-capacity-owner-v1',approved:true,receiptId:'capacity',rosterRevision:1,firmId:mode==='wrong-firm'?'1':'0',firmRevision:1,seats:[seat]}),
 studentIdentity:async()=>student,
 guardianConsent:async()=>({...base,source:mode==='household'?'formal-household-owner-v1':'formal-guardian-relation-owner-v1',guardian,consent:{source:'formal-guardian-consent-v1',school,approved:mode!=='no-consent',receiptId:'consent',student,guardian,approvedAt:state.now-100,expiresAt:state.now+1000}}),
 indoorPresence:async(_,p)=>pos(p,service),
 staffDuty:async(_,f,kind)=>duty(kind),
 currentEmployment:async(_,f,d)=>({...base,source:mode==='choice'?'formal-job-choice-owner-v1':'formal-current-school-employment-owner-v1',cid:d.cid,generation:d.generation,active:true,qualified:true,sector:5,firmId:f.firmId,firmRevision:f.revision,assignmentId:d.assignmentId,assignmentRevision:mode==='assignment-stale'?2:1,shiftId:d.shiftId,siteId:school,roleKey:d.roleKey,registrationAuthorized:mode!=='registrar-not-authorized'})};
 if(mode==='no-owner')delete owners.guardianConsent;
 const reader=createNamedSchoolFormalAuthority({db:env.XILE_DB,map,owners},mode==='no-install'?undefined:namedSchoolAuthorityInstallation);
 const p=await reader(q);return Response.json({verified:!!p,formal:p?.formal??false,teacher:!!p?.teacher,registrar:!!p?.registrar});
}};
