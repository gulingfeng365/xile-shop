import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import identity from '../../v47/telecom-admin-credentials/multi-sim-v1/self-service.identity.mjs';
import telecom from '../../telecom-carriers/sim-dark-worker.mjs';

const account='../../v47/telecom-admin-credentials/multi-sim-v1/';
const carriers='../../telecom-carriers/';
const load=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const origin='https://xn--fjqs1p.shop'; // Request objects are dispatched in-process, never to the network.
const hash=async token=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
function adapter(db){
 const prepare=(sql,params=[])=>{
  // Cloudflare-style numbered positional parameters can occur repeatedly.
  const positions=[];
  const query=sql.replace(/\?(\d+)/g,(_,n)=>{positions.push(Number(n)-1);return '?'});
  const values=positions.length?positions.map(i=>params[i]):params;
  const compiled=db.prepare(query);
  return {bind:(...v)=>prepare(sql,v),first:async()=>compiled.get(...values)??null,
   all:async()=>({success:true,results:compiled.all(...values)}),
   run:async()=>({success:true,meta:{changes:Number(compiled.run(...values).changes)}})};
 };
 return {prepare,withSession(){return this;},async batch(statements){
  db.exec('BEGIN IMMEDIATE');
  try{
   const results=[];
   for(const s of statements)results.push(await s.run());
   db.exec('COMMIT');return results;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }};
}

export async function createFixture(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const file of ['test-accounts-base.sql','telecom-admin-credentials.sql','multi-carrier-sim-registry.sql'])db.exec(load(account+file));
 db.exec(`CREATE TABLE wallet_ledger(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),amount INTEGER,kind TEXT,
  reference_id TEXT,description TEXT,created_at TEXT,UNIQUE(user_id,kind,reference_id))`);
 for(const file of ['prepaid-billing.sql','sim-prepaid-billing.sql','sim-sms.sql'])db.exec(load(carriers+file));
 const now=new Date().toISOString(),d1=adapter(db),identityEnv={XILE_DB:d1,XILE_OWNER_UID:'test-operator'},billingEnv={ACCOUNTS:d1};
 const sessions={};
 for(const [name,uid] of [['west',1],['east',2]]){
  const token=crypto.randomUUID(),user='fiction-'+name;sessions[name]={token,user};
  db.prepare('INSERT INTO users(id,username,password_salt,password_hash,created_at,balance) VALUES(?,?,?,?,?,?)').run(user,name,'fixture','fixture',now,10);
  db.prepare('INSERT INTO player_uids(public_uid,user_id) VALUES(?,?)').run(uid,user);
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),user,'2090-01-01T00:00:00.000Z',now);
 }
 async function dispatch(who,path,method,body){
  if(!Object.hasOwn(sessions,who))return Response.json({error:'AUTH_REQUIRED'},{status:401});
  const headers={'content-type':'application/json',Origin:origin,Cookie:'__Host-xile_session='+sessions[who].token};
  const req=new Request(origin+path,{method,headers,...(method==='POST'?{body:JSON.stringify(body)}:{})});
  return path==='/api/telecom'?identity.fetch(req,identityEnv):telecom.fetch(req,billingEnv);
 }
 async function call(who,path,body){
  const r=await dispatch(who,path,body?'POST':'GET',body);
  return {status:r.status,data:await r.json()};
 }
 const success=async(...args)=>{const x=await call(...args);assert.equal(x.status,200,JSON.stringify(x.data));return x.data;};
 const activate=(who,carrierId)=>success(who,'/api/telecom',{action:'apply-sim',carrierId,requestId:crypto.randomUUID()});
 for(const who of Object.keys(sessions)){
  await success(who,'/api/telecom',{action:'apply-id',requestId:crypto.randomUUID()});
  await activate(who,'federal');
 }
 return {db,now,sessions,call,success,dispatch,activate};
}
