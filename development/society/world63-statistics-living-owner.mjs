// Optional internal integration for an authorized housing owner, never
// imported by the statistics endpoint. DDL is a candidate for review only.
// A complete unit census concerns habitual residents. A snapshot of who
// happens to be indoors, absence of a lease, or a move is not this source.
export const housingSurveyAuthority=Symbol('internal approved housing census');
const table='world63_statistics_housing_survey_v1';
const current=`EXISTS(SELECT 1 FROM society_world w
 JOIN world63_residential_unit_registration_v1 u ON u.epoch_id=NEW.epoch_id
 AND u.epoch_at=NEW.epoch_at AND u.home_id=NEW.home_id AND u.world_version<=NEW.world_version
 AND u.geometry_sha=NEW.geometry_sha AND NEW.residents<=u.verified_sleeping_places
 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0
 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 ON e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at
 WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms
 AND json_extract(w.body,'$.format')=2)`;
export const housingSurveyDDL=Object.freeze([
 `CREATE TABLE ${table}(
   epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,
   home_id TEXT NOT NULL,geometry_sha TEXT NOT NULL CHECK(length(geometry_sha)=64),
   residents INTEGER NOT NULL CHECK(typeof(residents)='integer' AND residents BETWEEN 0 AND 4),
   receipt TEXT NOT NULL UNIQUE CHECK(length(receipt) BETWEEN 1 AND 160),
   PRIMARY KEY(epoch_id,epoch_at,world_version,world_ms,home_id))`,
 `CREATE TRIGGER housing_survey_head BEFORE INSERT ON ${table} BEGIN
   SELECT RAISE(ABORT,'housing survey stale or invalid') WHERE NOT ${current}
   OR EXISTS(SELECT 1 FROM ${table} WHERE receipt=NEW.receipt OR
   (epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND world_version=NEW.world_version
    AND world_ms=NEW.world_ms AND home_id=NEW.home_id)); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER housing_survey_no_${op} BEFORE ${op} ON ${table}
   BEGIN SELECT RAISE(ABORT,'immutable housing survey'); END`)
]);

// The caller provides a trusted server reader of committed, approved
// dwelling surveys. The API accepts only its opaque receipt reference.
export async function appendHousingSurvey(db,receipt,readApprovedSurvey,authority){
 const fail=code=>({ok:false,code});
 if(authority!==housingSurveyAuthority||typeof readApprovedSurvey!=='function'||typeof receipt!=='string'
   ||!receipt.trim()||receipt.length>160)return fail('authority');
 try{
  const r=await readApprovedSurvey(receipt);
  if(r?.receipt!==receipt||r.source!=='residential-owner-complete-survey-v1'||r.approved!==true||
    r.committed!==true||r.allResidentsVerified!==true||typeof r.homeId!=='string'||!r.homeId||
    typeof r.geometrySha!=='string'||!/^[a-f0-9]{64}$/.test(r.geometrySha)||
    ![r.epochAt,r.worldVersion,r.worldMs,r.residents].every(n=>Number.isSafeInteger(n)&&n>=0)||
    r.epochAt>r.worldMs||r.residents>4)return fail('evidence');
  const params=[r.epochId,r.epochAt,r.worldVersion,r.worldMs,r.homeId,r.geometrySha,r.residents,receipt];
  const match=await db.prepare(`SELECT 1 same FROM ${table} WHERE epoch_id=? AND epoch_at=?
   AND world_version=? AND world_ms=? AND home_id=? AND geometry_sha=? AND residents=? AND receipt=?`).bind(...params).first();
  if(match?.same===1)return {ok:true,replayed:true};
  const result=await db.prepare(`INSERT INTO ${table} VALUES (?,?,?,?,?,?,?,?)`).bind(...params).run();
  return result?.success&&result.meta?.changes===1?{ok:true,replayed:false}:fail('unconfirmed');
 }catch{return fail('stale-or-conflicting-survey')}
}
