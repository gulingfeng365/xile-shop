import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {handleBirthTrial} from '../development/society/birth-trial.mjs';
const {addresses,plans}=JSON.parse(readFileSync(process.argv[2]));
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE users(id,username,created_at);
CREATE TABLE society_entities(kind,entity_id,revision,body);
CREATE TABLE society_presence(actor,room,x,y,seen);
CREATE TABLE society_receipts(actor);CREATE TABLE society_world(singleton,version);
INSERT INTO society_world VALUES(1,42)`);
for(let i=0;i<37;i++){
 db.prepare('INSERT INTO users VALUES(?,?,?)').run(String(i),'trial'+i,'today');
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(String(i),JSON.stringify({cid:'id'+i,generation:1,history:[]}))
}
const env={XILE_DB:{prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args)})})}};
for await(const line of createInterface({input:process.stdin})){
 const [id,url,body]=JSON.parse(line);
 const req=new Request(url,body?{method:'POST',body,headers:{origin:'https://trial.invalid','Content-Type':'application/json'}}:{});
 const r=await handleBirthTrial(req,env,String(id),addresses,['trial'+id,'today'],{plans,index:addresses.map(r=>r[6])});
 console.log(JSON.stringify([r.status,r.headers.get('Content-Type'),await r.text()]))
}
