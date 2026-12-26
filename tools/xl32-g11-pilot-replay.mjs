// Rehearse an initializer in memory and replay its exact ordered writes
// on a second blank database. No remote handle, credential or deployment.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';

const sha = s => createHash('sha256').update(s).digest('hex');
const dbName = /^pop_pilot_[a-z0-9_]+$/;
function journal() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  const operations = [];
  const changes = sql.prepare('SELECT total_changes() AS n');
  const revision = sql.prepare('PRAGMA schema_version');
  const version = () => revision.get().schema_version;
  const workViews = new Set();
  const prepare = (query,parameters=[]) => {
    const bind = /\?\d+/.test(query) ?
      [Object.fromEntries(parameters.map((v,i)=>[String(i+1),v]))] : parameters;
    function apply(mode) {
      const command=sql.prepare(query),before=changes.get().n,priorSchema=version();
      let result;
      if (mode==='first') result=command.get(...bind) ?? null;
      else if (mode==='all' || command.columns().length) result={success:true,results:command.all(...bind)};
      else result={success:true,meta:{changes:Number(command.run(...bind).changes)}};
      // Academic and clinical services specialize empty views declared by
      // their shared schema. Preserve order and permit replacing only views
      // actually created in this same blank, in-memory initialization.
      const ddl=version()!==priorSchema;
      if (ddl || changes.get().n!==before) {
        const q=command.expandedSQL.trim();
        assert.ok(q.length && !q.includes('\0'));
        if (ddl) {
          const text=q.replace(/^(?:\s|--[^\n]*\n)*/,'');
          const created=/^CREATE VIEW (pop_pilot_work_[a-z_]+)\b/i.exec(text);
          const dropped=/^DROP VIEW (pop_pilot_work_[a-z_]+);?$/i.exec(text);
          if (dropped) assert.ok(workViews.delete(dropped[1]),'untracked view removal');
          else assert.match(text,/^CREATE\b/i);
          if (created) workViews.add(created[1]);
        }
        operations.push(q.endsWith(';') ? q : q+';');
      }
      return result;
    }
    return {bind:(...values)=>prepare(query,values),
      first:()=>apply('first'),all:()=>apply('all'),run:()=>apply('run')};
  };
  const db = {prepare,batch(statements) {
    const before=operations.length;
    sql.exec('BEGIN IMMEDIATE');
    try {
      const results=statements.map(stmt=>stmt.run());
      sql.exec('COMMIT');
      return results;
    } catch (error) {
      sql.exec('ROLLBACK');
      operations.length=before;
      throw error;
    }
  }};
  return {db,sql,operations};
}

function inspect(db) {
  const schema=db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
  const tables={}, definitions=[];
  for (const {type,name,sql} of schema) {
    assert.match(name,dbName);
    definitions.push([type,name,sha(sql)]);
    if (type!=='table') continue;
    const rows=db.prepare('SELECT * FROM '+name).all().map(row=>JSON.stringify(row)).sort();
    tables[name]={count:rows.length,sha256:sha(JSON.stringify(rows))};
  }
  assert.equal(tables.pop_pilot_meta.count,1);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  const {pilot_id:pilotId,epoch,mode}=db.prepare('SELECT * FROM pop_pilot_meta').get();
  assert.equal(mode,'isolated-nonplayer-v1');
  assert.match(epoch,/^synthetic\.pop\./);
  return {scope:{pilotId,epoch,mode},definitions,tables};
}

export async function replayPilot(kind,dir) {
  const file={health:'xl32-g08-health-store.mjs',safety:'xl32-g07-store.mjs',
    academic:'xl32-g08-academic-store.mjs'}[kind];
  if (typeof file!=='string') throw Error('unknown pilot');
  const {initializeStore,admit}=await import(pathToFileURL(resolve(dir,'tools',file)));
  const {db,sql,operations}=journal(),target=new DatabaseSync(':memory:');
  try {
    await initializeStore(db);
    let result;
    if (kind==='safety') {
      const {bootstrapSafetyPilot,safetyScope,approvedSafetyBootstrap} = await import(
        pathToFileURL(resolve(dir,'development/society/world63-public-safety-authority.mjs')));
      result=await bootstrapSafetyPilot(db,{...safetyScope,approved:true,proofId:'xl32-g07-529',
        response:{roleKey:'extra:firefighter',fireKits:1,rescueKits:1}},approvedSafetyBootstrap);
    } else result=await admit(db);
    assert.equal(result.ok,true,result.reason??result.code);
    const proof=inspect(sql);
    const city=kind==='academic'?'city2':'city1';
    assert.equal(proof.scope.pilotId,'trial-'+kind+'-'+city);
    assert.equal(proof.scope.epoch.split('.').slice(0,4).join('.'),'synthetic.pop.'+kind+'.'+city);
    assert.match(operations[0],/^CREATE TABLE pop_pilot_meta\b/i);
    target.exec('PRAGMA foreign_keys=ON');
    for (const op of operations) {
      assert.ok(Buffer.byteLength(op)<100000,'D1 single statement too large');
      target.exec(op);
    }
    assert.deepEqual(inspect(target),proof);
    assert.throws(()=>target.exec(operations[0]),/already exists/);
    return {...proof,operations,sha256:sha(JSON.stringify(operations))};
  } finally {sql.close();target.close();}
}

if(import.meta.main) {
  const [kind,dir,output]=process.argv.slice(2);
  const data=await replayPilot(kind,dir);
  if(output) writeFileSync(output,JSON.stringify(data),{mode:0o600,flag:'wx'});
  console.log({kind,scope:data.scope,definitions:data.definitions.length,tables:Object.keys(data.tables).length,
    rows:Object.values(data.tables).reduce((n,v)=>n+v.count,0),statements:data.operations.length,
    bytes:Buffer.byteLength(JSON.stringify(data.operations)),sha256:data.sha256});
}
