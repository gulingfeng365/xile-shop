// DDL for a reviewed installation alongside the regional and parked fences.
// No automatic migration. All identifiers and paths are fixed server constants.
const registered="json_extract(@.detail,'$.registeredMotion')";
const parking="json_extract(@.body,'$.caravan.vehicleParking')";
const rules=[
 {table:'society_presence',key:['actor'],categories:['ordinary-street'],
  active:"@.room='street'",x:'@.x',y:'@.y',fields:['@.room','@.x','@.y','@.vehicle','@.seen']},
 {table:'society_outfits',key:['actor'],categories:['private-commercial-moving'],
  active:registered+' IS NOT NULL',pose:registered,fields:[registered]},
 {table:'society_entities',key:['kind','entity_id'],categories:['private-commercial-moving','registered-parked'],
  active:"@.kind='people' AND "+parking+' IS NOT NULL',pose:parking,
  fields:["json_extract(@.body,'$.caravan')","json_extract(@.body,'$.cid')","json_extract(@.body,'$.generation')"]},
 {table:'world63_bus_motion',key:['uid','cid','generation','world_epoch'],categories:['ordinary-street'],
  active:'@.lease IS NULL',x:'@.x',y:'@.y',fields:['@.lease','@.receipt','@.x','@.y']},
 {table:'world63_bus_vehicle_frames',key:['world_epoch','vehicle_id'],categories:['public-transit'],
  active:'1',x:"json_extract(@.body,'$.x')",y:"json_extract(@.body,'$.y')",fields:['@.capture_id','@.body']},
 {table:'society_world',key:['singleton'],categories:['closures-signals','private-commercial-moving'],
  active:'1',fields:['trafficOrders','assemblies','couriers','works','armorySignals'].map(k=>"json_extract(@.body,'$."+k+"')")}
];

const ref=(expr,name)=>expr.replaceAll('@.',name+'.');
function touched(rule,event){
 const {active,table,key,fields,pose}=rule;
 // INSERT OR REPLACE in storage.mjs can silently remove the old row with
 // recursive triggers disabled. Inspect it BEFORE insertion, including its
 // old position even when the replacement no longer has a vehicle.
 const previous=event==='INSERT'?'prior':'OLD';
 const names=event==='DELETE'?['OLD']:[previous,'NEW'];
 const enabled=n=>n==='prior'?'(prior.'+key[0]+' IS NOT NULL AND '+ref(active,n)+')':'('+ref(active,n)+')';
 const relevant=names.map(enabled).join(' OR ');
 const changed=event==='DELETE'?'1':[...fields,...key.map(k=>'@.'+k)]
  .map(f=>ref(f,previous)+' IS NOT '+ref(f,'NEW')).join(' OR ');
 const conditions=['('+relevant+')','('+changed+')'];
 if(rule.x||pose){
  // Bound the whole translation, not just its endpoints. Unknown coordinates
  // invalidate the category conservatively. 1536 covers the diagonal of a
  // 1024 x 1024 half-extent hull even during rotation.
  const axes=['x','y'].map(axis=>{
   const expr=rule[axis]??"json_extract("+pose+",'$.pose."+axis+"')";
   const values=names.map(n=>ref(expr,n));
   const bad=values.map((v,i)=>"(("+enabled(names[i])+") AND typeof("+v+") NOT IN('integer','real'))");
   const range=values.length===1?values[0]:values.map((v,i)=>
    'CASE WHEN '+enabled(names[i])+' THEN '+v+' ELSE '+values[1-i]+' END').join(',');
   const lo=values.length===1?range:'min('+range+')',hi=values.length===1?range:'max('+range+')';
   return {bad,hit:'min_'+axis+'<='+hi+'+1536 AND max_'+axis+'>='+lo+'-1536'};
  });
  conditions.push('('+[...axes.flatMap(a=>a.bad),axes.map(a=>a.hit).join(' AND ')].join(' OR ')+')');
 }
 const where=conditions.join(' AND ');
 if(event!=='INSERT')return where;
 const join=key.map(k=>'prior.'+k+'=NEW.'+k).join(' AND ');
 return 'EXISTS(SELECT 1 FROM (SELECT 1) LEFT JOIN '+table+' prior ON '+join+' WHERE '+where+')';
}

export function regionalWriterDDL(){
 // Reserve a read generation per active cell BEFORE consulting any source.
 // Writers also invalidate the first observation, before any frame exists.
 const sql=[`CREATE TABLE world63_region_observation_v1(
  epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,cell_key TEXT NOT NULL,
  min_x INTEGER NOT NULL,max_x INTEGER NOT NULL,min_y INTEGER NOT NULL,max_y INTEGER NOT NULL,
  token TEXT NOT NULL,valid INTEGER NOT NULL CHECK(valid IN(0,1)),
  PRIMARY KEY(epoch_id,epoch_at,cell_key))`,
  `CREATE INDEX world63_region_pending_v1 ON world63_region_observation_v1(valid,min_x,max_x,min_y,max_y)`,
  `CREATE TRIGGER world63_region_observe_motion_v1 AFTER INSERT ON world63_formal_motion_receipts BEGIN
    UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1
     AND epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at
     AND min_x<=max(NEW.x0,NEW.x)+14 AND max_x>=min(NEW.x0,NEW.x)-14
     AND min_y<=max(NEW.y0,NEW.y)+14 AND max_y>=min(NEW.y0,NEW.y)-14;
   END`];
 for(const rule of rules)for(const event of ['INSERT','UPDATE','DELETE']){
  const categories=rule.categories.map(c=>"'"+c+"'").join(',');
  // Changing a valid watermark invokes #1016's lease guard and invalidates
  // its frame head in this same transaction. An active lease aborts the batch.
  sql.push(`CREATE TRIGGER world63_writer_${rule.table}_${event.toLowerCase()}_v1
   BEFORE ${event} ON ${rule.table} BEGIN
    UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND ${touched(rule,event)};
    UPDATE world63_region_source_watermark_v1 SET valid=0
    WHERE valid=1 AND category IN (${categories}) AND ${touched(rule,event)};
   END`);
 }
 return sql;
}

// Called by the coordinator after resolving real tile bounds. An overlapping
// collector supersedes the prior token. Failed reads leave no valid frame.
export async function beginObservation(db,scope,tiles){
 const token=crypto.randomUUID();
 const reserve=db.prepare(`INSERT INTO world63_region_observation_v1 VALUES(?,?,?,?,?,?,?,?,1)
  ON CONFLICT(epoch_id,epoch_at,cell_key) DO UPDATE SET token=excluded.token,valid=1,
  min_x=excluded.min_x,max_x=excluded.max_x,min_y=excluded.min_y,max_y=excluded.max_y`);
 const result=await db.batch(tiles.map(({cellKey,bounds:b})=>reserve.bind(
  scope.epochId,scope.epochAt,cellKey,b[0],b[2],b[1],b[3],token)));
 if(result?.length!==tiles.length||result.some(r=>!r.success))throw Error('observation unavailable');
 return token;
}

export function commitObservation(db,token,frames){
 const rows=[];
 for(const f of frames){
  const {scope:s,bounds:b}=f;
  // The CHECK constraint aborts the entire D1 batch on a lost observation.
  // The watermark subquery rejects a missing observation via NOT NULL valid.
  rows.push(db.prepare(`UPDATE world63_region_observation_v1
   SET valid=CASE WHEN token=? AND valid=1 THEN 0 ELSE -1 END
   WHERE epoch_id=? AND epoch_at=? AND cell_key=?`).bind(token,s.epochId,s.epochAt,f.cellKey));
  for(const source of f.sources){
   rows.push(db.prepare(`INSERT INTO world63_region_source_watermark_v1 VALUES(
    ?,?,?,?, ?,?,?,?, (SELECT 1 FROM world63_region_observation_v1 WHERE token=? AND epoch_id=? AND epoch_at=? AND cell_key=? AND valid=0),
    ?,?,?,?, ?,?,?,?,?, ?,?,?,?)
    ON CONFLICT(epoch_id,epoch_at,cell_key,category) DO UPDATE SET
     source_owner=excluded.source_owner,source_revision=excluded.source_revision,
     receipt_id=excluded.receipt_id,source_digest=excluded.source_digest,valid=1,
     min_x=excluded.min_x,max_x=excluded.max_x,min_y=excluded.min_y,max_y=excluded.max_y,
     city=excluded.city,topology_hash=excluded.topology_hash,world_version=excluded.world_version,
     world_ms=excluded.world_ms,clock_revision=excluded.clock_revision,
     from_real_ms=excluded.from_real_ms,through_real_ms=excluded.through_real_ms,
     from_motion_ms=excluded.from_motion_ms,motion_ms=excluded.motion_ms`).bind(
    s.epochId,s.epochAt,f.cellKey,source.category,source.sourceOwner,source.sourceRevision,
    source.receiptId,source.sourceDigest,token,s.epochId,s.epochAt,f.cellKey,
    b[0],b[2],b[1],b[3],s.city,s.topologyHash,s.worldVersion,s.worldMs,s.clockRevision,
    f.fromRealMs,f.throughRealMs,f.fromMotionMs,f.motionMs));
  }
 }
 return rows;
}
