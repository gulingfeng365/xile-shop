import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf('let reviewedMoveRecovery='),source.indexOf('if(rebuilt)rebuilt.bind(',source.indexOf('let reviewedMoveRecovery=')));
// Inspect the checked-in adapter only. Actual play/receipt tests use the
// official site through the normal entry with a dedicated ordinary account.
test('position verification is automatic and never opens a recovery control',()=>{
 assert.ok(block.includes('function holdRebuildFrame(message)'));
 const start=block.indexOf('if(recover&&'),end=block.indexOf('// A real change of identity');
 assert.ok(start>0&&end>start);
 const automatic=block.slice(start,end);
 assert.doesNotMatch(block,/button\(|\.onclick|\.after\(|offerAutomaticTrip|cancelAutoTrip/);
 assert.doesNotMatch(automatic,/clearInput\(|setAttribute\('data-world63-map-loading'|\.travel\(|\.transition\(/);
 assert.match(automatic,/!document.hidden&&reviewedMapIdentityReady\(\)/);
 assert.match(automatic,/session.scope===society\?\.visualReturnScope\(\)/);
 assert.match(automatic,/onLine===false\|\|record.busy/);
 assert.match(automatic,/Math.min\(8000,record.delay\*2\)/);
 assert.match(automatic,/await recover\(current\)/);
 assert.match(block.slice(end),/clearInput\(\)/);
});
for(const kind of ['Building','MetroLanding','MetroAlight','LinkLanding','AirLanding']){
 test('only an eligible '+kind+' receipt is selected',()=>{
  assert.ok(block.includes('canRecover'+kind+'?.()?session.recover'+kind+'Fault'));
 });
}
test('existing receipt and walking views keep their separate scope guards',()=>{
 assert.ok(source.includes('!localFoot&&!scenePending'));
 assert.ok(source.includes('!past.localFoot&&!past.scenePending'));
 assert.ok(source.includes('if(!keepInput)clearInput()'));
 assert.ok(source.includes('if(record?.output&&record.output.textContent===record.message)'));
});
test('background navigation explicitly gates a held formal ground fault',()=>{
 assert.match(source,/const ready=!!route&&mapEntryPainted&&!!world&&(?:!reviewedFrontageHold&&)?(?:!reviewedGroundAwaiting\(\)&&)?!rebuilt\?\.session\.fault\(\)/);
});
const sessionSource=readFileSync(new URL('../site/city2d-rebuild-session.js',import.meta.url),'utf8');
function section(from,to){
 const start=sessionSource.indexOf(from),end=sessionSource.indexOf(to,start+1);
 assert.ok(start>=0&&end>start,from);
 return sessionSource.slice(start,end);
}
test('a stalled walk body releases the wait but keeps the single original POST alive',()=>{
 const deadline=section('const walking=path===','// Only the initial owner');
 assert.match(deadline,/walking\|\|!keepalive/);
 assert.match(deadline,/Promise\.race\(\[response,/);
 assert.match(deadline,/walkReceipt:walking\?response:null.*12000/);
 assert.equal(deadline.match(/readResponse\(\)/g)?.length,1);
 assert.doesNotMatch(deadline,/\.abort\(|fetch\(/);
 const pending=section('const background=keepalive','// A verified negative CAS');
 assert.match(pending,/awaitingCommit:!definiteRefusal/);
 assert.match(pending,/watchLateWalk\(movementFault,error.walkReceipt\)/);
 assert.doesNotMatch(pending,/exchange\(/);
});
test('each walk verification checks visibility and bounds both headers and body',()=>{
 const reads=section('function visibleWalkRead','async function recoverNativeArrival');
 assert.match(reads,/document\?\.hidden/);
 assert.match(reads,/controller\.abort\(\)/);
 assert.match(reads,/8000/);
 assert.match(reads,/Promise\.race\(\[exchange\('pose',null,false,controller.signal\),timeout\]/);
 assert.ok(sessionSource.includes('readMovementReceipt(saved,request,visibleWalkRead,verifiedMovementRead)'));
});
test('late negatives never issue writes and require a subsequent independent read',()=>{
 const late=section('function watchLateWalk','const canRecoverMovement');
 assert.match(late,/candidate===movementFault&&saved===before&&candidate.awaitingCommit/);
 assert.match(late,/moveNotCommitted===true/);
 assert.match(late,/p.motionMs===before.motionMs/);
 assert.doesNotMatch(late,/exchange\(|persistMovement\(|fetch\(/);
 const check=section('async function recoverMovementFault','const canRecoverBuilding');
 const read=check.indexOf('await visibleWalkRead()'),write=check.indexOf("await exchange('pose',request)");
 assert.ok(read>0&&write>read);
 assert.match(check.slice(read,write),/if\(candidate.lateRefusal\|\|.*!stillCurrent\(\)\)return false/);
 assert.match(check.slice(read,write),/candidate.awaitingCommit&&unchanged/);
 assert.match(check.slice(read,write),/candidate.definiteRefusal&&unchanged/);
 assert.match(check.slice(read,write),/if\(candidate.retryUsed\)/);
 assert.match(check,/watchLateWalk\(candidate,e.walkReceipt\)/);
});
test('without an accepted count, a repeated foot cannot authorize suffix replay',()=>{
 assert.match(section('function uniqueWalkPrefix','function watchLateWalk'),/!points.slice\(n\+1\).some/);
 assert.equal(sessionSource.match(/uniqueWalkPrefix\(request.points,p.point\)/g)?.length,2);
 assert.match(sessionSource,/Number.isSafeInteger\(count\).*same\(request.points\[count-1\],q.point\)/);
});
test('a second exact CAS negative schedules another guarded read, never an immediate POST',()=>{
 const defer=section('function deferRejectedWalk','const canRecoverMovement');
 assert.match(defer,/candidate.retryUsed=false/);
 assert.match(defer,/candidate.pauseNextAt=performance.now\(\)\+500/);
 assert.doesNotMatch(defer,/fetch\(|exchange\(|outbox\./);
 const recovery=section('async function recoverMovementFault','const canRecoverBuilding');
 assert.match(recovery,/candidate.lateRefusal==='cas'&&candidate.retryUsed\)deferRejectedWalk/);
 assert.match(recovery,/status===409&&e.moveNotCommitted===true\)deferRejectedWalk/);
 assert.match(recovery,/candidate.denials&&p.motionMs!==before.motionMs/);
 assert.ok(recovery.indexOf('candidate.pauseNextAt??0')<recovery.indexOf('await visibleWalkRead()'));
});
