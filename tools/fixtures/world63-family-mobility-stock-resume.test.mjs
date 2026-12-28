import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,readdirSync,writeFileSync,copyFileSync,statSync,openSync,closeSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {randomBytes,createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {national} from '../../site/city2d-grid.js';
import {readStockFile,withStockSnapshot} from '../world63-family-mobility-stock.mjs';
import {resumeStockFile} from '../world63-family-mobility-stock-resume.mjs';
import {regional,initializeAssembly,oneWorld} from '../../development/society/world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from '../../development/society/world63-family-mobility-service-fixture.mjs';
import {familyVehicleReadAuthority} from '../../development/society/world63-family-vehicle-feed-core.mjs';
import {familyStockReview} from '../../development/society/world63-family-vehicle-feed-stock.mjs';

const enabled=national&&regional;
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
async function sample(t,cities){
 const root=mkdtempSync(join(tmpdir(),'family-resume-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const file=join(root,'fixture.db'),directory=join(root,'progress'),key=randomBytes(32);
 const f=await oneWorld(t,cities),db=f.e.db;
 await initializeAssembly(f.store,db);
 const s=f.on(f.store);
 await s.payroll();
 const svc=serviceFixture(f,s);
 for(const row of f.rows)await svc.prepare(row);
 for(const row of f.rows.slice(0,2)){
  assert.equal((await svc.apply(row,'opportunity')).status,'queued');
  assert.equal((await svc.advance({kind:'buyer',city:row.city})).counts.purchased,1);
 }
 db.prepare('VACUUM INTO ?').run(file);
 const manifest=f.manifestId;
 const step=(maxHouseholds,extra={})=>resumeStockFile(file,manifest,{key,directory,maxHouseholds,batch:2,...extra});
 return {root,file,manifest,directory,key,step,rows:f.rows};
}

if(enabled)test('authenticated restart at whole households agrees with one immutable original scan, including concurrent checkpoints',async t=>{
 const {step,file,directory,manifest,rows}=await sample(t,[0,1,2,5,9,32,62]);
 const initial=digest(file),expected=await readStockFile(file,manifest);
 assert.equal(expected.linked.verifiedZero,5);
 assert.equal(expected.linked.verifiedOne,2);
 assert.equal(expected.linked.verifiedParked,2);
 assert.equal(expected.byDistrict.length,296);
 assert.equal(expected.byCity.length,63);
 const progress=n=>({ok:true,done:false,processed:n,writes:0,authorizesAssets:false});
 assert.deepEqual(await step(2),progress(2));
 assert.deepEqual(await Promise.all([step(1),step(1)]),[progress(3),progress(3)]);
 assert.deepEqual(await step(2),progress(5));
 assert.deepEqual(await step(),expected);
 assert.deepEqual(await step(),expected);
 assert.equal(digest(file),initial);
 const files=readdirSync(directory).sort();
 assert.equal(files.length,4);
 for(const name of files){
  const path=join(directory,name),raw=readFileSync(path);
  assert.equal(statSync(path).mode&0o077,0);
  const json=gunzipSync(raw.subarray(32)).toString();
  const {state}=JSON.parse(json);
  assert.deepEqual(Object.keys(state),['processed','counts']);
  assert.equal(state.counts.length,296);
  assert.ok(state.counts.flat().every(Number.isSafeInteger));
  for(const row of rows)for(const privateValue of [row.m.cid,row.householdId,row.principal,'vehicleInstanceId','plate'])
   assert.ok(!json.includes(privateValue));
 }
 t.diagnostic(JSON.stringify({checkpoints:files.length,positions:[2,3,5,7],identical:true,originalUnchanged:true}));
});

if(enabled)test('independent CLI processes resume the same snapshot without counting a family twice',async t=>{
 const cities=process.env.FAMILY_NPC_ALL_CITIES==='1'?Array.from({length:63},(_,i)=>i):[0,1,62,2,8];
 const {step,file,directory,key,manifest,root}=await sample(t,cities);
 const first=Math.floor(cities.length/3);
 const script=fileURLToPath(new URL('../world63-family-mobility-stock-resume.mjs',import.meta.url));
 let index=0;
 const run=async n=>{
  const out=join(root,'result-'+index++),fd=openSync(out,'wx',0o600);
  try{
   const child=spawn(process.execPath,[script,file,manifest,directory,...(n?[String(n)]:[])],
    {stdio:['ignore',fd,'inherit'],env:{CITY_NATIONAL:'1',FAMILY_STOCK_PROGRESS_KEY:key.toString('hex')}});
   assert.deepEqual(await once(child,'close'),[0,null]);
  }finally{closeSync(fd)}
  return JSON.parse(readFileSync(out,'utf8'));
 };
 const initial=digest(file);
 assert.equal((await step(first)).processed,first);
 const race=await Promise.all([run(1),run(1)]);
 assert.ok(race.every(r=>r.done===false&&r.processed>=first+1&&r.processed<=first+2&&!r.linked));
 const result=await run();
 assert.deepEqual(result,await readStockFile(file,manifest));
 assert.equal(result.linked.households,cities.length);
 assert.equal(result.linked.verifiedZero,cities.length-2);
 assert.equal(result.linked.registeredOwned,2);
 assert.equal(result.nationwideOwnedVehicles,null);
 assert.equal(result.mapVehicles,null);
 for(const city of cities)assert.equal(result.byCity[city].households,1);
 assert.equal(digest(file),initial);
 t.diagnostic(JSON.stringify({households:cities.length,concurrent:race.map(p=>p.processed),final:result.linked.households,
  verifiedZero:result.linked.verifiedZero,verifiedOne:result.linked.verifiedOne,allAggregatesIdentical:true}));
});

if(enabled)test('refuse altered, truncated, unsigned, unrelated, sidecar or swapped snapshots even at unchanged world time',async t=>{
 const {step,file,manifest,key,directory,root}=await sample(t,[1,2,3]);
 const before=digest(file);
 assert.equal((await step(1)).processed,1);
 const [name]=readdirSync(directory),progress=join(directory,name),bytes=readFileSync(progress);
 for(const extra of [{key:randomBytes(32)},{key:Buffer.alloc(0)},{batch:0},{batch:1.1}])await assert.rejects(step(1,extra));
 await assert.rejects(step(-1));
 for(const data of [bytes.subarray(1),Buffer.alloc(5),Buffer.concat([bytes,Buffer.alloc(7)])]){
  writeFileSync(progress,data);
  await assert.rejects(step(1));
 }
 writeFileSync(progress,bytes);
 const copy=join(root,'copy.db');
 copyFileSync(file,copy);
 const other=new DatabaseSync(copy);
 other.exec('PRAGMA user_version=71');
 other.close();
 await assert.rejects(resumeStockFile(copy,manifest,{directory,key}));
 await assert.rejects(resumeStockFile(file,'unapproved',{directory,key}));
 writeFileSync(copy+'-journal','active');
 await assert.rejects(resumeStockFile(copy,manifest,{directory:join(root,'new'),key}));
 const wrong=join(root,'unrelated');
 writeFileSync(wrong,'keep me');
 await assert.rejects(step(1,{directory:wrong}));
 assert.equal(readFileSync(wrong,'utf8'),'keep me');
 assert.equal(digest(file),before);
 assert.deepEqual(await step(),await readStockFile(file,manifest));
});

if(enabled)test('progress cannot reset a live cursor, mix household totals or grant authority to a caller',async t=>{
 const {file,manifest}=await sample(t,[0,1,2]);
 const review=s=>familyStockReview(s,familyVehicleReadAuthority);
 const state=await withStockSnapshot(file,manifest,async s=>{
  assert.deepEqual(Object.keys(s),['advance']);
  assert.equal(familyStockReview(s,Symbol()),null);
  assert.equal((await s.advance(1)).processed,1);
  const p=review(s).capture();
  await assert.rejects(review(s).restore(p));
  return p;
 });
 for(const mutate of [p=>p.processed++,p=>p.counts.pop(),p=>p.counts[0][0]--,p=>p.counts[0][2]+=1]){
  const invalid=structuredClone(state);
  mutate(invalid);
  await withStockSnapshot(file,manifest,async s=>{
   await assert.rejects(review(s).restore(invalid));
   assert.equal((await s.advance(1)).ok,false);
  });
 }
});

if(enabled)test('empty materialization stays unknown on the original file and after resuming from zero',async t=>{
 const {step,file,manifest}=await sample(t,[]);
 const raw=await readStockFile(file,manifest);
 assert.equal(raw.linked.households,0);
 assert.equal(raw.unmaterializedPeople,25000000);
 assert.equal(raw.nationwideOwnedVehicles,null);
 assert.equal(raw.mapVehicles,null);
 assert.deepEqual(await step(),raw);
 assert.deepEqual(await step(),raw);
});
