// Owner-only economy extension. Every statement is aggregated in SQLite
// and shares the caller's read transaction. No actor rows go to the client.
import {currentAdult,currentGenerated} from './world63-statistics-economy-sql.mjs';
import {fleet,specialPermit,badges} from '../../site/city2d-fleet.js';
import {catalog} from '../../site/city2d-catalog.js';

const header='WITH s(epochId,epochAt,worldVersion,worldMs,tick) AS (VALUES(?,?,?,?,?)),';
const ratio=(n,d)=>Number.isSafeInteger(n)&&d>0&&n>=0&&n<=d?n/d:null;
const unknown='当前来源缺失、未通过核验或超过读取上限。';
const passengerModels=JSON.stringify(fleet.flatMap((row,i)=>{
 if(!row||specialPermit(i)||row[5]<1)return [];
 const style=row[4],spec=catalog[style];
 const passenger=spec?spec.group>=1&&spec.group<=5&&!['taxi','hail','ranger','flat'].includes(spec.kit):
  ['sedan','compact','suv','wagon','van'].includes(style);
 return passenger?[i]:[];
}));

export function addLivingQueries(add,has,limit){
 const cap=limit===Number.MAX_SAFE_INTEGER?'':'LIMIT '+(limit+1);
 const housing=has('world63_residential_unit_registration_v1');
 if(housing&&has('world63_statistics_housing_survey_v1'))add('survey',header+`
  samples AS MATERIALIZED (SELECT h.home_id,h.residents,h.geometry_sha FROM s CROSS JOIN world63_statistics_housing_survey_v1 h
   WHERE h.epoch_id=s.epochId AND h.epoch_at=s.epochAt AND h.world_version=s.worldVersion AND h.world_ms=s.worldMs ${cap})
  SELECT count(*) surveyed,count(*) FILTER(WHERE h.residents=0) vacant,total(h.residents) residents,
   count(*) FILTER(WHERE u.home_id IS NOT NULL AND u.geometry_sha=h.geometry_sha AND u.world_version<=s.worldVersion
    AND typeof(h.residents)='integer' AND h.residents BETWEEN 0 AND u.verified_sleeping_places) verified
  FROM s CROSS JOIN samples h LEFT JOIN world63_residential_unit_registration_v1 u
   ON u.epoch_id=s.epochId AND u.epoch_at=s.epochAt AND u.home_id=h.home_id`);
 if(!has('society_pop_members','society_pop_events','society_pop_authority_proofs',
    'society_pop_legacy_identity','society_entities','society_pop_source_cid_idx','society_pop_registry_meta'))return;
 const roster=`members AS MATERIALIZED (SELECT m.ordinal,m.revision,json_extract(m.current_json,'$.homeId') home FROM s CROSS JOIN society_pop_members m
   WHERE m.epoch_id=s.epochId AND m.epoch_at=s.epochAt ${cap}),
  audit AS MATERIALIZED (SELECT count(*) n,count(*)=(SELECT materialized_count FROM s CROSS JOIN society_pop_registry_meta r
   WHERE r.epoch_id=s.epochId AND r.epoch_at=s.epochAt AND r.baseline_population=25000000) AND count(*)<=${limit} complete FROM members)`;
 add('adultRoster',header+roster+`
  SELECT (SELECT complete FROM audit) complete,count(*) adults,
   count(*) FILTER(WHERE json_type(m.current_json,'$.occupation')='null') withoutJob
   FROM s CROSS JOIN audit CROSS JOIN members r CROSS JOIN society_pop_members m
   WHERE audit.complete AND m.ordinal=r.ordinal AND (${currentAdult})`);
 if(housing&&has('world63_residential_family_assignment_v1'))add('residence',header+roster+`,
  history AS MATERIALIZED (SELECT e.ordinal,e.revision,e.event_type FROM s CROSS JOIN society_pop_events e
   WHERE e.epoch_id=s.epochId AND e.epoch_at=s.epochAt ${cap}),
  checked AS MATERIALIZED (SELECT (SELECT complete FROM audit) AND (
    (count(*)<=${limit} AND count(*)=(SELECT event_count FROM s CROSS JOIN society_pop_registry_meta r
     WHERE r.epoch_id=s.epochId AND r.epoch_at=s.epochAt))
    OR (NOT EXISTS(SELECT 1 FROM members WHERE home IS NOT NULL)
     AND NOT EXISTS(SELECT 1 FROM s CROSS JOIN world63_residential_unit_registration_v1 u WHERE u.epoch_id=s.epochId AND u.epoch_at=s.epochAt)
     AND (SELECT total(revision-1) FROM members)=(SELECT event_count FROM s CROSS JOIN society_pop_registry_meta r
       WHERE r.epoch_id=s.epochId AND r.epoch_at=s.epochAt))
   ) ok FROM history),
  ordered AS (SELECT ordinal,revision,row_number() OVER(PARTITION BY ordinal ORDER BY revision DESC) pos
   FROM history WHERE event_type='residence' AND (SELECT count(*) FROM history)<=${limit}),
  proven AS MATERIALIZED (SELECT o.ordinal,o.pos,e.revision,e.world_ms,
   json_extract(e.payload_json,'$.data.homeId') home,f.member_count expected,
   f.household_id=json_extract(m.current_json,'$.household') sameHouse,
   json_extract(m.current_json,'$.homeId') currentHome,json_extract(m.current_json,'$.district') currentDistrict,
   json_extract(e.payload_json,'$.data.district') district
   FROM s CROSS JOIN checked CROSS JOIN ordered o CROSS JOIN society_pop_members m CROSS JOIN society_pop_events e
   CROSS JOIN society_pop_authority_proofs p
   LEFT JOIN world63_residential_family_assignment_v1 f ON f.epoch_id=s.epochId AND f.epoch_at=s.epochAt
    AND f.home_id=json_extract(e.payload_json,'$.data.homeId') AND f.world_version=e.world_version AND f.world_ms=e.world_ms
    AND f.household_id=json_extract(e.next_state_json,'$.household') AND length(f.decision_receipt)>0
    AND f.member_count=json_array_length(f.members_json)
    AND EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1 u WHERE u.epoch_id=f.epoch_id AND u.epoch_at=f.epoch_at
      AND u.home_id=f.home_id AND u.verified_sleeping_places>=f.member_count AND u.world_version<=f.world_version
      AND u.district=json_extract(e.payload_json,'$.data.district'))
    AND (SELECT count(*) FROM json_each(f.members_json) j WHERE json_extract(j.value,'$.ordinal')=m.ordinal
      AND json_extract(j.value,'$.cid')=m.cid AND json_extract(j.value,'$.generation')=m.generation
      AND json_extract(j.value,'$.revision')=e.expected_revision AND json_extract(j.value,'$.stateHash')=e.prior_state_hash)=1
   WHERE checked.ok AND m.ordinal=o.ordinal AND (${currentGenerated}) AND
    (e.epoch_id=s.epochId AND e.epoch_at=s.epochAt AND e.ordinal=o.ordinal AND e.revision=o.revision AND e.revision<=m.revision
    AND e.cid=m.cid AND e.generation=m.generation AND e.world_version<=m.world_version AND e.world_ms BETWEEN s.epochAt AND m.last_world_ms
    AND json_extract(e.payload_json,'$.type')='residence' AND json_extract(e.next_state_json,'$.homeId')=json_extract(e.payload_json,'$.data.homeId')
    AND json_extract(e.next_state_json,'$.district')=json_extract(e.payload_json,'$.data.district')) AND
    (p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id AND p.kind='event' AND p.ordinal=e.ordinal
    AND p.cid=e.cid AND p.generation=e.generation AND p.expected_revision=e.expected_revision AND p.world_version=e.world_version
    AND p.authority_domain='formal-residence' AND p.payload_hash=e.payload_hash AND p.consumed_request='event:'||e.request_id)),
  latest AS MATERIALIZED (SELECT * FROM proven WHERE pos=1 AND home=currentHome AND district=currentDistrict),
  moved AS (SELECT old.home FROM proven old JOIN latest x USING(ordinal)
    WHERE old.expected IS NOT NULL AND x.home<>old.home AND x.world_ms>=old.world_ms
    AND NOT EXISTS(SELECT 1 FROM latest y WHERE y.home=old.home)
    GROUP BY old.home HAVING count(DISTINCT old.ordinal)=max(old.expected))
  SELECT (SELECT ok FROM checked) complete,count(*) FILTER(WHERE expected IS NOT NULL AND sameHouse) current,
   count(DISTINCT home) FILTER(WHERE expected IS NOT NULL AND sameHouse) occupied,(SELECT count(*) FROM moved) released,
   count(*) FILTER(WHERE x.world_ms>=s.worldMs-604800000 AND EXISTS(SELECT 1 FROM proven y WHERE y.ordinal=x.ordinal
     AND y.pos=2 AND y.home<>x.home AND y.world_ms<=x.world_ms)) relocated
   FROM s CROSS JOIN latest x`);
 if(has('society_npc_economic_principals','bank_accounts','bank_npc_principal_unique','users'))
   add('npcFleet',fleetQuery(roster,cap,limit),JSON.stringify(badges),passengerModels);
}

// Include all visible NPC slots, player slots and dealer lots in the
// collision domain. Missing caravan properties never count as empty.
function fleetQuery(roster,cap,limit){
 return header+roster+`,
  badges AS (SELECT key city,value badge FROM json_each(?)),
  private AS (SELECT value model FROM json_each(?)),
  owners AS MATERIALIZED (SELECT p.ordinal,p.cid,p.generation,p.member_revision,p.principal_key,p.created_world_ms,p.actor_revision,
    json_type(p.actor_json,'$.caravan') kind,CASE WHEN json_type(p.actor_json,'$.caravan')='object' THEN json_extract(p.actor_json,'$.caravan') END car
    FROM s CROSS JOIN society_npc_economic_principals p WHERE p.epoch_id=s.epochId AND p.epoch_at=s.epochAt ${cap}),
  players AS MATERIALIZED (SELECT CASE WHEN json_type(body,'$.caravan')='object' THEN json_extract(body,'$.caravan') END car
    FROM society_entities WHERE kind='people' ${cap}),
  lots AS MATERIALIZED (SELECT v.value car FROM society_world w,json_each(w.body,'$.districts') d,
   json_each(CASE WHEN d.type='object' THEN d.value END,'$.preowned') v WHERE w.singleton=1 AND v.type='object' ${cap}),
  allSlots AS (SELECT ordinal,kind,car FROM owners UNION ALL SELECT NULL,NULL,car FROM players UNION ALL SELECT NULL,NULL,car FROM lots),
  duplicateCheck AS MATERIALIZED (SELECT *,json_extract(car,'$.vehicleInstanceId') id,json_extract(car,'$.city') city,json_extract(car,'$.plate') plate,
   count(*) OVER(PARTITION BY json_extract(car,'$.vehicleInstanceId')) sameId,count(*) OVER(PARTITION BY json_extract(car,'$.plate')) samePlate FROM allSlots),
  valid AS MATERIALIZED (SELECT o.ordinal FROM s CROSS JOIN owners o CROSS JOIN society_pop_members m CROSS JOIN bank_accounts b
   WHERE m.ordinal=o.ordinal AND (${currentAdult}) AND o.cid=m.cid AND o.generation=m.generation AND o.member_revision BETWEEN 1 AND m.revision
    AND o.created_world_ms BETWEEN s.epochAt AND s.worldMs AND o.actor_revision>=0 AND o.principal_key LIKE 'npc-economy:%'
    AND b.npc_principal_key=o.principal_key AND b.user_id IS NULL AND b.frozen=0 AND b.deposit>=0
    AND NOT EXISTS(SELECT 1 FROM users WHERE id IN (o.principal_key,m.cid,m.source_key))),
  slots AS (SELECT kind,car,s.worldMs,
   (sameId=1 AND samePlate=1 AND length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,2)='-4'
    AND substr(id,19,1)='-' AND substr(id,20,1) GLOB '[89ab]' AND substr(id,24,1)='-'
    AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^0-9a-f]*'
    AND json_type(car,'$.model')='integer' AND json_extract(car,'$.model') IN (SELECT model FROM private)
    AND json_type(car,'$.purchased')='integer' AND json_extract(car,'$.purchased') BETWEEN 0 AND s.worldMs
    AND json_type(car,'$.city')='integer' AND city BETWEEN 0 AND 62
    AND CAST(substr(plate,instr(plate,'·')+1) AS INTEGER) BETWEEN 1 AND 9007199254740991
    AND plate=(SELECT badge FROM badges WHERE badges.city=d.city)||'·'||printf('%05d',CAST(substr(plate,instr(plate,'·')+1) AS INTEGER))
    AND coalesce(json_extract(car,'$.legacyPlateUnknown'),0)=0 AND json_extract(car,'$.owner') IS NULL
    AND json_extract(car,'$.ownerId') IS NULL AND json_extract(car,'$.listing') IS NULL) verified
   FROM s CROSS JOIN duplicateCheck d JOIN valid USING(ordinal))
  SELECT (SELECT complete FROM audit) AND (SELECT count(*) FROM owners)<=${limit}
    AND (SELECT count(*) FROM players)<=${limit} AND (SELECT count(*) FROM lots)<=${limit} complete,
    count(*) FILTER(WHERE kind='null') none,
    count(*) FILTER(WHERE verified AND json_type(car,'$.rentedUntil') IS NULL AND json_type(car,'$.insuredUntil')='integer'
      AND json_extract(car,'$.insuredUntil')>json_extract(car,'$.purchased')) owned,
    count(*) FILTER(WHERE verified AND json_type(car,'$.insuredUntil') IS NULL AND json_type(car,'$.rentedUntil')='integer'
      AND json_extract(car,'$.rentedUntil')>worldMs) rented
   FROM slots`;
}

export function projectLiving(rows,employment,income,registered,limit){
 const adults=rows.adultRoster?.complete===1?rows.adultRoster.adults:null;
 const withoutJob=adults===null?null:rows.adultRoster.withoutJob;
 const employed=employment.employed;
 const complete=adults!==null&&employed!==null&&employed+withoutJob===adults;
 const work={unit:'ratio',scope:'全国有正式档案且已核验的活跃成年 NPC，各行业任职占比。无任职含未求职者。近七日领薪账户独立统计。',
   value:complete?ratio(employed,adults):null,adults,employed,withoutJob,earners:income.recipients,
   reason:!complete?unknown:adults?'仅适用于已核验样本。':'尚无成年样本。'};
 const f=rows.npcFleet?.complete===1&&adults!==null?rows.npcFleet:null;
 const denominator=f?f.none+f.owned+f.rented:null;
 const vehicles={unit:'ratio',scope:'正式成年 NPC 的已核验私家客车登记栏。空栏须显式登记，租车不算自有。无法推断全部车辆产权。',
   value:f?ratio(f.owned,denominator):null,owned:f?.owned??null,rented:f?.rented??null,none:f?.none??null,
   denominator,unknown:f?adults-denominator:null,reason:!f?unknown:denominator?null:'没有可核验的车辆登记栏。'};
 const r=rows.residence?.complete===1?rows.residence:null;
 const residence={unit:'人',scope:'登记入住须有分房及居住凭证。迁居按近七日最后一次住址变更去重。迁出套数仅指原分房全员已登记迁出。',
   value:r?.current??null,current:r?.current??null,occupied:r?.occupied??null,relocated:r?.relocated??null,released:r?.released??null,
   reason:r?'登记迁出不代表房屋已实际腾空。':unknown};
 const a=rows.survey;
 const h=a&&a.surveyed===a.verified&&a.surveyed<=limit&&a.surveyed>0&&Number.isSafeInteger(registered)&&a.surveyed<=registered?a:null;
 const survey={unit:'ratio',scope:'同一结算时点由住宅管理方完整核验的住宅样本。只有明确确认无人居住的房屋才计为空置。',
   value:h?ratio(h.vacant,h.surveyed):null,registered,surveyed:h?.surveyed??null,occupied:h?h.surveyed-h.vacant:null,
   vacant:h?.vacant??null,residents:h?.residents??null,reason:h?'仅覆盖已实查住宅。':'暂无完整的当期实查凭证。'};
 return {work,vehicles,residence,survey};
}
