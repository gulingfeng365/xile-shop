// Static source-only typed terminal anchor amendment, not a map publisher or runtime source.
import {createHash} from "node:crypto";
import {isDeepStrictEqual as same} from "node:util";
const sha=b=>createHash("sha256").update(b).digest("hex"),hash=x=>sha(JSON.stringify(x)+"\n"),ck=(v,m)=>{if(!v)throw Error(m)};
const expected=[{"district":"YD-XL-03-D01","terminal":"metro-226117115","originalSHA":"dfee9e2c422f7aad61788dece657cae4baeef461602960b5f058caa3b4699f52","baseSHA":"b7550800b9e25fe9b6df5f7ac1e4552b785a8f330e3389fc692371e3f9a9b747","compactSHA":"8fd59639c2149af1d7a5754454a1de892f395ec159ad34bd42f8631eff025b4d","maskSHA":"f9190d2dc9782b8d23d70a09dffac0dbbb593e93f858ed143201182ad2a9f496","recordSHA":"9262d471cf7604536e3257faa4cea2129a96a7fa9a44bff1f23a997ce889d22f","proofSHA":"57c83a5e7bbc608205b90293bc4dc1d681915355d241bf1f041ff05cc28053df","proofBlob":"76a946078e5387fa02407213ba69beecff54171e","failed":[5],"passing":[0,1,2,3,4],"gate":[6989430,7815960],"line":null},{"district":"YD-XL-XLC-YX","terminal":"metro-240781815","originalSHA":"6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7","baseSHA":"5e22f683bd537993a8179c43ef684f97e744e4b931cb191970378e58241e56aa","compactSHA":"706e8d42f44f4e80f00953b134fb968db5b89280887a97434c15175fb443560d","maskSHA":"879e6c91b2bd663796a40ec5b25f7554417ad14314e55fee2e46f14c4ec92b72","recordSHA":"701836dd38ce9142a66aa8a90e2d278003e648d3a92d3a7efc6e371e7315d12f","proofSHA":"76f070a1c312bcd7363dac90880e202098dc3e09550fed6c37b429e8191c9e76","proofBlob":"413f94ec62279d9b8fc1ebe05dfa3b2d6c4443ea","failed":[2,3,4,5],"passing":[0,1],"gate":[7900000,8322840],"line":"xlt-240781815"}];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const measure=p=>p.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0)/24;
export function buildTerminalAnchorAmendment(compactRaw,proofRaw){
 const doc=JSON.parse(compactRaw),q=expected.find(x=>x.district===doc.district);
 ck(q&&sha(compactRaw)===q.compactSHA&&sha(proofRaw)===q.proofSHA,"exact immutable current source/geometry proof required");
 const proof=JSON.parse(proofRaw),{originalStreetRetentionCompact:mask,...base}=doc;
 ck(hash(base)===q.baseSHA&&hash(mask)===q.maskSHA&&mask.policyDigest===proof.policySHA&&proof.sourceOnly===true&&proof.mayActivate===false&&proof.actualSurfaceAuthority===null&&proof.actualTravel===null,"certified current base and non-authorizing proof");
 for(const k of ["district","originalSHA","baseSHA","compactSHA","maskSHA"])ck(proof[k]===q[k],"exact proof identity "+k);
 ck(proof.originalTerminal===q.terminal&&same(proof.originalGate,q.gate)&&proof.originalLine===q.line&&same(proof.existingValidAnchors,q.passing)&&same(proof.results.map(x=>x.ordinal),q.failed),"exact original terminal, failed cohort and preserved prior positives");
 const terms=base.metro.terminals,idx=terms.findIndex(t=>t.id===q.terminal);ck(idx>=0&&terms.filter(t=>t.id===q.terminal).length===1,"exact original terminal identity");
 const old=terms[idx];ck(hash(old)===q.recordSHA&&same(old.point,q.gate)&&(old.line??null)===q.line&&old.anchors.length===6,"exact original gate/record");
 const normalized=structuredClone(old),edits=[];
 for(const r of proof.results){const a=old.anchors[r.ordinal],p=r.proposal;
  ck(a&&p&&same(a.corner,r.originalCorner)&&same(a.path,r.oldPath)&&same(p.sameOriginalCorner,a.corner)&&same(p.originalCornerPoint,a.path.at(-1))&&same(p.actualCurrentCornerPoint,r.currentMaskCorner)&&same(p.originalGate,q.gate)&&r.sameCornerCurrent?.oldToCurrentDirect===true,"preserve original corner and gate identity");
  ck(r.priorEndpoint.clearForward===true&&r.priorEndpoint.clearReverse===true&&r.endpoint.clearForward===true&&r.endpoint.clearReverse===true&&r.newEndpoint.clearForward===true&&r.newEndpoint.clearReverse===true&&p.actualRouteAuthority===null&&p.mayActivate===false,"both old and new endpoint and exact strict non-authorizing evidence");
  const newPath=p.actualForward;
  ck(Array.isArray(newPath)&&newPath.length>=2&&newPath.every(point)&&same(newPath[0],q.gate)&&same(newPath.at(-1),p.actualCurrentCornerPoint)&&same(p.actualReverse,newPath.slice().reverse())&&Math.abs(measure(newPath)-p.actualGroundM)<1e-6,"exact measured bidirectional route");
  normalized.anchors[r.ordinal]={...a,path:structuredClone(newPath)};edits.push({ordinal:r.ordinal,originalCorner:a.corner,oldPathSHA:hash(a.path),newPathSHA:hash(newPath),originalCornerPoint:a.path.at(-1),currentSameCornerPoint:p.actualCurrentCornerPoint,actualGroundM:p.actualGroundM,next:normalized.anchors[r.ordinal]});
 }
 for(const i of q.passing)ck(same(normalized.anchors[i],old.anchors[i]),"no change to proven original anchors");
 const {anchors:oldAnchors,...oldRest}=old,{anchors:newAnchors,...newRest}=normalized;ck(same(oldRest,newRest)&&newAnchors.length===oldAnchors.length,"only failed anchor path changes");
 const nextBase=structuredClone(base);nextBase.metro.terminals[idx]=normalized;
 return {format:"xl-typed-terminal-anchor-local-recovery-DRAFT-v1",sourceOnly:true,mayActivate:false,authorizesWrite:false,district:q.district,terminal:q.terminal,originalSignedSHA:q.originalSHA,expectedParentBaseSHA:q.baseSHA,expectedParentCompactSHA:q.compactSHA,oldMaskSHA:q.maskSHA,oldMaskReusable:false,requiresFreshMaskCertificate:true,requiresCanonicalTopologyAndSurfaceOwnerReview:true,originalRecordSHA:q.recordSHA,nextTerminalRecordSHA:hash(normalized),prospectiveUnmaskedBaseSHA:hash(nextBase),sourceProofSHA:q.proofSHA,originalGate:q.gate,originalLine:q.line,preservedAnchorOrdinals:q.passing,edits,actualFormalAuthority:null,actualOfficialTravel:null,signedCandidate:null};
}
