import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {readWorld63LakeSafetyFooting} from './world63-lake-exposure-candidate.mjs';
import {createWorld63SwimPracticeHandler,createWorld63SwimPracticeSessions,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';
import {isIsolatedSwimRevisionSource} from './world63-swim-practice-revision-sqlite.mjs';
import {createIsolatedShoreSwimInvite,isolatedShoreSwimInvitePolicy} from './world63-swim-optional-invite.mjs';

// Loopback-only, fictional actor. A practice affordance at the real mapped
// lake entrance, not a claim of a working facility and not a Worker route.
export const isolatedShorePracticePolicy=Object.freeze({mode:'isolated-shore-practice'});
const shorePath='/practice/lake';
const arrows=new Set(['north','east','south','west']);
const subject=Object.freeze({uid:'practice-account-A',cid:'practice-CID-A',generation:1,
 worldEpoch:'practice-epoch-A',epochWorldMs:1000,sessionBinding:'isolated-shore-session',topologyVersion:'isolated-shore-map'});
const jsonHeaders={'cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers:jsonHeaders});

function place(){
 const world=expand(region(simulate(12)),12,()=>{});
 const [u,v,rx,ry]=parkLakeSurface,mx=(coreI+1)*width+u,my=streetTop(coreJ+1)+v,tile=world.at(mx,my);
 const side=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
  const x=mx+dx*(rx+13),y=my+dy*(ry+13);
  if(world.at(x,y)!==tile||lakeFooting(tile,x,y)||blocker('street',x,y,world,true))return false;
  const approach=Array.from({length:21},(_,i)=>[x-i*dx,y-i*dy]);
  return approach.some(([a,b])=>lakeFooting(tile,a,b)?.kind==='shore')&&
   approach.every(([a,b])=>world.at(a,b)===tile&&!blocker('street',a,b,world,true,true));
 });
 if(!side)throw Error('verified game lake entry unavailable');
 const [toward,dx,dy]=side;
 return {world,lakeVenue:'mapped-lake:'+tile.key,bank:[mx+dx*(rx+13),my+dy*(ry+13)],toward,
  marker:([x,y])=>({x:Math.max(4,Math.min(96,50+(x-mx)*38/rx)),
   y:Math.max(4,Math.min(96,50+(y-my)*36/ry))})};
}
const hasCookie=(request,value)=>(request.headers.get('cookie')??'').split(';').filter(s=>s.trim().startsWith('practice_role='))
 .map(s=>s.trim()).join(';')===value;

export async function createIsolatedShorePractice({policy,mobility,html,practiceHtml,image,qualificationSource,invitationPolicy,inviteClock}){
 if(policy!==isolatedShorePracticePolicy||typeof mobility?.isolatedLakeMotionProducer!=='function'||
    typeof mobility?.isolatedCommittedLakeObservation!=='function'||!html?.includes('data-isolated-lake-shore')||
    qualificationSource!==undefined&&(!isIsolatedSwimRevisionSource(qualificationSource)||image!==undefined))
  throw Error('isolation and verified lake dependencies required');
 const shore=place(),owner={},ledger=qualificationSource??openWorld63SwimPracticeSqlite(image?{image}:{});
 const closeOwned=()=>{if(!qualificationSource)ledger.close()};
 const sessions=createWorld63SwimPracticeSessions(isolatedSwimPracticePolicy,{ledger});
 const token=sessions.open('A'),cookie='practice_role='+token;
 const practice=createWorld63SwimPracticeHandler({html:practiceHtml,sessions});
 const beginning={...subject,version:3,processedWorldMs:2500,blockerRevision:1,
  clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
 let head=beginning,foot=shore.bank,lastCommit=null,mode='observed-dry',open=false,busy=false;
 const provider=mobility.isolatedLakeMotionProducer({policy:mobility.isolatedLakeProducerPolicy,owner,
  streamId:'isolated-shore-stream',officialWorld:shore.world,readHead:async()=>({...head,initialFoot:{
   ...beginning,committed:true,commitId:'isolated:shore-bank',room:'street',mode:'foot',x:shore.bank[0],y:shore.bank[1]}}),
  captureBlockers:async(pin,coverage)=>({...pin,owner,committed:true,coverage,boxes:[]})});
 if(!(await provider.seed(owner)).ok){closeOwned();throw Error('verified dry shore entry unavailable')}
 const read=mobility.isolatedCommittedLakeObservation({owner,producer:provider,officialWorld:shore.world,
  readLifeHead:()=>head,detectFooting:readWorld63LakeSafetyFooting,
  env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}}});
 const nativeRequest=path=>new Request('http://isolated.practice'+path,{headers:{cookie}});
 async function state(){
  const snapshot=(await (await practice(nativeRequest('/practice/scene-condition'))).json()).me;
  const activity=await (await practice(nativeRequest('/practice/state'))).json();
  if(snapshot?.cid!==head.cid||snapshot?.generation!==head.generation||activity?.fixtureCharacter!==head.cid)
   return {venue:'isolated-shore',mode:'pending-proof',mayOpen:false,open:false};
  const practiceOffer=invite.enabled?await invite.offer(owner):null;
  return {venue:'isolated-shore',mode,
   mayOpen:!open&&mode==='observed-shallows'&&(!invite.enabled||!!practiceOffer),open,toward:shore.toward,
   ...(invite.enabled?{practiceOffer}:{}),
   marker:shore.marker(foot),qualification:snapshot.sceneCondition.swimTrained?'trained':'unknown',
   receipt:activity.receipt,receiptCount:activity.receiptCount,health:snapshot.sceneCondition.health,shield:snapshot.sceneCondition.shield};
 }
 async function motion(direction){
  if(open||!arrows.has(direction))return false;
  head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+20,worldMs:head.clock.worldMs+30}};
  const step=await provider.step(owner,{direction});
  if(!step.ok||step.maySettle!==false){mode='pending-proof';lastCommit=null;return false}
  const result=await read(owner,step.commitId),raw=provider.readCommittedFoot(owner,{...head,commitId:step.commitId});
  if(!result||result.maySettle!==false||result.mode==='pending-proof'||!raw){
   mode='pending-proof';lastCommit=null;return false;
  }
  mode=result.mode;foot=raw.motion.segments.at(-1).end;lastCommit=step.commitId;return true;
 }
 async function enter(expected,stillValid){
  if(open||mode!=='observed-shallows'||!lastCommit||expected&&expected.frameRef!==lastCommit)return false;
  const ref=lastCommit,latest=await read(owner,ref);
  if(ref!==lastCommit||latest.mode!=='observed-shallows'||latest.maySettle!==false){mode='pending-proof';lastCommit=null;return false}
  if(stillValid&&!stillValid())return false;
  open=true;return true;
 }
 // Closed by default, including messages and env that merely spell the mode.
 const invite=createIsolatedShoreSwimInvite({policy:invitationPolicy,enabled:invitationPolicy===isolatedShoreSwimInvitePolicy,now:inviteClock,
  async verifyShore(session){
   if(session!==owner||open||mode!=='observed-shallows'||!lastCommit)return null;
   const ref=lastCommit,observed=await read(owner,ref);
   if(open||lastCommit!==ref||observed.mode!=='observed-shallows'||observed.maySettle!==false)return null;
   const frame=provider.readCommittedFoot(owner,{...head,commitId:ref});
   if(!frame)return null;
   return {available:true,source:'isolated-world63-shallow-shore-v1',shore:'shallow',maySettle:false,
    uid:frame.uid,cid:frame.cid,generation:frame.generation,worldEpoch:frame.worldEpoch,epochWorldMs:frame.epochWorldMs,
    lakeVenue:shore.lakeVenue,topologyVersion:frame.topologyVersion,frameRef:frame.commitId,
    frameRevision:frame.frameRevision,blockerRevision:frame.blockerRevision,clock:frame.clock};
  },
  openExistingExercise(session,evidence,stillValid){return session===owner?enter(evidence,stillValid):false}
 });
 async function handle(req){
  const u=new URL(req.url),path=u.pathname;
  if(req.method==='GET'&&path===shorePath)return new Response(html,{headers:{...jsonHeaders,'content-type':'text/html; charset=utf-8',
   'set-cookie':cookie+'; HttpOnly; SameSite=Strict; Path=/practice'}});
  if(!hasCookie(req,cookie))return json({ok:false},401);
  if(req.method==='GET'&&path===shorePath+'/state')return json(await state());
  if(['/practice','/practice/state','/practice/action','/practice/scene-condition'].includes(path)){
   if(!open)return json({ok:false},403);
   return practice(req);
  }
  if(req.method!=='POST'||path!==shorePath+'/action')return json({ok:false},404);
  if(req.headers.get('origin')!==u.origin||!req.headers.get('content-type')?.startsWith('application/json'))return json({ok:false},403);
  let reqAction;
  try{reqAction=await req.json()}catch{return json({ok:false},400)}
  const claim=invite.enabled&&reqAction?.action==='open';
  if(!reqAction||typeof reqAction!=='object'||Object.keys(reqAction).length!==(claim?2:1)||
     claim&&typeof reqAction.offerId!=='string'||![...arrows,'open','close'].includes(reqAction.action))return json({ok:false},400);
  if(busy)return json({ok:false},409);
  busy=true;
  try{
   let ok=false;
   if(reqAction.action==='open')ok=claim?(await invite.accept(owner,reqAction)).ok:await enter();
   else if(reqAction.action==='close'){ok=open;open=false;}
   else ok=await motion(reqAction.action);
   return json({ok,state:await state()},ok?200:409);
  }finally{busy=false}
 }
 return {handle,close:closeOwned};
}

export async function serveIsolatedShorePractice(options){
 const room=await createIsolatedShorePractice(options);
 let origin;
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];let bytes=0;
   for await(const chunk of req){bytes+=chunk.length;if(bytes>256){res.writeHead(413);res.end();return}chunks.push(chunk);}
   const out=await room.handle(new Request(origin+req.url,{method:req.method,headers:req.headers,...(bytes?{body:Buffer.concat(chunks)}:{})}));
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
  }catch{res.writeHead(400);res.end()}
 });
 try{await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes)});}
 catch(e){room.close();throw e}
 origin='http://127.0.0.1:'+server.address().port;
 return {url:origin+shorePath,close:()=>new Promise((yes,no)=>server.close(e=>{room.close();e?no(e):yes()}))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[2];if(!dir)throw Error('supply the reviewed c9125fd Mobility worktree');
 const from=n=>import(pathToFileURL(resolve(dir,'development/society',n)).href);
 const mobility={...await from('world63-lake-observation-preview.mjs'),...await from('world63-lake-committed-path-producer.mjs')};
 const html=await readFile(new URL('./world63-lake-shore-practice.html',import.meta.url),'utf8');
 const practiceHtml=await readFile(new URL('./world63-swim-practice.html',import.meta.url),'utf8');
 console.log((await serveIsolatedShorePractice({policy:isolatedShorePracticePolicy,mobility,html,practiceHtml})).url);
}
