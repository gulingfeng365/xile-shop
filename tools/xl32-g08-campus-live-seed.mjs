// Produce replayable, synthetic-only initialization statements from the
// approved empty-store bootstrap. No remote DB/API/session access here.
import {DatabaseSync} from 'node:sqlite';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {initializeApprovedSchoolStore} from './xl32-g08-campus-live-store.mjs';
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
const groups=[];
let batching=null;
const isWrite=(raw)=>{const statement=raw.replace(/--[^\n]*(?:\n|$)/g,'').replace(/\/\*[\s\S]*?\*\//g,'');return /^\s*(?:CREATE|DROP|ALTER|INSERT|UPDATE|DELETE|REPLACE)\b/i.test(statement)||/^\s*WITH\b[\s\S]*\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/i.test(statement)};
const prepared=(query,args=[])=>{
 const params=/\?\d+/.test(query)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
 const execute=kind=>{
  const statement=sql.prepare(query),cols=statement.columns();
  const out=kind==='first'?statement.get(...params)??null:kind==='all'||cols.length?{success:true,results:statement.all(...params)}:{success:true,meta:{changes:Number(statement.run(...params).changes)}};
  if(isWrite(query)){const row=[query,args];if(batching)batching.push(row);else groups.push([row])}
  return out;
 };
 return {bind:(...values)=>prepared(query,values),first:()=>execute('first'),all:()=>execute('all'),run:()=>execute('run')};
};
const db={prepare:prepared,batch:list=>{sql.exec('BEGIN IMMEDIATE');batching=[];try{const results=list.map(s=>s.run());sql.exec('COMMIT');groups.push(batching);batching=null;return results}catch(e){sql.exec('ROLLBACK');batching=null;throw e}}};
const id='88880888-4444-4444-8888-888888888851',other='88880888-4444-4444-8888-888888888852';
const created=await initializeApprovedSchoolStore({db,index:Number(process.argv[3]),actualId:id,approvedId:id,existingD1Ids:[other],approved:true});
const tables=sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all().map(x=>x.name);
const digest=db=>Object.fromEntries(tables.map(name=>{const rows=db.prepare('SELECT * FROM '+name).all().sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));return [name,{rows:rows.length,sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex')}]}));
const expected=digest(sql),replay=new DatabaseSync(':memory:');replay.exec('PRAGMA foreign_keys=ON');
for(const group of groups){replay.exec('BEGIN');try{
 for(const [query,args] of group){const params=/\?\d+/.test(query)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;const st=replay.prepare(query);st.columns().length?st.all(...params):st.run(...params)}
 replay.exec('COMMIT');
}catch(e){replay.exec('ROLLBACK');throw e}}
const got=digest(replay);if(JSON.stringify(got)!==JSON.stringify(expected))throw Error('replay differs from actual seed');
const out={created,scope:'isolated-nonplayer-v1',groups,expected,warning:'Only approved new empty physical D1. Do not re-run/migrate/reuse. Synthetic accounts only.'};
writeFileSync(process.argv[2],JSON.stringify(out),{flag:'wx',mode:0o600});
console.log(JSON.stringify({created,batches:groups.length,statements:groups.reduce((n,x)=>n+x.length,0),tables:tables.length,replay:true,hash:createHash('sha256').update(JSON.stringify(out)).digest('hex')}));
sql.close();replay.close();
