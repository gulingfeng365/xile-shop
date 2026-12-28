// Disposable Workerd test harness. Never mount or publish.
// The real university gateway still owns all action parsing and auth.
import {initializeAcademicService,academicOperator} from '../development/society/world63-academic-service-bootstrap.mjs';
import {protectedAcademicService,academicPageEnabled} from '../development/society/world63-academic-service-gateway.mjs';
import {academicScope} from '../development/society/world63-academic-service-plan.mjs';
import {readUniversityEvidence,universitySlot} from '../development/society/world63-academic-service-university-evidence.mjs';
export default {async fetch(req,env){
 const u=new URL(req.url),uid=req.headers.get('x-fixture-session');
 if(env.FIXTURE_ONLY!=='disposable-university-native-v1')return new Response(null,{status:404});
 if(u.pathname==='/fixture/bootstrap'&&req.method==='POST'&&uid==='synthetic-owner')return Response.json(await initializeAcademicService(env.POP_ACADEMIC_TEAM_DB,academicOperator));
 if(u.pathname==='/open-world')return Response.json({enabled:academicPageEnabled(u,env,uid)});
 if(u.pathname==='/fixture/evidence'&&req.method==='GET'){
  if(uid!=='synthetic-owner')return new Response(null,{status:404});
  const db=env.POP_ACADEMIC_TEAM_DB,student=await db.prepare('SELECT local_id id,cid,generation,proof_id enrollmentProof FROM pop_pilot_academic_student').first();
  const permit=(h,target)=>({...h,...target,...student,approved:u.searchParams.get('deny')!=='1',synthetic:true,formal:false,expiresAt:h.worldMs+60000,receipt:'fixture-registrar-review',revision:1});
  const evidence=await readUniversityEvidence({db,scope:academicScope,purpose:'qualification-review',readPermit:permit});
  return Response.json(evidence?{school:universitySlot,education:evidence.qualification.education,grade:evidence.qualification.score,requiredAfter:evidence.qualification.requiredAfter,practice:evidence.practice.passed,intervals:evidence.scene.intervals.length,doors:evidence.scene.workshop.doors,formal:evidence.formal,grantsJob:evidence.grantsJob,grantsLicense:evidence.grantsLicense,paid:evidence.paid}:null);
 }
 return protectedAcademicService({enabled:true,authorize:()=>uid})(req,env);
}};
