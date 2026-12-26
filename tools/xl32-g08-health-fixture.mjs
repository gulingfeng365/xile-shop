// Local-only SQLite adapter for the D1 statement subset used by the pilot.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {healthScope} from '../development/society/world63-health-service-plan.mjs';
import {createHealthService} from '../development/society/world63-health-service-owner.mjs';

export function healthFixture(t,communityScope=null,prepareCounter=null){
 const dir=mkdtempSync(join(tmpdir(),'xl32-g08-health-')),path=join(dir,'private.sqlite');
 let sql,calls=0;
 const statements=new Map();
 const prepared=(query,args=[])=>{
  const parameters=/\?\d+/.test(query)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const perform=kind=>{
   try{
    calls++;
    if(!statements.has(query))statements.set(query,sql.prepare(query));
    const stmt=statements.get(query);
    if(kind==='first')return stmt.get(...parameters)??null;
    if(kind==='all'||stmt.columns().length)return {success:true,results:stmt.all(...parameters)};
    return {success:true,meta:{changes:Number(stmt.run(...parameters).changes)}};
   }catch(err){
    if(process.env.XL32_TEST_SQL)console.warn(err.message,query.slice(0,140));
    throw err;
   }
  };
  return {bind:(...values)=>prepared(query,values),first:()=>perform('first'),all:()=>perform('all'),run:()=>perform('run')};
 };
 const db={prepare:prepared,batch:statements=>{
  sql.exec('BEGIN IMMEDIATE');
  try{const result=statements.map(s=>s.run());sql.exec('COMMIT');return result}
  catch(e){sql.exec('ROLLBACK');throw e}
 }};
 const open=()=>{statements.clear();sql?.close();sql=new DatabaseSync(path,{timeout:3000});sql.exec('PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;')};
 open();
 t.after(()=>{sql.close();rmSync(dir,{recursive:true,force:true})});
 sql.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);');
 const scope=communityScope??healthScope;
 sql.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);
 for(const name of ['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1',
  'occupation-pilot-scene','occupation-work-pilot','occupation-clinic-pilot',
  communityScope?'health-service-community-schema':'health-service-schema']){
  const source=readFileSync(new URL('../development/society/world63-'+name+'.sql',import.meta.url),'utf8');
  sql.exec(communityScope&&name==='health-service-community-schema'&&prepareCounter?prepareCounter(source):source);
 }
 let serial=0;
 return {db,open,get sql(){return sql},get calls(){return calls},resetCalls(){calls=0},
  owner:()=>createHealthService(db),cmd:next=>({selection:next.selection,action:next.action,requestId:'health_request_'+String(++serial).padStart(5,'0')})};
}
