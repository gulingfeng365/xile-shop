// Operator-side utility. Only pass a separately approved, UUID-checked,
// unbound fresh D1 handle. This file has no network or deployment code.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {academicScope,managedAcademicTable} from '../development/society/world63-academic-service-plan.mjs';
import {initializeAcademicService,academicOperator} from '../development/society/world63-academic-service-bootstrap.mjs';
import {createAcademicService} from '../development/society/world63-academic-service-owner.mjs';
const files=['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1','occupation-pilot-scene',
 'occupation-pilot-academic','occupation-work-pilot','occupation-work-academic-pilot','academic-service-schema'];
const marker='CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);';
export function academicSchema(){
 const parser=new DatabaseSync(':memory:'),schema=[];
 try{
  const sources=[marker,...files.map(name=>readFileSync(new URL('../development/society/world63-'+name+'.sql',import.meta.url),'utf8'))];
  for(let text of sources){
   // SQLite itself handles quoted text, comments and trigger bodies.
   while((text=text.trim())){
    const q=parser.prepare(text);
    if(!q.sourceSQL)throw Error('invalid schema statement');
    schema.push(q.sourceSQL);q.run();text=text.slice(q.sourceSQL.length);
   }
  }
  return schema;
 }finally{parser.close()}
}
export async function initializeStore(db){
 if(!db?.prepare||!db?.batch)throw Error('dedicated D1 required');
 // Reject any existing app, including the old deployed doctor/teacher trials.
 const objects=await db.prepare(`SELECT count(*) AS n FROM sqlite_master
  WHERE lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT ${managedAcademicTable}`).first();
 if(objects?.n!==0)throw Error('fresh empty academic database required');
 const statements=academicSchema().map(q=>db.prepare(q));
 const {pilotId,epoch,mode}=academicScope;
 statements.push(db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,mode));
 // A duplicate concurrent bootstrap fails on the first CREATE TABLE.
 const results=await db.batch(statements);
 if(results?.length!==statements.length||results.some(r=>!r.success))throw Error('schema batch failed');
 return {schemaStatements:statements.length-1,pilotId,epoch,mode};
}
export async function admit(db){
 const result=await initializeAcademicService(db,academicOperator);
 if(!result.ok)return result;
 const first=await createAcademicService(db).view();
 if(!first?.ok||first.formal!==false||first.next?.action!=='seek-work'||first.staffing.assigned!==0||
  first.records.length!==0||first.tuition!==0||first.paidWages!==0)throw Error('initial projection mismatch');
 return result;
}
// Release-side validation before accepting a D1 handle. Pass the complete
// manifest from the active Worker and the ID approved for this new trial.
export async function initializeApprovedAcademicStore({db,actualId,approvedId,existingD1Ids,approved}={}){
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
 if(approved!==true||!uuid(actualId)||!uuid(approvedId)||/^0{8}(-0{4}){3}-0{12}$/.test(actualId)||
  actualId.toLowerCase()!==approvedId.toLowerCase()||!Array.isArray(existingD1Ids)||!existingD1Ids.length||
  !existingD1Ids.every(id=>uuid(id)&&id.toLowerCase()!==approvedId.toLowerCase()))throw Error('new approved D1 identity required');
 const created=await initializeStore(db),seeded=await admit(db);
 if(!seeded.ok)throw Error('isolated initialization failed: '+seeded.reason);
 return {created,seeded};
}
