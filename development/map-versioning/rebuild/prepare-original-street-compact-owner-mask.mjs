// Source-only compact mask materialization. This module returns immutable
// draft data only, not a callable street policy or runtime activation token.
// Exact full archival certificate remains independently reviewed.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const ck=(a,b)=>{if(!a)throw Error(b)},sha=b=>createHash('sha256').update(b).digest('hex'),raw=o=>Buffer.from(JSON.stringify(o)+'\n'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const packageSHA='32541ded274c57efeda5014d97cfc3e6178ee6ce98a14f894e2cabb352d214a1',gzipSHA='36dfddb7964beac7de9afe63694e122f41b745e7d3e4b9d708d5d5e3ad923fe5';
const unique=(a)=>Array.isArray(a)&&new Set(a).size===a.length;
function compact(entry){
 const c=entry.certificate,p=c.policy;
 ck(c.mayActivate===false&&c.sourceOnly===true&&sha(raw(c))===entry.certificateDigest&&sha(raw(Object.fromEntries(Object.entries(p).filter(([k])=>k!=='priorSameSideNativePaths'))))===c.sourceEvidence.policyDigest,'full archived draft mismatch');
 const edges=p.affected.map(a=>{ck(a&&Array.isArray(a.edge)&&a.edge.length===3&&typeof a.allow==='boolean'&&typeof a.target==='boolean'&&unique(a.allowedCrossingKeys)&&unique(a.allowedTurnKeys)&&(!a.target||Array.isArray(a.old?.restrictions)&&a.allow),'full archived affected edge schema');return [a.id,a.edge,a.allow,a.target,a.allowedCrossingKeys,a.allowedTurnKeys,a.target?a.old.restrictions:null];});
 const walkKeys=[...new Set([...p.beforeWalkKeys,...p.originalWalkKeys])],paths=p.priorSameSideNativePaths;
 ck(unique(edges.map(a=>a[0]))&&unique(p.junctions.map(a=>a.join('/')))&&unique(p.beforeWalkKeys)&&unique(p.originalWalkKeys)&&unique(paths.map(a=>a[0]))&&paths.every(([k,v])=>p.beforeWalkKeys.includes(k)&&Array.isArray(v)&&v.length>0&&v.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))),'compact duplicate/invalid original evidence');
 return {format:'xl-original-street-compact-mask-DRAFT-v1',sourceOnly:true,mayActivate:false,district:c.district,originalPin:c.originalPin,originalDistrictDigest:c.originalDistrictDigest,candidateBaseDigest:c.candidateBaseDigest,fullCertificateDigest:entry.certificateDigest,policyDigest:c.sourceEvidence.policyDigest,targets:c.targets.map(t=>[t.id,t.edge]),affectedEdges:edges,touchedJunctions:p.junctions,allowedDirectedWalkKeys:walkKeys,priorSameSideNativePaths:paths};
}
function assertEquivalent(entry,m){
 const c=entry.certificate,p=c.policy,expectedAll=[...new Set([...p.beforeWalkKeys,...p.originalWalkKeys])];
 ck(m.format==='xl-original-street-compact-mask-DRAFT-v1'&&m.sourceOnly===true&&m.mayActivate===false&&m.district===c.district&&same(m.originalPin,c.originalPin)&&m.originalDistrictDigest===c.originalDistrictDigest&&m.candidateBaseDigest===c.candidateBaseDigest&&m.fullCertificateDigest===entry.certificateDigest&&m.policyDigest===c.sourceEvidence.policyDigest,'compact source authority differs');
 ck(same(m.targets,c.targets.map(t=>[t.id,t.edge]))&&same(m.touchedJunctions,p.junctions)&&same(m.allowedDirectedWalkKeys,expectedAll)&&same(m.priorSameSideNativePaths,p.priorSameSideNativePaths),'compact original target/walk/path differs');
 ck(m.affectedEdges.length===p.affected.length,'compact arm scope differs');
 for(let i=0;i<p.affected.length;i++){const x=m.affectedEdges[i],a=p.affected[i];ck(same(x,[a.id,a.edge,a.allow,a.target,a.allowedCrossingKeys,a.allowedTurnKeys,a.target?a.old.restrictions:null]),'compact actual edge/cross/turn/restriction differs');}
}
export function prepareOriginalStreetCompactMasks(options={}){
 ck(options&&Object.getPrototypeOf(options)===Object.prototype&&Object.keys(options).length===1&&typeof options.certificateGzipBase64==='string','no caller graph/policy/authorization accepted');
 const gz=Buffer.from(options.certificateGzipBase64,'base64');ck(gz.toString('base64')===options.certificateGzipBase64&&sha(gz)===gzipSHA,'exact full archive gzip SHA');
 const b=gunzipSync(gz,{maxOutputLength:12*1024*1024});ck(sha(b)===packageSHA,'exact full archive raw SHA');const full=JSON.parse(b);
 ck(full.sourceOnly===true&&full.mayActivate===false&&full.actualRoadAuthority===null&&full.signedMap===null&&full.rows.length===137,'source draft package identity');
 const rows=[],all=new Set(),sizes={fullCertificates:0,compactMasks:0,maxFullCertificate:0,maxCompactMask:0},counts={districts:0,targets:0,affectedEdges:0,allowedCrossings:0,allowedTurns:0,touchedJunctions:0,allowedDirectedWalkKeys:0,priorSameSideNativePaths:0};
 let negative=0;
 for(const entry of full.rows){
  const m=compact(entry);assertEquivalent(entry,m);
  const d=raw(m);ck(d.length<=2*1024*1024,'compact mask size cap');
  rows.push({district:m.district,compactMaskDigest:sha(d),compactMaskBytes:d.length,fullCertificateDigest:entry.certificateDigest,fullCertificateBytes:entry.certificateBytes,mask:m});
  for(const [id] of m.targets){ck(!all.has(id),'duplicate national original edge');all.add(id);}
  sizes.fullCertificates+=entry.certificateBytes;sizes.compactMasks+=d.length;sizes.maxFullCertificate=Math.max(sizes.maxFullCertificate,entry.certificateBytes);sizes.maxCompactMask=Math.max(sizes.maxCompactMask,d.length);
  counts.districts++;counts.targets+=m.targets.length;counts.affectedEdges+=m.affectedEdges.length;counts.allowedCrossings+=m.affectedEdges.reduce((n,e)=>n+e[4].length,0);counts.allowedTurns+=m.affectedEdges.reduce((n,e)=>n+e[5].length,0);counts.touchedJunctions+=m.touchedJunctions.length;counts.allowedDirectedWalkKeys+=m.allowedDirectedWalkKeys.length;counts.priorSameSideNativePaths+=m.priorSameSideNativePaths.length;
  if(rows.length===1){const reject=f=>{try{f();return false}catch{return true}},clone=()=>structuredClone(m),tests=[
   ()=>assertEquivalent(entry,{...m,mayActivate:true}),
   ()=>assertEquivalent(entry,{...m,fullCertificateDigest:'0'.repeat(64)}),
   ()=>assertEquivalent(entry,{...m,allowedDirectedWalkKeys:[...m.allowedDirectedWalkKeys,'forged-walk']}),
   ()=>assertEquivalent(entry,{...m,priorSameSideNativePaths:m.priorSameSideNativePaths.slice(1)}),
   ()=>{const q=clone();q.affectedEdges[0][2]=!q.affectedEdges[0][2];assertEquivalent(entry,q)},
   ()=>{const q=clone();q.affectedEdges[0][4].push('forged-cross');assertEquivalent(entry,q)},
   ()=>{const q=clone();q.affectedEdges[0][5].push('forged-turn');assertEquivalent(entry,q)},
   ()=>{const q=clone();let x=q.affectedEdges.find(r=>r[3]);x[6]=['forged-restriction'];assertEquivalent(entry,q)},
   ()=>assertEquivalent(entry,{...m,touchedJunctions:m.touchedJunctions.slice(1)})
  ];ck(tests.every(reject),'compact mask negative failed');negative=tests.length;}
 }
 ck(counts.targets===638&&all.size===638&&counts.districts===137,'compact exact original roster');
 return {format:'xl-original-street-compact-mask-DRAFT-package-v1',sourceOnly:true,mayActivate:false,actualRoadAuthority:null,signedMap:null,fullPackageSHA:packageSHA,inventorySHA:full.inventorySHA,counts,sizes,actualNegativeChecks:negative,rowsDigest:sha(raw(rows)),rows};
}


// Hypothetical full-resource byte math only. This leaves the source candidate
// and original signed files unchanged and produces no manifest/pin/approval.
export function verifyCompactMasksAgainstCandidate(options={}){
 const names=['parentRoot','inventoryPath','priorRawIndexPath','newRawIndexPath','compactGzipBase64'];
 ck(options&&Object.getPrototypeOf(options)===Object.prototype&&Object.keys(options).length===names.length&&names.every(k=>typeof options[k]==='string'&&options[k].length),'only source paths and exact compact bytes required');
 const src=readFileSync(options.inventoryPath);ck(sha(src)==='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4','current candidate inventory changed');const inventory=JSON.parse(src),gz=Buffer.from(options.compactGzipBase64,'base64');
 ck(gz.toString('base64')===options.compactGzipBase64&&sha(gz)==='8224e2677660bef6855114f23d4711a3de3656eb422947c8a67701a65ba532d6','exact compact draft gzip bytes');
 const b=gunzipSync(gz,{maxOutputLength:7*1024*1024});ck(sha(b)==='b81cbc2b88f3422925a2983f810a528881ec48ae29ad0ee7693a5f4afbdc0864','exact compact draft bytes');const draft=JSON.parse(b);
 ck(draft.sourceOnly===true&&draft.mayActivate===false&&draft.actualRoadAuthority===null&&draft.inventorySHA===sha(src)&&draft.rows.length===137&&sha(raw(draft.rows))===draft.rowsDigest,'compact exact draft root mismatch');
 const idx={...JSON.parse(readFileSync(options.priorRawIndexPath)),...JSON.parse(readFileSync(options.newRawIndexPath))},maskByDistrict=new Map(draft.rows.map(x=>[x.district,x])),resources=[];
 ck(maskByDistrict.size===137,'duplicate compact map district');
 for(const r of inventory.rows){
  const f=readFileSync(idx[r.unsignedCandidateDigest]??join(options.parentRoot,'districts',r.district+'.json')),base=JSON.parse(f);ck(sha(f)===r.unsignedCandidateDigest&&f.equals(raw(base))&&base.district===r.district&&!Object.hasOwn(base,'originalStreetRetentionCompact'),'exact current candidate source bytes changed');
  const m=maskByDistrict.get(r.district);
  if(!m){resources.push({district:r.district,baseDigest:r.unsignedCandidateDigest,baseBytes:f.length,compactMaskDigest:null,fullCertificateDigest:null,hypotheticalFullDigest:sha(f),hypotheticalFullBytes:f.length});continue;}
  ck(m.mask.sourceOnly===true&&m.mask.mayActivate===false&&m.mask.district===r.district&&m.mask.originalDistrictDigest===r.originalDigest&&m.mask.candidateBaseDigest===r.unsignedCandidateDigest&&sha(raw(m.mask))===m.compactMaskDigest&&raw(m.mask).length===m.compactMaskBytes&&m.mask.fullCertificateDigest===m.fullCertificateDigest,'exact draft compact mask current owner scope');
  const proposed=raw({...base,originalStreetRetentionCompact:m.mask});ck(proposed.length<=16*1024*1024,'hypothetical compact district exceeds source reader byte cap');
  resources.push({district:r.district,baseDigest:r.unsignedCandidateDigest,baseBytes:f.length,compactMaskDigest:m.compactMaskDigest,fullCertificateDigest:m.fullCertificateDigest,hypotheticalFullDigest:sha(proposed),hypotheticalFullBytes:proposed.length});
 }
 ck(resources.length===296&&resources.filter(x=>x.compactMaskDigest).length===137,'exact prospective resource count');
 return {format:'xl-original-street-compact-resource-review-DRAFT-v1',sourceOnly:true,mayActivate:false,actualRoadAuthority:null,signedMap:null,manifestDigest:null,directoryDigest:null,bundleDigest:null,releaseDigest:null,inventorySHA:sha(src),compactPackageSHA:sha(b),counts:{districts:resources.length,withDraftMask:137,unchanged:159},baseBytes:resources.reduce((n,x)=>n+x.baseBytes,0),hypotheticalTotalBytes:resources.reduce((n,x)=>n+x.hypotheticalFullBytes,0),maxHypotheticalDistrictBytes:Math.max(...resources.map(x=>x.hypotheticalFullBytes)),resourcesDigest:sha(raw(resources)),resources};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [mode,a,b,c,d,e]=process.argv.slice(2),parts=s=>s.split(',').map(p=>readFileSync(p).toString().trim()).join('');if(mode==='prepare')console.log(JSON.stringify(prepareOriginalStreetCompactMasks({certificateGzipBase64:parts(a)})));else if(mode==='verify-resources')console.log(JSON.stringify(verifyCompactMasksAgainstCandidate({parentRoot:a,inventoryPath:b,priorRawIndexPath:c,newRawIndexPath:d,compactGzipBase64:parts(e)})));else throw Error('source-only prepare or verify-resources required');}
