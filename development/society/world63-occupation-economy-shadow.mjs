// Internal, read-only projection of an already-established official firm. No
// route or binding is installed by this module. Caller must own authorization
// to inspect funds. Never return the result directly to a browser.
import {industries,jobAt,towns} from '../../site/city2d-jobs.js';
import {markets} from '../../site/city2d-employment.js';

const whole=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const before=(f,world)=>whole(f,1,world);
const currency='联邦币';

// Use the compound (kind,entity_id) key for the firm and at most five listed
// employees and five known legacy NPC indices. JSON fields are selected
// inside the database so owner IDs, résumés, possessions and receipts never
// leave it. The whole projection is from one SQL snapshot.
const readFirmSQL=`
 WITH requested(firmId) AS (VALUES (CAST(? AS INTEGER))), unit AS MATERIALIZED (
  SELECT q.firmId,w.version AS worldVersion,e.revision AS firmRevision,e.body,
   CASE WHEN json_valid(e.body) AND json_type(e.body,'$.staff')='array'
     THEN json_array_length(e.body,'$.staff') ELSE -1 END AS listed,
   json_extract(w.body,'$.format') AS worldFormat
  FROM requested q CROSS JOIN society_world w JOIN society_entities e
   ON e.kind='firms' AND e.entity_id=CAST(q.firmId AS TEXT)
  WHERE w.singleton=1 AND json_valid(w.body) AND json_valid(e.body)
 ), jobs(role) AS (VALUES (0),(1),(2),(3),(4)),
 staff AS (
  SELECT j.value AS employee,j.type AS idType,p.revision,
   CASE WHEN json_valid(p.body) THEN json_extract(p.body,'$.firm') END AS firm,
   CASE WHEN json_valid(p.body) THEN json_extract(p.body,'$.role') END AS role
  FROM unit u JOIN json_each(CASE WHEN u.listed BETWEEN 0 AND 5
    THEN json_extract(u.body,'$.staff') ELSE '[]' END) j
  LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=j.value AND j.type='text'
 )
 SELECT u.worldVersion,u.firmRevision,u.worldFormat,u.listed,
  json_extract(u.body,'$.city') AS city,json_extract(u.body,'$.sector') AS sector,
  json_extract(u.body,'$.registry') AS registry,json_extract(u.body,'$.market') AS market,
  json_extract(u.body,'$.number') AS unitNumber,json_extract(u.body,'$.form') AS form,
  json_extract(u.body,'$.name') AS name,json_extract(u.body,'$.cash') AS cash,
  json_extract(u.body,'$.open') AS open,json_extract(u.body,'$.hiring') AS hiring,
  json_extract(u.body,'$.sealed') AS sealed,json_extract(u.body,'$.positions') AS positions,
  json_extract(u.body,'$.ownership') AS ownership,json_extract(u.body,'$.publicOffice') AS publicOffice,
  json_extract(u.body,'$.pnl.revenue') AS revenue,json_extract(u.body,'$.pnl.wages') AS wages,
  json_extract(u.body,'$.pnl.costs') AS costs,json_extract(u.body,'$.pnl.netProfit') AS netProfit,
  json_extract(u.body,'$.pnl.migrated') AS booksMigrated,
  (SELECT count(DISTINCT employee) FROM staff WHERE idType='text' AND revision BETWEEN 1 AND u.worldVersion
   AND typeof(firm)='integer' AND firm=u.firmId AND typeof(role)='integer' AND role BETWEEN 0 AND 4) AS matched,
  (SELECT count(DISTINCT role) FROM staff WHERE idType='text' AND revision BETWEEN 1 AND u.worldVersion
   AND typeof(firm)='integer' AND firm=u.firmId AND typeof(role)='integer' AND role BETWEEN 0 AND 4) AS assignedRoles,
  (SELECT coalesce(sum(1 << role),0) FROM (
    SELECT DISTINCT role FROM staff WHERE idType='text' AND revision BETWEEN 1 AND u.worldVersion
    AND typeof(firm)='integer' AND firm=u.firmId AND typeof(role)='integer' AND role BETWEEN 0 AND 4
  )) AS occupiedMask,
  (SELECT coalesce(sum(1 << jobs.role),0) FROM jobs JOIN society_entities n
   ON n.kind='npcs' AND n.entity_id=CAST((u.firmId*5+jobs.role) AS TEXT)
   AND n.revision BETWEEN 1 AND u.worldVersion AND json_valid(n.body)
   AND json_type(n.body)='object') AS legacyNpcMask
 FROM unit u`;

function workplaceDistrict(r){
 // The existing establishment record binds registry ID to a geographic
 // market. The map's "district-<city>-<sector>" workplace address is NOT one
 // of the 296 geographic district IDs; do not guess a base firm's district.
 if(typeof r.registry!=='string'||!whole(r.market)||!whole(r.unitNumber))return null;
 const row=markets[r.market];
 return row&&r.registry===row.id+'-'+row.sector+'-'+r.unitNumber&&row.city===r.city&&row.sector===r.sector
  ?row.id:null;
}

function bookSummary(r){
 // Historical P&L only covers paths that already post to enterprise books.
 // Even a balanced record does not certify completeness.
 if(![r.revenue,r.wages,r.costs].every(x=>whole(x))||
    !whole(r.wages+r.costs)||r.netProfit!==r.revenue-(r.wages+r.costs)||!Number.isSafeInteger(r.netProfit))return null;
 return {currency,revenue:r.revenue,wages:r.wages,otherCosts:r.costs,netProfit:r.netProfit,
  coverage:r.booksMigrated===1?'recorded-since-legacy-start':'recorded-postings-only',complete:false};
}

export async function readOfficialOccupationEmployerShadow(db,{firmId,expectedWorldVersion}={}){
 if(!whole(firmId,0,10000000)||expectedWorldVersion!==undefined&&!whole(expectedWorldVersion,1))
  return {ok:false,reason:'invalid-firm-or-version'};
 const r=await db.prepare(readFirmSQL).bind(firmId).first();
 if(!r||r.worldFormat!==2||!before(r.firmRevision,r.worldVersion)||!whole(r.worldVersion,1))
  return {ok:false,reason:'no-normalized-authoritative-firm'};
 if(expectedWorldVersion!==undefined&&r.worldVersion!==expectedWorldVersion)
  return {ok:false,reason:'stale-world-version'};
 if(!whole(r.city,0,towns.length-1)||!whole(r.sector,0,industries.length-1)||typeof r.name!=='string')
  return {ok:false,reason:'incomplete-firm-record'};
 const open=r.open===1&&(r.sealed===null||r.sealed===0),staffConsistent=whole(r.listed,0,5)&&
   r.listed===r.matched&&r.matched===r.assignedRoles;
 const govt=r.publicOffice===1||r.ownership==='机关'||r.ownership==='事业单位';
 const mayBePublic=[0,1,2,4,5,8].includes(r.sector);
 const roles=Array.from({length:5},(_,i)=>{
  const j=jobAt(r,i),occupied=Boolean(r.occupiedMask&(1<<i));
  return {key:'base:'+i,title:j.title,wagePerShift:j.pay,currency,qualificationExperience:j.requires,
   legacyPlayerAppointment:staffConsistent?occupied:null,
   legacyNpcRecord:Boolean(r.legacyNpcMask&(1<<i)),
   legacyPlayerApplicationsOpen:staffConsistent&&open&&r.hiring===1&&!occupied};
 });
 return {
  ok:true,view:'official-shadow',readOnly:true,writeAdmitted:false,
  employerId:'firm:'+firmId,source:{worldVersion:r.worldVersion,firmRevision:r.firmRevision},
  city:r.city,districtId:workplaceDistrict(r),sector:r.sector,name:r.name,open,
  appointmentIntegrity:staffConsistent?'consistent':'unverified',
  legacyPlayerAppointments:staffConsistent?r.matched:null,
  legacyNpcRecords:roles.filter(role=>role.legacyNpcRecord).length,
  registeredPositionCeiling:whole(r.positions,5)?r.positions:null,
  // A legacy role has one player appointment; this is not a new-role offer
  // or a measurement of current presence. Legacy fixed NPCs can coexist.
  expandedVacancy:null,actualAttendance:null,roles,
  finance:{currency,bookCash:whole(r.cash)?r.cash:null,bookPnl:bookSummary(r),
   ownershipBasis:govt?'public-recorded':mayBePublic?'verify-funding-model':'operating-firm',
   // The general treasury and a unit's operating float are not an
   // appropriation to fund new public-sector jobs.
   approvedUnitAppropriation:null}
 };
}
