// Recompose independently reviewed, exact source-only district changes. A whole
// corrected stale district must never overwrite a separately restored host.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
const sha=b=>createHash('sha256').update(b).digest('hex');
const encode=x=>Buffer.from(JSON.stringify(x)+'\n');
const check=(x,m)=>{if(!x)throw Error(m);};
const PROOF_SHA='08fffc04832adc8c495bbe041d0483f00bb6b913c5a941cf21cab1169c514918';
const OLD_INV_SHA='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e';
// These are the two exact source reviewed districts, not a generalized map writer.
const DISTRICTS=['YD-FY-01-D01','YD-XL-03-D02'];
const HOST_SHA=Object.freeze({'YD-FY-01-D01':'deeff5bc34f46d1c607d0bb8cb53bf483e5dcd003881f2d4d29e546505443417','YD-XL-03-D02':'eb4c01177e8f8459cf8b16e58e98b7f803fa55823690df69d7e2db74ed274626'});
function onlyNativeRow(d,settlement,from,to){
 const copy=structuredClone(d);const places=copy.places.filter(p=>Array.isArray(p.blocks)&&p.blocks.some(b=>same(b,from)));
 check(places.length===1,'native original row does not appear in exactly one place');const place=places[0];
 // compact place has a stable id; normalization is forbidden here.
 check(Object.values(place).some(v=>v===settlement),'stable settlement mismatch');
 const matches=place.blocks.map((b,i)=>same(b,from)?i:-1).filter(i=>i>=0);
 check(matches.length===1,'duplicate or missing exact native row');
 check(from.at(-1)===to.at(-1),'native serial identity changed');
 place.blocks[matches[0]]=structuredClone(to);return copy;
}
export function composeRailRetargetWithHosts({proofBytes,baseInventoryBytes,district,originalBytes,priorBytes,reviewedRailChildBytes,hostPreservedBytes,expectedHostDigest}={}){
 check(sha(proofBytes)===PROOF_SHA,'rail correction proof was not the exact reviewed source');check(sha(baseInventoryBytes)===OLD_INV_SHA,'not the exact reviewed prior inventory');
 const proof=JSON.parse(proofBytes),inv=JSON.parse(baseInventoryBytes);check(proof.sourceOnly===true&&proof.signedMap===false&&proof.mayActivate===false&&proof.formalWriteAuthorized===false&&same(proof.pin,inv.parentPin),'unsafe proof scope');
 check(proof.rows.length===2&&same(proof.rows.map(x=>x.district).sort(),DISTRICTS),'wrong fixed correction scope');
 const row=proof.rows.find(x=>x.district===district),base=inv.rows.find(x=>x.district===district);check(row&&base,'unknown correction district');
 check(sha(originalBytes)===row.originalDigest&&base.originalDigest===row.originalDigest&&sha(priorBytes)===row.priorDraftDigest&&base.unsignedCandidateDigest===row.priorDraftDigest,'original or prior bytes mismatch');
 check(sha(reviewedRailChildBytes)===row.candidateDigest&&reviewedRailChildBytes.length===row.candidateBytes&&row.fullByteInverse===true&&row.originalRailExact===true,'reviewed child mismatch');
 const prior=JSON.parse(priorBytes),rail=JSON.parse(reviewedRailChildBytes),original=JSON.parse(originalBytes),host=JSON.parse(hostPreservedBytes);
 check(expectedHostDigest===HOST_SHA[district]&&sha(hostPreservedBytes)===expectedHostDigest&&host.district===district&&same(host.format,original.format)&&host.state===original.state&&host.city===original.city,'host result identity mismatch');
 // Verify the exact accepted railway-only correction independently; no other byte may change.
 check(encode(onlyNativeRow(prior,row.settlement,row.badRaw,row.nextRaw)).equals(reviewedRailChildBytes),'accepted rail child contains other changes');
 check(encode(onlyNativeRow(rail,row.settlement,row.nextRaw,row.badRaw)).equals(priorBytes),'accepted rail inverse differs');
 check(same(host.metro,original.metro)&&same(host.footways,original.footways)&&same(host.shopping,original.shopping),'host restoration changed original routes');
 const child=onlyNativeRow(host,row.settlement,row.badRaw,row.nextRaw),bytes=encode(child);
 check(encode(onlyNativeRow(child,row.settlement,row.nextRaw,row.badRaw)).equals(hostPreservedBytes),'composed inverse differs from actual host bytes');
 check(same(child.metro,host.metro)&&same(child.footways,host.footways)&&same(child.shopping,host.shopping),'composed rail routing change');
 return {bytes,receipt:{district,originalDigest:row.originalDigest,priorDigest:row.priorDraftDigest,reviewedRailDigest:row.candidateDigest,hostDigest:expectedHostDigest,composedDigest:sha(bytes),composedBytes:bytes.length,settlement:row.settlement,serial:row.serial,exactInverse:true,originalRoutesUnchanged:true,sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false}};
}
