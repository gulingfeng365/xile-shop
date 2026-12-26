// Run a G07, G08 or G10 initializer in a second runtime. Both D1 handles
// are explicitly local. Do not take a real database id as an argument.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {replayPilot} from './xl32-g11-pilot-replay.mjs';
import {replayHousehold,confirmHousehold} from './xl32-g11-household-replay.mjs';

const {Miniflare}=await import(process.env.MINIFLARE_PACKAGE??'miniflare');
const [kind,dir]=process.argv.slice(2);
const bundle=kind==='household'?await replayHousehold(dir):await replayPilot(kind,dir);
const d1=()=>({type:'d1',id:randomUUID(),dev:{remote:false}});
const modules={'entry.mjs':{type:'esm',contents:'export default {fetch(){return new Response(null,{status:404})}}'}};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},
  workers:[{config:{name:'local-replay',compatibilityDate:'2026-12-12',env:{TEST_DB:d1(),OLD_DB:d1()},
    manifest:{mainModule:'entry.mjs',modules}}}]});
const hash=v=>createHash('sha256').update(v).digest('hex');
try {
  const db=await mf.getD1Database('TEST_DB'),old=await mf.getD1Database('OLD_DB');
  await old.prepare('CREATE TABLE sentinel(n INTEGER)').run();
  await old.prepare('INSERT INTO sentinel VALUES(72)').run();
  for(let i=0;i<bundle.operations.length;i+=40) {
    const part=bundle.operations.slice(i,i+40);
    const result=await db.batch(part.map(query=>db.prepare(query)));
    assert.equal(result.length,part.length);
    assert.ok(result.every(q=>q.success));
  }
  await assert.rejects(db.prepare(bundle.operations[0]).run(),/already exists/);
  const schema=(await db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' AND name<>'_cf_METADATA' COLLATE NOCASE ORDER BY type,name").all()).results;
  assert.deepEqual(schema.map(({type,name,sql})=>[type,name,hash(sql)]),bundle.definitions);
  for(const [table,{count,sha256}] of Object.entries(bundle.tables)){
    const rows=(await db.prepare('SELECT * FROM '+table).all()).results.map(v=>JSON.stringify(v)).sort();
    assert.equal(rows.length,count,table);
    assert.equal(hash(JSON.stringify(rows)),sha256,table);
  }
  if(kind==='household')console.log(await confirmHousehold(dir,db,old,bundle.scope));
  else {
    const local=name=>import(pathToFileURL(resolve(dir,'development/society/world63-'+name+'.mjs')));
    const view=kind==='health' ? (await local('health-service-owner')).createHealthService(db) :
      kind==='academic' ? (await local('academic-service-owner')).createAcademicService(db) :
      (await local('public-safety-pilot')).createSafetyPilot(db,bundle.scope);
    const current=await view.view();
    assert.ok(current.ok);
    assert.equal(current.formal,false);
    if (kind==='health' || kind==='academic') {
      assert.equal(current.next.action,'seek-work');
      assert.equal(current.staffing.assigned,0);
      if(kind==='health')assert.equal(current.charged,0);
      else{
        assert.deepEqual(current.records,[]);
        assert.equal(current.tuition,0);
        assert.equal(current.paidWages,0);
      }
    }
  }
  assert.deepEqual((await old.prepare('SELECT * FROM sentinel').all()).results,[{n:72}]);
  console.log({kind,initialView:true,seed:bundle.sha256,schema:schema.length,tables:Object.keys(bundle.tables).length,
    duplicateRefused:true,oldUnchanged:true});
} finally {await mf.dispose();}
