// Read-only aggregate source seam, not a game, DB, official authentication,
// or formal continuity receipt test.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const manifest=JSON.parse(readFileSync(process.argv[2]??new URL('./position-head-observation-r1260.json',import.meta.url),'utf8'));
const source=readFileSync(process.argv[3]??new URL('./position-head-observation-r1260.mjs',import.meta.url),'utf8');
const body=source.slice(source.indexOf('const signedCurrent')).replaceAll('export ','');
const sameRecord=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const requirePin=x=>structuredClone(x);
const {positionHeadObservationQuery:q,summarizePositionHeadObservation:sum}=new Function('requirePin','sameRecord',body+'return {positionHeadObservationQuery,summarizePositionHeadObservation}')(requirePin,sameRecord);
const {map,ancestor,observation}=manifest.official,query=q(map,ancestor);
assert.equal(createHash('sha256').update(query.sql).digest('hex'),manifest.official.querySHA);
assert.deepEqual(query.params,[map.revision,map.manifestDigest,ancestor.revision,ancestor.manifestDigest]);
assert.throws(()=>q({...map,manifestDigest:'a'.repeat(64)},ancestor),/unverified/);
const result=sum(observation.row);
assert.deepEqual(result.counts,observation.row);
assert.equal(result.complete,false);assert.equal(result.uniquePositionCount,null);assert.equal(result.continuityReceipt,null);
for(const k of ['authenticatedPositionOwnerVerified','nonBlockingSaveVerified','authorizesWrite','releaseApproved'])assert.equal(result[k],false);
assert.throws(()=>sum({...observation.row,privateCoordinate:[1,2]}),/unverified/);
assert.throws(()=>sum({...observation.row,activePeople:-1}),/unverified/);
assert.throws(()=>sum({...observation.row,activePeoplePresence:100000}),/inconsistent/);
assert.throws(()=>sum({...observation.row,currentStreetJourneys:0}),/inconsistent/);
assert.throws(()=>sum({...observation.row,currentPlayerMotionHeads:100}),/inconsistent/);
console.log('R1260 aggregate query pin, exact actual count shape, failure/privacy boundaries PASS (source-only, not formal verification)');
