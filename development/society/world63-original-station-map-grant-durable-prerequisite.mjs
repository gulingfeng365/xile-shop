// Source prerequisite only. Not installed. Existing station root and map-grant
// cryptographic owner must own every transition; A2 login alone does not mint authority.
// This module exports no SQL executor, private route, signer, key, or binding.
export const originalStationMapGrantProviderReady=()=>false;
export const createOriginalStationMapGrantOwner=()=>null;
export const table='world63_original_station_map_grant_events_v1';
const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const K=v=>typeof v==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(v);
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const rootFields=['stationUid','formalDatabaseHash','epochId','epochAt','rootKeyId','rootKeyHash','rootGeneration','rootRevocationHeadHash','rootRevoked'];
const grantFields=['grantId','grantHash','grantGeneration','grantRevocationHeadHash','grantRevoked','originalStationScopeApprovalId','originalStationScopeApprovalHash','scopeHash','expiresRealMs','expiresWorldMs'];
const primitiveSnapshot=(x,fields)=>{
 if(!x||Object.getPrototypeOf(x)!==Object.prototype)return null;
 const keys=Reflect.ownKeys(x);
 if(keys.length!==fields.length||keys.some(k=>typeof k!=='string'||!fields.includes(k)))return null;
 const d=Object.getOwnPropertyDescriptors(x);
 if(fields.some(k=>!Object.hasOwn(d,k)||!Object.hasOwn(d[k],'value')||!['string','number','boolean'].includes(typeof d[k].value)))return null;
 return Object.freeze(Object.fromEntries(fields.map(k=>[k,d[k].value])));
};
export const requiredOriginalProviders=Object.freeze([
 'actual original A2 same-request session fence and configured station UID',
 'externally authorized original station-root registration/rotation/revocation, not merely the station user session',
 'original cryptographic root-signed exact map signing grant and real scoped approval, original verifier not caller callback',
 'original same-formal-DB grant event transaction owner and exclusive release broker',
 'original signed map scope, release/geometry/rights verification and immutable existing receipt/world CAS'
]);
// Review-only proposed event storage. Not an executable migration. Root and grant
// streams are append-only. A grant is bound to the actual root event generation
// and event hash. Root revoke/rotation automatically invalidates pre-existing
// grants without mass updates. Existing map and other gameplay ledgers untouched.
export const proposedSchema=Object.freeze([
 `CREATE TABLE ${table}(
 domain TEXT NOT NULL CHECK(domain='formal-official-signed-map'),
 station_uid TEXT NOT NULL, formal_db_hash TEXT NOT NULL, epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 stream_kind TEXT NOT NULL CHECK(stream_kind IN ('root','grant')), stream_id TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>=1), event_hash TEXT NOT NULL UNIQUE,
 previous_event_hash TEXT, root_key_id TEXT NOT NULL, root_key_hash TEXT NOT NULL,
 root_generation INTEGER NOT NULL CHECK(root_generation>=1), root_event_hash TEXT NOT NULL,
 grant_hash TEXT, scope_hash TEXT, approval_id TEXT NOT NULL, approval_hash TEXT NOT NULL,
 revoked INTEGER NOT NULL CHECK(revoked IN (0,1)), expires_real_ms INTEGER, expires_world_ms INTEGER,
 PRIMARY KEY(domain,station_uid,formal_db_hash,epoch_id,epoch_at,stream_kind,stream_id,generation),
 CHECK((generation=1 AND previous_event_hash IS NULL AND revoked=0) OR (generation>1 AND previous_event_hash IS NOT NULL)),
 CHECK((stream_kind='root' AND stream_id='root' AND grant_hash IS NULL AND scope_hash IS NULL AND expires_real_ms IS NULL AND expires_world_ms IS NULL AND root_generation=generation AND root_event_hash=event_hash) OR
 (stream_kind='grant' AND grant_hash IS NOT NULL AND scope_hash IS NOT NULL AND expires_real_ms IS NOT NULL AND expires_world_ms IS NOT NULL AND ((generation=1 AND revoked=0) OR (generation=2 AND revoked=1))))
 ) WITHOUT ROWID`,
 `CREATE TRIGGER ${table}_immutable_update BEFORE UPDATE ON ${table} BEGIN SELECT RAISE(ABORT,'immutable-station-map-grant-event'); END`,
 `CREATE TRIGGER ${table}_immutable_delete BEFORE DELETE ON ${table} BEGIN SELECT RAISE(ABORT,'immutable-station-map-grant-event'); END`,
 `CREATE TRIGGER ${table}_chain BEFORE INSERT ON ${table} BEGIN SELECT CASE WHEN
  EXISTS(SELECT 1 FROM ${table} p WHERE p.event_hash=NEW.event_hash OR (p.domain=NEW.domain AND p.station_uid=NEW.station_uid AND p.formal_db_hash=NEW.formal_db_hash AND p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.stream_kind=NEW.stream_kind AND p.stream_id=NEW.stream_id AND p.generation>=NEW.generation))
  OR NEW.generation>1 AND NOT EXISTS(SELECT 1 FROM ${table} p WHERE p.domain=NEW.domain AND p.station_uid=NEW.station_uid AND p.formal_db_hash=NEW.formal_db_hash AND p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.stream_kind=NEW.stream_kind AND p.stream_id=NEW.stream_id AND p.generation=NEW.generation-1 AND p.event_hash=NEW.previous_event_hash AND ((NEW.stream_kind='root' AND (NEW.revoked=0 OR (p.revoked=0 AND p.root_key_id=NEW.root_key_id AND p.root_key_hash=NEW.root_key_hash))) OR (p.revoked=0 AND p.grant_hash=NEW.grant_hash AND p.scope_hash=NEW.scope_hash AND p.root_generation=NEW.root_generation AND p.root_event_hash=NEW.root_event_hash AND p.root_key_id=NEW.root_key_id AND p.root_key_hash=NEW.root_key_hash AND p.expires_real_ms=NEW.expires_real_ms AND p.expires_world_ms=NEW.expires_world_ms)))
  OR NEW.stream_kind='grant' AND NEW.generation=1 AND NOT EXISTS(SELECT 1 FROM ${table} r WHERE r.domain=NEW.domain AND r.station_uid=NEW.station_uid AND r.formal_db_hash=NEW.formal_db_hash AND r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.stream_kind='root' AND r.stream_id='root' AND r.generation=NEW.root_generation AND r.event_hash=NEW.root_event_hash AND r.root_key_id=NEW.root_key_id AND r.root_key_hash=NEW.root_key_hash AND r.revoked=0 AND NOT EXISTS(SELECT 1 FROM ${table} n WHERE n.domain=r.domain AND n.station_uid=r.station_uid AND n.formal_db_hash=r.formal_db_hash AND n.epoch_id=r.epoch_id AND n.epoch_at=r.epoch_at AND n.stream_kind='root' AND n.stream_id='root' AND n.generation>r.generation))
  THEN RAISE(ABORT,'station-map-grant-chain') END; END`
]);
// This fixed predicate is for the ORIGINAL map receipt's same-D1 CASE, not for
// a separate transaction. Bind only from actual native verified immutable owner
// scope and original A2 fence, not from callers. Uses transaction-time real
// clock and the original committed worldMs argument inside existing world CAS.
// Neither this SQL text nor matching snapshots authorize or return an owner.
export const originalStationGrantCASPredicate=`EXISTS(
 SELECT 1 FROM ${table} r JOIN ${table} g ON
 g.domain=r.domain AND g.station_uid=r.station_uid AND g.formal_db_hash=r.formal_db_hash AND g.epoch_id=r.epoch_id AND g.epoch_at=r.epoch_at
 AND g.root_generation=r.generation AND g.root_event_hash=r.event_hash AND g.root_key_id=r.root_key_id AND g.root_key_hash=r.root_key_hash
 WHERE r.domain='formal-official-signed-map' AND r.station_uid=? AND r.formal_db_hash=? AND r.epoch_id=? AND r.epoch_at=?
 AND r.stream_kind='root' AND r.stream_id='root' AND r.root_key_id=? AND r.root_key_hash=? AND r.generation=? AND r.event_hash=? AND r.revoked=0
 AND g.stream_kind='grant' AND g.stream_id=? AND g.grant_hash=? AND g.generation=? AND g.event_hash=? AND g.revoked=0
 AND g.approval_id=? AND g.approval_hash=? AND g.scope_hash=? AND g.expires_real_ms=? AND g.expires_world_ms=?
 AND g.expires_real_ms>(CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER)) AND g.expires_world_ms>?
 AND NOT EXISTS(SELECT 1 FROM ${table} n WHERE n.domain=r.domain AND n.station_uid=r.station_uid AND n.formal_db_hash=r.formal_db_hash AND n.epoch_id=r.epoch_id AND n.epoch_at=r.epoch_at AND n.stream_kind=r.stream_kind AND n.stream_id=r.stream_id AND n.generation>r.generation)
 AND NOT EXISTS(SELECT 1 FROM ${table} n WHERE n.domain=g.domain AND n.station_uid=g.station_uid AND n.formal_db_hash=g.formal_db_hash AND n.epoch_id=g.epoch_id AND n.epoch_at=g.epoch_at AND n.stream_kind=g.stream_kind AND n.stream_id=g.stream_id AND n.generation>g.generation)
 )`;
export const originalSessionCASPredicate="EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at=? AND s.created_at=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))";
// Shape-only bind preview for static review. NEVER use as a private proof.
// scopeHash must ultimately be computed by original native canonical signature
// owner from exact full scope (operation + request + map + module/DB pins).
export function previewNonAuthorizingStationGrantBinds(value,realMs,worldMs){
 try{const f=primitiveSnapshot(value,[...rootFields,...grantFields]);
 if(!f||!N(realMs)||!N(worldMs)||!N(f.epochAt,1)||worldMs<f.epochAt||!N(f.rootGeneration,1)||f.grantGeneration!==1||f.rootRevoked!==false||f.grantRevoked!==false||!N(f.expiresRealMs,realMs+1)||!N(f.expiresWorldMs,worldMs+1)||!['stationUid','rootKeyId','grantId','originalStationScopeApprovalId'].every(k=>K(f[k]))||typeof f.epochId!=='string'||!/^national-initial-world\.formal\.v[12]$/.test(f.epochId)||!['formalDatabaseHash','rootKeyHash','rootRevocationHeadHash','grantHash','grantRevocationHeadHash','originalStationScopeApprovalHash','scopeHash'].every(k=>H(f[k])))return null;
 return Object.freeze({authorizes:false,installs:false,binds:Object.freeze([f.stationUid,f.formalDatabaseHash,f.epochId,f.epochAt,f.rootKeyId,f.rootKeyHash,f.rootGeneration,f.rootRevocationHeadHash,f.grantId,f.grantHash,f.grantGeneration,f.grantRevocationHeadHash,f.originalStationScopeApprovalId,f.originalStationScopeApprovalHash,f.scopeHash,f.expiresRealMs,f.expiresWorldMs,worldMs])});
 }catch{return null}
}
