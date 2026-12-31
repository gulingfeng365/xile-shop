import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';

// Load the real browser session. Swap its map/metro dependencies for an
// empty, walkable street; no test ever opens a network connection.
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const standIns=asModule(`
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
const snapshot=(pose=saved)=>({ok:true,scope,pose,journey:{ok:true}});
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
 assert.equal(await session.flush(),false);assert.deepEqual(session.street(),[101,100]);assert.equal(session.saved().seq,6);
 assert.deepEqual(notices,[['rejected','blocked-street']]);
 session.mark([102,100]);assert.equal(await session.flush(),true);assert.equal(posts,2);assert.deepEqual(session.saved().point,[102,100]);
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

test('cold map opens the verified parking side door; lost handoff response recovers by one GET and never resends',async t=>{
 const dest={...saved,seq:saved.seq+1,point:[48,96]};
 for(const lost of [false,true]){
  let gets=0,posts=0;
  const fetch=t.mock.method(globalThis,'fetch',async(_,o)=>{
   if(o.body){
    posts++;assert.deepEqual(JSON.parse(o.body),{action:'handoff',pin,seq:saved.seq,points:[]});
    return lost?new Response(null,{status:503}):Response.json({ok:true,scope,pose:dest}); // actual POST shape has no journey
   }
   gets++;return Response.json(gets===1?{...snapshot(),parkArrivalPending:true}:snapshot(dest));
  });
  const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
  assert.deepEqual(session.street(),dest.point);assert.equal(posts,1);assert.equal(gets,2);fetch.mock.restore();
 }
});

test('cold parking reload respects identity failure without recovery traffic; a stale acknowledgement reads the authentic new ground',async t=>{
 for(const first of [401,'stale']){
  let gets=0,posts=0;
  const f=t.mock.method(globalThis,'fetch',async(_,o)=>{
   if(o.body){posts++;return first===401?new Response(null,{status:401}):Response.json({ok:false});}
   gets++;return Response.json(gets===1?{...snapshot(),parkArrivalPending:true}:snapshot(next));
  });
  const attempt=openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
  if(first===401){await assert.rejects(attempt);assert.equal(gets,1)}
  else{assert.deepEqual((await attempt).street(),next.point);assert.equal(gets,2)}
  assert.equal(posts,1);f.mock.restore();
 }
});
test('parking handoff does not adopt a competing transfer, unconsumed park, changed identity or different acknowledged foot',async t=>{
 for(const [reply,current,reads] of [
  [{ok:true,scope,pose:next},snapshot({...next,point:[444,555]}),2],
  [{ok:false,scope,pose:next},snapshot({...next,point:[444,555]}),2],
  [{ok:false},{...snapshot(next),parkArrivalPending:true},2],
  [{ok:false},{...snapshot(next),link:{held:true}},2],
  [{ok:false},{...snapshot(next),scope:'f'.repeat(64)},2],
  [{ok:false,scope:'f'.repeat(64)},snapshot(next),1],
  [{ok:false},snapshot({...next,seq:next.seq+1}),2]
 ]){
  let gets=0,posts=0;const f=t.mock.method(globalThis,'fetch',async(_,o)=>{
    if(o.body){posts++;return Response.json(reply)}
    return Response.json(++gets===1?{...snapshot(),parkArrivalPending:true}:current);
  });
  await assert.rejects(openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest}));
  assert.equal(gets,reads);assert.equal(posts,1);f.mock.restore();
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
