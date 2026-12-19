// Isolated, in-memory producer/read source for synthetic fixture events.
// No official registry, production D1, mortality, player or custody transfer.
const source='world63-native-birth-receipts-v1';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const int=x=>Number.isSafeInteger(x)&&x>=0;
const wait=code=>({status:'waiting',code});

export function openIsolatedBirthStorage(db,mode){
 if(mode!=='isolated-npc-native-birth-storage-v1'||db.prepare('PRAGMA database_list').all().some(x=>x.file))
  throw Error('in-memory isolated reader/writer required');
 db.exec(`
  CREATE TABLE IF NOT EXISTS birth_world(world TEXT NOT NULL,epoch TEXT NOT NULL,version INTEGER NOT NULL,
   through INTEGER NOT NULL,last_ms INTEGER NOT NULL, PRIMARY KEY(world,epoch));
  CREATE TABLE IF NOT EXISTS registrar_event(id TEXT PRIMARY KEY,world TEXT NOT NULL,epoch TEXT NOT NULL,
   source_sequence INTEGER NOT NULL,type TEXT NOT NULL,status TEXT NOT NULL,cid TEXT NOT NULL,city TEXT NOT NULL,
   occurred_ms INTEGER NOT NULL,custody TEXT,UNIQUE(world,epoch,source_sequence));
  CREATE TABLE IF NOT EXISTS birth_event(world TEXT NOT NULL,epoch TEXT NOT NULL,sequence INTEGER NOT NULL,
   source_event TEXT NOT NULL UNIQUE,cid TEXT NOT NULL,city TEXT NOT NULL,world_ms INTEGER NOT NULL,custody TEXT NOT NULL,
   PRIMARY KEY(world,epoch,sequence),UNIQUE(world,epoch,cid));
  CREATE TABLE IF NOT EXISTS birth_close(world TEXT NOT NULL,epoch TEXT NOT NULL,version INTEGER NOT NULL,
   through INTEGER NOT NULL,receipt TEXT NOT NULL UNIQUE,PRIMARY KEY(world,epoch,version));
 `);
 const upstream=db.prepare('SELECT * FROM registrar_event WHERE id=?');
 const head=db.prepare('SELECT version,through,last_ms FROM birth_world WHERE world=? AND epoch=?');
 const receipt=db.prepare(`SELECT c.receipt,c.version,e.sequence,e.cid FROM birth_event e JOIN birth_close c
  ON c.world=e.world AND c.epoch=e.epoch AND c.through=e.sequence WHERE e.source_event=?`);
 const cas=db.prepare('UPDATE birth_world SET version=?,through=?,last_ms=? WHERE world=? AND epoch=? AND version=? AND through=?');
 const birth=db.prepare('INSERT INTO birth_event VALUES(?,?,?,?,?,?,?,?)');
 const close=db.prepare('INSERT INTO birth_close VALUES(?,?,?,?,?)');
 const snapshot=db.prepare(`SELECT c.receipt,w.version,w.through FROM birth_world w JOIN birth_close c
  ON c.world=w.world AND c.epoch=w.epoch AND c.version=w.version AND c.through=w.through WHERE w.world=? AND w.epoch=?`);
 const range=db.prepare(`SELECT sequence,source_event AS receiptId,cid,city AS cityId,world_ms AS worldMs,custody
  FROM birth_event WHERE world=? AND epoch=? AND sequence>? AND sequence<=? ORDER BY sequence LIMIT 2049`);
 function recordPreviouslyRegisteredBirth({eventId,worldId,epochId,expectedVersion,verifiedWorldMs}={}){
  if(![eventId,worldId,epochId].every(id)||!int(expectedVersion)||!int(verifiedWorldMs))return wait('invalid-request');
  db.exec('BEGIN IMMEDIATE');
  try{
   const event=upstream.get(eventId);
   if(!event||event.world!==worldId||event.epoch!==epochId||event.type!=='npc.birth.occurred'||
      event.status!=='registrar-committed'||!id(event.cid)||!id(event.city)||!id(event.custody)||
      !int(event.occurred_ms)||event.occurred_ms>verifiedWorldMs){
    db.exec('ROLLBACK');return wait('unconfirmed-original-birth');
   }
   const prior=receipt.get(eventId);
   if(prior){db.exec('ROLLBACK');return {...prior,status:'already-recorded'}}
   const current=head.get(worldId,epochId);
   if(!current||current.version!==expectedVersion||current.version>=Number.MAX_SAFE_INTEGER||current.through>=Number.MAX_SAFE_INTEGER){
    db.exec('ROLLBACK');return wait('stale-world-version');
   }
   if(event.source_sequence!==current.through+1||event.occurred_ms<current.last_ms){
    db.exec('ROLLBACK');return wait('birth-cursor-gap');
   }
   const sequence=current.through+1,version=current.version+1,commitReceipt=eventId;
   if(cas.run(version,sequence,event.occurred_ms,worldId,epochId,expectedVersion,current.through).changes!==1){
    db.exec('ROLLBACK');return wait('stale-world-version');
   }
   birth.run(worldId,epochId,sequence,eventId,event.cid,event.city,event.occurred_ms,event.custody);
   close.run(worldId,epochId,version,sequence,commitReceipt);
   db.exec('COMMIT');
   return {status:'recorded',receipt:commitReceipt,version,sequence,cid:event.cid};
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function readClosedBirthWindow({worldId,epochId,after,limit}={}){
  if(!id(worldId)||!id(epochId)||!int(after)||!int(limit)||limit<1||limit>2048)return null;
  db.exec('BEGIN');
  try{
   const s=snapshot.get(worldId,epochId);
   if(!s||s.through<after||s.through-after>limit){db.exec('ROLLBACK');return null}
   const rows=range.all(worldId,epochId,after,s.through).map(r=>({...r,worldId,epochId,type:'birth.committed',
    actorKind:'npc',state:'available'}));
   if(rows.length!==s.through-after||rows.some((r,i)=>r.sequence!==after+i+1)){db.exec('ROLLBACK');return null}
   db.exec('ROLLBACK');
   return {source,worldId,epochId,after,through:s.through,worldVersion:s.version,commitReceipt:s.receipt,complete:true,rows};
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function verifyCommittedWindow(page){
  const s=readClosedBirthWindow({worldId:page?.worldId,epochId:page?.epochId,after:page?.after,limit:2048});
  return s!==null&&JSON.stringify(s)===JSON.stringify(page);
 }
 return {recordPreviouslyRegisteredBirth,readClosedBirthWindow,verifyCommittedWindow};
}
