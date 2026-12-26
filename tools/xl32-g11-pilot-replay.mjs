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
  const prepare = (query,parameters=[]) => {
    const bind = /\?\d+/.test(query) ?
      [Object.fromEntries(parameters.map((v,i)=>[String(i+1),v]))] : parameters;
    function apply(mode) {
      const command=sql.prepare(query),before=changes.get().n;
      let result;
      if (mode==='first') result=command.get(...bind) ?? null;
      else if (mode==='all' || command.columns().length) result={success:true,results:command.all(...bind)};
      else result={success:true,meta:{changes:Number(command.run(...bind).changes)}};
      // The clinic replaces the empty service-span view created earlier
      // in this same initializer. Replay that operation in its original order.
      if (/^(?:\s|--[^\n]*\n)*(?:CREATE\b|DROP VIEW pop_pilot_work_external_span;)/i.test(query) ||
          changes.get().n!==before) {
        const q=command.expandedSQL.trim();
        assert.ok(q.length && !q.includes('\0'));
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
  const file={health:'xl32-g08-health-store.mjs',safety:'xl32-g07-store.mjs'}[kind];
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
    assert.equal(proof.scope.pilotId,'trial-'+kind+'-city1');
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
