// Isolated SQLite adapter only. Never passed through the Worker bundle.
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {fixture} from '../official/isolated.mjs';
const source=k=>readFileSync(new URL(k,import.meta.url),'utf8');
export const migrations=source('./operations.sql');
export function emulate(db){
 const prepare=sql=>{
  const order=[];
  const stmt=db.prepare(sql.replace(/\?(\d+)/g,(_,n)=>{order.push(Number(n)-1);return '?'}));
  const bind=(...a)=>{
   const v=order.length?order.map(i=>a[i]):a;
   return {async first(){return stmt.get(...v)??null},
    async all(){return {success:true,results:stmt.all(...v)}},
    runIsolated:()=>({success:true,results:stmt.all(...v)})};
  };
  return {bind,...bind()};
 };
 return {prepare,async batch(stmts){
  db.exec('BEGIN');
  try{
   const results=stmts.map(q=>q.runIsolated());db.exec('COMMIT');return results;
  }catch(error){db.exec('ROLLBACK');throw error}
 }};
}
export function fakeLedger(db){
 db.exec(source('../official/journeys.sql'));
 db.exec(migrations);
 db.exec(migrations);
 db.exec(`CREATE UNIQUE INDEX fake_receipt_key ON society_receipts(actor,request_id);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER CHECK(deposit>=0),frozen INTEGER DEFAULT 0);
 CREATE TRIGGER fake_guard BEFORE INSERT ON society_receipts BEGIN
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=(SELECT version+1 FROM society_world WHERE singleton=1);
 SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta<>0 AND NOT EXISTS(
  SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND deposit+NEW.delta>=0 AND frozen=0);
 END;
 CREATE TRIGGER fake_post AFTER INSERT ON society_receipts WHEN NEW.delta<>0 BEGIN
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor;
 END;`);
 const q=db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('firms',?,5,?)");
 for(let city=0;city<63;city++)q.run(String(12*city+8),JSON.stringify({city,name:'客运试算'+city,
  sector:8,owner:null,hiring:true,open:true,sealed:0,cash:6000,stock:5}));
 return emulate(db);
}
export function ledgerFixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(fixture);
 const d1=fakeLedger(db);
 const one=(sql,...args)=>db.prepare(sql).get(...args);
 const balances=(user='A',id=8)=>Object.values(one(`SELECT b.deposit,json_extract(f.body,'$.cash') cash,w.version
  FROM bank_accounts b CROSS JOIN society_entities f CROSS JOIN society_world w WHERE b.user_id=? AND
  f.kind='firms' AND f.entity_id=?`,user,String(id)));
 const owner=(name='A',seq=1)=>({scope:name.toLowerCase().padStart(64,'0'),user:name,epoch:'epoch',
   key:name.toLowerCase().padStart(64,'0'),seq});
 for(const user of ['A','B','C','D'])db.prepare('INSERT INTO bank_accounts VALUES(?,300,0)').run(user);
 const change=(o,event)=>d1.prepare(`INSERT INTO world63_map_journeys_v1 VALUES(?1,'pin',?2,?3)
  ON CONFLICT(scope) DO UPDATE SET seq=excluded.seq,state_json=excluded.state_json
  WHERE world63_map_journeys_v1.seq=excluded.seq-1 RETURNING seq`).bind(o.key,o.seq,JSON.stringify({
   format:'xl-owner-scene-v1',pin:{revision:'pin'},scope:o.key,posting:event}));
 return {db,d1,change,balances,owner,one};
}
