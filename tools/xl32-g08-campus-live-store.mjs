// Physically isolated fresh D1 only. Do not run on a formal or existing school database.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {campusPayrollTemplate,campusPayrollGuards} from './xl32-g08-campus-payroll-template.mjs';
import {hire} from './xl32-g08-academic-campus-fixture.mjs';
import * as workplaces from '../development/society/world63-workplace-space.mjs';
import {campusMap,preparePreschoolMap,courseFor,students,slotStart,morning,city} from '../development/society/world63-academic-campus-live-map.mjs';
import {liveSchoolScopes} from '../development/society/world63-academic-campus-live.mjs';
import {campusVenue} from '../development/society/world63-academic-service-campus-places.mjs';
import {readLocalResidentEvidence} from '../development/society/world63-occupation-local-identity.mjs';
import {managedAcademicTable} from '../development/society/world63-academic-service-plan.mjs';
const read=name=>readFileSync(new URL('../development/society/world63-'+name+'.sql',import.meta.url),'utf8');
export function schoolSchema(){
 const sources=['CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);',
 ...['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1','occupation-pilot-scene','occupation-pilot-academic','occupation-work-pilot','occupation-work-academic-pilot'].map(n=>n==='occupation-work-academic-pilot'?campusPayrollTemplate(read(n)):read(n)),
 read('academic-service-campus-schema'),campusPayrollGuards(),read('academic-campus-live')];
 const parser=new DatabaseSync(':memory:'),rows=[];
 try{for(let text of sources)while((text=text.trim())){const q=parser.prepare(text);rows.push(q.sourceSQL);q.run();text=text.slice(q.sourceSQL.length)}return rows}finally{parser.close()}
}
export async function initializeApprovedSchoolStore({db,index,actualId,approvedId,existingD1Ids,approved}={}){
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
 if(!db?.prepare||!db.batch||approved!==true||!uuid(actualId)||!uuid(approvedId)||actualId.toLowerCase()!==approvedId.toLowerCase()||!Array.isArray(existingD1Ids)||!existingD1Ids.length||!existingD1Ids.every(v=>uuid(v)&&v.toLowerCase()!==actualId.toLowerCase()))throw Error('isolated physical school D1 required');
 if((await db.prepare("SELECT count(*) n FROM sqlite_master WHERE lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT "+managedAcademicTable).first())?.n!==0)throw Error('new empty school DB required');
 const scope=liveSchoolScopes[index],row=students[index];if(!scope||!row)throw Error('unsupported campus');
 const [kind,schoolIndex,age,teacherId,studentId]=row,course=courseFor(row),map=campusMap();
 if(kind==='kindergarten')preparePreschoolMap(map);
 const site=campusVenue(map,workplaces,course),schema=schoolSchema(),{pilotId,epoch,mode}=scope;
 const result=await db.batch([...schema.map(q=>db.prepare(q)),db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,mode)]);
 if(result.some(r=>!r.success))throw Error('schema rejected');
 const evidence=id=>{const e=readLocalResidentEvidence({city,localId:id});if(!e?.ok)throw Error('synthetic resident missing');return e};
 const {appointment:a,learner}=await hire({db},scope,site,evidence(teacherId),evidence(studentId));
 const person={energy:90};if(schoolIndex!=null&&site.stage>0)person.students={self:{school:schoolIndex,mastery:35,diplomas:[]}};
 const slot={id:'class-'+pilotId,revision:0,startMs:slotStart,closeMs:slotStart+10800000,course,employerId:a.employerId,open:true,approved:true,
  seat:site.student.id,staff:site.staff.id,approvedCapacity:1,authorizedRole:a.roleKey,room:site.room,finalExamApproved:kind!=='kindergarten',
  book:{phase:'open',seats:1,notebooks:1,placements:Number(site.major!=null)}};
 const start=morning+2100000;
 const rows=await db.batch([db.prepare('INSERT INTO pop_pilot_campus_slot VALUES(?,?,?,0,?,?,?,?,NULL)').bind(pilotId,epoch,slot.id,learner.cid,a.cid,JSON.stringify(slot),JSON.stringify(person)),
 db.prepare('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=?,scene_rev=scene_rev+1,world_version=world_version+1').bind(start,start-morning)]);
 if(rows.some(x=>!x.success))throw Error('slot seed rejected');
 return {schemaStatements:schema.length,pilotId,epoch,mode,index};
}

