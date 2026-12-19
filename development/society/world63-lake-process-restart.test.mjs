// Execute without arguments. It spawns distinct old/new owners, using a
// disposable on-disk SQLite fixture and a real national map; no HTTP or production.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

const mode=process.argv[2],path=process.argv[3];
if(!mode){
 const dir=mkdtempSync(join(tmpdir(),'xile-lake-process-'));
 try{
  for(const clean of [true,false]){
   const file=join(dir,clean?'clean.sqlite':'abrupt.sqlite');
   const execute=stage=>spawnSync(process.execPath,['--experimental-default-type=module',
    fileURLToPath(import.meta.url),stage,file],{encoding:'utf8',timeout:120000,env:{...process.env,CITY_NATIONAL:'1'}});
   const old=execute(clean?'fence-and-close':'abrupt-stop');
   if(clean)assert.equal(old.status,0,old.stderr);else assert.equal(old.signal,'SIGKILL',old.stderr);
   const fresh=execute(clean?'successor':'must-wait');
   assert.equal(fresh.status,0,fresh.stderr);
   assert.notEqual(old.pid,fresh.pid);
   assert.notEqual(fresh.pid,process.pid);
   console.log(fresh.stdout.trim());
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
}else{
 const world=expand(region(simulate(12)),12,()=>{});
 const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
 const edge=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
  const a=mid[0]+dx*(rx+13),b=mid[1]+dy*(ry+13);
  return world.at(a,b)===tile&&!lakeFooting(tile,a,b)&&!blocker('street',a,b,world,true)&&
   Array.from({length:20},(_,i)=>i).every(k=>!blocker('street',a-k*dx,b-k*dy,world,true,true));
 });
 assert.ok(edge);
 const [direction,dx,dy]=edge,dry=[mid[0]+dx*(rx+13),mid[1]+dy*(ry+13)];
 const owner={},streamId='test:real-process',processKey='test:proc-'+process.pid;
 const oldStage=mode==='fence-and-close'||mode==='abrupt-stop';
 const db=new DatabaseSync(path);
 db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL');
 const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000};
 let head={uid:'test:uid',cid:'test:cid',sessionBinding:'test:old-session',generation:3,worldEpoch:'test:epoch',
  epochWorldMs:1000,topologyVersion:'test:map',version:3,processedWorldMs:2500,blockerRevision:1,clock};
 const entityId='test:world-entity',authorityId='test:world-service';
 const initialFoot={...head,committed:true,commitId:'test:dry-foot',room:'street',mode:'foot',x:dry[0],y:dry[1]};
 const advance=n=>{head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+n,worldMs:head.clock.worldMs+1.5*n}}};
 let nclaims=0;
 const engine=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,officialWorld:world,owner,streamId,processKey,
  readHead:async()=>({...head,entityId,authorityId,initialFoot}),
  captureBlockers:async(pin,coverage)=>({...pin,owner,committed:true,coverage,boxes:[]}),
  readDurableEntity:async()=>{
   const saved=db.prepare('SELECT payload,fenced,owner_pid FROM durable WHERE rev=?').get('test:latest');
   assert.notEqual(saved.owner_pid,process.pid);
   return {...JSON.parse(saved.payload),ownerFenced:saved.fenced===1};
  },
  claimDurableEntity:async(pinned,revision)=>{
   nclaims++;
   return !!db.prepare('UPDATE durable SET claimant=? WHERE rev=? AND fenced=1 AND claimant IS NULL AND EXISTS(SELECT 1 FROM trusted_head WHERE value=?) RETURNING claimant')
    .get(pinned.processKey,revision,JSON.stringify({head:pinned.head,authorityId:pinned.authorityId,entityId:pinned.entityId}));
  }});
 if(oldStage){
  db.exec('CREATE TABLE durable(rev TEXT PRIMARY KEY,payload TEXT NOT NULL,owner_pid INT NOT NULL,fenced INT NOT NULL DEFAULT 0,claimant TEXT); CREATE TABLE trusted_head(value TEXT NOT NULL);');
  assert.equal((await engine.seed(owner)).ok,true);
  let id;
  for(let i=0;i<19;i++){advance(20);const p=await engine.step(owner,{direction});assert.equal(p.ok,true);id=p.commitId;}
  const proof=engine.readCommittedFoot(owner,{...head,commitId:id});
  const {owner:_,motion,...wire}=proof,foot=motion.segments[0].end;
  assert.equal(lakeFooting(tile,...foot).kind,'deep');
  const row={...wire,source:'isolated-world63-durable-entity-v1',authorityId,entityId,streamId,tileKey:tile.key,
   revision:'test:latest',lastCommitId:id,x:foot[0],y:foot[1],room:'street',mode:'foot'};
  db.prepare('INSERT INTO durable(rev,payload,owner_pid) VALUES(?,?,?)').run(row.revision,JSON.stringify(row),process.pid);
  if(mode==='abrupt-stop')process.kill(process.pid,'SIGKILL'); // no fence evidence; old process death alone is not enough
  db.prepare('UPDATE durable SET fenced=1 WHERE rev=? AND owner_pid=? AND claimant IS NULL').run(row.revision,process.pid);
 }else{
  const row=JSON.parse(db.prepare('SELECT payload FROM durable WHERE rev=?').get('test:latest').payload);
  head={...head,sessionBinding:'test:new-session',clock:{...row.clock}};
  advance(6500);
  db.prepare('INSERT INTO trusted_head VALUES(?)').run(JSON.stringify({head,authorityId,entityId}));
  const result=await engine.restore(owner);
  if(mode==='must-wait'){
   assert.equal(result.ok,false);assert.equal(result.reason,'durable-entity-not-current');assert.equal(nclaims,0);
   assert.equal(db.prepare('SELECT claimant FROM durable').get().claimant,null);
   assert.equal((await engine.step(owner,{direction:'hold'})).ok,false);
   console.log('PASS: separate process sees persisted entity after SIGKILL, but without fencing remains pending');
  }else{
   assert.deepEqual(result,{ok:true,mode:'durable-current-foot-rebound',maySettle:false});
   assert.equal(nclaims,1);
   assert.equal(engine.readCommittedFoot(owner,{...head,commitId:row.lastCommitId}),null);
   const at=head.clock.motionMs,worldAt=head.clock.worldMs;
   advance(20);
   const step=await engine.step(owner,{direction:'hold'}),now=engine.readCommittedFoot(owner,{...head,commitId:step.commitId});
   assert.equal(step.ok,true);assert.equal(now.motion.from,at);assert.equal(now.motion.at-at,20);
   assert.equal(now.clock.worldMs-worldAt,30);
   assert.deepEqual(now.motion.segments[0].start,[row.x,row.y]);
   assert.equal(db.prepare('SELECT claimant FROM durable').get().claimant,processKey);
   console.log('PASS: independent process reopens fenced SQLite footing, with only the new observed twenty milliseconds');
  }
 }
 db.close();
}
