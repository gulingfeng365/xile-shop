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
