// Closed isolated candidate; adds only room-local extensions to the original
// motion receipt sequence. Never mounts a production route or issues grants.
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
export const isolatedInteriorAuthority=Symbol('isolated interior movement candidate');
const MARK='isolated-formal-interior-owner-v1',PREFIX='interior-v1:',T='world63_formal_interior_frame_v1';
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x===x.trim(),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const intPoint=p=>point(p)&&p.every(Number.isSafeInteger);
const xy=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const rawHash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),fail=code=>({ok:false,code,writes:0,formalMutationEligible:false});
const life=p=>p&&p.lifeStatus!=='deceased'&&p.lifeState!=='deceased'&&!p.deceased&&!p.suspended&&p.health!==0&&!['dead','driving','intercept'].includes(p.incident?.stage)&&!['custody','criminalHold','sentence'].includes(p.armory?.case?.stage)&&!['busRide','ride','railJourney','metro2Journey','tram','coastRide','serverDrive','flight'].some(k=>p[k]);
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const epochSql="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const dbNow="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const headSql="SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=?";
const rowRole=(alias)=>`((${alias}.subject_kind='player' AND EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=${alias}.subject_key AND json_extract(e.body,'$.cid')=${alias}.cid AND json_extract(e.body,'$.generation')=${alias}.generation AND e.revision=${alias}.role_revision AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.health'),1)>0 AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND COALESCE(json_extract(e.body,'$.busRide'),0)=0 AND COALESCE(json_extract(e.body,'$.railJourney'),0)=0 AND COALESCE(json_extract(e.body,'$.tram'),0)=0 AND COALESCE(json_extract(e.body,'$.ride'),0)=0 AND COALESCE(json_extract(e.body,'$.serverDrive'),0)=0 AND COALESCE(json_extract(e.body,'$.metro2Journey'),0)=0 AND COALESCE(json_extract(e.body,'$.coastRide'),0)=0 AND COALESCE(json_extract(e.body,'$.flight'),0)=0)) OR (${alias}.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_pop_members m JOIN world63_c38_allocation_manifest a ON a.epoch_id=m.epoch_id AND a.epoch_at=m.epoch_at WHERE m.epoch_id=${alias}.epoch_id AND m.epoch_at=${alias}.epoch_at AND m.ordinal=CAST(${alias}.subject_key AS INTEGER) AND m.source_kind='generated-npc' AND m.cid=${alias}.cid AND m.generation=${alias}.generation AND m.revision=${alias}.role_revision AND json_extract(m.current_json,'$.lifeState')='active' AND a.manifest_id=${alias}.manifest_id AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=a.manifest_id))))`;
const rowWorld=alias=>`EXISTS(SELECT 1 FROM society_world w JOIN (${epochSql}) e WHERE w.singleton=1 AND w.version=${alias}.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=${alias}.processed_ms AND e.request_id=${alias}.epoch_id AND e.world_ms=${alias}.epoch_at)`;
const canExtend=alias=>`EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key)=(${alias}.epoch_id,${alias}.epoch_at,${alias}.subject_kind,${alias}.subject_key) AND h.cid=${alias}.cid AND h.generation=${alias}.generation AND h.seq=${alias}.expected_seq AND h.last_request=${alias}.prior_receipt AND h.topology_hash=${alias}.topology_hash AND (h.x,h.y)=(${alias}.street_x0,${alias}.street_y0) AND h.real_ms<${alias}.accepted_real_ms AND (${alias}.operation NOT IN ('street-walk','walk') OR ${alias}.accepted_real_ms-h.real_ms BETWEEN 100 AND 2000) AND h.world_ms<=${alias}.world_ms AND h.world_version<=${alias}.world_version)`;
const lastFrame=alias=>`SELECT f.* FROM ${T} f WHERE (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key)=(${alias}.epoch_id,${alias}.epoch_at,${alias}.subject_kind,${alias}.subject_key) ORDER BY f.expected_seq DESC LIMIT 1`;
const ddl=[
`CREATE TABLE ${T}(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,role_revision INTEGER NOT NULL,role_hash TEXT NOT NULL CHECK(length(role_hash)=64),manifest_id TEXT,
 request_id TEXT NOT NULL,expected_seq INTEGER NOT NULL,prior_receipt TEXT NOT NULL,operation TEXT NOT NULL CHECK(operation IN ('street-walk','enter','walk','hold','lease','release','exit')),
 world_version INTEGER NOT NULL,processed_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,accepted_real_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL CHECK(real_ms>=accepted_real_ms AND real_ms-accepted_real_ms<=8000),topology_hash TEXT NOT NULL,static_map_revision TEXT NOT NULL,
 plot_id TEXT NOT NULL,room_before TEXT NOT NULL,room_after TEXT NOT NULL,from_x REAL NOT NULL,from_y REAL NOT NULL,to_x REAL NOT NULL,to_y REAL NOT NULL,
 street_x0 INTEGER NOT NULL,street_y0 INTEGER NOT NULL,street_x INTEGER NOT NULL,street_y INTEGER NOT NULL,station_id TEXT,lease_id TEXT UNIQUE,lease_until INTEGER,geometry_hash TEXT NOT NULL,source_proof TEXT NOT NULL,payload_hash TEXT NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id),UNIQUE(epoch_id,epoch_at,subject_kind,subject_key,expected_seq),
 FOREIGN KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id) REFERENCES world63_formal_motion_receipts(epoch_id,epoch_at,subject_kind,subject_key,request_id) DEFERRABLE INITIALLY DEFERRED,
 CHECK((operation='lease' AND lease_id IS NOT NULL AND station_id IS NOT NULL AND lease_until>real_ms AND lease_until-real_ms<=5000) OR (operation<>'lease' AND lease_id IS NULL AND lease_until IS NULL)))`,
`CREATE INDEX world63_formal_interior_active_v1 ON ${T}(epoch_id,epoch_at,room_after,station_id,expected_seq DESC)`,
`CREATE TRIGGER world63_formal_interior_frame_guard_v1 BEFORE INSERT ON ${T} BEGIN
 SELECT RAISE(ABORT,'interior current authority') WHERE NOT ${rowRole('NEW')} OR NOT ${rowWorld('NEW')} OR NOT ${canExtend('NEW')};
 SELECT RAISE(ABORT,'interior frame order') WHERE (NEW.room_before<>'street' AND NOT EXISTS(SELECT 1 FROM (${lastFrame('NEW')}) f WHERE f.expected_seq+1=NEW.expected_seq AND f.request_id=NEW.prior_receipt AND f.room_after=NEW.room_before AND f.plot_id=NEW.plot_id AND (f.to_x,f.to_y)=(NEW.from_x,NEW.from_y) AND f.topology_hash=NEW.topology_hash AND f.static_map_revision=NEW.static_map_revision AND f.geometry_hash=NEW.geometry_hash))
 OR (NEW.room_before='street' AND ((NEW.from_x,NEW.from_y)<>(NEW.street_x0,NEW.street_y0) OR EXISTS(SELECT 1 FROM (${lastFrame('NEW')}) f WHERE f.room_after<>'street')));
 SELECT RAISE(ABORT,'interior incompatible transition') WHERE NOT (
 (NEW.operation='street-walk' AND NEW.room_before='street' AND NEW.room_after='street' AND (NEW.to_x,NEW.to_y)=(NEW.street_x,NEW.street_y) AND abs(NEW.street_x-NEW.street_x0)+abs(NEW.street_y-NEW.street_y0) BETWEEN 1 AND 80)
 OR (NEW.operation='hold' AND NEW.room_before='street' AND NEW.room_after='street' AND (NEW.to_x,NEW.to_y)=(NEW.street_x0,NEW.street_y0) AND (NEW.street_x,NEW.street_y)=(NEW.street_x0,NEW.street_y0))
 OR (NEW.operation='enter' AND NEW.room_before='street' AND NEW.room_after<>'street' AND (NEW.street_x,NEW.street_y)=(NEW.street_x0,NEW.street_y0))
 OR (NEW.operation='exit' AND NEW.room_before<>'street' AND NEW.room_after='street' AND (NEW.to_x,NEW.to_y)=(NEW.street_x0,NEW.street_y0) AND (NEW.street_x,NEW.street_y)=(NEW.street_x0,NEW.street_y0))
 OR (NEW.operation IN ('walk','hold','lease','release') AND NEW.room_before=NEW.room_after AND NEW.room_after<>'street' AND (NEW.street_x,NEW.street_y)=(NEW.street_x0,NEW.street_y0) AND (NEW.operation='walk' AND (NEW.to_x-NEW.from_x)*(NEW.to_x-NEW.from_x)+(NEW.to_y-NEW.from_y)*(NEW.to_y-NEW.from_y)<=6400 OR NEW.operation<>'walk' AND (NEW.to_x,NEW.to_y)=(NEW.from_x,NEW.from_y))));
 SELECT RAISE(ABORT,'interior held scene lease') WHERE NEW.operation<>'release' AND EXISTS(SELECT 1 FROM (${lastFrame('NEW')}) f WHERE f.lease_until>${dbNow} AND f.lease_id IS NOT NULL);
 SELECT RAISE(ABORT,'station lease occupied') WHERE NEW.lease_id IS NOT NULL AND EXISTS(SELECT 1 FROM ${T} f JOIN world63_formal_motion_heads h ON (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id) WHERE f.epoch_id=NEW.epoch_id AND f.epoch_at=NEW.epoch_at AND f.room_after=NEW.room_after AND f.station_id=NEW.station_id AND f.lease_until>${dbNow} AND (f.subject_kind,f.subject_key)<>(NEW.subject_kind,NEW.subject_key));
 END`,
`CREATE TRIGGER world63_formal_interior_motion_guard_v1 BEFORE INSERT ON world63_formal_motion_receipts BEGIN
 SELECT RAISE(ABORT,'interior owner required') WHERE NEW.source_receipt NOT LIKE 'interior-v1:%' AND EXISTS(SELECT 1 FROM (SELECT room_after FROM ${T} f WHERE (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key)=(NEW.epoch_id,NEW.epoch_at,NEW.subject_kind,NEW.subject_key) ORDER BY f.expected_seq DESC LIMIT 1) f WHERE f.room_after<>'street');
 SELECT RAISE(ABORT,'interior intent missing') WHERE NEW.source_receipt LIKE 'interior-v1:%' AND NOT EXISTS(SELECT 1 FROM ${T} f WHERE (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.cid,f.generation,f.request_id,f.expected_seq,f.world_version,f.world_ms,f.real_ms,f.topology_hash,f.payload_hash)=(NEW.epoch_id,NEW.epoch_at,NEW.subject_kind,NEW.subject_key,NEW.cid,NEW.generation,NEW.request_id,NEW.expected_seq,NEW.world_version,NEW.world_ms,NEW.real_ms,NEW.topology_hash,NEW.payload_hash) AND (f.street_x0,f.street_y0,f.street_x,f.street_y)=(NEW.x0,NEW.y0,NEW.x,NEW.y) AND NEW.source_receipt='interior-v1:'||f.request_id AND NEW.kind=CASE WHEN f.operation='street-walk' THEN 'walk' ELSE 'hold' END AND ${canExtend('f')} AND ${rowRole('f')} AND ${rowWorld('f')});
 END`,
`CREATE TRIGGER world63_formal_interior_frame_no_update_v1 BEFORE UPDATE ON ${T} BEGIN SELECT RAISE(ABORT,'immutable interior receipt extension'); END`,
`CREATE TRIGGER world63_formal_interior_frame_no_delete_v1 BEFORE DELETE ON ${T} BEGIN SELECT RAISE(ABORT,'immutable interior receipt extension'); END`
];
// Exact original guard only, narrowly route this candidate prefix to the new
// independent guard; preserve original generated admission/range/C38 checks.
export async function prepareIsolatedInteriorMigration(existingGuard,expectedSHA,authority){
 if(authority!==isolatedInteriorAuthority||!H(expectedSHA)||await rawHash(existingGuard)!==expectedSHA)throw Error('exact original guard required');
 const a="NEW.source_receipt NOT IN ('direction:north','direction:south','direction:east','direction:west')",b="NEW.subject_kind<>'player' OR NOT EXISTS(";
 const routed="(NEW.subject_kind='generated-npc' AND NEW.expected_seq>=0 AND NEW.source_receipt='interior-v1:'||NEW.request_id)";
 if(existingGuard.split(a).length!==2||existingGuard.split(b).length!==2)throw Error('unrecognized original guard');
 const next=existingGuard.replace(a,'(NOT '+routed+' AND '+a+')').replace(b,"(NEW.subject_kind<>'player' AND NOT "+routed+") OR NOT EXISTS(");
 return {ddl:[...ddl,'DROP TRIGGER world63_formal_motion_guard',next],rollbackBeforeUse:['DROP TRIGGER world63_formal_motion_guard',existingGuard,'DROP TRIGGER world63_formal_interior_frame_no_delete_v1','DROP TRIGGER world63_formal_interior_frame_no_update_v1','DROP TRIGGER world63_formal_interior_motion_guard_v1','DROP TRIGGER world63_formal_interior_frame_guard_v1','DROP TABLE '+T]};
}

const keys=['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','role_revision','role_hash','manifest_id','request_id','expected_seq','prior_receipt','operation','world_version','processed_ms','world_ms','accepted_real_ms','real_ms','topology_hash','static_map_revision','plot_id','room_before','room_after','from_x','from_y','to_x','to_y','street_x0','street_y0','street_x','street_y','station_id','lease_id','lease_until','geometry_hash','source_proof','payload_hash'];
const insertFrame='INSERT INTO '+T+'('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')';
const insertMotion='INSERT INTO world63_formal_motion_receipts(epoch_id,epoch_at,subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,topology_hash,x0,y0,x,y,source_receipt,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
const explicit=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const sameScope=(a,b)=>a&&b&&['epochId','epochAt','worldVersion','processedMs','topologyHash','staticMapRevision'].every(k=>a[k]===b[k])&&b.clockRunning===true&&b.worldMs>=a.worldMs;
const streetLegal=(map,p)=>{const t=map.at(...p);return !!t&&!t.water&&!t.lake&&!t.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)!=='road'};
function streetSegment(map,a,b){
 const n=Math.max(1,Math.ceil(dist(a,b)/2));for(let i=0;i<=n;i++)if(!streetLegal(map,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;return true;
}
function walkAlong(path,limit){
 if(!path||!Array.isArray(path.pts)||!Array.isArray(path.len)||path.pts.length!==path.len.length||!Number.isFinite(path.distance))return null;
 if(path.distance<=limit)return path.pts.at(-1).slice();
 for(let i=1;i<path.len.length;i++)if(path.len[i]>=limit){const u=(limit-path.len[i-1])/(path.len[i]-path.len[i-1]);return path.pts[i-1].map((v,j)=>v+(path.pts[i][j]-v)*u)}
 return null;
}
const geoHash=s=>s.canonicalEntrance?hash(['workplace-room-v1-projected',s.scope,s.plotId,s.room,s.city,s.sector,s.floor,s.canonicalEntrance,s.entrance,s.landing,s.stations.map(t=>[t.id,t.kind,t.position,t.roles,t.capacity])]):hash(['workplace-room-v1',s.scope,s.plotId,s.room,s.city,s.sector,s.floor,s.entrance,s.landing,s.stations.map(t=>[t.id,t.kind,t.position,t.roles,t.capacity])]);
// The original street ledger is integer-only. Select a deterministic same-offset
// lattice projection of the verified canonical door and approach; never widen the
// target area or accept caller coordinates. Both tiny segments and actual path
// must be legal. Integer map doors preserve their original geometry digest.
function projectEntrance(map,e){
 if(intPoint(e.position)&&intPoint(e.approach))return e;
 if(!point(e.position)||!point(e.approach))return null;
 const [x,y]=e.position;
 for(const dx of [...new Set([Math.round(x)-x,Math.floor(x)-x,Math.ceil(x)-x])])for(const dy of [...new Set([Math.round(y)-y,Math.floor(y)-y,Math.ceil(y)-y])]){
  if(Math.hypot(dx,dy)>.5)continue;
  const position=[x+dx,y+dy],approach=[e.approach[0]+dx,e.approach[1]+dy];
  if(!intPoint(position)||!intPoint(approach)||!streetSegment(map,e.position,position)||!streetSegment(map,e.approach,approach)||!streetSegment(map,approach,position))continue;
  return {...e,position,approach};
 }
 return null;
}
function publicSpace(q,plot){const s=workplaceSpace(q.map,plot,1);if(!(s?.scope==='world63-workplace-v1'&&s.floor===1&&s.entrance.room==='street'&&point(s.landing)&&[0,1,4,5].includes(s.sector)&&['district','academy','school'].includes(s.type)))return null;
 const entrance=projectEntrance(q.map,s.entrance);return !entrance?null:entrance===s.entrance?s:{...s,canonicalEntrance:s.entrance,entrance};
}
const qReady=q=>q&&S(q.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&q.worldVersion>0&&N(q.processedMs)&&N(q.worldMs)&&q.worldMs>=q.processedMs&&N(q.nowMs)&&Math.abs(Date.now()-q.nowMs)<1500&&q.clockRunning===true&&q.source==='formal-motion-context-v2'&&H(q.topologyHash)&&H(q.staticMapRevision)&&q.map?.at;
export function createIsolatedFormalInteriorOwner({env,db,authority,approveSubjects,authorize,readCurrentContext,readPhysicalScene,readVenueAssignment,schedulerCapability}={}){
 if(authority!==isolatedInteriorAuthority||env?.WORLD63_FORMAL_INTERIOR_FIXTURE!==MARK||env?.XILE_DB!==db||!db?.prepare||!db?.batch||typeof schedulerCapability!=='symbol'||![authorize,readCurrentContext,readPhysicalScene,readVenueAssignment].every(x=>typeof x==='function')||!Array.isArray(approveSubjects)||!approveSubjects.length)return null;
 const frameBrand=new WeakMap(),subjects=new Map();
 for(const p of approveSubjects){if(!p||!['player','generated-npc'].includes(p.kind)||!S(p.key)||!S(p.cid)||!N(p.generation)||p.generation<1||!S(p.originReceipt)||p.kind==='generated-npc'&&(!/^[1-9][0-9]*$/.test(p.key)||!S(p.manifestId)||p.generation!==1)||subjects.has(p.kind+':'+p.key))return null;subjects.set(p.kind+':'+p.key,Object.freeze({...p}))}
 const scopeOpen=next=>next===env&&env.XILE_DB===db&&env.WORLD63_FORMAL_INTERIOR_FIXTURE===MARK;
 const identity=async s=>{
  if(s.kind==='player')return get(db,"SELECT e.revision,e.body, NULL manifest_id FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?",s.key,s.cid,s.generation);
  return get(db,"SELECT m.revision,m.current_json body,a.manifest_id FROM society_pop_members m JOIN world63_c38_allocation_manifest a ON a.epoch_id=m.epoch_id AND a.epoch_at=m.epoch_at WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=CAST(? AS INTEGER) AND m.source_kind='generated-npc' AND m.cid=? AND m.generation=? AND a.manifest_id=? AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=a.manifest_id)",s.epochId,s.epochAt,s.key,s.cid,s.generation,s.manifestId);
 };
 async function context(s){
  const q=await readCurrentContext(env,s);if(!qReady(q)||q.actorCid!==s.cid||q.actorGeneration!==s.generation||q.subjectKind!==s.kind||q.subjectKey!==s.key)return null;
  const role=await identity({...s,epochId:q.epochId,epochAt:q.epochAt}),p=parse(role?.body);if(!role||!N(role.revision)||!life(p)||s.kind==='generated-npc'&&p.lifeState!=='active')return null;
  const h=await get(db,headSql,q.epochId,q.epochAt,s.kind,s.key);
  if(!h||h.cid!==s.cid||h.generation!==s.generation||h.topology_hash!==q.topologyHash||!N(h.seq)||!S(h.last_request)||!N(h.real_ms)||q.nowMs<h.real_ms||q.worldMs<h.world_ms)return null;
  const a=await get(db,"SELECT kind,source_receipt FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? AND expected_seq=-1 AND cid=? AND generation=?",q.epochId,q.epochAt,s.kind,s.key,s.cid,s.generation);
  // A test anchor never opens an ordinary-world candidate. Generated model
  // anchor only establishes initial placement, not travel; require actual walk.
  if(!a||a.source_receipt!==s.originReceipt||a.kind!==(s.kind==='player'?'verified-arrival-anchor':'generated-scene-anchor'))return null;
  const current=await get(db,"SELECT * FROM "+T+" WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? ORDER BY expected_seq DESC LIMIT 1",q.epochId,q.epochAt,s.kind,s.key);
  if(current&&current.room_after!=='street'&&(current.expected_seq+1!==h.seq||current.request_id!==h.last_request||current.static_map_revision!==q.staticMapRevision||current.topology_hash!==q.topologyHash))return null;
  const room=current?.room_after??'street',position=room==='street'?[h.x,h.y]:[current.to_x,current.to_y];
  return {q,role,p,h,current,room,position};
 }
 async function collision(s,c,space){
  // Actual physical scene owner must provide complete contemporaneous bodies,
  // plus an immutable source proof. Fixture only; never infer empty from omission.
  const a=await readPhysicalScene({env,subject:s,context:c.q,plotId:space.plotId,room:space.room});
  if(!a||a.scope!==MARK||a.complete!==true||!S(a.receipt)||a.epochId!==c.q.epochId||a.epochAt!==c.q.epochAt||a.worldVersion!==c.q.worldVersion||a.topologyHash!==c.q.topologyHash||a.staticMapRevision!==c.q.staticMapRevision||!N(a.realMs)||Math.abs(Date.now()-a.realMs)>1000||!Array.isArray(a.others)||a.others.length>40||a.others.some(o=>!S(o.room)||!point(o.position)))return null;
  const {results}=await db.prepare("SELECT f.room_after room,f.to_x x,f.to_y y FROM "+T+" f JOIN world63_formal_motion_heads h ON (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id) WHERE f.epoch_id=? AND f.epoch_at=? AND f.room_after=? AND (f.subject_kind,f.subject_key)<>(?,?) LIMIT 49").bind(c.q.epochId,c.q.epochAt,space.room,s.kind,s.key).all();
  if(!Array.isArray(results)||a.others.length+results.length>48)return null;
  return {receipt:a.receipt,others:[...a.others,...results.map(o=>({room:o.room,position:[o.x,o.y]}))]};
 }
 async function permittedStation(s,c,space,station){
  if(!station||station.capacity!==1)return false;
  if(station.kind==='visitor'||station.kind==='service')return true;
  const a=await readVenueAssignment({env,subject:s,context:c.q,plotId:space.plotId,stationId:station.id,roleRevision:c.role.revision});
  if(!a||a.scope!==MARK||!S(a.assignmentReceipt)||!S(a.roleKey)||!station.roles.includes(a.roleKey)||a.cid!==s.cid||a.generation!==s.generation||a.worldVersion!==c.q.worldVersion||a.roleRevision!==c.role.revision||a.plotId!==space.plotId||a.active!==true)return false;
  if(s.kind==='player')return Number.isSafeInteger(c.p.firm)&&c.p.firm===space.city*12+space.sector&&((Number.isSafeInteger(c.p.role)&&a.roleKey==='base:'+c.p.role)||c.p.roleKey===a.roleKey);
  const o=c.p.occupation;return !!o&&o.sector===space.sector&&o.roleKey===a.roleKey&&o.employerId===a.employerId&&o.assignmentId===a.assignmentId;
 }
 
 async function execute(s,input,request){
  if(!s||!input||!S(input.requestId)||!N(input.expectedSeq)||!['street-walk','enter','walk','hold','lease','release','exit'].includes(input.op)||!explicit(input,input.op==='walk'||input.op==='lease'?['op','requestId','expectedSeq','plotId','target']:['op','requestId','expectedSeq','plotId'])||!S(input.plotId))return fail('invalid-action');
  try{
   const c=await context(s);if(!c)return fail('current-role-motion-unverified');
   const {q,h,room,position,current}=c,space=publicSpace(q,input.plotId);if(!space)return fail('venue-not-verified');
   if(room!=='street'&&(space.room!==room||current.plot_id!==input.plotId))return fail('wrong-room');
   const geometry=await geoHash(space),prior=await get(db,"SELECT * FROM "+T+" WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? AND request_id=?",q.epochId,q.epochAt,s.kind,s.key,input.requestId);
   if(prior)return prior.expected_seq===input.expectedSeq&&prior.operation===input.op&&prior.plot_id===input.plotId&&(input.target??null)===(prior.station_id??null)?{ok:true,replayed:true,writes:0,formalMutationEligible:false,seq:h.seq,room,position}:fail('request-conflict');
   if(h.seq!==input.expectedSeq)return fail('stale-sequence');
   if(current?.lease_until>Date.now()&&input.op!=='release')return fail('held-scene-lease');
   const delta=q.nowMs-h.real_ms,limit=Math.min(80,Math.floor(36*delta/1000));if(delta<100||(['street-walk','walk'].includes(input.op)&&delta>2000)||q.nowMs<Date.now()-1500)return fail('fresh-hold-required');
   const bodies=await collision(s,c,space);if(!bodies)return fail('scene-coverage-unverified');
   let after=room,to=position.slice(),street=[h.x,h.y],stationId=input.target??null,lease=null,until=null;
   const spot=space.stations.find(t=>t.id===stationId),door=space.entrance.position;
   if(input.op==='street-walk'){
    if(room!=='street'||limit<1||xy(position,door))return fail('street-step-invalid');
    // Only toward the actual map doorway, one cardinal coordinate, bounded
    // by real elapsed time. Ordinary street owner handles remote route.
    if(dist(position,space.entrance.approach)>160&&dist(position,door)>160)return fail('walk-to-entrance-first');
    const axis=position[0]!==door[0]?0:1;to[axis]+=Math.sign(door[axis]-position[axis])*Math.min(limit,Math.abs(door[axis]-position[axis]));
    if(!intPoint(to)||!streetSegment(q.map,position,to)||bodies.others.some(o=>o.room==='street'&&dist(o.position,to)<18))return fail('street-segment-blocked');street=to;
   }else if(input.op==='enter'){
    if(room!=='street'||!xy(position,door)||!streetLegal(q.map,position)||!current||current.operation!=='street-walk'||current.request_id!==h.last_request||current.plot_id!==space.plotId||current.geometry_hash!==geometry||bodies.others.some(o=>o.room===space.room&&dist(o.position,space.landing)<18))return fail('actual-door-approach-required');
    after=space.room;to=space.landing.slice();
   }else if(input.op==='walk'){
    if(room==='street'||limit<1||!stationId||stationId!=='exit'&&!await permittedStation(s,c,space,spot))return fail('work-point-not-authorized');
    const path=workplaceRoute(q.map,{plotId:space.plotId,floor:1,from:{room,position},target:stationId,others:bodies.others});
    to=walkAlong(path,limit);if(!to||xy(to,position))return fail('interior-route-blocked-or-complete');
   }else if(input.op==='hold'){
    if(room==='street'&&!streetLegal(q.map,position))return fail('street-hold-illegal');
   }else if(input.op==='lease'){
    if(room==='street'||!spot||!xy(position,spot.position)||!await permittedStation(s,c,space,spot)||bodies.others.some(o=>o.room===room&&dist(o.position,position)<18))return fail('station-not-occupied-by-actor');
    // Holding before lease prevents delayed movement from becoming arrival.
    if(current?.room_after!==room||current.request_id!==h.last_request||q.nowMs-h.real_ms>2000)return fail('station-observation-stale');
    lease='scene-lease:'+await hash([q.epochId,q.epochAt,s.kind,s.key,input.requestId,input.expectedSeq,geometry]);until=q.nowMs+5000;
   }else if(input.op==='release'){
    if(room==='street'||!current?.lease_id)return fail('no-scene-lease');
   }else if(input.op==='exit'){
    if(room==='street'||!xy(position,space.landing)||!xy([h.x,h.y],door)||!streetLegal(q.map,door)||bodies.others.some(o=>o.room==='street'&&dist(o.position,door)<18))return fail('walk-to-exit-first');
    after='street';to=door.slice();
   }
   // Same exact authoritative context and gate immediately before one atomic
   // native batch. External scene/body owner is still isolated fixture only.
   const fresh=await context(s),snapshot=fresh&&await collision(s,fresh,space);
   if(!fresh||!sameScope(q,fresh.q)||fresh.h.last_request!==h.last_request||fresh.h.seq!==h.seq||fresh.role.revision!==c.role.revision||fresh.role.body!==c.role.body||!snapshot||snapshot.receipt!==bodies.receipt||JSON.stringify(snapshot.others)!==JSON.stringify(bodies.others)||fresh.q.nowMs-q.nowMs>8000||Math.abs(Date.now()-fresh.q.nowMs)>1500||request&&await authorize(request,env)!==s.key)return fail('owner-frame-changed');
   // Planning time does not extend the accepted displacement. The original
   // receipt uses the newly observed commit clock; retain accepted clock too.
   if(input.op==='street-walk'&&fresh.q.nowMs-h.real_ms>2000)return fail('fresh-hold-required');
   const commitQ=fresh.q;if(lease)until=commitQ.nowMs+5000;
   const f={epoch_id:q.epochId,epoch_at:q.epochAt,subject_kind:s.kind,subject_key:s.key,cid:s.cid,generation:s.generation,role_revision:c.role.revision,role_hash:await rawHash(c.role.body),manifest_id:c.role.manifest_id??null,request_id:input.requestId,expected_seq:h.seq,prior_receipt:h.last_request,operation:input.op,world_version:q.worldVersion,processed_ms:q.processedMs,world_ms:commitQ.worldMs,accepted_real_ms:q.nowMs,real_ms:commitQ.nowMs,topology_hash:q.topologyHash,static_map_revision:q.staticMapRevision,plot_id:space.plotId,room_before:room,room_after:after,from_x:position[0],from_y:position[1],to_x:to[0],to_y:to[1],street_x0:h.x,street_y0:h.y,street_x:street[0],street_y:street[1],station_id:stationId,lease_id:lease,lease_until:until,geometry_hash:geometry,source_proof:bodies.receipt};
   f.payload_hash=await hash(['interior-motion-extension-v1',...keys.slice(0,-1).map(k=>f[k])]);
   await db.batch([db.prepare(insertFrame).bind(...keys.map(k=>f[k])),db.prepare(insertMotion).bind(q.epochId,q.epochAt,s.kind,s.key,s.cid,s.generation,f.request_id,h.seq,input.op==='street-walk'?'walk':'hold',q.worldVersion,commitQ.worldMs,commitQ.nowMs,q.topologyHash,h.x,h.y,...street,PREFIX+f.request_id,f.payload_hash)]);
   const done=await get(db,headSql,q.epochId,q.epochAt,s.kind,s.key);if(done?.last_request!==f.request_id||done.seq!==h.seq+1)return fail('commit-unverified');
   return {ok:true,writes:2,seq:done.seq,room:after,position:to,leaseUntilRealMs:until,formalMutationEligible:false};
  }catch{return fail('interior-transaction-rejected')}
 }
 async function own(request,next){if(!scopeOpen(next))return null;const uid=await authorize(request,env);return S(uid)?subjects.get('player:'+uid)??null:null}
 async function sceneProof(s,request){
  const c=await context(s),f=c?.current;if(!c||!f||!f.lease_id||f.lease_until<=Date.now()||f.request_id!==c.h.last_request||f.expected_seq+1!==c.h.seq||f.world_version!==c.q.worldVersion||f.processed_ms!==c.q.processedMs||f.role_revision!==c.role.revision||f.role_hash!==await rawHash(c.role.body))return null;
  const space=publicSpace(c.q,f.plot_id),station=space?.stations.find(v=>v.id===f.station_id);if(!space||await geoHash(space)!==f.geometry_hash||!station||!xy(c.position,station.position)||!await permittedStation(s,c,space,station))return null;
  const bodies=await collision(s,c,space);if(!bodies||bodies.receipt!==f.source_proof||bodies.others.some(o=>o.room===space.room&&dist(o.position,c.position)<18))return null;
  const proof=Object.freeze({scope:MARK,kind:'isolated-authoritative-interior-lease-v1',subjectKind:s.kind,subjectKey:s.key,cid:s.cid,generation:s.generation,epochId:c.q.epochId,epochAt:c.q.epochAt,worldVersion:c.q.worldVersion,processedMs:c.q.processedMs,worldMs:c.q.worldMs,topologyHash:c.q.topologyHash,staticMapRevision:c.q.staticMapRevision,room:space.room,plotId:space.plotId,stationId:f.station_id,position:Object.freeze([...c.position]),sceneRevision:c.h.seq,ownerLeaseId:f.lease_id,leaseUntilRealMs:f.lease_until,receiptId:f.request_id,ownerLeaseHeld:true,arrivalVerified:true,formalMutationEligible:false});
  frameBrand.set(proof,{f,s,request});return proof;
 }
 // Only an isolated trust domain can use this SQL fence. Do not give it to
 // production business writers. No statement writes or locks any records.
 function makeIsolatedFence(proof,next){
  const brand=frameBrand.get(proof);if(!scopeOpen(next)||!brand||proof.leaseUntilRealMs<=Date.now())return null;
  const f=brand.f;
  return {sql:`EXISTS(SELECT 1 FROM ${T} f JOIN world63_formal_motion_heads h ON (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id) JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id) WHERE f.epoch_id=? AND f.epoch_at=? AND f.subject_kind=? AND f.subject_key=? AND f.cid=? AND f.generation=? AND f.request_id=? AND f.payload_hash=? AND r.payload_hash=f.payload_hash AND h.seq=f.expected_seq+1 AND h.topology_hash=f.topology_hash AND f.lease_id=? AND f.lease_until>${dbNow} AND ${rowRole('f')} AND ${rowWorld('f')})`,bind:[f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.cid,f.generation,f.request_id,f.payload_hash,f.lease_id],scope:MARK,formalMutationEligible:false};
 }
 async function verifyIsolatedEvidence(proof,next){
  const brand=frameBrand.get(proof),fence=makeIsolatedFence(proof,next);if(!brand||!fence)return false;
  if(brand.request&&await authorize(brand.request,env)!==brand.s.key)return false;
  const fresh=await sceneProof(brand.s,brand.request);return !!fresh&&fresh.receiptId===proof.receiptId&&fresh.ownerLeaseId===proof.ownerLeaseId&&fresh.topologyHash===proof.topologyHash&&fresh.staticMapRevision===proof.staticMapRevision&&((await get(db,'SELECT 1 ok WHERE '+fence.sql,...fence.bind))?.ok===1);
 }
 return Object.freeze({
  async act(request,next,input){const s=await own(request,next);return execute(s,input,request)},
  async actNpc(cap,next,ordinal,input){return cap===schedulerCapability&&scopeOpen(next)?execute(subjects.get('generated-npc:'+ordinal),input,null):fail('scheduler-closed')},
  async readOwnEvidence(request,next){const s=await own(request,next);return s?sceneProof(s,request):null},
  async readNpcEvidence(cap,next,ordinal){const s=cap===schedulerCapability&&scopeOpen(next)&&subjects.get('generated-npc:'+ordinal);return s?sceneProof(s,null):null},
  makeIsolatedFence,verifyIsolatedEvidence
 });
}
