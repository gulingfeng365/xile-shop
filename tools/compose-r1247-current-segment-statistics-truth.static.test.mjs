// Source-only verification against supplied exact packed formal module bytes.
// Never starts a Worker/game runtime, runs SQL, or contacts a service.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {composeCurrentSegmentStatisticsTruth,originalStatisticsSha,candidateStatisticsSha} from './compose-r1247-current-segment-statistics-truth.mjs';
const original=readFileSync(process.argv[2],'utf8');
const r=composeCurrentSegmentStatisticsTruth(original);
assert.equal(r.proof.base,originalStatisticsSha);
assert.equal(r.proof.candidate,candidateStatisticsSha);
assert.equal(r.restore(r.candidate),original);
assert.throws(()=>composeCurrentSegmentStatisticsTruth(original+' '));
assert.throws(()=>r.restore(r.candidate+' '));
assert.match(r.candidate,/CASE WHEN EXISTS\(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=i.state_id\) THEN 'current-segment-unreported'/);
assert.match(r.candidate,/\["activity_tick","activity_approval","activity_revocation","current_activity_tick"\]\.map|\["activity_tick","activity_approval","activity_revocation","current_activity_tick"\]\]/);
assert.match(r.candidate,/e\.activityPending=null;if\(!e\.activePartitions\)e\.active=e\.activityCovered=e\.activityExcluded=null/);
assert.match(r.candidate,/segmentUnreported&&O==="#00695f"\?null:E\(v,s.target\)/);
assert.match(r.candidate,/J=H.issues\?\.includes\("activity-current-segment-unreported"\)\?null:E\(H.active,H.target\)/);
assert.match(r.candidate,/可核验旧分区活动人数（当前分段待核验）/);
const precheck=spawnSync(process.execPath,['--check','--input-type=module'],{input:r.candidate});
assert.equal(precheck.status,0,precheck.stderr?.toString());
console.log(JSON.stringify(r.proof));
