import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedLakeProducerPolicy,isolatedLakeMotionProducer} from './world63-lake-committed-path-producer.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

const world=expand(region(simulate(12)),12,()=>{});
const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
const edge=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
 const a=mid[0]+dx*(rx+13),b=mid[1]+dy*(ry+13);
 return world.at(a,b)===tile&&!lakeFooting(tile,a,b)&&!blocker('street',a,b,world,true)&&
  Array.from({length:20},(_,i)=>i).every(k=>!blocker('street',a-k*dx,b-k*dy,world,true,true));
});
assert.ok(edge);
const [direction,dx,dy]=edge,dry=[mid[0]+dx*(rx+13),mid[1]+dy*(ry+13)];
const owner={},slot='test:slot',stream='test:stream';
const startClock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000};
const starting={uid:'test:uid',cid:'test:cid',sessionBinding:'test:session',generation:3,worldEpoch:'test:epoch',
 epochWorldMs:1000,topologyVersion:'test:topo',version:3,processedWorldMs:2500,blockerRevision:1,clock:startClock};
let current={...starting,clock:{...startClock},entityId:'test:world-entity',authorityId:'test:world-service'};
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE live_entity(row TEXT NOT NULL,rev TEXT PRIMARY KEY,retired INT NOT NULL,claimer TEXT);
CREATE TABLE active_head(head TEXT NOT NULL);`);
const headKeys=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs','blockerRevision'];
const raw=()=>({...current,initialFoot:{...starting,committed:true,commitId:'test:dry-foot',room:'street',mode:'foot',x:dry[0],y:dry[1]}});
const captureBlockers=async(pin,coverage)=>({...pin,owner,committed:true,coverage,boxes:[]});
const options={owner,officialWorld:world,streamId:stream,policy:isolatedLakeProducerPolicy,captureBlockers};
let oldProcessRetired=false,old=isolatedLakeMotionProducer({...options,readHead:async()=>oldProcessRetired?null:raw()});
assert.equal((await old.seed(owner)).ok,true);
const advance=n=>{current={...current,clock:{...current.clock,motionMs:current.clock.motionMs+n,worldMs:current.clock.worldMs+n*1.5}}};
let id;
for(let i=0;i<19;i++){advance(20);const v=await old.step(owner,{direction});assert.equal(v.ok,true);id=v.commitId;}
const frame=old.readCommittedFoot(owner,{...current,commitId:id}),end=frame.motion.segments[0].end;
assert.equal(lakeFooting(tile,...end).kind,'deep');
const {owner:_,motion:__,...base}=frame;
const durable={...base,source:'isolated-world63-durable-entity-v1',revision:'test:row-19',lastCommitId:frame.commitId,
 authorityId:current.authorityId,entityId:current.entityId,streamId:stream,tileKey:tile.key,
 x:end[0],y:end[1],room:'street',mode:'foot'};
db.prepare('INSERT INTO live_entity VALUES(?,?,0,NULL)').run(JSON.stringify(durable),durable.revision);
const publish=()=>{
 const h={...Object.fromEntries(headKeys.map(k=>[k,current[k]])),clock:current.clock};
 db.exec('DELETE FROM active_head');
 db.prepare('INSERT INTO active_head VALUES(?)').run(JSON.stringify({head:h,entityId:current.entityId,authorityId:current.authorityId}));
};
let checks=0;
function newProcess(name='test:new-process',alter=(s)=>s){
 return isolatedLakeMotionProducer({...options,processKey:name,readHead:async()=>raw(),
  readDurableEntity:async pinned=>{
   const row=db.prepare('SELECT * FROM live_entity').get();
   return row&&alter({...JSON.parse(row.row),ownerFenced:row.retired===1});
  },
  claimDurableEntity:async (pinned,revision)=>{
   checks++;
   const {head,entityId,authorityId}=pinned;
   return !!db.prepare('UPDATE live_entity SET claimer=? WHERE rev=? AND retired=1 AND claimer IS NULL AND EXISTS(SELECT 1 FROM active_head WHERE head=?) RETURNING claimer')
    .get(pinned.processKey,revision,JSON.stringify({head,entityId,authorityId}));
  }});
}
advance(6500);current={...current,sessionBinding:'test:new-session'};
const same=current;publish();
assert.equal((await newProcess().restore(owner)).reason,'durable-entity-not-current','old server has not been fenced');
db.prepare('UPDATE live_entity SET retired=1').run();oldProcessRetired=true;
assert.equal((await old.step(owner,{direction})).ok,false);
old=null; // Drop the former server instance; the private store alone carries the current entity.
for(const mutate of [()=>null,p=>({...p,source:'isolated-last-foot-history'}),p=>({...p,committed:false}),
 p=>({...p,authorityId:'test:other-authority'}),p=>({...p,tileKey:p.tileKey+1})]){
 assert.equal((await newProcess('test:no-claim',mutate).restore(owner)).ok,false);
}
for(const patch of [{version:4},{cid:'test:other-cid'},{generation:4},{topologyVersion:'test:other-map'},{worldEpoch:'test:other-epoch'}]){
 current={...same,...patch};publish();
 assert.equal((await newProcess().restore(owner)).reason,'durable-entity-not-current');
}
current=same;publish();assert.equal(checks,0,'no authority claims on bad input');
const good=newProcess(),competing=newProcess('test:lost-claim');
const [a,b]=await Promise.all([good.restore(owner),competing.restore(owner)]);
assert.equal([a,b].filter(r=>r.ok).length,1);
const accepted=a.ok?good:competing,refused=a.ok?b:a;
assert.equal(refused.reason,'durable-owner-claim-refused');
assert.equal(accepted.readCommittedFoot(owner,{...current,commitId:id}),null,'never return the old trajectory');
assert.equal((await accepted.step(owner,{direction:'hold'})).reason,'motion-gap-or-replay');
advance(20);
const fresh=await accepted.step(owner,{direction:'hold'}),actual=accepted.readCommittedFoot(owner,{...current,commitId:fresh.commitId});
assert.equal(fresh.ok,true);assert.equal(actual.frameRevision,frame.frameRevision+1);
assert.equal(actual.motion.from,same.clock.motionMs);assert.equal(actual.motion.at-actual.motion.from,20);
assert.equal(actual.clock.worldMs-same.clock.worldMs,30);
assert.deepEqual(actual.motion.segments[0].start,end);assert.deepEqual(actual.motion.segments[0].end,end);
db.close();
console.log('PASS: cold producer reads only sole SQLite-fenced true wet entity; no old trajectory; missing/history/identity-version/second-owner rejected');
