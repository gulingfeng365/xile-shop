// Source-only exact original Worker catalogue initialization optimization.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex'),check=(x,m)=>{if(!x)throw Error(m)};
export const proof=Object.freeze({
  "rawSHA": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392",
  "rawBytes": 5824402,
  "candidateSHA": "a695a21666761ccaa1d576dc1a49717043d82cbe45ab99046e2b6be86b17f866",
  "candidateBytes": 5824471,
  "start": 1338904,
  "end": 1706583,
  "literalStart": 1338911,
  "literalEnd": 1706582,
  "literalSHA": "1dcb5b577493a9428d7886c7d104ca8d1455ed0b6bff3c301d098ab84ddd2446",
  "oldDeclarationSHA": "6e1f3599157a8ea742dadb40f233bcd98293a476dc772882797216aa8f659716",
  "factorySHA": "ff4e772c50b843d752898e728ba1924883472f37ad48b03f25ee5739761c8982",
  "anchorAt": 1709059,
  "anchorSHA": "1400c39b833fa877845788dc74e8f7bdf8f061e1cbc6affdefd566d11cffcdc6",
  "replacementSHA": "834986020100324e81daf341cde570a99401124923a12bc355c42ea0e6c9ed57",
  "rows": 16074,
  "mapKeys": 32148,
  "mapSHA": "2da6e137ec08e835f52f9ff7c7e2ec87e21ea686b13db908ade295c9bc240cb9",
  "modernCalls": 0,
  "legacyCalls": 1,
  "uses": [
    {
      "at": 1709097,
      "parent": "ForOfStatement"
    }
  ],
  "evalCalls": 0,
  "syntax": 2,
  "inverse": true
});
const oldAnchor='var V9=new Map;if(!k)for(let[e,t,n]of qr)V9.set(e,[t,n>>1]),V9.set(t,[e,n&1]);';
const newAnchor='var V9=new Map;if(!k)for(let[e,t,n]of XileLegacyRoutePairCatalogue())V9.set(e,[t,n>>1]),V9.set(t,[e,n&1]);';
const one=(s,a,b)=>{check(s.split(a).length===2,'nonunique source span');return s.replace(a,b)};
export function exactCatalogueParts(raw){
 check(typeof raw==='string'&&sha(raw)===proof.rawSHA&&Buffer.byteLength(raw)===proof.rawBytes,'exact original Worker');
 const old=raw.slice(proof.start,proof.end),literal=raw.slice(proof.literalStart,proof.literalEnd),factory='function XileLegacyRoutePairCatalogue(){return '+literal+';}';
 check(old==='var qr='+literal+';'&&sha(old)===proof.oldDeclarationSHA&&sha(literal)===proof.literalSHA&&sha(factory)===proof.factorySHA,'exact original literal');
 check(raw.indexOf(oldAnchor)===proof.anchorAt&&sha(oldAnchor)===proof.anchorSHA&&sha(newAnchor)===proof.replacementSHA&&!raw.includes('XileLegacyRoutePairCatalogue'),'exact one consumer');
 return {old,literal,factory,oldAnchor,newAnchor};
}
export function stageLegacyRouteCatalogue(raw){
 const {old,factory,oldAnchor,newAnchor}=exactCatalogueParts(raw),candidate=one(one(raw,old,factory),oldAnchor,newAnchor);
 check(sha(candidate)===proof.candidateSHA&&Buffer.byteLength(candidate)===proof.candidateBytes,'candidate exact');
 check(one(one(candidate,newAnchor,oldAnchor),factory,old)===raw,'full exact reverse');return candidate;
}
