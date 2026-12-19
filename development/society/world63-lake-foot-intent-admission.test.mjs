import assert from 'node:assert/strict';
import {isolatedLakeFootIntentAdmission,isolatedLakeIntentPolicy} from './world63-lake-foot-intent-admission.mjs';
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
let head={...starting},live=true,revokedDuringCapture=false,affected=null;
const tickets=new WeakMap();
function issue(seq,patch={}){const ticket={};tickets.set(ticket,{...starting,actionSequence:seq,...patch});return ticket;}
const admit=isolatedLakeFootIntentAdmission({policy:isolatedLakeIntentPolicy,owner,officialWorld:world,streamId:stream,
 authenticate:async t=>{const proof=tickets.get(t);return live&&proof?{...proof,authenticated:true}:null},
 readHead:async()=>({...head,initialFoot:{...starting,committed:true,commitId:'test:dry-seed',
  room:'street',mode:'foot',x:dry[0],y:dry[1]}}),
 captureBlockers:async(pin,coverage)=>{
  if(revokedDuringCapture){live=false;affected=pin;}
  return {...pin,owner,committed:true,boxes:[],coverage};
 }});
const seed=issue(1);
assert.equal((await admit.apply(owner,starting)).ok,false,'fields cannot self-authenticate');
assert.equal((await admit.apply(owner,seed)).ok,true);
const advance=()=>{head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+20,worldMs:head.clock.worldMs+30}}};
advance();
const move=issue(2);
assert.equal((await admit.apply(owner,move,{type:'stride',run:true})).reason,'unsupported-movement-intent');
assert.equal((await admit.apply(owner,move,{direction,x:0})).reason,'unsupported-movement-intent');
const valid=await admit.apply(owner,move,{direction});
assert.equal(valid.ok,true);assert.equal(valid.maySettle,false);
const foot=admit.readCommittedFoot(owner,{...head,commitId:valid.commitId});
assert.notDeepEqual(foot.motion.segments[0].start,foot.motion.segments[0].end);
assert.equal(foot.owner,owner);
assert.equal((await admit.apply(owner,move,{direction})).reason,'unconfirmed-action-admission');
assert.equal((await admit.apply(owner,issue(3,{generation:4}),{direction})).reason,'unconfirmed-action-admission');
assert.equal((await admit.apply(owner,issue(4,{sessionBinding:'test:other'}),{direction})).reason,'unconfirmed-action-admission');
advance();revokedDuringCapture=true;
assert.equal((await admit.apply(owner,issue(5),{direction})).reason,'authority-changed-during-step');
assert.ok(affected);
assert.equal(admit.readCommittedFoot(owner,{...head,commitId:stream+':2'}),null);
console.log('PASS: authenticated isolated direction commits a true mapped frame; stride, self-reported coordinates, replay, different life/session, revoked in flight refused');
