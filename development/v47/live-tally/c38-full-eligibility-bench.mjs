// Offline capacity witness for the signed C38 catalogue and a read-only world
// clock observation. It deliberately omits unverified lifecycle overlays and
// is not an approved roll or a formal election or referendum.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
const args=process.argv.slice(2).map(Number);
const [worldMs,revision,start,count]=args;
if(args.length!==4||!args.every(Number.isSafeInteger)||start<0||count<1||start+count>500)throw Error('invalid benchmark slice');
const source=await loadPinnedC38PrivateSource(process.env.C38_WORKER_SOURCE_PATH??new URL('../../../site/_worker.js',import.meta.url));
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('./c38-eligibility-freeze.sql',import.meta.url),'utf8'));
const db={prepare(query){return{bind(...values){return {
 first:async()=>sql.prepare(query).get(...values),all:async()=>({success:true,results:sql.prepare(query).all(...values)})};
}};}};
const clock=async()=>({source:'xile_world_now',rate:50,revision,worldMs});
const r=newC38EligibilityFreezeReader({db,source,readClock:clock});
const c=r=>r.districts.reduce((sum,n)=>sum+n,0);
const fence=await r.freeze({contestId:'qa-c38-directory-baseline',districts:[0,1,2,3,4,5,6,7]});
const started=performance.now(),parts=[];
for(let part=start;part<start+count;part++){
 const x=await r.readPart({fence,expectedBasis:fence.basisDigest,part,commitment:'a'.repeat(64)});
 if(x.count!==50_000||x.registered!==c(x))throw Error('census reconciliation');
 parts.push({part:x.part,processed:x.count,eligibleByBaseline:x.registered,root:x.rollRoot});
 if((part-start+1)%10===0)console.error('completed',part-start+1,'of',count);
}
sql.close();
console.log(JSON.stringify({scope:'signed fictional census baseline only; not official eligibility',worldMs,revision,basisDigest:fence.basisDigest,
 parts,elapsedMs:Math.round(performance.now()-started),maxRssKiB:process.resourceUsage().maxRSS}));
