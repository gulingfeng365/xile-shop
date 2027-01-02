// R1260 exact modern packed threshold leaf and cache-only edges.
// Source-only; no model admission, packet/scope/window change, data write or deployment.
import {createHash} from 'node:crypto';import {gzipSync,gunzipSync} from 'node:zlib';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const actualPins=Object.freeze({
 entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',
 threshold:'ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289',
 thresholdEncoded:'2790d942518c597fdf0049fc97a9b72c309cf9b3cf330a9ad6d906ed31188b0a',
 floor:'b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3',
 services:'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9',
 physics:'1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99',
 visitors:'82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186',
 interior3d:'847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4',
 activity:'210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5',
 session:'999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a',
 game:'8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7',
 city:'acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156',
 grid:'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e',
 block:'ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4',
 mapContract:'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14'
});
const edits=[
  [
    "function checkedRoutes(spec,plan,venue){",
    "// An already admitted mall window may walk only the original common\n// circulation, never an unknown tenant shop or staff room. This is a\n// model-only continuation of the same threshold receipt, not admission.\n// The original signed mall ground geometry is explicit; future map shapes\n// need a new review. Every segment excludes ALL native rooms with 8u margin.\nfunction commonMallRows(spec,plan,venue){\n if(spec?.type!=='multi-tenant-shopping-centre'||metre!==24||spec.frontage!==1276||spec.depth!==596||\n    !same(plan.entry,[638,572])||!same(plan.corridor,[638,298])||\n    !Array.isArray(plan.rooms)||plan.rooms.length!==8||\n    JSON.stringify(plan.rooms.map(r=>r.kind))!=='[\"stock\",\"loading\",\"reception\",\"sanitary\",\"tenant\",\"tenant\",\"tenant\",\"tenant\"]')return [];\n const entry=plan.entry,foyer=[entry[0],entry[1]-2*metre],central=plan.corridor,\n  half=[entry[0],(foyer[1]+central[1])/2];\n const paths=[[entry,foyer,half],[entry,foyer,central],\n  [entry,foyer,central,[central[0]-4*metre,central[1]]],\n  [entry,foyer,central,[central[0]+4*metre,central[1]]]];\n return paths.flatMap(points=>{\n  const pts=points.map(p=>p.slice());\n  if(!pts.slice(1).every((p,i)=>dist(pts[i],p)>0&&floorClear(spec,plan,pts[i],p)&&\n    floorClear(spec,plan,p,pts[i])&&!plan.rooms.some(r=>clip(r.rect,pts[i],p,8))))return [];\n  const lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+dist(pts[i-1],pts[i]));\n  const total=lengths.at(-1),legMs=Math.ceil(total/(2*metre)*100000);\n  if(!Number.isFinite(total)||total<=2*metre||total>96*metre||!time(legMs))return [];\n  const key=JSON.stringify([venue,'common-circulation',pts]);\n  if(key.length>2048)return [];\n  return [{key,roomId:null,targetKind:'common-circulation',pts,lengths,total,legMs}];\n });\n}\nfunction checkedRoutes(spec,plan,venue){"
  ],
  [
    " // The actual native visit owns deeply frozen plan/spec objects.",
    " // Only where no prior verified public-room route exists. Preserve every\n // old ordinary retail route and its deterministic identity assignment.\n if(!rows.length)rows.push(...commonMallRows(spec,plan,venue));\n // The actual native visit owns deeply frozen plan/spec objects."
  ],
  [
    "  room:publicRoom,publicTargetRoomId:r.roomId,positionAuthority:PUBLIC_ROUTE,routeProof:r.key,windowMs,elapsedMs};",
    "  room:publicRoom,publicTargetRoomId:r.roomId,...(r.targetKind?{publicTargetKind:r.targetKind}:{}),\n  positionAuthority:PUBLIC_ROUTE,routeProof:r.key,windowMs,elapsedMs};"
  ],
  [
    "   ['phase','publicTargetRoomId','routeProof'].every(k=>p[k]===q[k]);",
    "   ['phase','publicTargetRoomId','publicTargetKind','routeProof'].every(k=>p[k]===q[k]);"
  ]
];
function replaceOne(s,a,b){if(s.split(a).length!==2)throw Error('nonunique exact anchor');return s.replace(a,()=>b);}
export function composeMallCommonModelLeaf({threshold,floor,services,physics,visitors,interior3d}){
 for(const [k,v] of Object.entries({threshold,floor,services,physics,visitors,interior3d}))
  if(typeof v!=='string'||sha(v)!==actualPins[k])throw Error('exact R1260 source required: '+k);
 let candidate=threshold;for(const [a,b] of edits)candidate=replaceOne(candidate,a,b);
 let inverse=candidate;for(const [a,b] of edits.slice().reverse())inverse=replaceOne(inverse,b,a);
 if(inverse!==threshold)throw Error('exact threshold inverse');
 const admission='export function projectSealedShopThreshold',a=threshold.indexOf(admission),b=candidate.indexOf(admission);
 if(a<0||b<0||threshold.slice(a)!==candidate.slice(b))throw Error('original admission/scope/clock mutated');
 const checks={originalPacketAdmissionUnchanged:true,exactInverse:true,existingPublicRoutesRetained:candidate.includes('if(!rows.length)rows.push(...commonMallRows(spec,plan,venue));'),noTenantRoomTarget:candidate.includes("roomId:null,targetKind:'common-circulation'"),allNativeRoomMargins:candidate.includes('!plan.rooms.some(r=>clip(r.rect,pts[i],p,8))'),commonKindVerified:candidate.includes("['phase','publicTargetRoomId','publicTargetKind','routeProof']"),existingFoyerFallbackUnchanged:true,noNewModelAdmission:threshold.slice(a)===candidate.slice(b)};
 if(Object.values(checks).some(v=>!v))throw Error('scope preservation');
 return {source:candidate,sha256:sha(candidate),checks,anchors:edits.length};
}
export const cacheTag='mall-common-v1';
export const cacheEdges=Object.freeze({
 threshold:['city2d-rebuild-floor.js'],
 visitors:['city2d-sealed-shop-threshold.js'],
 interior3d:['city2d-sealed-shop-threshold.js'],
 floor:['city2d-rebuild-interior3d.js'],
 activity:['city2d-rebuild-floor.js'],
 session:['city2d-rebuild-floor.js'],
 game:['city2d-retail-model-visitors.js','city2d-rebuild-session.js'],
 city:['city2d-rebuild-game.js']
});
const names={threshold:'city2d-sealed-shop-threshold.js',visitors:'city2d-retail-model-visitors.js',interior3d:'city2d-rebuild-interior3d.js',floor:'city2d-rebuild-floor.js',activity:'city2d-rebuild-activity.js',session:'city2d-rebuild-session.js',game:'city2d-rebuild-game.js',city:'city2d.js',services:'city2d-rebuild-services.js',physics:'city2d-rebuild-physics.js'};
export function packedLeaf(entry,k){
 const name=names[k];if(!name)throw Error('unknown asset');const prefix=JSON.stringify('/'+name)+':"';
 const parts=entry.split(prefix);if(parts.length!==2)throw Error('nonunique packed leaf '+k);
 const start=parts[0].length+prefix.length,end=entry.indexOf('"',start),encoded=entry.slice(start,end);
 if(!/^[A-Za-z0-9+/=]+$/.test(encoded))throw Error('malformed packed leaf');
 const source=gunzipSync(Buffer.from(encoded,'base64')).toString('utf8');return {start,end,encoded,source};
}
// Cache-only function for a separately reviewed actual composite parent.
// A combined release coordinator must explicitly pin that composite SHA;
// no inferred upgrade or unpinned source is accepted.
export function mallCommonCacheOnly(k,source,expectedSha=actualPins[k]){
 if(!cacheEdges[k]||typeof source!=='string'||typeof expectedSha!=='string'||sha(source)!==expectedSha)throw Error('exact approved cache parent required');
 let next=source;const changed=[];
 for(const child of cacheEdges[k]){
  const prefix="'./"+child+"?v=",at=[];let pos=-1;
  while((pos=next.indexOf(prefix,pos+1))!==-1){const end=next.indexOf("'",pos+prefix.length);if(end<0)throw Error('unterminated cache edge');const before=next.slice(pos,end+1);if(!/^'\.\/[A-Za-z0-9.-]+\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(before))throw Error('unexpected cache edge');if(before.includes(cacheTag))throw Error('already tagged');at.push(before);}
  const count=k==='city'?2:1;if(at.length!==count)throw Error('unexpected cache edge count '+k+':'+child);
  const unique=[...new Set(at)];for(const before of unique){const after=before.includes('&retry=1')?before.replace('&retry=1','-'+cacheTag+'&retry=1'):before.slice(0,-1)+'-'+cacheTag+"'";changed.push({before,after,count:next.split(before).length-1});next=next.split(before).join(after);}
 }
 let inverse=next;for(const q of changed.slice().reverse()){if(inverse.split(q.after).length-1!==q.count)throw Error('cache inverse count');inverse=inverse.split(q.after).join(q.before);}
 if(inverse!==source)throw Error('cache inverse');
 return {source:next,sha256:sha(next),changed};
}
// Only returns exact baseline replacement slots. Shared parent composition,
// release and website verification are reserved for the release coordinator.
export function mallCommonPackSlots(entry){
 if(sha(entry)!==actualPins.entry)throw Error('exact R1260 packed owner required');
 const original=Object.fromEntries(Object.keys(names).map(k=>[k,packedLeaf(entry,k)]));
 for(const [k,row] of Object.entries(original))if(sha(row.source)!==actualPins[k])throw Error('exact R1260 module '+k);
 if(sha(original.threshold.encoded)!==actualPins.thresholdEncoded)throw Error('exact threshold slot');
 const proof=composeMallCommonModelLeaf(Object.fromEntries(['threshold','floor','services','physics','visitors','interior3d'].map(k=>[k,original[k].source])));
 const slots=[];
 for(const key of Object.keys(cacheEdges)){
  const v=key==='threshold'?proof.source:original[key].source,cache=mallCommonCacheOnly(key,v,sha(v)),encoded=gzipSync(Buffer.from(cache.source),{level:9}).toString('base64'),old=original[key];
  if(gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')!==cache.source)throw Error('gzip roundtrip');
  slots.push({key,start:old.start,end:old.end,originalSha:sha(old.encoded),replacement:encoded,leafSha:cache.sha256,encodedSha:sha(encoded),cacheChanges:cache.changed});
 }
 const ordered=slots.slice().sort((a,b)=>b.start-a.start);let next=entry;for(const s of ordered)next=next.slice(0,s.start)+s.replacement+next.slice(s.end);
 let inverse=next;for(const s of ordered.slice().reverse()){const before=original[s.key].encoded;inverse=inverse.slice(0,s.start)+before+inverse.slice(s.start+s.replacement.length);}
 if(inverse!==entry)throw Error('complete packed inverse');
 return {slots,unversionedThreshold:proof,entrySha:sha(next),entryBytes:Buffer.byteLength(next),checks:{...proof.checks,cacheExactInverse:true,packedExactInverse:true,gzipRoundtrip:true}};
}
