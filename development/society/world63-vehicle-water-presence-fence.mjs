// Only the original two ephemeral presence/outfit writes. The mapping
// lookup can await a signed district, so fence against the exact title,
// role and previous motion read before that lookup. Batch is atomic;
// stale data must not publish even an otherwise valid geometry sample.
export async function writeWaterFencedPresence(db,user,own,{room,x,y,vehicle,stamp,detail},nativePosition=false,station=false){
 if(!db?.batch||!own)throw Error('water presence fence unavailable');
 const owner=`EXISTS(SELECT 1 FROM society_entities e WHERE e.kind='people' AND e.entity_id=?
   AND json_extract(e.body,'$.cid') IS ? AND json_extract(e.body,'$.generation') IS ?
   AND json_extract(e.body,'$.caravan') IS ?)`;
 const prior=`(SELECT json_extract(detail,'$.drive') FROM society_outfits WHERE actor=?) IS ?`+
   (nativePosition?` AND (SELECT json_extract(detail,'$.nativePositionDrive') FROM society_outfits WHERE actor=?) IS ?
    AND (SELECT json_extract(detail,'$.nativePositionArrival') FROM society_outfits WHERE actor=?) IS ?`:'')+
   (station?` AND (SELECT json_extract(detail,'$.registeredMotion') FROM society_outfits WHERE actor=?) IS ?`:'');
 const role=[user,own.cid??null,own.generation??null,own.caravan??null],motion=[user,own.drive??null,
   ...(nativePosition?[user,own.nativePositionDrive??null,user,own.nativePositionArrival??null]:[]),
   ...(station?[user,own.registeredMotion??null]:[])];
 const first=db.prepare(`INSERT INTO society_presence
   SELECT ?,?,?,?,?,?,? WHERE ${owner}
   AND (SELECT seen FROM society_presence WHERE actor=?) IS ? AND ${prior}
   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,
   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias`)
   .bind(user,crypto.randomUUID(),room,x,y,Number(vehicle),stamp,...role,user,own.seen??null,...motion);
 // SQLite changes() is connection-local and the D1 batch is one ordered
 // SQLite transaction. A failed first CAS cannot update outfit state.
 const second=db.prepare(`INSERT INTO society_outfits
   SELECT ?,? WHERE changes()=1 AND ${owner} AND ${prior}
   AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=? AND seen=?)
   ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail`)
   .bind(user,JSON.stringify(detail),...role,...motion,user,room,x,y,Number(vehicle),stamp);
 const [result]=await db.batch([first,second]);
 const row=result?.results?.[0];
 if(typeof row?.alias!=='string')throw Error('water presence changed');
 return row;
}

// Fence the original receipt against an equally fresh, unchanged position
// after an asynchronous surveyed-map load. The existing receipt-version
// guard aborts the whole owner state transaction on a failed condition.
export function waterCommandFence(user,at,notBefore){
 if(!at||!Number.isSafeInteger(at.seen)||!Number.isSafeInteger(notBefore))throw Error('water command position unavailable');
 return {sql:`EXISTS(SELECT 1 FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
     WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=? AND p.seen>=? AND p.seen>?
       AND json_extract(o.detail,'$.style') IS ? AND json_extract(o.detail,'$.angle') IS ?)`,
  bind:[user,at.room,at.x,at.y,Number(at.vehicle),at.seen,notBefore,at.style??null,at.angle??null]};
}
