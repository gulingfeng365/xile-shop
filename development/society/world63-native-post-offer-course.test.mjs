// CITY_NATIONAL=1 node development/society/world63-native-post-offer-course.test.mjs <1fb4-worktree> <15fb-worktree> <1bfc-worktree>
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {openCase} from './world63-native-post-action-course-join.test.mjs';
import {createIsolatedPostActionCourseShore,isolatedPostActionCourseShorePolicy} from './world63-post-action-course-shore.mjs';
import {world63SingleSwimShore} from './world63-single-swim-course-binding.mjs';
import {composeWorld63SwimWorkerCourse} from './world63-swim-worker-course-registration.mjs';

const fake={uid:'practice-account-A',cid:'practice-CID-A',generation:1};
const course={courseId:'LocalCourseFixture',stageId:'LocalStageFixture',issuerId:'IsolatedTestIssuer',
 venueId:'LocalVenueFixture',lakeId:'LocalLakeFixture'};
const stageEpoch={id:'practice-epoch-A',at:1000};
const steps=['start','right','up','right','right','down','down','right','up'];
const allowedCourseEpoch='national-initial-world.formal.v2:1000'; // ONLY the existing private motion fixture

async function runLocal(handler){
 let origin;
 const server=createServer(async(req,res)=>{
  try{
   let n=0;const chunks=[];
   for await(const chunk of req){n+=chunk.length;if(n>256){res.writeHead(413);res.end();return}chunks.push(chunk);}
   const response=await handler(new Request(origin+req.url,{method:req.method,headers:req.headers,
    ...(n?{body:Buffer.concat(chunks)}:{})}));
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes)});
 origin='http://127.0.0.1:'+server.address().port;
 return {origin,close:()=>new Promise((yes,no)=>server.close(e=>e?no(e):yes()))};
}
function nativeCurrent(f){
 const {owner,actual,wanted,sql,slot,readHead}=f;
 return async caller=>{
  if(caller!==owner)return null;
  const head=readHead(),scene=await actual.read(owner,head.clock,wanted);
  const row=sql.prepare('SELECT body,fence,revision FROM isolated_lake_entity WHERE slot=? AND fenced=0').get(slot);
  if(!scene||!row)return null;
  const native=JSON.parse(row.body).nativeAction;
  if(!native)return null;
  return {...head,uid:scene.uid,cid:scene.cid,generation:scene.generation,authorityId:head.authorityId,
   entityId:head.entityId,worldEpoch:scene.worldEpoch,topologyVersion:scene.topologyVersion,version:scene.version,
   active:true,room:'street',locomotion:'foot',commitId:row.revision,actionId:native.actionId,
   actionSequence:native.actionSequence,fence:row.fence,sceneFrameRevision:scene.frameRevision,
   controlRevision:scene.controlRevision,blockerRevision:scene.blockerRevision,
   clock:{...head.clock,revision:scene.clockRevision,motionMs:scene.motionMs,worldMs:scene.worldMs},
   settledFoot:{x:scene.foot.x,y:scene.foot.y}};
 };
}
const isActor=p=>p?.uid===fake.uid&&p.cid===fake.cid&&p.generation===fake.generation;

export function registerNativeOfferCourse({movement,fleet,invite,practice,ledger,practiceHtml}){
 test('current native east shore -> original one-use invitation -> real isolated course -> same shore',async()=>{
  const f=await openCase(movement,fleet,fake);
  const {sql,owner,service,first,world,assignFeet,advance,publish}=f;
  const store=ledger.openIsolatedSwimRevisionSource({policy:ledger.isolatedSwimRevisionSourcePolicy});
  let server;
  try{
   const getCurrent=nativeCurrent(f);
   const consumer=createIsolatedPostActionCourseShore({policy:isolatedPostActionCourseShorePolicy,enabled:true,owner,
    officialWorld:world,course,readAtomicActionFrame:(...args)=>service.readAtomicActionFrame(...args),
    readPostActionScene:(...args)=>service.readPostActionScene(...args),readCurrentScene:getCurrent,
    readIsolatedCoursePermit:async(caller,p)=>caller===owner&&isActor(p)?{
     ...p,...course,mapScope:world63SingleSwimShore,source:'isolated-course-opening-permit-v1',status:'approved',
     approvalRevision:2,courseRevision:3,permissionRevision:4,validFrom:1000,validThrough:p.clock.worldMs+250
    }:null});
   const action=await service.readAtomicActionFrame(owner,first.commitId);
   const handle=await consumer.arm(owner,first.commitId);
   assert.ok(handle&&isActor(action));
   const sessions=practice.createWorld63SwimPracticeSessions(practice.isolatedSwimPracticePolicy,{ledger:store});
   const cookie='practice_role='+sessions.open('A');
   const handler=practice.createWorld63SwimPracticeHandler({html:practiceHtml,sessions});
   let open=false,acceptedFrame=null;
   const bridge=invite.createIsolatedShoreSwimInvite({policy:invite.isolatedShoreSwimInvitePolicy,enabled:true,
    async verifyShore(caller){
     if(caller!==owner||open)return null;
     const visible=await consumer.read(owner,handle),native=await getCurrent(owner);
     if(!visible.available||!isActor(native)||native.worldEpoch!==allowedCourseEpoch||
        native.epochWorldMs!==stageEpoch.at||native.sessionBinding!==action.sessionBinding||
        native.commitId!==visible.frameRef||native.sceneFrameRevision!==visible.sceneFrameRevision)return null;
     // These two roots are separate fixed local fixtures. Only this exact
     // private A role can use their known epoch correspondence. Keep native
     // worldEpoch unchanged throughout physical verification; never feed
     // this synthetic bridge or the course's local record to the formal read.
     return {...native,available:true,source:'isolated-world63-shallow-shore-v1',shore:'shallow',maySettle:false,
      worldEpoch:stageEpoch.id,lakeVenue:'mapped-lake:121',frameRef:visible.frameRef,frameRevision:native.sceneFrameRevision};
    },
    async openExistingExercise(caller,w,valid){
     if(caller!==owner||open)return false;
     const fresh=await consumer.read(owner,handle);
     if(!valid()||!fresh.available||fresh.frameRef!==w.frameRef||fresh.sceneFrameRevision!==w.frameRevision)return false;
     acceptedFrame=fresh.frameRef;open=true;return true;
    }});
   const h={'Cache-Control':'private, no-store'};
   const respond=(o,n=200)=>Response.json(o,{status:n,headers:h});
   server=await runLocal(async req=>{
    const url=new URL(req.url);
    if(req.headers.get('cookie')!==cookie)return respond({ok:false},401);
    if(req.method==='GET'&&url.pathname==='/local-shore/state'){
     const snapshot=await store.read({key:fake.uid,cid:fake.cid,generation:fake.generation},stageEpoch);
     return respond({open,practiceOffer:await bridge.offer(owner),receiptCount:Object.keys(snapshot.receipts).length,
      qualification:snapshot.proof?'trained':'unknown'});
    }
    if(req.method==='POST'&&url.pathname==='/local-shore/action'){
     if(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/json'))
      return respond({ok:false},403);
     const body=await req.json();
     if(body?.action==='close'&&Object.keys(body).length===1&&open){open=false;return respond({ok:true,open});}
     const done=await bridge.accept(owner,body);
     return respond({ok:done.ok,open},done.ok?200:409);
    }
    if(url.pathname.startsWith('/practice'))return open?handler(req):respond({ok:false},403);
    return respond({ok:false},404);
   });
   const get=(p,token=cookie)=>fetch(server.origin+p,{headers:{cookie:token}});
   const send=(p,body)=>fetch(server.origin+p,{method:'POST',headers:{cookie,origin:server.origin,'content-type':'application/json'},
    body:JSON.stringify(body)});
   const state=async()=>await (await get('/local-shore/state')).json();
   assert.equal((await state()).practiceOffer,null,'an atomic action cannot offer before its actual scene');
   assignFeet([action.settledFoot.x,action.settledFoot.y]);advance(20);await publish();
   const observed=await service.observePostActionScene(owner,first.commitId);
   assert.equal(observed.ok,true,observed.reason);
   const dock=await getCurrent(owner);assert.deepEqual(dock.settledFoot,action.settledFoot);
   const offer=(await state()).practiceOffer;
   assert.ok(offer?.offerId);assert.equal((await get('/practice')).status,403);
   const accepted=await send('/local-shore/action',{action:'open',offerId:offer.offerId});
   assert.equal(accepted.status,200);assert.equal(acceptedFrame,first.commitId);
   assert.match(await (await get('/practice')).text(),/data-isolated-swim-practice/);
   assert.equal((await get('/practice/scene-condition','practice_role=other-local-account')).status,401);
   const before=await (await get('/practice/scene-condition')).json();
   assert.equal(before.readOnly,true);assert.equal(before.me.cid,fake.cid);assert.equal(before.me.generation,1);
   assert.equal(before.me.sceneCondition.swimTrained,false);
   let result;
   for(const a of steps){
    const step=await send('/practice/action',{action:a});assert.equal(step.status,200);result=(await step.json()).state;
   }
   assert.equal(result.phase,'passed');assert.equal(result.receiptCount,1);
   const stored=store.read({key:fake.uid,cid:fake.cid,generation:fake.generation},stageEpoch);
   assert.equal(stored.qualificationRevision,1);assert.equal(stored.activeReceipt.receiptId,result.receipt.id);
   const after=await (await get('/practice/scene-condition')).json();
   assert.equal(after.me.sceneCondition.swimTrained,true);
   assert.deepEqual([after.me.cid,after.me.generation,after.visualReturnScope],[before.me.cid,before.me.generation,before.visualReturnScope]);
   assert.deepEqual([after.me.sceneCondition.shield,after.me.sceneCondition.health],[before.me.sceneCondition.shield,before.me.sceneCondition.health]);
   assert.equal((await send('/local-shore/action',{action:'close'})).status,200);
   const ashore=await getCurrent(owner);
   assert.deepEqual([ashore.settledFoot,ashore.sceneFrameRevision],[dock.settledFoot,dock.sceneFrameRevision]);
   const done=await state();assert.equal(done.open,false);assert.equal(done.qualification,'trained');assert.equal(done.receiptCount,1);
   assert.equal(composeWorld63SwimWorkerCourse().authOptions.privateSwimQualificationEnabled,false);
  }finally{if(server)await server.close();store.close();sql.close()}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [map,fleet,course]=process.argv.slice(2);
 if(!map||!fleet||!course)throw Error('supply reviewed 1fb4 Mobility, 15fb Fleet, 1bfc practice worktrees');
 const pin=(dir,sha)=>assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),sha);
 pin(map,'1fb4e91967a897efecfbc672b3bcfd58e4b38ded');pin(fleet,'15fb5207f7d568708ac3a0c47b00f41cd587fb7e');
 pin(course,'1bfcf243cb1253ebf55d683ca65e84aa1e220510');
 const from=(dir,name)=>import(pathToFileURL(resolve(dir,'development/society',name)).href);
 registerNativeOfferCourse({movement:{...await from(map,'world63-lake-committed-path-producer.mjs'),
  ...await from(map,'world63-lake-durable-d1.mjs'),...await from(map,'world63-lake-native-action-service.mjs')},
 fleet:{...await from(fleet,'world63-isolated-motion-scene.mjs'),...await from(fleet,'world63-apricot6-motion-handoff-schema.mjs'),
  ...await from(fleet,'world63-apricot6-private-foot-cursor.mjs')},
 invite:await from(course,'world63-swim-optional-invite.mjs'),practice:await from(course,'world63-swim-practice.mjs'),
 ledger:await from(course,'world63-swim-practice-revision-sqlite.mjs'),
 practiceHtml:await readFile(resolve(course,'development/society/world63-swim-practice.html'),'utf8')});
}
