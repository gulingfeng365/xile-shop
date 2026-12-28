import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {handleBirthTrial} from '../development/society/birth-trial.mjs';
export const since='2026-12-22T00:00:00.000Z';
export function setup(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,username,created_at);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE shop_admins(uid); CREATE TABLE society_presence(actor,room,x,y,seen);
 CREATE TABLE society_receipts(actor);CREATE TABLE society_world(singleton,version);
 CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 INSERT INTO society_world VALUES(1,42)`);
 for(let i=0;i<42;i++){
  db.prepare('INSERT INTO users VALUES(?,?,?)').run(String(i),'trial'+i,i===41?'2025-01-01':since);
  db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(String(i),JSON.stringify({cid:'id'+i,generation:1,history:[]}))
 }
 const conn={prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args),execute:()=>{
  const st=db.prepare(sql);
  return st.columns().length?{results:st.all(...args)}:{meta:st.run(...args)}
 }})}),batch:queries=>{
  db.exec('BEGIN IMMEDIATE');
  try{const result=queries.map(q=>q.execute());db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }};
 return {db,env:{XILE_DB:conn}}
}
export async function call(env,id,form,catalog=[[0,0,10,401,200,500]],layouts={plans:[[[401,402,403],[0,48,96,144]]],index:[0]},url='https://trial.invalid/open-world/birth-trial?status',supplied){
 const scope=supplied??(form?(await (await call(env,id,null,catalog,layouts)).json()).scope:'');
 const req=new Request(url,form?{method:'POST',body:JSON.stringify(form),headers:{'x-birth-scope':scope,origin:'https://trial.invalid','Content-Type':'application/json'}}:{});
 return handleBirthTrial(req,env,String(id),catalog,null,layouts,since)
}
if(import.meta.main){
 const {addresses,plans}=JSON.parse(readFileSync(process.argv[2])),{env}=setup();
 for await(const line of createInterface({input:process.stdin})){
  const [id,url,body,supplied]=JSON.parse(line);
  const r=await call(env,id,JSON.parse(body),addresses,{plans,index:addresses.map(r=>r[6])},url,supplied);
  console.log(JSON.stringify([r.status,r.headers.get('Content-Type'),await r.text()]))
 }
}
