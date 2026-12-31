// Synthetic only. No caller can supply a database or a production identity.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const fixture=`
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_presence(actor TEXT PRIMARY KEY,room TEXT,x REAL,y REAL,vehicle INTEGER,seen INTEGER);
CREATE TABLE world63_formal_motion_heads(epoch_id TEXT,epoch_at INTEGER,cid TEXT,generation INTEGER,
 subject_kind TEXT,x REAL,y REAL,real_ms INTEGER);
INSERT INTO society_receipts VALUES('','initial-national-world',0,'national-initial-world.formal.v2',2,10000);
INSERT INTO society_world VALUES(1,8,'{"tick":4,"now":12000,"format":2}');
`;
export function database(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(fixture);
 const ddl=readFileSync(new URL('./journeys.sql',import.meta.url),'utf8');
 db.exec(ddl);db.exec(ddl);
 const set=(name,person={})=>{
  db.prepare('INSERT OR IGNORE INTO users VALUES(?)').run(name);
  db.prepare('INSERT OR IGNORE INTO sessions VALUES(?,?,?)').run(sha('isolated-'+name),name,'2099-01-01T00:00:00.000Z');
  if(person)db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)')
   .run('people',name,JSON.stringify({cid:'person-'+name,generation:1,...person}),4);
 };
 const d1={prepare(sql){
  const numbers=[],q=sql.replace(/\?(\d+)/g,(_,n)=>{numbers.push(Number(n)-1);return '?'});
  const st=db.prepare(q);
  return {bind(...args){
    const values=numbers.length?numbers.map(i=>args[i]):args;
    return {async first(){return st.get(...values)??null}};
  }};
 }};
 return {db,d1,set};
}
