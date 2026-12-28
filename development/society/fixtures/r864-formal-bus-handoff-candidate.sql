-- Independent dormant formal bus handoff candidate. Original bus schema must be installed first.
-- Original canonical receipt and identity retained; a ride owns only the exact admitted actor.
CREATE TABLE world63_bus_formal_handoff_v1(
 handoff_id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),
 head_seq INTEGER NOT NULL CHECK(head_seq>0),head_receipt TEXT NOT NULL,origin_x INTEGER NOT NULL,origin_y INTEGER NOT NULL,
 world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,
 bus_geometry TEXT NOT NULL CHECK(length(bus_geometry)=64),created_real_ms INTEGER NOT NULL,
 closed_receipt TEXT UNIQUE,
 UNIQUE(epoch_id,epoch_at,uid,head_receipt)
);
CREATE UNIQUE INDEX world63_bus_formal_handoff_active_v1 ON world63_bus_formal_handoff_v1(epoch_id,epoch_at,uid) WHERE closed_receipt IS NULL;
CREATE TABLE world63_bus_formal_arrival_v1(
 handoff_id TEXT PRIMARY KEY REFERENCES world63_bus_formal_handoff_v1(handoff_id),
 lease_id TEXT NOT NULL UNIQUE REFERENCES world63_confirmed_bus_rides(lease_id),
 frame_id TEXT NOT NULL,surface_token TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode IN ('door','recovered')),ground_revision INTEGER NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,
 x INTEGER NOT NULL,y INTEGER NOT NULL,arrival_receipt TEXT NOT NULL UNIQUE,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 created_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>created_real_ms)
);
CREATE TRIGGER world63_bus_formal_handoff_guard_v1 BEFORE INSERT ON world63_bus_formal_handoff_v1 BEGIN
 SELECT RAISE(ABORT,'bus handoff requires current canonical foot receipt') WHERE NEW.closed_receipt IS NOT NULL OR NOT EXISTS(
 SELECT 1 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)
 JOIN society_entities p ON p.kind='people' AND p.entity_id=h.subject_key JOIN society_world w ON w.singleton=1
 WHERE h.subject_kind='player' AND (h.subject_key,h.cid,h.generation,h.epoch_id,h.epoch_at,h.topology_hash,h.seq,h.last_request,h.x,h.y)=(NEW.uid,NEW.cid,NEW.generation,NEW.epoch_id,NEW.epoch_at,NEW.topology_hash,NEW.head_seq,NEW.head_receipt,NEW.origin_x,NEW.origin_y)
 AND (r.cid,r.generation,r.expected_seq+1,r.x,r.y,r.real_ms,r.topology_hash)=(h.cid,h.generation,h.seq,h.x,h.y,h.real_ms,h.topology_hash)
 AND r.kind IN ('walk','hold','verified-arrival-anchor') AND NEW.created_real_ms-h.real_ms BETWEEN 0 AND 2000 AND NEW.created_real_ms BETWEEN CAST(unixepoch('subsec')*1000 AS INTEGER)-1000 AND CAST(unixepoch('subsec')*1000 AS INTEGER)+1000
 AND (json_extract(p.body,'$.cid'),json_extract(p.body,'$.generation'))=(NEW.cid,NEW.generation)
 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND json_extract(p.body,'$.incident') IS NULL AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND json_extract(p.body,'$.ride') IS NULL AND json_extract(p.body,'$.railJourney') IS NULL AND json_extract(p.body,'$.metro2Journey') IS NULL AND json_extract(p.body,'$.tram') IS NULL AND json_extract(p.body,'$.highwayJourney') IS NULL AND json_extract(p.body,'$.busRide') IS NULL AND json_extract(p.body,'$.coastRide') IS NULL AND json_extract(p.body,'$.serverDrive') IS NULL AND json_extract(p.body,'$.flight') IS NULL
 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms AND h.world_ms<=NEW.world_ms
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=NEW.epoch_id
 AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=NEW.epoch_at
 AND NOT EXISTS(SELECT 1 FROM society_presence q WHERE q.actor=NEW.uid AND q.vehicle<>0 AND q.seen>NEW.created_real_ms-5000)
 AND NOT EXISTS(SELECT 1 FROM world63_bus_motion m WHERE m.uid=NEW.uid AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.world_epoch=NEW.epoch_id||':'||NEW.epoch_at));
END;
CREATE TRIGGER world63_bus_formal_handoff_apply_v1 AFTER INSERT ON world63_bus_formal_handoff_v1 BEGIN
 INSERT INTO world63_bus_motion(uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y,lease)
 VALUES(NEW.uid,NEW.cid,NEW.generation,NEW.epoch_id||':'||NEW.epoch_at,NEW.bus_geometry,NEW.clock_revision,NEW.head_seq,'formal-foot:'||NEW.handoff_id,NEW.world_ms,NEW.motion_ms,NEW.origin_x,NEW.origin_y,NULL);
END;
CREATE TRIGGER world63_bus_formal_exclusive_v1 BEFORE INSERT ON world63_formal_motion_receipts
WHEN NEW.subject_kind='player' AND EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b WHERE (b.epoch_id,b.epoch_at,b.uid)=(NEW.epoch_id,NEW.epoch_at,NEW.subject_key) AND b.closed_receipt IS NULL)
AND NOT (EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b JOIN world63_bus_formal_arrival_v1 i ON i.handoff_id=b.handoff_id
 JOIN world63_confirmed_bus_rides r ON r.lease_id=i.lease_id
 JOIN world63_formal_motion_heads h ON h.epoch_id=b.epoch_id AND h.epoch_at=b.epoch_at AND h.subject_kind='player' AND h.subject_key=b.uid
 JOIN society_entities p ON p.kind='people' AND p.entity_id=b.uid JOIN society_world w ON w.singleton=1
 WHERE b.closed_receipt IS NULL AND NEW.subject_kind='player' AND NEW.kind='verified-arrival-anchor'
 AND (NEW.subject_key,NEW.cid,NEW.generation,NEW.epoch_id,NEW.epoch_at,NEW.expected_seq,NEW.topology_hash,NEW.x0,NEW.y0)=(b.uid,b.cid,b.generation,b.epoch_id,b.epoch_at,b.head_seq,b.topology_hash,b.origin_x,b.origin_y)
 AND (h.cid,h.generation,h.seq,h.topology_hash,h.x,h.y,h.last_request)=(b.cid,b.generation,b.head_seq,b.topology_hash,b.origin_x,b.origin_y,b.head_receipt)
 AND (json_extract(p.body,'$.cid'),json_extract(p.body,'$.generation'))=(b.cid,b.generation)
 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND json_extract(p.body,'$.incident') IS NULL AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND json_extract(p.body,'$.ride') IS NULL AND json_extract(p.body,'$.railJourney') IS NULL AND json_extract(p.body,'$.metro2Journey') IS NULL AND json_extract(p.body,'$.tram') IS NULL AND json_extract(p.body,'$.highwayJourney') IS NULL AND json_extract(p.body,'$.busRide') IS NULL AND json_extract(p.body,'$.coastRide') IS NULL AND json_extract(p.body,'$.serverDrive') IS NULL AND json_extract(p.body,'$.flight') IS NULL
 AND (r.uid,r.cid,r.generation,r.world_epoch,r.geometry_digest,r.curb_x,r.curb_y,r.clock_revision)=(b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at,b.bus_geometry,i.x,i.y,i.clock_revision)
 AND r.delivered_motion_ms IS NOT NULL AND (r.delivered_world_ms,r.delivered_motion_ms)=(i.world_ms,i.motion_ms)
 AND (NEW.request_id,NEW.source_receipt,NEW.payload_hash,NEW.world_version,NEW.world_ms,NEW.x,NEW.y)=(i.arrival_receipt,'bus-arrival:'||i.lease_id,i.payload_hash,i.world_version,i.world_ms,i.x,i.y)
 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=b.epoch_id
 AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=b.epoch_at
 AND NEW.real_ms>h.real_ms AND NEW.real_ms BETWEEN i.created_real_ms AND i.expires_real_ms AND NEW.real_ms BETWEEN CAST(unixepoch('subsec')*1000 AS INTEGER)-1000 AND CAST(unixepoch('subsec')*1000 AS INTEGER)+1000)) BEGIN SELECT RAISE(ABORT,'bus owns current formal motion'); END;
CREATE TRIGGER world63_bus_formal_arrival_source_v1 BEFORE INSERT ON world63_formal_motion_receipts
WHEN NEW.source_receipt LIKE 'bus-arrival:%' AND NOT (EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b JOIN world63_bus_formal_arrival_v1 i ON i.handoff_id=b.handoff_id
 JOIN world63_confirmed_bus_rides r ON r.lease_id=i.lease_id
 JOIN world63_formal_motion_heads h ON h.epoch_id=b.epoch_id AND h.epoch_at=b.epoch_at AND h.subject_kind='player' AND h.subject_key=b.uid
 JOIN society_entities p ON p.kind='people' AND p.entity_id=b.uid JOIN society_world w ON w.singleton=1
 WHERE b.closed_receipt IS NULL AND NEW.subject_kind='player' AND NEW.kind='verified-arrival-anchor'
 AND (NEW.subject_key,NEW.cid,NEW.generation,NEW.epoch_id,NEW.epoch_at,NEW.expected_seq,NEW.topology_hash,NEW.x0,NEW.y0)=(b.uid,b.cid,b.generation,b.epoch_id,b.epoch_at,b.head_seq,b.topology_hash,b.origin_x,b.origin_y)
 AND (h.cid,h.generation,h.seq,h.topology_hash,h.x,h.y,h.last_request)=(b.cid,b.generation,b.head_seq,b.topology_hash,b.origin_x,b.origin_y,b.head_receipt)
 AND (json_extract(p.body,'$.cid'),json_extract(p.body,'$.generation'))=(b.cid,b.generation)
 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND json_extract(p.body,'$.incident') IS NULL AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND json_extract(p.body,'$.ride') IS NULL AND json_extract(p.body,'$.railJourney') IS NULL AND json_extract(p.body,'$.metro2Journey') IS NULL AND json_extract(p.body,'$.tram') IS NULL AND json_extract(p.body,'$.highwayJourney') IS NULL AND json_extract(p.body,'$.busRide') IS NULL AND json_extract(p.body,'$.coastRide') IS NULL AND json_extract(p.body,'$.serverDrive') IS NULL AND json_extract(p.body,'$.flight') IS NULL
 AND (r.uid,r.cid,r.generation,r.world_epoch,r.geometry_digest,r.curb_x,r.curb_y,r.clock_revision)=(b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at,b.bus_geometry,i.x,i.y,i.clock_revision)
 AND r.delivered_motion_ms IS NOT NULL AND (r.delivered_world_ms,r.delivered_motion_ms)=(i.world_ms,i.motion_ms)
 AND (NEW.request_id,NEW.source_receipt,NEW.payload_hash,NEW.world_version,NEW.world_ms,NEW.x,NEW.y)=(i.arrival_receipt,'bus-arrival:'||i.lease_id,i.payload_hash,i.world_version,i.world_ms,i.x,i.y)
 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=b.epoch_id
 AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=b.epoch_at
 AND NEW.real_ms>h.real_ms AND NEW.real_ms BETWEEN i.created_real_ms AND i.expires_real_ms AND NEW.real_ms BETWEEN CAST(unixepoch('subsec')*1000 AS INTEGER)-1000 AND CAST(unixepoch('subsec')*1000 AS INTEGER)+1000)) BEGIN SELECT RAISE(ABORT,'missing true bus arrival'); END;
-- No active ride can settle without an exact, fresh, original committed safe arrival frame.
CREATE TRIGGER world63_bus_formal_exit_guard_v1 BEFORE UPDATE OF delivered_motion_ms ON world63_confirmed_bus_rides
WHEN OLD.delivered_motion_ms IS NULL AND NEW.delivered_motion_ms IS NOT NULL AND EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b WHERE b.uid=OLD.uid AND b.cid=OLD.cid AND b.generation=OLD.generation AND b.epoch_id||':'||b.epoch_at=OLD.world_epoch AND b.closed_receipt IS NULL)
BEGIN
 SELECT RAISE(ABORT,'missing current bus arrival frame') WHERE NOT EXISTS(
 SELECT 1 FROM world63_bus_formal_arrival_v1 i JOIN world63_bus_formal_handoff_v1 b USING(handoff_id)
 JOIN world63_bus_surfaces s ON s.token=i.surface_token
 WHERE i.lease_id=OLD.lease_id AND b.closed_receipt IS NULL AND (b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at)=(OLD.uid,OLD.cid,OLD.generation,OLD.world_epoch)
 AND (i.x,i.y,i.world_ms,i.motion_ms,i.clock_revision)=(OLD.curb_x,OLD.curb_y,NEW.delivered_world_ms,NEW.delivered_motion_ms,OLD.clock_revision)
 AND s.world_epoch=OLD.world_epoch AND s.revision=OLD.clock_revision AND s.world_version=i.world_version AND s.motion_ms=i.motion_ms
 AND (
   (i.mode='door' AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames f WHERE f.capture_id=i.frame_id AND f.world_epoch=OLD.world_epoch AND f.vehicle_id=OLD.vehicle_id AND f.revision=OLD.clock_revision AND f.world_version=i.world_version AND f.motion_ms=i.motion_ms AND f.world_ms=i.world_ms
    AND f.ground_revision=i.ground_revision AND json_extract(f.body,'$.surfaceToken')=s.token AND json_extract(f.body,'$.safe')=1 AND json_extract(f.body,'$.doorOpen')=1 AND json_extract(f.body,'$.atStop')=OLD.to_stop AND json_extract(f.body,'$.cycle')=OLD.cycle
    AND (s.world_epoch,s.vehicle_id,s.revision,s.world_version,s.motion_ms,s.surface_version)=(f.world_epoch,f.vehicle_id,f.revision,f.world_version,f.motion_ms,f.surface_version)))
   OR (i.mode='recovered' AND s.vehicle_id='landing:'||OLD.lease_id AND EXISTS(SELECT 1 FROM world63_bus_arrival_windows w JOIN world63_bus_board_evidence e ON e.lease_id=w.lease_id WHERE w.lease_id=OLD.lease_id AND w.frame=i.frame_id AND w.ground_revision=i.ground_revision AND w.opened_motion_ms>=OLD.arrival_phase AND w.opened_motion_ms<=i.motion_ms AND w.opened_world_ms<=i.world_ms))
 )
 AND i.motion_ms>=OLD.arrival_phase AND i.world_version=(SELECT version FROM society_world WHERE singleton=1)
 AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN i.created_real_ms AND i.expires_real_ms);
END;
CREATE TRIGGER world63_bus_formal_exit_apply_v1 AFTER UPDATE OF delivered_motion_ms ON world63_confirmed_bus_rides
WHEN OLD.delivered_motion_ms IS NULL AND NEW.delivered_motion_ms IS NOT NULL AND EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b WHERE b.uid=OLD.uid AND b.cid=OLD.cid AND b.generation=OLD.generation AND b.epoch_id||':'||b.epoch_at=OLD.world_epoch AND b.closed_receipt IS NULL)
BEGIN
 INSERT INTO world63_formal_motion_receipts(epoch_id,epoch_at,subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,topology_hash,x0,y0,x,y,source_receipt,payload_hash)
 SELECT b.epoch_id,b.epoch_at,'player',b.uid,b.cid,b.generation,i.arrival_receipt,b.head_seq,'verified-arrival-anchor',i.world_version,i.world_ms,CAST(unixepoch('subsec')*1000 AS INTEGER),b.topology_hash,b.origin_x,b.origin_y,i.x,i.y,'bus-arrival:'||i.lease_id,i.payload_hash
 FROM world63_bus_formal_handoff_v1 b JOIN world63_bus_formal_arrival_v1 i USING(handoff_id) WHERE i.lease_id=NEW.lease_id AND b.closed_receipt IS NULL;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'bus arrival missing canonical receipt') END;
 UPDATE world63_bus_formal_handoff_v1 SET closed_receipt=(SELECT arrival_receipt FROM world63_bus_formal_arrival_v1 WHERE lease_id=NEW.lease_id) WHERE handoff_id=(SELECT handoff_id FROM world63_bus_formal_arrival_v1 WHERE lease_id=NEW.lease_id) AND closed_receipt IS NULL;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'bus handoff not closed') END;
END;

-- The retired private bus cursor cannot start a second ride or walk after the
-- canonical actor has received the one verified arrival point.
CREATE TRIGGER world63_bus_formal_retired_cursor_v1 BEFORE UPDATE ON world63_bus_motion
WHEN EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b WHERE (b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at)=(OLD.uid,OLD.cid,OLD.generation,OLD.world_epoch) AND b.closed_receipt IS NOT NULL)
AND NOT EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b WHERE (b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at)=(OLD.uid,OLD.cid,OLD.generation,OLD.world_epoch) AND b.closed_receipt IS NULL)
AND NOT (OLD.lease IS NOT NULL AND NEW.lease IS NULL AND NEW.receipt='exit:'||OLD.lease AND EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE r.lease_id=OLD.lease AND r.delivered_motion_ms IS NOT NULL AND (NEW.x,NEW.y)=(r.curb_x,r.curb_y)))
BEGIN SELECT RAISE(ABORT,'formal bus cursor retired'); END;

DROP TRIGGER world63_formal_motion_guard;
CREATE TRIGGER world63_formal_motion_guard BEFORE INSERT ON world63_formal_motion_receipts WHEN NOT (EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b JOIN world63_bus_formal_arrival_v1 i ON i.handoff_id=b.handoff_id
 JOIN world63_confirmed_bus_rides r ON r.lease_id=i.lease_id
 JOIN world63_formal_motion_heads h ON h.epoch_id=b.epoch_id AND h.epoch_at=b.epoch_at AND h.subject_kind='player' AND h.subject_key=b.uid
 JOIN society_entities p ON p.kind='people' AND p.entity_id=b.uid JOIN society_world w ON w.singleton=1
 WHERE b.closed_receipt IS NULL AND NEW.subject_kind='player' AND NEW.kind='verified-arrival-anchor'
 AND (NEW.subject_key,NEW.cid,NEW.generation,NEW.epoch_id,NEW.epoch_at,NEW.expected_seq,NEW.topology_hash,NEW.x0,NEW.y0)=(b.uid,b.cid,b.generation,b.epoch_id,b.epoch_at,b.head_seq,b.topology_hash,b.origin_x,b.origin_y)
 AND (h.cid,h.generation,h.seq,h.topology_hash,h.x,h.y,h.last_request)=(b.cid,b.generation,b.head_seq,b.topology_hash,b.origin_x,b.origin_y,b.head_receipt)
 AND (json_extract(p.body,'$.cid'),json_extract(p.body,'$.generation'))=(b.cid,b.generation)
 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND json_extract(p.body,'$.incident') IS NULL AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND json_extract(p.body,'$.ride') IS NULL AND json_extract(p.body,'$.railJourney') IS NULL AND json_extract(p.body,'$.metro2Journey') IS NULL AND json_extract(p.body,'$.tram') IS NULL AND json_extract(p.body,'$.highwayJourney') IS NULL AND json_extract(p.body,'$.busRide') IS NULL AND json_extract(p.body,'$.coastRide') IS NULL AND json_extract(p.body,'$.serverDrive') IS NULL AND json_extract(p.body,'$.flight') IS NULL
 AND (r.uid,r.cid,r.generation,r.world_epoch,r.geometry_digest,r.curb_x,r.curb_y,r.clock_revision)=(b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at,b.bus_geometry,i.x,i.y,i.clock_revision)
 AND r.delivered_motion_ms IS NOT NULL AND (r.delivered_world_ms,r.delivered_motion_ms)=(i.world_ms,i.motion_ms)
 AND (NEW.request_id,NEW.source_receipt,NEW.payload_hash,NEW.world_version,NEW.world_ms,NEW.x,NEW.y)=(i.arrival_receipt,'bus-arrival:'||i.lease_id,i.payload_hash,i.world_version,i.world_ms,i.x,i.y)
 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=b.epoch_id
 AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=b.epoch_at
 AND NEW.real_ms>h.real_ms AND NEW.real_ms BETWEEN i.created_real_ms AND i.expires_real_ms AND NEW.real_ms BETWEEN CAST(unixepoch('subsec')*1000 AS INTEGER)-1000 AND CAST(unixepoch('subsec')*1000 AS INTEGER)+1000)) BEGIN
 SELECT RAISE(ABORT,'stale formal motion authority') WHERE
 NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms)
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR (NEW.subject_kind='player' AND NOT EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=NEW.subject_key AND json_extract(e.body,'$.cid')=NEW.cid AND json_extract(e.body,'$.generation')=NEW.generation AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.suspended'),0)=0))
 OR (NEW.subject_kind='generated-npc' AND (NEW.generation<>1 OR CAST(CAST(NEW.subject_key AS INTEGER) AS TEXT)<>NEW.subject_key OR (NEW.kind='walk' AND (abs(NEW.x-NEW.x0)+abs(NEW.y-NEW.y0)>80 OR (NEW.x<>NEW.x0 AND NEW.y<>NEW.y0) OR NEW.source_receipt NOT IN ('direction:north','direction:south','direction:east','direction:west')))
 OR (NEW.expected_seq=-1 AND EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=CAST(NEW.subject_key AS INTEGER))) OR NOT EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)) OR (NOT EXISTS(SELECT 1 FROM society_pop_generated_ranges r,json_each(r.ranges_json) j WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND CAST(NEW.subject_key AS INTEGER) BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')) AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id) JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id JOIN world63_c38_allocation_manifest f ON f.manifest_id=t.c38_manifest_id AND f.epoch_id=t.epoch_id AND f.epoch_at=t.epoch_at AND f.range_plan_hash=t.old_range_plan_hash AND f.allocation_hash=t.old_allocation_hash WHERE t.epoch_id=NEW.epoch_id AND t.epoch_at=NEW.epoch_at AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND CAST(NEW.subject_key AS INTEGER) BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((CAST(NEW.subject_key AS INTEGER)-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((CAST(NEW.subject_key AS INTEGER)-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((CAST(NEW.subject_key AS INTEGER)-s.ordinal_first)%8)%4))&1=1 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations k WHERE k.manifest_id=f.manifest_id)))))
 OR (NEW.expected_seq=-1 AND (NEW.kind IN ('walk','hold') OR NEW.x0<>NEW.x OR NEW.y0<>NEW.y OR EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key)))
 OR (NEW.expected_seq>=0 AND NOT EXISTS(SELECT 1 FROM world63_family_npc_crossings_v1 t JOIN world63_family_npc_journeys_v1 j USING(route,actor)
 JOIN society_npc_economic_principals p ON p.principal_key=j.actor JOIN world63_family_vehicle_live_v1 l ON l.owner=j.actor AND l.vehicle_id=j.vehicle_id
 JOIN world63_formal_motion_heads h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.subject_kind='generated-npc'
  AND h.subject_key=NEW.subject_key AND h.cid=p.cid AND h.generation=p.generation
 JOIN society_receipts s ON s.actor=t.actor AND s.request_id=t.request
 WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND CAST(p.ordinal AS TEXT)=NEW.subject_key
 AND NEW.subject_kind='generated-npc' AND p.cid=NEW.cid AND p.generation=NEW.generation
 AND j.topology=NEW.topology_hash AND j.vehicle_id=json_extract(p.actor_json,'$.caravan.vehicleInstanceId')
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=j.manifest_id) AND NEW.kind='verified-arrival-anchor' AND t.phase='park' AND s.command='npc-vehicle-park'
  AND NEW.expected_seq>=0 AND NEW.request_id=t.request AND NEW.source_receipt=t.request
  AND h.seq=t.foot_seq AND h.seq=NEW.expected_seq AND h.last_request=t.foot_request
  AND h.topology_hash=NEW.topology_hash AND h.x=NEW.x0 AND h.y=NEW.y0
  AND NEW.real_ms=t.real_ms AND NEW.real_ms>h.real_ms AND NEW.world_ms=s.world_ms AND NEW.world_ms>=h.world_ms
  AND NEW.world_version=s.version AND NEW.world_version>=h.world_version
  AND l.stage='driving' AND l.seq=t.step AND l.grant_request='vehicle-out-'||j.route
  AND t.parking=json_extract(p.actor_json,'$.caravan.vehicleParking')
  AND json_extract(t.parking,'$.footHead.receiptId')=NEW.request_id
  AND json_extract(t.parking,'$.footHead.position[0]')=NEW.x AND json_extract(t.parking,'$.footHead.position[1]')=NEW.y) AND (NEW.kind NOT IN ('walk','hold') OR (NEW.subject_kind<>'player' AND NOT EXISTS(SELECT 1 FROM world63_family_npc_steps_v1 s JOIN world63_family_market_v1 a USING(approval)
 JOIN society_pop_members m ON m.epoch_id=a.epoch_id AND m.epoch_at=a.epoch_at AND m.ordinal=a.ordinal
 JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal
 WHERE s.request_id=NEW.request_id AND s.digest=NEW.payload_hash
  AND NEW.subject_kind='generated-npc' AND a.source_kind='generated-npc'
  AND a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND CAST(a.ordinal AS TEXT)=NEW.subject_key
  AND m.cid=a.cid AND p.cid=a.cid AND a.cid=NEW.cid AND m.generation=a.generation AND p.generation=a.generation
  AND a.generation=NEW.generation AND json_extract(m.current_json,'$.household')=a.household_id
  AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.age')>=18
  AND json_extract(m.current_json,'$.attendance.duty') IS NOT 'on-duty'
  AND json_extract(p.actor_json,'$.caravan') IS NULL
  AND a.issued_version<=NEW.world_version AND a.issued_ms<=NEW.world_ms AND a.until_ms>NEW.world_ms
  AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=a.manifest_id)
  AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 WHERE approval=a.approval)
  AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE approval=a.approval)) AND NOT EXISTS(SELECT 1 FROM world63_family_npc_pickups_v1 a JOIN world63_family_npc_journeys_v1 j USING(route)
 JOIN society_npc_economic_principals p ON p.principal_key=j.actor WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND CAST(p.ordinal AS TEXT)=NEW.subject_key
 AND NEW.subject_kind='generated-npc' AND p.cid=NEW.cid AND p.generation=NEW.generation
 AND j.topology=NEW.topology_hash AND j.vehicle_id=json_extract(p.actor_json,'$.caravan.vehicleInstanceId')
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=j.manifest_id)
 AND a.request=NEW.request_id AND a.digest=NEW.payload_hash AND NEW.kind='hold'
 AND NEW.source_receipt='direction:hold' AND j.first_ms<=NEW.world_ms AND NEW.world_ms<j.until_ms
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.status')='parked'
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.revision')=j.parking_revision
 AND NOT EXISTS(SELECT 1 FROM world63_family_npc_road_cancellations_v1 c WHERE c.route=j.route)
 AND NOT EXISTS(SELECT 1 FROM world63_family_npc_crossings_v1 t WHERE t.route=j.route)) AND NOT EXISTS(SELECT 1 FROM world63_family_npc_care_v1 c JOIN society_npc_economic_principals p ON p.principal_key=c.actor
 WHERE c.request_id=NEW.request_id AND c.hold_hash=NEW.payload_hash AND NEW.kind='hold' AND NEW.source_receipt='direction:hold'
  AND NEW.expected_seq>0 AND NEW.x=NEW.x0 AND NEW.y=NEW.y0
  AND NEW.subject_kind='generated-npc' AND NEW.subject_key=CAST(p.ordinal AS TEXT) AND NEW.cid=p.cid
  AND NEW.generation=p.generation AND NEW.epoch_id=p.epoch_id AND NEW.epoch_at=p.epoch_at
  AND c.version=NEW.world_version AND c.world_ms=NEW.world_ms AND p.actor_revision=c.actor_revision
  AND json_extract(p.actor_json,'$.caravan.vehicleInstanceId')=c.vehicle AND json_extract(p.actor_json,'$.caravan.plate')=c.plate
 AND json_extract(p.actor_json,'$.caravan.condition')=c.prior_condition AND json_extract(p.actor_json,'$.caravan.vehicleParking.status')='parked'
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.revision')=c.parking_revision AND json_extract(p.actor_json,'$.caravan.vehicleParking.key')=c.bay
 AND json_extract(p.actor_json,'$.caravan.city')=c.city AND json_extract(p.actor_json,'$.caravan.rentedUntil') IS NULL AND json_extract(p.actor_json,'$.caravan.vehicleParking.kind')='depot')) OR NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key AND h.seq=NEW.expected_seq AND h.cid=NEW.cid AND h.generation=NEW.generation AND (h.topology_hash=NEW.topology_hash OR (NEW.kind='hold' AND NEW.source_receipt='static-reanchor-v2:'||NEW.request_id)) AND h.x=NEW.x0 AND h.y=NEW.y0 AND (NEW.real_ms>h.real_ms OR (NEW.kind='walk' AND NEW.real_ms=h.real_ms AND substr(NEW.source_receipt,1,20)='direction-intent-v1:' AND json_valid(('["'||replace(NEW.source_receipt,':','","')||'"]')) AND json_array_length(('["'||replace(NEW.source_receipt,':','","')||'"]'))=6 AND json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[0]')='direction-intent-v1' AND json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[1]') IN ('north','south','east','west') AND CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[2]') AS INTEGER)>=0 AND CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[3]') AS INTEGER)-CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[2]') AS INTEGER) BETWEEN 800 AND 2000 AND NEW.real_ms-CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[3]') AS INTEGER) BETWEEN 0 AND 8000 AND CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[4]') AS INTEGER)=800 AND CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[5]') AS REAL)>0 AND CAST(CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[5]') AS REAL)*800/1000 AS INTEGER) BETWEEN 1 AND 80 AND (((json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[1]')='north' AND NEW.x=NEW.x0 AND NEW.y0-NEW.y=CAST(CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[5]') AS REAL)*800/1000 AS INTEGER)) OR (json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[1]')='south' AND NEW.x=NEW.x0 AND NEW.y-NEW.y0=CAST(CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[5]') AS REAL)*800/1000 AS INTEGER)) OR (json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[1]')='east' AND NEW.y=NEW.y0 AND NEW.x-NEW.x0=CAST(CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[5]') AS REAL)*800/1000 AS INTEGER)) OR (json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[1]')='west' AND NEW.y=NEW.y0 AND NEW.x0-NEW.x=CAST(CAST(json_extract(('["'||replace(NEW.source_receipt,':','","')||'"]'),'$[5]') AS REAL)*800/1000 AS INTEGER)))) AND EXISTS(SELECT 1 FROM world63_formal_motion_receipts z WHERE z.epoch_id=h.epoch_id AND z.epoch_at=h.epoch_at AND z.subject_kind=h.subject_kind AND z.subject_key=h.subject_key AND z.cid=h.cid AND z.generation=h.generation AND z.request_id=h.last_request AND z.request_id LIKE 'direction-atomic-hold:%' AND z.expected_seq=h.seq-1 AND z.kind='hold' AND z.x=z.x0 AND z.y=z.y0 AND z.x=h.x AND z.y=h.y AND z.real_ms=h.real_ms AND z.topology_hash=h.topology_hash AND z.source_receipt=NEW.source_receipt))) AND (NEW.kind='hold' AND NEW.x=NEW.x0 AND NEW.y=NEW.y0 OR NEW.kind='walk' AND NEW.real_ms-h.real_ms<=2000) AND NEW.world_ms>=h.world_ms AND NEW.world_version>=h.world_version)));
END;
