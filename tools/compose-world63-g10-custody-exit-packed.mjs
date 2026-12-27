// G10 #1103; exact packed in-game expiry acknowledgment only. No deployment or state access.
import {createHash} from 'node:crypto';
export const beforeAnchor="function za(e,t,n,r,o,i,s,a,clock=null){let A=t.armory??=P1();t8(A),r&&(A.lastSpot={room:r.room,x:r.x,y:r.y,alias:r.alias,at:e.now}),A.case&&!P(A.case)&&(A.case.lastSeen=e.now,t4(e,t,a,r));let{op:l,model:c}=n,f=Object.hasOwn(Z3,c)?A.items[c]:null,d=Object.hasOwn(Z3,c)?Z3[c]:null,u=A.case;if(P(u))return rs(e,t,n,r,o,zi,clock);";
export const afterAnchor="function za(e,t,n,r,o,i,s,a,clock=null){let{op:l,model:c}=n;if(l===\"release\"&&!t.armory?.case){const last=t.armory?.records?.[0];const finished=Number.isSafeInteger(e.now)&&e.now>=0&&last?.at===e.now&&(last.classification===\"\\u884c\\u653f\\u5904\\u7f6e\"&&last.label===\"\\u884c\\u653f\\u62d8\\u7559\\u671f\\u6ee1\\uff0c\\u81ea\\u52a8\\u79bb\\u6240\"||last.classification===\"\\u5211\\u4e8b\\u5224\\u51b3\"&&last.label===\"\\u5211\\u671f\\u5c4a\\u6ee1\\uff0c\\u81ea\\u52a8\\u79bb\\u6240\");o(typeof a===\"string\"&&e.people?.[a]===t&&finished&&t.deceased!==true&&t.lifeStatus!==\"deceased\"&&t.incident?.stage!==\"dead\",\"\\u6ca1\\u6709\\u53ef\\u786e\\u8ba4\\u7684\\u672c\\u6b21\\u5230\\u671f\\u79bb\\u6240\\u8bb0\\u5f55\");return [0,\"\\u671f\\u9650\\u5df2\\u6ee1\\uff0c\\u5df2\\u81ea\\u52a8\\u529e\\u7406\\u79bb\\u6240\"]}let A=t.armory??=P1();t8(A),r&&(A.lastSpot={room:r.room,x:r.x,y:r.y,alias:r.alias,at:e.now}),A.case&&!P(A.case)&&(A.case.lastSeen=e.now,t4(e,t,a,r));let f=Object.hasOwn(Z3,c)?A.items[c]:null,d=Object.hasOwn(Z3,c)?Z3[c]:null,u=A.case;if(P(u))return rs(e,t,n,r,o,zi,clock);";
export const records=[["\\u884c\\u653f\\u62d8\\u7559\\u671f\\u6ee1\\uff0c\\u81ea\\u52a8\\u79bb\\u6240","\\u884c\\u653f\\u5904\\u7f6e"],["\\u5211\\u671f\\u5c4a\\u6ee1\\uff0c\\u81ea\\u52a8\\u79bb\\u6240","\\u5211\\u4e8b\\u5224\\u51b3"]];
const sha=s=>createHash('sha256').update(s).digest('hex');
const tally=(s,k)=>s.split(k).length-1;
function exact(s,h){if(typeof s!=='string'||!(/^[a-f0-9]{64}$/).test(h)||sha(s)!==h)throw Error('packed SHA mismatch')}
function producer(source){
 const lower=source.toLowerCase(),i=lower.indexOf(records[1][0]);
 if(i<0||records.some(([label])=>tally(lower,label)!==1))throw Error('automatic completion label nonunique');
 const s=source.slice(Math.max(0,i-240),i+records[1][0].length+360),pair=[records[1][0],records[0][0],records[1][1],records[0][1]].map(x=>'"'+x+'"');
 const motif=m=>m[1]+'.criminal?'+pair[0]+':'+pair[1]+',0,'+m[1]+'.criminal?'+pair[2]+':'+pair[3];
 if(!Array.from(s.matchAll(/([\w$]+)\.criminal\?/g)).some(x=>s.toLowerCase().includes(motif(x).toLowerCase()))||!/delete [\w$]+\.case/.test(s))
  throw Error('existing automatic completion producer differs');
 return s;
}
export function composeCustodyExpiryAcknowledgement(source,priorSha){
 exact(source,priorSha);producer(source);
 if(tally(source,beforeAnchor)!==1||tally(source,afterAnchor)!==0)throw Error('exact armory entry mismatch');
 const main=source.replace(beforeAnchor,()=>afterAnchor),candidateSha=sha(main);
 if(restoreCustodyExpiryAcknowledgement(main,candidateSha,priorSha)!==source)throw Error('inverse mismatch');
 return {main,priorSha,candidateSha,anchors:1,addedBindings:0,restoredExact:true};
}
export function restoreCustodyExpiryAcknowledgement(source,candidateSha,priorSha){
 exact(source,candidateSha);
 if(tally(source,afterAnchor)!==1)throw Error('candidate entry mismatch');
 const main=source.replace(afterAnchor,()=>beforeAnchor);
 exact(main,priorSha);producer(main);return main;
}
