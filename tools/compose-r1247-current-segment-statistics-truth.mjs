import {createHash} from 'node:crypto';
// Pure exact packed-module edit for the current formal stats reader; no DB,
// Worker runtime, route, authorization, or deployment operations.
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const originalStatisticsSha='f757cdd4fa8f1bf9f36e1d4b18596c32b9b3ca5d4ab9b08d70560f808736e85e';
export const candidateStatisticsSha='5bfeb7f3e1ad63ebd3f083be7dcf1c98e04748439088c2dc23a61772e6da03a2';
const changes=[
 ['["activity_tick","activity_approval","activity_revocation"]].map(e=>e.map(t=>"world63_pop_"+t+"_v1"))','["activity_tick","activity_approval","activity_revocation","current_activity_tick"]].map(e=>e.map(t=>"world63_pop_"+t+"_v1"))'],
 ['CASE WHEN t.sequence IS NULL THEN NULL\n    WHEN EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1','CASE WHEN EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=i.state_id) THEN \'current-segment-unreported\'\n    WHEN t.sequence IS NULL THEN NULL\n    WHEN EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1'],
 ['if(p==="revoked"){D.issue=h+"-revoked";break}if(D.issue=h+"-invalid"','if(p==="revoked"){D.issue=h+"-revoked";break}if(h==="activity"&&p==="current-segment-unreported"){D.issue="activity-current-segment-unreported";break}if(D.issue=h+"-invalid"'],
 ['e.activityPending=a>=0||e.activityCovered===null?null:e.initialized-e.activityCovered,e.issues=[...t]','e.activityPending=a>=0||e.activityCovered===null?null:e.initialized-e.activityCovered;if(t.has("activity-current-segment-unreported")){e.activityPending=null;if(!e.activePartitions)e.active=e.activityCovered=e.activityExcluded=null}e.issues=[...t]'],
 ['let[x,k]=T.split("-");return(N[x]','if(T==="activity-current-segment-unreported")return"部分分区已有当前模型回执，本统计尚不能核验其人数与分布，旧回执未计入当前汇总";let[x,k]=T.split("-");return(N[x]'],
 ['I("\\u6309\\u5404\\u5206\\u533A\\u6700\\u65B0\\u56DE\\u6267\\u7EDF\\u8BA1\\uFF0C\\u8BA1\\u5212\\u4E2D\\u7684\\u5DE5\\u4F5C\\u4E0E\\u91C7\\u8D2D\\u4E0D\\u8BA1\\u5165\\u5B9E\\u9645\\u4E8B\\u4EF6\\u3002","fine")','I(d.issues?.includes("activity-current-segment-unreported")?"下列仅为尚无当前分段回执的分区之可核验旧模型记录；已切换当前分段的分区未计入，不能把待核验人数当成实际零人，也不代表实际到岗或交易。":"\\u6309\\u5404\\u5206\\u533A\\u6700\\u65B0\\u56DE\\u6267\\u7EDF\\u8BA1\\uFF0C\\u8BA1\\u5212\\u4E2D\\u7684\\u5DE5\\u4F5C\\u4E0E\\u91C7\\u8D2D\\u4E0D\\u8BA1\\u5165\\u5B9E\\u9645\\u4E8B\\u4EF6\\u3002","fine")'],
["function Y4(s){let d=_(\"dl\",\"progress\");","function Y4(s){let d=_(\"dl\",\"progress\"),segmentUnreported=s.issues?.includes(\"activity-current-segment-unreported\");"],
["[\"\\u6A21\\u62DF\\u6D3B\\u52A8\\u4EBA\\u6570\",s.active,\"#00695f\"]]){let T=E(v,s.target),","[segmentUnreported?\"可核验旧分区活动人数（当前分段待核验）\":\"\\u6A21\\u62DF\\u6D3B\\u52A8\\u4EBA\\u6570\",s.active,\"#00695f\"]]){let T=segmentUnreported&&O===\"#00695f\"?null:E(v,s.target),"],
["I(\"\\u5404\\u9636\\u6BB5\\u6309\\u672C\\u671F\\u76EE\\u6807\\u8BA1\\u7B97\\uFF0C\\u5360\\u6BD4\\u72EC\\u7ACB\\uFF0C\\u4EBA\\u6570\\u6709\\u91CD\\u53E0\\u3002\",\"fine intro\")","I(segmentUnreported?\"复核、准入及初始化按本期目标统计；旧分区活动小计不代表当期活动率，当前分段待核验，不显示活动占比。\":\"\\u5404\\u9636\\u6BB5\\u6309\\u672C\\u671F\\u76EE\\u6807\\u8BA1\\u7B97\\uFF0C\\u5360\\u6BD4\\u72EC\\u7ACB\\uFF0C\\u4EBA\\u6570\\u6709\\u91CD\\u53E0\\u3002\",\"fine intro\")"],
["b(\"\\u6A21\\u62DF\\u6D3B\\u52A8\\u4EBA\\u6570\")),k=s.asOf.worldMs-d.throughMinMs","b(d.issues?.includes(\"activity-current-segment-unreported\")?\"可核验旧分区活动人数\":\"\\u6A21\\u62DF\\u6D3B\\u52A8\\u4EBA\\u6570\")),k=s.asOf.worldMs-d.throughMinMs"],
["N=x1===\"events\",v=x1===\"coverage\",O=N?","N=x1===\"events\",v=x1===\"coverage\",segmentUnreported=s.children.some(h=>h.issues?.includes(\"activity-current-segment-unreported\")),O=N?"],
["\"\\u521D\\u59CB\\u5316\\u8986\\u76D6\",\"\\u6A21\\u62DF\\u6D3B\\u52A8\\u4EBA\\u6570\",\"\\u6D3B\\u52A8\\u5360\\u76EE\\u6807\"],T=_","\"\\u521D\\u59CB\\u5316\\u8986\\u76D6\",segmentUnreported?\"可核验活动人数（标注旧分区）\":\"\\u6A21\\u62DF\\u6D3B\\u52A8\\u4EBA\\u6570\",segmentUnreported?\"活动占目标（待核验项不显示）\":\"\\u6D3B\\u52A8\\u5360\\u76EE\\u6807\"],T=_"],
["J=E(H.active,H.target),B=Y(\"pair\",l1(J),y(J)),","J=H.issues?.includes(\"activity-current-segment-unreported\")?null:E(H.active,H.target),B=Y(\"pair\",l1(J),y(J)),"],
["p(H.initializationCovered),p(H.active),B];","p(H.initializationCovered),H.issues?.includes(\"activity-current-segment-unreported\")?p(H.active)+\"（旧分区）\":p(H.active),B];"]
];
function once(s,a,b){const i=s.indexOf(a);if(i<0||s.lastIndexOf(a)!==i)throw Error('ambiguous or unverified stats source marker');return s.slice(0,i)+b+s.slice(i+a.length)}
export function composeCurrentSegmentStatisticsTruth(original){
 if(typeof original!=='string'||sha(original)!==originalStatisticsSha)throw Error('exact official statistics source required');
 let candidate=original;for(const [a,b] of changes)candidate=once(candidate,a,b);
 if(sha(candidate)!==candidateStatisticsSha)throw Error('exact candidate hash mismatch');
 const restore=s=>{if(typeof s!=='string'||sha(s)!==sha(candidate))throw Error('exact candidate required');for(const [a,b] of [...changes].reverse())s=once(s,b,a);if(s!==original)throw Error('inverse mismatch');return s};
 if(restore(candidate)!==original)throw Error('exact source inverse failed');
 return Object.freeze({candidate,restore,proof:{base:sha(original),candidate:sha(candidate),edits:changes.length,exactInverse:true,sourceOnly:true,officialQa:false,activityBasis:'legacy-only when newer segment unreported',schemaFailClosed:true}});
}
