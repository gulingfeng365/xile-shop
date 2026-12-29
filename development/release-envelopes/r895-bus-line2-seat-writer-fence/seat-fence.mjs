// Independently reviewable source-only exclusive seat-writer fence for line 2.
// No DDL executed by this module, no production authorization or endpoint.
// Existing bus owner and atomic consumer must be installed as a single owner.
export const isolatedExclusiveLine2SeatAuthority=Symbol('isolated exclusive original line2 seat fence');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scope=p=>`(${p}.vehicle_id='apricot-city-v2/2' OR ${p}.vehicle_id GLOB 'apricot-city-v2/2#*' OR ${p}.route_key GLOB 'apricot-city-v2/2/*')`;
const immutable=['lease_id','boarding_receipt','uid','cid','generation','world_epoch','topology_version','geometry_digest','route_key','vehicle_id','seat_id','cycle','from_stop','to_stop','boarded_world_ms','boarded_motion_ms','arrival_phase','curb_x','curb_y','foot_receipt','clock_revision'];
const overlaps=`(r.lease_id=NEW.lease_id OR r.boarding_receipt=NEW.boarding_receipt OR r.foot_receipt=NEW.foot_receipt OR (r.delivered_motion_ms IS NULL AND NEW.delivered_motion_ms IS NULL AND ((r.world_epoch,r.uid,r.generation)=(NEW.world_epoch,NEW.uid,NEW.generation) OR (r.world_epoch,r.vehicle_id,r.seat_id)=(NEW.world_epoch,NEW.vehicle_id,NEW.seat_id))))`;
const NOW="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
export function isolatedExclusiveLine2SeatFenceDDL({grantOwnerHash,seatOwnerHash,fixture}={},authority){
 if(authority!==isolatedExclusiveLine2SeatAuthority||fixture!=='explicit-synthetic-six-source-bus-grant-v1'||!H(grantOwnerHash)||!H(seatOwnerHash))return null;
 const match=(op,wm,mm)=>`EXISTS(SELECT 1 FROM world63_bus_atomic_grant_use_candidate_v1 u JOIN world63_bus_atomic_grant_candidate_v1 g USING(grant_id)
 WHERE u.state='reserved' AND u.op ${op} AND u.lease_id=NEW.lease_id AND u.receipt_id=NEW.boarding_receipt
 AND (u.write_world_ms,u.write_motion_ms)=(${wm},${mm}) AND g.op=u.op AND g.revoked=0 AND g.issued_real_ms<=${NOW} AND g.expires_real_ms>${NOW}
 AND g.source_hash='${grantOwnerHash}' AND g.seat_source_hash='${seatOwnerHash}'
 AND (g.uid,g.cid,g.generation,g.epoch_id||':'||g.epoch_at,g.route_key,g.vehicle_id,g.cycle,g.geometry_digest,g.clock_revision)=(NEW.uid,NEW.cid,NEW.generation,NEW.world_epoch,NEW.route_key,NEW.vehicle_id,NEW.cycle,NEW.geometry_digest,NEW.clock_revision)
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=g.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=g.committed_world_ms)
 AND EXISTS(SELECT 1 FROM world63_bus_surfaces s WHERE s.token=u.surface_token AND s.world_epoch=NEW.world_epoch AND s.world_version=g.world_version AND s.revision=g.clock_revision AND s.surface_version=g.surface_version)
 )`;
 return [
 `CREATE TRIGGER world63_line2_exclusive_seat_board_v1 BEFORE INSERT ON world63_confirmed_bus_rides WHEN ${scope('NEW')} BEGIN
 SELECT RAISE(ABORT,'line2 requires atomic seat grant') WHERE NEW.delivered_motion_ms IS NOT NULL OR NEW.delivered_world_ms IS NOT NULL OR NEW.topology_version<>'apricot-city-v2/verified-frame/1' OR NOT ${match("='board'","NEW.boarded_world_ms","NEW.boarded_motion_ms")};
 SELECT RAISE(ABORT,'line2 seat or receipt already held') WHERE EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE ${overlaps});
 END`,
 `CREATE TRIGGER world63_line2_exclusive_seat_update_v1 BEFORE UPDATE ON world63_confirmed_bus_rides WHEN ${scope('OLD')} OR ${scope('NEW')} BEGIN
 SELECT RAISE(ABORT,'line2 seat identity immutable') WHERE NOT (${immutable.map(k=>'NEW.'+k).join(',')}) IS (${immutable.map(k=>'OLD.'+k).join(',')});
 SELECT RAISE(ABORT,'line2 requires atomic release grant') WHERE OLD.delivered_motion_ms IS NOT NULL OR OLD.delivered_world_ms IS NOT NULL OR NEW.delivered_motion_ms IS NULL OR NEW.delivered_world_ms IS NULL OR NOT ${match("IN('release','recover')","NEW.delivered_world_ms","NEW.delivered_motion_ms")};
 END`,
 `CREATE TRIGGER world63_line2_exclusive_seat_delete_v1 BEFORE DELETE ON world63_confirmed_bus_rides WHEN ${scope('OLD')} BEGIN SELECT RAISE(ABORT,'line2 seat history immutable'); END`,
 `CREATE TRIGGER world63_line2_exclusive_seat_no_replace_insert_v1 BEFORE INSERT ON world63_confirmed_bus_rides WHEN EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE ${scope('r')} AND ${overlaps}) BEGIN SELECT RAISE(ABORT,'line2 seat history cannot be replaced'); END`,
 `CREATE TRIGGER world63_line2_exclusive_seat_no_replace_update_v1 BEFORE UPDATE ON world63_confirmed_bus_rides WHEN EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE r.rowid<>OLD.rowid AND ${scope('r')} AND ${overlaps}) BEGIN SELECT RAISE(ABORT,'line2 seat history cannot be replaced'); END`
 ];
}
const names=['world63_line2_exclusive_seat_board_v1','world63_line2_exclusive_seat_update_v1','world63_line2_exclusive_seat_delete_v1','world63_line2_exclusive_seat_no_replace_insert_v1','world63_line2_exclusive_seat_no_replace_update_v1'];
const normalize=s=>s.trim().replace(/;\s*$/,'').replace(/\s+/g,' ');
const sh=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function inspectIsolatedLine2SeatFence(db,options,authority){
 const ddl=isolatedExclusiveLine2SeatFenceDDL(options,authority);if(!ddl||!db?.prepare)return null;
 try{
 const rows=(await db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger' AND name IN(?,?,?,?,?) ORDER BY name").bind(...names).all()).results;
 if(!Array.isArray(rows)||rows.length!==names.length||!names.every((n,i)=>rows.some(r=>r.name===n&&normalize(r.sql)===normalize(ddl[i]))))return null;
 // Exact installed trigger definitions prove only same-DB writer fence, not
 // that client routing/other databases have no writer or actual occupancy.
 return {source:'isolated-line2-same-db-seat-fence-v1',exact:true,scope:'line2-only',sameDatabaseSeatWritesFenced:true,externalCoverageVerified:false,authorizesBoard:false,writes:0,sourceHash:await sh(ddl.join('\n'))};
 }catch{return null}
}
