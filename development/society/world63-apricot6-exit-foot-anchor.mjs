// Only an isolated control owner may read this committed first foot anchor.
// It is neither a public location API nor a fallback to visual presence.
const text=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const nat=v=>Number.isSafeInteger(v)&&v>=0;

export function makeApricot6ExitFootAnchor({owner,enabled=false}={}){
 return async function read(db,scope){
  if(enabled!==true||owner===null||typeof owner!=='object'||!db?.prepare||
     !text(scope?.uid)||!text(scope.cid)||!nat(scope.generation)||scope.generation===0||
     !text(scope.worldEpoch)||!text(scope.topologyVersion)||scope.restricted!==false)return null;
  let row;
  try{
   row=await db.prepare(`WITH epoch(id) AS(
    SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END
    FROM society_receipts WHERE actor='' AND delta=0 AND (
     (request_id='national-initial-world.formal.v1' AND version=1) OR
     (request_id='national-initial-world.formal.v2' AND version=2))
    ORDER BY version DESC LIMIT 1)
   SELECT c.control_revision,c.frame_revision,c.blocker_revision,c.clock_revision,c.motion_ms,c.world_ms,
    c.last_landing_x AS x,c.last_landing_y AS y
   FROM world63_apricot6_motion_control c
   JOIN epoch ON epoch.id=c.world_epoch
   JOIN society_world w ON w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2
   JOIN society_entities role ON role.kind='people' AND role.entity_id=c.uid AND role.revision<=w.version
   JOIN world63_apricot6_exit_motion m ON m.uid=c.uid AND m.cid=c.cid AND m.generation=c.generation
    AND m.world_epoch=c.world_epoch AND m.topology_version=c.topology_version AND m.locomotion='street-foot'
    AND m.motion_ms=c.motion_ms AND m.world_ms=c.world_ms AND m.clock_revision=c.clock_revision
    AND m.landing_x=c.last_landing_x AND m.landing_y=c.last_landing_y
   JOIN world63_apricot6_control_exits e ON e.receipt_id=m.control_exit_id AND e.receipt_id=m.exit_commit_id
    AND e.controller_revision=c.control_revision AND e.frame_revision=c.frame_revision
    AND e.blocker_revision<=c.blocker_revision
   JOIN world63_apricot6_exit_commit x ON x.seat_id=e.receipt_id AND x.motion_ms=m.motion_ms
   JOIN world63_apricot6_active_seats s ON s.receipt_id=e.receipt_id AND s.uid=c.uid AND s.cid=c.cid
    AND s.generation=c.generation AND s.world_epoch=c.world_epoch AND s.topology_version=c.topology_version
    AND s.revoked_motion_ms=m.motion_ms
   WHERE c.uid=?1 AND c.cid=?2 AND c.generation=?3 AND c.world_epoch=?4 AND c.topology_version=?5
    AND c.locomotion='street-foot' AND c.receipt_id IS NULL
    AND json_type(role.body,'$.cid')='text' AND json_extract(role.body,'$.cid')=?2
    AND json_type(role.body,'$.generation')='integer' AND json_extract(role.body,'$.generation')=?3
    AND COALESCE(json_type(role.body,'$.incident'),'null')='null'
    AND COALESCE(json_extract(role.body,'$.lifeStatus'),'')<>'deceased'
    AND COALESCE(json_extract(role.body,'$.deceased'),0)=0
    AND COALESCE(json_extract(role.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')`)
    .bind(scope.uid,scope.cid,scope.generation,scope.worldEpoch,scope.topologyVersion).first();
  }catch{return null}
  if(![row?.x,row?.y].every(Number.isFinite)||
     ![row.control_revision,row.frame_revision,row.blocker_revision,row.clock_revision,row.motion_ms,row.world_ms].every(nat))
   return null;
  return Object.freeze({owner,uid:scope.uid,cid:scope.cid,generation:scope.generation,worldEpoch:scope.worldEpoch,
   topologyVersion:scope.topologyVersion,direction:null,controlRevision:row.control_revision,
   frameRevision:row.frame_revision,blockerRevision:row.blocker_revision,clockRevision:row.clock_revision,
   motionMs:row.motion_ms,worldMs:row.world_ms,x:row.x,y:row.y});
 };
}
