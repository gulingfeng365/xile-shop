// Source-only R1248 private public-transport package handoff. Does not publish,
// upload, bind, grant, authorize or run any game. No accepted table means
// the exact two original modules are returned unchanged.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
// Import tableAssets from the independently checked #1651 worktree, not
// from this source-only integration branch (where it need not exist).
export const originalInventoryVerifierModuleSha='2a50e92e5c769e71f337fadbf61c7a39945e7b34dd0f525cd0f6dffd8657e07f';
const originalInventoryVerifierFunctionSha='206149fbfe7a3053a36124a511a10411a2f2d987329c54d686eab2edf041926b';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const originalRuntimeSha='bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562';
export const originalEntrySha='a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8';
export const actualMapPin=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,
 revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype,
 exact=(x,ks)=>plain(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k)),check=(ok,msg)=>{if(!ok)throw Error('private link handoff: '+msg)};
const pinned=(b,h,what)=>{check((Buffer.isBuffer(b)||b instanceof Uint8Array)&&H(h)&&sha(b)===h,what+' independently pinned bytes required');return b};
const parse=(b,h,what)=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(pinned(b,h,what)));
const pinOK=x=>exact(x,Object.keys(actualMapPin))&&Object.keys(actualMapPin).every(k=>x[k]===actualMapPin[k]);
const runtimePairs=[
 ['function MY({view:t,original:e=null,openActor:n,index:o,read:i}={})','function MY({view:t,original:e=null,openActor:n,index:o,read:i,linkTables:__reviewedPrivateLinkTables=null}={})'],
 ['return(J?Jx:Gw)({...S,pin:r,original:e,view:t,read:i,ground:Y','return(J?Jx:Gw)({...S,...(!J&&__reviewedPrivateLinkTables?{linkTables:__reviewedPrivateLinkTables}:{}),pin:r,original:e,view:t,read:i,ground:Y'],
 ['function gM(t,{bundle:e,bundleDigest:n,releaseDigest:o,authorize:i,readClock:r,names:s,patched:a,prior:c,readRelease:l,qa5MapUntil:__qaUntil})','function gM(t,{bundle:e,bundleDigest:n,releaseDigest:o,authorize:i,readClock:r,names:s,patched:a,prior:c,readRelease:l,qa5MapUntil:__qaUntil,linkTables:__reviewedPrivateLinkTables=null})'],
 ['host:MY({view:H,original:G,index:S,openActor:E,read:v})','host:MY({view:H,original:G,index:S,openActor:E,read:v,linkTables:__reviewedPrivateLinkTables})']
];
function patch(s,pairs){
 const edits=pairs.map(([before,after])=>{const start=s.indexOf(before);check(start>=0&&start===s.lastIndexOf(before),'unique exact original anchor');return {start,end:start+before.length,before,after,beforeSha256:sha(before),afterSha256:sha(after)};}).sort((a,b)=>a.start-b.start);
 check(edits.every((e,i)=>!i||e.start>=edits[i-1].end),'disjoint original edits');
 let candidate=s;for(const e of [...edits].reverse())candidate=candidate.slice(0,e.start)+e.after+candidate.slice(e.end);
 // Restore in descending candidate offsets; preceding deltas are still present.
 const inverse=input=>{check(input===candidate,'exact candidate');let v=input,delta=0,at=[];for(const e of edits){at.push(e.start+delta);delta+=e.after.length-e.before.length}for(let i=edits.length-1;i>=0;i--){const e=edits[i],p=at[i];check(v.slice(p,p+e.after.length)===e.after,'inverse anchor');v=v.slice(0,p)+e.before+v.slice(p+e.after.length)}check(v===s,'exact inverse');return v};
 check(inverse(candidate)===s,'inverse');return {candidate,restore:inverse,edits};
}
// The provisional runtime seam accepts only private release configuration;
// this source-only preview never adds a pin or changes an official entry.
export function previewR1248PrivateLinkHost(runtime){
 check(typeof runtime==='string'&&sha(runtime)===originalRuntimeSha,'actual R1248 runtime required');return patch(runtime,runtimePairs);
}
const roots=Object.freeze({busTablePin:'links/bus-map/manifest.json',ruralTablePin:'links/rural-map/manifest.json'});
function verifyTable(pkg,meta,tableAssets){
 check(exact(meta,['family','approvalSha','inventoryObjectDigest','operatorReviewSha'])&&Object.hasOwn(roots,meta.family)&&H(meta.inventoryObjectDigest)&&H(meta.operatorReviewSha),'table review metadata');
 check(pkg&&typeof pkg.read==='function','existing actual private package reader required');
 // The operator review is an original externally trusted document. This
 // verifies its exact bytes, not the authority of its author or deployment.
 pinned(pkg.operatorReviewBytes,meta.operatorReviewSha,'original operator review');
 const approval=parse(pkg.approvalBytes,meta.approvalSha,'original approval'),anchor=approval.ruralTablePin??approval;
 check(exact(anchor,['pin','key','bytes','digest'])&&pinOK(anchor.pin)&&anchor.key===roots[meta.family]&&H(anchor.digest),'same current signed-map anchor');
 // Reuse the original source inventory validator. It reads and hashes all
 // manifest-referenced city/group objects and calculates the physical keys.
 const inventory=tableAssets(pkg.read,actualMapPin,anchor);
 check(inventory.objectDigest===meta.inventoryObjectDigest&&inventory.linkTables[meta.family]?.digest===anchor.digest,'all objects and independently reviewed inventory must match');
 return {anchor,inventory,read:pkg.read,operatorReviewSha:meta.operatorReviewSha};
}
// A specific verified official target is selected from the exact accepted
// city index and group payload, never derived from a native visual label.
function verifyTarget(table,target){
 check(exact(target,['city','siteId','from','to','service','routeName','point','routeObjectDigest'])&&Number.isSafeInteger(target.city)&&target.city>=0&&target.city<63&&typeof target.siteId==='string'&&typeof target.from==='string'&&typeof target.to==='string'&&target.from!==target.to&&typeof target.service==='string'&&typeof target.routeName==='string'&&Array.isArray(target.point)&&target.point.length===2&&target.point.every(Number.isFinite)&&H(target.routeObjectDigest),'independent exact target required');
 const manifest=parse(table.read(table.anchor.key),table.anchor.digest,'bus manifest');
 const ref=manifest.cities.find(c=>c.city===target.city);check(ref,'target city index required');
 const city=parse(table.read(ref.key),ref.digest,'city index');
 const rows=city.stops.filter(s=>Array.isArray(s)&&s[0]===target.siteId&&s[1]===target.from&&same(s.slice(2,4),target.point));
 check(rows.length===1,'exact city index site/point required');
 const prefix=target.siteId.startsWith('silver-right:')?'silver-bus:01':target.siteId.startsWith('regional:')?target.siteId.slice(9,target.siteId.lastIndexOf(':')):null;
 const refs=manifest.routes.filter(r=>r.group===prefix&&r.city===target.city&&r.digest===target.routeObjectDigest);
 check(refs.length===1,'exact reviewed operator group required');
 const row=refs[0],payload=parse(table.read(row.key),row.digest,'route object');
 check(payload.codec==='gzip'&&typeof payload.data==='string'&&Number.isSafeInteger(row.raw)&&row.raw>0&&row.raw<=6000000,'route codec');
 const raw=gunzipSync(Buffer.from(payload.data,'base64'),{maxOutputLength:row.raw});
 check(raw.length===row.raw,'route decoded size');const group=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 check(group.key===prefix&&group.city===target.city&&Array.isArray(group.stations)&&group.stations.length===row.stops&&Array.isArray(group.calls)&&group.calls.length===row.calls,'route group identity');
 const from=group.stations.map((s,i)=>({s,i})).filter(({s})=>s.siteId===target.siteId&&s.name===target.from&&same(s.street,target.point)),to=group.stations.map((s,i)=>({s,i})).filter(({s})=>s.name===target.to);
 check(from.length===1&&to.length===1,'exact origin and destination curb');
 const calls=group.calls.filter(c=>c.from===from[0].i&&c.to===to[0].i&&c.service===target.service);
 check(calls.length===1&&typeof calls[0].name==='string'&&calls[0].name===target.routeName&&Number.isFinite(calls[0].travel)&&calls[0].travel>0&&Array.isArray(calls[0].rows)&&calls[0].rows.length>=2,'exact original route segment');
 // Existing bus-table owner still validates the doorway, swept road, rights,
 // schedule, fare, seat, clock, formal records, CAS and landing at runtime.
 return Object.freeze({siteId:target.siteId,from:target.from,to:target.to,service:target.service,point:[...target.point],routeObjectDigest:row.digest,verifiedInventory:true,officialQa:false});
}
// reviewBytes is a separate external review handoff, whose hash must be
// provided by the release owner and not taken from the package under review.
// Its existence is NOT a grant; deployment approval remains outside this tool.
export function composeR1248PrivateLinkTables({runtime,entry,reviewBytes=null,trustedReviewSha=null,packages=[],inventoryVerifier=null}={}){
 check(typeof runtime==='string'&&sha(runtime)===originalRuntimeSha&&typeof entry==='string'&&sha(entry)===originalEntrySha,'actual R1248 source required');
 if(reviewBytes===null){check(trustedReviewSha===null&&packages.length===0&&inventoryVerifier===null,'no partial activation');return Object.freeze({runtime,entry,enabled:false,sourceOnly:true,restore:()=>({runtime,entry})})}
 check(typeof inventoryVerifier==='function'&&sha(Function.prototype.toString.call(inventoryVerifier))===originalInventoryVerifierFunctionSha,'exact original #1651 inventory verifier required');
 const review=parse(reviewBytes,trustedReviewSha,'independent release handoff');
 check(exact(review,['format','pin','active','prior','target'])&&review.format==='world63-private-link-source-handoff-v1'&&pinOK(review.pin)&&Array.isArray(review.active)&&review.active.length>=1&&review.active.length<=2&&Array.isArray(review.prior)&&review.prior.length<=8&&Array.isArray(packages)&&packages.length===review.active.length+review.prior.length,'complete reviewed handoff');
 const active=review.active.map((m,i)=>verifyTable(packages[i],m,inventoryVerifier)),prior=review.prior.map((m,i)=>verifyTable(packages[review.active.length+i],m,inventoryVerifier));
 check(new Set(review.active.map(m=>m.family)).size===review.active.length&&new Set([...active,...prior].map(t=>t.anchor.digest)).size===active.length+prior.length,'unique table pins');
 const urban=active.find(t=>t.anchor.key===roots.busTablePin);check(urban,'active urban bus table required for this task');
 const target=verifyTarget(urban,review.target);
 const name=t=>t.anchor.key===roots.busTablePin?'busTablePin':'ruralTablePin';
 const linkTables=Object.fromEntries(active.map(t=>[name(t),t.anchor]));
 if(prior.length)linkTables.priorBusTables=prior.map(t=>({[name(t)]:t.anchor}));
 const built=previewR1248PrivateLinkHost(runtime),old='},readRelease:()=>releaseDigest});',
  next='},readRelease:()=>releaseDigest,linkTables:'+JSON.stringify(linkTables)+'});';
 const ep=patch(entry,[[old,next]]);
 return Object.freeze({runtime:built.candidate,entry:ep.candidate,enabledCandidateOnly:true,sourceOnly:true,
  restore:()=>({runtime:built.restore(built.candidate),entry:ep.restore(ep.candidate)}),
  runtimeEdits:built.edits,entryEdits:ep.edits,target,proof:Object.freeze({trustedReviewSha,originalRuntimeSha,originalEntrySha,candidateRuntime:sha(built.candidate),candidateEntry:sha(ep.candidate),active:active.map(t=>({manifest:t.anchor.digest,objects:t.inventory.files,bytes:t.inventory.bytes,objectDigest:t.inventory.objectDigest})),prior:prior.map(t=>({manifest:t.anchor.digest,objects:t.inventory.files,bytes:t.inventory.bytes,objectDigest:t.inventory.objectDigest})),officialQa:false,productionWrites:0,exactInverse:true})});
}
