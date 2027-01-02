import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const anchor='if(i(c,"\\u8BF7\\u5148\\u529E\\u7406\\u767B\\u8BB0"),';
const insert='i(!c||c.kind===f,"柜台已登记经营类型与当前建筑用途不一致，未办理本次业务。");';
export const backendPins=Object.freeze({
 'worker.js':Object.freeze({sha:'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b',at:1971792}),
 'pop-service-pilot-runtime.mjs':Object.freeze({sha:'88bc6e6c07bc6c5afa6d6a52b84b5b336f4ec60d924560a372b1d4000aa0e02d',at:1117404}),
 'pop-retail-pilot-runtime.mjs':Object.freeze({sha:'a4c8573b14d28a111c6cd7c5847a6b611aad1836ba92f2a723cdfb29f8054c6a',at:1116879})
});
export function stageOriginalLicensedCounterKindGuard(name,raw){
 const q=backendPins[name];if(!q||typeof raw!=='string'||hash(raw)!==q.sha||raw.indexOf(anchor)!==q.at||raw.lastIndexOf(anchor)!==q.at)throw Error('wrong actual original counter owner');
 // Insert before original existence/normalization check. The original
 // registration branch already returned and is unaffected. No payment or
 // price policy changes. A mismatched existing licence remains preserved.
 const candidate=raw.slice(0,q.at)+insert+raw.slice(q.at),inverse=candidate.slice(0,q.at)+candidate.slice(q.at+insert.length);
 if(inverse!==raw)throw Error('inverse');
 return {candidate,originalSHA256:q.sha,candidateSHA256:hash(candidate),inverseSHA256:hash(inverse),edit:{start:q.at,end:q.at,originalSHA256:hash(''),replacementSHA256:hash(insert),replacement:insert}};
}
