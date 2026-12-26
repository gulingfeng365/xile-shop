// Only new isolated synthetic school databases, never use existing production DBs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {academicFixture} from './xl32-g08-academic-fixture.mjs';
import {hire} from './xl32-g08-academic-campus-fixture.mjs';
import {campusPayrollTemplate,campusPayrollGuards} from './xl32-g08-campus-payroll-template.mjs';
import {campusMap,preparePreschoolMap,courseFor,students,slotStart,morning,city} from '../development/society/world63-academic-campus-live-map.mjs';
import {readLocalResidentEvidence} from '../development/society/world63-occupation-local-identity.mjs';
import {campusVenue} from '../development/society/world63-academic-service-campus-places.mjs';
import {reviewCampusOwner} from './xl32-g08-campus-shadow.mjs';
import {createCampusLive,liveSchoolScopes} from '../development/society/world63-academic-campus-live.mjs';
import * as workplaces from '../development/society/world63-workplace-space.mjs';
const ok=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
export async function newSchoolFixture(t,index){
 const scope=liveSchoolScopes[index],row=students[index],[kind,schoolIndex,age,teacherId,studentId]=row,course=courseFor(row),map=campusMap();
 if(kind==='kindergarten')preparePreschoolMap(map);
 const site=campusVenue(map,workplaces,course),f=academicFixture(t,scope,campusPayrollTemplate);
 f.sql.exec(readFileSync(new URL('../development/society/world63-academic-service-campus-schema.sql',import.meta.url),'utf8'));
 f.sql.exec(campusPayrollGuards());
 f.sql.exec(readFileSync(new URL('../development/society/world63-academic-campus-live.sql',import.meta.url),'utf8'));
 const e=id=>ok(readLocalResidentEvidence({city,localId:id}));
 const {appointment:a,learner}=await hire(f,scope,site,e(teacherId),e(studentId));
 const person={energy:90};if(schoolIndex!=null&&site.stage>0)person.students={self:{school:schoolIndex,mastery:35,diplomas:[]}};
 const slot={id:'class-'+scope.pilotId,revision:0,startMs:slotStart,closeMs:slotStart+10800000,course,employerId:a.employerId,open:true,approved:true,
  seat:site.student.id,staff:site.staff.id,approvedCapacity:1,authorizedRole:a.roleKey,room:site.room,
  finalExamApproved:kind!=='kindergarten',book:{phase:'open',seats:1,notebooks:1,placements:Number(site.major!=null)}};
 await f.db.prepare('INSERT INTO pop_pilot_campus_slot VALUES(?,?,?,0,?,?,?,?,NULL)').bind(scope.pilotId,scope.epoch,slot.id,learner.cid,a.cid,JSON.stringify(slot),JSON.stringify(person)).run();
 const start=morning+2100000;
 await f.db.prepare('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=?,scene_rev=scene_rev+1,world_version=world_version+1').bind(start,start-morning).run();
 const owner=await reviewCampusOwner();
 return {f,scope,operator:()=>createCampusLive(f.db,scope,owner),a,site};
}

