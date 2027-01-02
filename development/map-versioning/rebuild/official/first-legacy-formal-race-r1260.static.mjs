// Exact source and SQL-shape regression. No DB execution or game runtime.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const m=JSON.parse(readFileSync(process.argv[2]??new URL('./first-legacy-formal-race-r1260.json',import.meta.url),'utf8'));
const source=readFileSync(process.argv[3]??new URL('./actor.mjs',import.meta.url),'utf8');
assert.equal(sha(source),m.source.newSHA);assert.equal(source.split(m.source.newAnchor).length,2);
const previous=source.replace(m.source.newAnchor,m.source.oldAnchor);
assert.equal(sha(previous),m.source.oldSHA);assert.equal(source,previous.replace(m.source.oldAnchor,m.source.newAnchor));
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
const load=s=>new Function(cut(s,'const epoch=','const actorSQL=')+
 cut(s,'const ownerGuard=','// The original authenticated presence')+
 cut(s,'const initialMotionProof=','const current=')+'return {ownerGuard,initialPresenceGuard,initialMotionGuard,initialMotionSource,readInitialMotion}')();
const a=load(previous),b=load(source);
for(const k of ['ownerGuard','initialMotionGuard','initialMotionSource','readInitialMotion'])assert.equal(b[k],a[k]);
assert.ok(b.initialPresenceGuard.startsWith(a.initialPresenceGuard));
const only=b.initialPresenceGuard.slice(a.initialPresenceGuard.length);
assert.ok(only.startsWith(' AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r'));
for(const x of ["h.subject_kind='player'","h.subject_key=?1","h.epoch_id=?3","h.epoch_at=?4","h.cid=?5","h.generation=?6","h.real_ms>0","h.real_ms>=coalesce(a.seen,0)","coalesce(a.vehicle,0)=0","r.request_id=h.last_request","r.expected_seq+1","r.payload_hash","typeof(h.x)='integer'","typeof(h.y)='integer'","h.x>=0","h.y>=0","typeof(h.real_ms)='integer'"])assert.ok(only.includes(x),x);
assert.equal(Math.max(...Array.from(b.initialPresenceGuard.matchAll(/\?(\d+)/g),x=>+x[1])),8);
assert.ok(source.includes("firstMotion?initialMotionOwner:initialPresenceOwner"));
assert.ok(source.includes("firstMotion?initialMotionGuard:initialPresenceGuard"));
if(process.argv[4]){const packed=readFileSync(process.argv[4],'utf8'),hash=sha(packed),base=hash===m.official.after2606;
 assert.ok(base||hash===m.official.combinedBase);assert.equal(packed.split(m.packed.old).length,2);
 const candidate=packed.replace(m.packed.old,m.packed.next);assert.equal(sha(candidate),base?m.official.afterLegacy:m.official.combinedFinal);
 assert.equal(candidate.replace(m.packed.next,m.packed.old),packed);
}
assert.ok(Object.values(m.readOnlyOfficialExplain).every(v=>v.success&&v.changes===0&&v.changed_db===false));
console.log('First legacy conditional supersession guard PASS: original exact lawful current formal receipt, same private life, unchanged existing motion/ordinary guards, exact inverse; no game.');
