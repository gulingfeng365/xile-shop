// Release-side operator for a newly approved physically isolated store only.
// This utility is deliberately absent from the compiled runtime.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {communityScope} from '../development/society/world63-health-service-community.mjs';
import {managedHealthTable} from '../development/society/world63-health-service-plan.mjs';
import {communityClinic} from '../development/society/world63-health-service-community-route.mjs';
import {clinicMap} from '../development/society/world63-health-community-map.mjs';
import {seedCommunity} from '../development/society/world63-health-community-bootstrap.mjs';
import * as workplaces from '../development/society/world63-workplace-space.mjs';
const base=new URL('../development/society/',import.meta.url);
const read=p=>readFileSync(new URL(p,base),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const initial='CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);';
export function communitySchema(){
 const marker="WHERE w.required_service='clinic' AND w.role_key='base:0';",prefix='DROP VIEW pop_pilot_work_external_span;';
 let community=read('world63-health-service-community-schema.sql');
 if(sha(community)!=='1bd28f643fad35d7c09fc24f7afda97503492cdf6a9b151cc32b29cd0904c4a3'||community.split(marker).length!==2||community.split(prefix).length!==2)throw Error('unreviewed community schema');
 community=community.replace(prefix,read('world63-health-service-community-counter.sql')+'\n'+prefix)
  .replace(marker,marker.slice(0,-1)+'\n'+read('world63-health-service-community-span.sql'));
 const sources=[initial,...['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1','occupation-pilot-scene','occupation-work-pilot','occupation-clinic-pilot'].map(name=>read('world63-'+name+'.sql')),community,read('world63-health-community-operator.sql')];
 const parser=new DatabaseSync(':memory:'),rows=[];
 try{
  for(let text of sources)while((text=text.trim())){const q=parser.prepare(text);if(!q.sourceSQL)throw Error('invalid schema');rows.push(q.sourceSQL);q.run();text=text.slice(q.sourceSQL.length)}
  return rows;
 }finally{parser.close()}
}
export async function initializeApprovedCommunityStore({db,actualId,approvedId,existingD1Ids,approved}={}){
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
 if(!db?.prepare||!db.batch||approved!==true||!uuid(actualId)||!uuid(approvedId)||actualId.toLowerCase()!==approvedId.toLowerCase()||
  /^0{8}(-0{4}){3}-0{12}$/.test(actualId)||!Array.isArray(existingD1Ids)||!existingD1Ids.length||
  !existingD1Ids.every(x=>uuid(x)&&x.toLowerCase()!==actualId.toLowerCase()))throw Error('approved isolated new physical D1 required');
 const empty=await db.prepare("SELECT count(*) n FROM sqlite_master WHERE lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT "+managedHealthTable).first();
 if(empty?.n!==0)throw Error('fresh approved isolated community DB required');
 const {pilotId,epoch,mode}=communityScope,source=communitySchema();
 const results=await db.batch([...source.map(q=>db.prepare(q)),db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,mode)]);
 if(results.length!==source.length+1||results.some(r=>!r.success))throw Error('isolated schema failed');
 const map=clinicMap(workplaces),site=communityClinic(map,workplaces,5,'road-1041035586');
 if(!site)throw Error('authorized synthetic counter missing');
 await seedCommunity(db,site);
 const r=await db.prepare('INSERT INTO pop_pilot_community_operator VALUES(?,?,0,?)').bind(pilotId,epoch,'{"journey":null,"start":null}').run();
 if(!r.success)throw Error('community operator initialization failed');
 return {schemaStatements:source.length,pilotId,epoch,mode};
}
