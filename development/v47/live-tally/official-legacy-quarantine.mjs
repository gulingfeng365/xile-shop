// The old renderer cannot see or write new formal contests. Fail closed if the
// caller supplies a different baseline; never apply by line number.
import {createHash} from 'node:crypto';
const key=/^[a-f0-9]{64}$/;
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const listBefore="      SELECT e.* FROM civic_publications p JOIN civic_elections e ON e.id=p.election_id CROSS JOIN clock c\n      ORDER BY";
const tagBefore="    if(!equalText(tag,voterTag)) return reply({error:'登录状态已改变，请刷新页面后重新确认。'},409);";
const listAfter=listBefore.replace('\n','\n      WHERE e.id NOT GLOB \'c38-ref-*\'\n');
const tagAfter=tagBefore+"\n    if(electionId.startsWith('c38-ref-')) return reply({error:'请从该公投的正式入口提交选票。'},404);";
function once(s,before,after){
 const parts=s.split(before);
 if(parts.length!==2)throw Error('baseline anchor changed');
 return parts.join(after);
}
export function buildLegacyQuarantine({source,expectedSha256}={}){
 if(typeof source!=='string'||!key.test(expectedSha256??'')||sha(source)!==expectedSha256||source.includes("c38-ref-*"))
  throw Error('unknown, stale or already altered baseline');
 const worker=once(once(source,listBefore,listAfter),tagBefore,tagAfter);
 if(worker.replace(listAfter,listBefore).replace(tagAfter,tagBefore)!==source)throw Error('non-local patch');
 return Object.freeze({worker,baseSha256:expectedSha256,releaseSha256:sha(worker)});
}
