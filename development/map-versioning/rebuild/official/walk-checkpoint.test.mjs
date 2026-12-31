import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';

// Load the real browser session. Swap its map/metro dependencies for an
// empty, walkable street; no test ever opens a network connection.
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const standIns=asModule(`
export const across=20829,deep=22901,streetTop=j=>{if(j!==deep)throw Error("unexpected row");return deep*720-160},districtWindow=()=>[];
export const requirePin=p=>p, expectRevision=(a,b)=>{if(a.manifestDigest!==b.manifestDigest)throw Error('wrong revision')};
export const createNationalMap=async({pin})=>({pin:()=>pin});
export const createRebuildWorld=()=>({ensure:async()=>true,ready:()=>true,busy:()=>false,area:()=>({metro:{lines:[]}})});
export const createMetroSession=()=>({sync:async()=>true,pose:()=>null,step:()=>null,pending:()=>false});
export const createFloorVisit=()=>{},planFootway=()=>{},shoppingFrom=()=>{},guideDestination=()=>{},stationDoor=()=>{};
// These ordinary walking-only cases contain no airport owner or route.
export const airAirport=()=>null,airOperatorSite=()=>null;
`);
const url=new URL('../../../../site/city2d-rebuild-session.js',import.meta.url);
const source=(await readFile(url,'utf8')).replace(/from '(\.\/[^']+\.js)(?:\?v=[^']+)?'/g,()=>`from '${standIns}'`);
const {openRebuildSession,readMovementReceipt}=await import(asModule(source));
const pin={manifestDigest:'test-seal',revision:'walk-test'},scope='1'.repeat(64);
const saved={seq:5,scene:'street',point:[100,100],pin};
const ordinaryLocalLife='2'.repeat(64);
const snapshot=(pose=saved)=>({ok:true,scope,ordinaryLocalLife,pose,journey:{ok:true,pin}});
const move={action:'move',seq:5,points:[[101,100]]};
const next={...saved,seq:6,point:move.points[0]};
const verify=q=>{assert.equal(q.scope,scope);return q.pose};
const late=status=>Object.assign(Error('temporary'),{status});
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};

test('ordinary heartbeat under good network sends only one position while a new frame is waiting',async t=>{
 const writes=[],held=deferred();let pose=saved;
 t.mock.method(globalThis,'fetch',async(_,options)=>{
   if(!options.body)return Response.json(snapshot(pose));
   const req=JSON.parse(options.body);writes.push(req);
   if(writes.length===1)await held.promise;
   pose={...pose,seq:req.seq+1,point:req.points.at(-1)};
   return Response.json(snapshot(pose));
 });
 const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 session.mark([101,100]);session.advance(500);
 session.mark([102,100]);held.resolve();await sleep(0);
 assert.equal(writes.length,1,'new frames must not launch a POST as soon as the previous POST returns');
 session.advance(700);await sleep(0);assert.equal(writes.length,1);
 session.advance(1000);await sleep(0);assert.equal(writes.length,2);
 assert.deepEqual(writes.map(q=>q.points),[[[101,100]],[[102,100]]]);
 assert.deepEqual(session.saved().point,[102,100]);assert.equal(session.fault(),null);
});

test('lost POST, old first GET, late committed second GET: no rewind or repeated POST',async t=>{
 let posts=0,gets=0;const notices=[];
 t.mock.method(globalThis,'fetch',async(_,options)=>{
   if(options.body){posts++;return new Response(null,{status:503})}
   return Response.json(snapshot(++gets>=3?next:saved));
 });
 const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 session.listen((...args)=>notices.push(args));session.mark(next.point);
 assert.equal(await session.flush(),true);assert.equal(posts,1);assert.equal(gets,3);
 assert.deepEqual(session.street(),next.point);assert.equal(session.saved().seq,6);
 assert.deepEqual(notices,[]);assert.equal(session.fault(),null);
});

test('one extra owner read only; competing positions do not restore, identity errors stop immediately',async()=>{
 for(const [states,expected,reads] of [
  [[late(503),snapshot(next)],'committed',2],
  [[snapshot(),snapshot()],'restore',2],
  [[snapshot({...saved,seq:8,point:[104,100]})],'reconnect',1],
  [[{...snapshot(),link:{held:true}}],'reconnect',1]
 ]){
   let count=0,pauses=0;
   const obj=await readMovementReceipt(saved,move,async()=>{const r=states[count++];if(r instanceof Error)throw r;return r},
     verify,async()=>{pauses++});
   assert.equal(obj.result,expected);assert.equal(count,reads);assert.equal(pauses,reads-1);
 }
 for(const item of [late(401),late(403),{...snapshot(),scope:'different'}]){
   let reads=0;await assert.rejects(readMovementReceipt(saved,move,async()=>{reads++;if(item instanceof Error)throw item;return item},verify,
    async()=>assert.fail('identity failures are final')));assert.equal(reads,1);
 }
});

test('partial owner receipt must match negotiated waypoint; valid prefix can continue from the curb',async t=>{
 let pose=saved,posts=0;const notices=[];
 t.mock.method(globalThis,'fetch',async(_,options)=>{
   if(!options.body)return Response.json({...snapshot(pose),walkPrefix:1});
   const req=JSON.parse(options.body);assert.equal(req.acceptPrefix,true);posts++;
   if(posts===1){
     pose={...pose,seq:req.seq+1,point:req.points[0]};
     return Response.json({...snapshot(pose),acceptedPoints:1});
   }
   pose={...pose,seq:req.seq+1,point:req.points.at(-1)};return Response.json(snapshot(pose));
 });
 const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 session.listen((...args)=>notices.push(args));session.mark([101,100]);session.mark([101,101]);
 assert.equal(await session.flush(),true);assert.deepEqual(session.street(),[101,101]);assert.equal(session.saved().seq,7);
 assert.equal(posts,2);assert.deepEqual(notices,[['movement-time-synced']]);
 session.mark([102,100]);assert.equal(await session.flush(),true);assert.equal(posts,3);assert.deepEqual(session.saved().point,[102,100]);
});

test('invalid partial response does not become authoritative without re-reading the owner',async t=>{
 let gets=0,posts=0;
 t.mock.method(globalThis,'fetch',async(_,options)=>{
   if(!options.body){gets++;if(gets>1)return new Response(null,{status:403});return Response.json({...snapshot(saved),walkPrefix:1})}
   posts++;return Response.json({...snapshot({...next,point:[999,999]}),acceptedPoints:1});
 });
 const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 session.mark([101,100]);session.mark([101,101]);assert.equal(await session.flush(),false);
 assert.equal(posts,1);assert.equal(gets,2);assert.deepEqual(session.saved().point,saved.point);assert.ok(session.fault());
});

// Hold only the original handoff response. The first confirmed street
// must already be available before it resolves, even after a cold login.
async function coldPark(t,reply,current){
 const held=deferred(),started=deferred(),writes=[];
 let reads=0;
 const fetch=t.mock.method(globalThis,'fetch',async(_,o)=>{
  if(!o.body)return Response.json(++reads===1?{...snapshot(),parkArrivalPending:true}:current);
  writes.push({command:JSON.parse(o.body),life:o.headers['X-Map-Local-Life']});
  started.resolve();await held.promise;
  return typeof reply==='number'?new Response(null,{status:reply}):Response.json(reply);
 });
 try{
  const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
  await started.promise;
  assert.deepEqual(session.street(),saved.point);
  assert.equal(session.nativeArrivalNotice().sent,true);
  held.resolve();
  for(let i=0;i<20&&session.locked()&&!session.fault();i++)await sleep(0);
  assert.ok(!session.locked()||session.fault());
  assert.deepEqual(writes,[{command:{action:'handoff',pin,seq:saved.seq,points:[]},life:ordinaryLocalLife}]);
  return {session,reads};
 }finally{held.resolve();fetch.mock.restore()}
}
test('background parking handoff accepts only a current owner read and never repeats the POST',{timeout:5000},async t=>{
 const dest={...next,point:[48,96]};
 for(const reply of [{ok:true,scope,pose:dest},503,{ok:false}]){
  const {session,reads}=await coldPark(t,reply,snapshot(dest));
  assert.equal(reads,2);assert.deepEqual(session.street(),dest.point);
  assert.equal(session.nativeArrivalNotice(),null);assert.equal(session.fault(),null);
 }
});
test('a denial or changed life keeps the first confirmed street and stops recovery',{timeout:5000},async t=>{
 for(const code of [401,403]){
  const {session,reads}=await coldPark(t,code,snapshot(next));
  assert.equal(reads,1);assert.ok(session.fault());assert.deepEqual(session.street(),saved.point);
 }
 const {session,reads}=await coldPark(t,503,{...snapshot(next),ordinaryLocalLife:'3'.repeat(64)});
 assert.equal(reads,2);assert.ok(session.fault());assert.deepEqual(session.street(),saved.point);
});
test('conflicting transfers and unconsumed markers never authorize a local door guess',{timeout:5000},async t=>{
 for(const current of [{...snapshot(next),parkArrivalPending:true},{...snapshot(next),link:{held:true}},
   {...snapshot(next),scope:'f'.repeat(64)},snapshot()]){
  const {session}=await coldPark(t,{ok:false},current);
  assert.deepEqual(session.street(),saved.point);assert.ok(session.nativeArrivalNotice());
 }
});

test('pickup-foot lock acquisition times out without leaving walking locked; a late original checkpoint remains ordinary',async t=>{
 const writes=[],held=deferred();let pose=saved;
 t.mock.method(globalThis,'fetch',async(_,options)=>{
  if(!options.body)return Response.json(snapshot(pose));
  const req=JSON.parse(options.body);writes.push(req);await held.promise;
  pose={...pose,seq:req.seq+1,point:req.points.at(-1)};return Response.json(snapshot(pose));
 });
 const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 session.mark([101,100]);session.advance(500);
 const starting=session.holdStreetFoot(5);
 assert.equal(session.locked(),true);session.mark([104,100]);
 assert.equal(await starting,null);assert.equal(session.locked(),false);
 held.resolve();await sleep(0);
 assert.equal(session.saved().seq,saved.seq+1);assert.deepEqual(session.saved().point,[101,100]);assert.equal(writes.length,1);
 session.mark([102,100]);assert.equal(await session.flush(),true);assert.deepEqual(session.saved().point,[102,100]);assert.equal(writes.length,2);
});
