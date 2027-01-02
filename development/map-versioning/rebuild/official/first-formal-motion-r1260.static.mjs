// Static seams only; no game, actual DB query, private data, or alternative runtime.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const m=JSON.parse(readFileSync(process.argv[2]??new URL('./first-formal-motion-r1260.json',import.meta.url),'utf8'));
const actor=readFileSync(process.argv[3]??new URL('./actor.mjs',import.meta.url),'utf8');
const entry=readFileSync(process.argv[4]??new URL('./entry-point.mjs',import.meta.url),'utf8');
const inverse=(source,meta)=>{
 assert.equal(sha(source),meta.newSHA);
 for(const a of [...meta.anchors].reverse()){assert.equal(source.split(a.next).length,2);source=source.replace(a.next,a.old);}
 assert.equal(sha(source),meta.oldSHA);return source;
};
const oldActor=inverse(actor,m.source.actor),oldEntry=inverse(entry,m.source.entry);
if(process.argv[5]){
 const packed=readFileSync(process.argv[5],'utf8'),digest=sha(packed),base=digest===m.official.oldSHA;
 assert.ok(base||digest===m.official.combinedBaseSHA);
 let transformed=packed;
 for(const a of m.packed.anchors){assert.equal(transformed.split(a.old).length,2);transformed=transformed.replace(a.old,a.next);}
 assert.equal(sha(transformed),base?m.official.firstMotionOnlySHA:m.official.combinedSHA);
 for(const a of [...m.packed.anchors].reverse())transformed=transformed.replace(a.next,a.old);
 assert.equal(transformed,packed);
}
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
const before=cut(oldActor,'const initialPresenceGuard=','const current=');
assert.ok(actor.includes(before),'old direct presence guard unchanged');
assert.equal(cut(oldEntry,' if(!motion&&room){',' // Historical ordinary presence'),cut(entry,' if(!motion&&room){',' // Historical ordinary presence'),'legacy indoor source unchanged');
const definitions=cut(actor,'const epoch=','const actorSQL=')+
 cut(actor,'const ownerGuard=','// The original authenticated presence')+
 cut(actor,'const initialMotionProof=','const current=');
const sql=new Function(definitions+'return {initialMotionProof,initialMotionSource,readInitialMotion,initialMotionGuard,initialPresenceGuard}')();
for(const exact of ["h.subject_key=?1","h.epoch_id=?3","h.epoch_at=?4","h.cid=?5","h.generation=?6",
 "h.real_ms>=coalesce(a.seen,0)","coalesce(a.vehicle,0)=0","r.request_id=h.last_request","r.expected_seq+1",
 "r.world_version,r.world_ms,r.real_ms","r.payload_hash","NOT GLOB"])assert.ok(sql.initialMotionSource.includes(exact),exact);
for(const exact of ["a.room IS ?12","a.x IS ?13","a.y IS ?14","a.vehicle IS ?15","a.seen IS ?16","h.x IS ?9","h.y IS ?10","h.real_ms IS ?11"])assert.ok(sql.readInitialMotion.includes(exact),exact);
for(const exact of ["json_type(?2,'$.formalMotion')='text'","=json_extract(?2,'$.formalMotion')","h.x=json_extract(?2,'$.point[0]')","h.y=json_extract(?2,'$.point[1]')","p.revision=json_extract(?2,'$.revision')"])assert.ok(sql.initialMotionGuard.includes(exact),exact);
assert.ok(!sql.initialPresenceGuard.includes('formalMotion'));
assert.ok(actor.includes("firstMotion=firstPresence&&Object.hasOwn(initial.initialPresence,'formalMotion')"));
assert.ok(actor.includes("(firstMotion?initialMotionOwner:initialPresenceOwner)"));
assert.ok(actor.includes("firstMotion?initialMotionGuard:initialPresenceGuard"));
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const probe=new AsyncFunction('record','context','legacy','row','db','ownerArgs','readInitialMotion',cut(actor,'  const firstRead=','  const initial=')+'return {firstRead,formalMotion};');
const context={initialPositionRead:true},row={mx:20,my:30,since:200,room:'street',x:10,y:20,vehicle:0,seen:100},ownerArgs=Array(8).fill(null);
let calls=0,bindings;
const db={prepare(){calls++;return {bind(...a){bindings=a;return{async first(){return{proof:'fixture-proof'}}}}}}};
for(const [r,c,l,p] of [[{},context,{},row],[null,{}, {},row],[null,context,{active:true},row],[null,context,{}, {...row,occupied:true}],[null,context,{}, {...row,vehicle:1}],[null,context,{}, {...row,seen:201}]]){
 const result=await probe(r,c,l,p,db,ownerArgs,sql.readInitialMotion);assert.equal(result.formalMotion,null);assert.equal(calls,0);
}
const result=await probe(null,context,{},row,db,ownerArgs,sql.readInitialMotion);
assert.equal(calls,1);assert.deepEqual(bindings.slice(8),[20,30,200,'street',10,20,0,100]);assert.equal(result.formalMotion,'fixture-proof');
const stalled=await probe(null,context,{},row,{prepare(){return{bind(){return{async first(){return null}}}}}},ownerArgs,sql.readInitialMotion);
assert.equal(stalled.formalMotion,null);
const projection=new Function('allowOriginalMotion','motion','start','localDoor','district','p','redirects','area','formalMotion','pose',cut(entry,'  if(allowOriginalMotion&&motion){','  // Original accepted street presence')+'return null;');
for(const witness of ['fixture-proof',null]){
 const point=[20,30],view=projection(true,true,'door',()=>{throw Error('not needed')},{},point,new Map(),'district',witness,{version:2});
 assert.deepEqual(view.initialPresence,{point,formalMotion:witness});assert.equal(view.migration.pose.x,20);assert.equal(view.migration.pose.y,30);
}
assert.throws(()=>projection(true,true,null,()=>null,{},[20,30],new Map(),'district',null,{version:2}),/original motion district entry unavailable/);
assert.ok(entry.includes("if(allowOriginalMotion&&motion)throw Error('original motion district unavailable')"));
console.log('R1260 first-motion source seams PASS: exact witness, no existing-save query, distinct original guard, no relocation, inverse, original indoor source unchanged.');
