import {DatabaseSync} from 'node:sqlite';
// Test stand-in for the host's conditional batch API. No formal schema.
// Connections reopen a private temporary SQLite file across restarts.
export function temporaryStore(file,current){
 const db=new DatabaseSync(file);
 db.exec('CREATE TABLE IF NOT EXISTS isolated_points(id TEXT PRIMARY KEY, owner INTEGER, version INTEGER, cursor INTEGER, event INTEGER, revision INTEGER, hint TEXT)');
 const read=db.prepare('SELECT hint FROM isolated_points WHERE id=?');
 const put=db.prepare(`INSERT INTO isolated_points VALUES (?,?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET owner=excluded.owner,version=excluded.version,
   cursor=excluded.cursor,event=excluded.event,revision=excluded.revision,hint=excluded.hint
  WHERE excluded.event>=event AND excluded.revision>=revision AND
    (excluded.owner>owner OR excluded.owner=owner AND (excluded.version>version OR
     excluded.version=version AND excluded.cursor>cursor))`);
 return {
  read:key=>JSON.parse(read.get(key)?.hint??'null'),
  changed:()=>db.prepare('SELECT total_changes() AS n').get().n,
  persist(records){
   db.exec('BEGIN IMMEDIATE');
   try{
    const status=records.map(p=>{
     if(!current(p))return 'superseded';
     return put.run(p.id,p.owner,p.version,p.cursor,p.mark.event,p.mark.revision,JSON.stringify(p)).changes?
      'saved':'superseded';
    });
    db.exec('COMMIT');return status;
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  close:()=>db.close()
 };
}
