// Exact deployed R1260 parking-runtime source-only composer, no formal action.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(v,m)=>{if(!v)throw Error(m)};
export const pins=Object.freeze({
  "source": "651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a",
  "candidate": "25e2763ab8d68c100d9c7769d7fc61f0d00ad0f5bd904bf8c3782ab6922e7a5b",
  "sourceLen": 989989,
  "candidateLen": 990288,
  "start": 979408,
  "end": 979660,
  "beforeSHA": "b4edc4fabf5e956b11fd1ff526b23bd2f78b0ed1269518c5ee948dabbe71cc7f",
  "afterSHA": "099ef2b31602ac50ac14ec96f4b7fb2b5e86568c45757858760e8b81ab2d824b",
  "inverse": true
});
export const edit=Object.freeze({
  "start": 979408,
  "end": 979660,
  "before": "d?.pickup&&n8(d.pickup.proof,G))return s(d.pickup.expiresAtReal>=A.serverNow,\"\\u539F\\u63D0\\u8F66\\u8BB8\\u53EF\\u5DF2\\u8FC7\\u671F\\uFF0C\\u8BF7\\u91CD\\u65B0\\u53D6\\u5F97\\u5F53\\u524D\\u4F4D\\u7F6E\\u6536\\u636E\"),\"\\u5DF2\\u6838\\u9A8C\\u539F\\u63D0\\u8F66\\u8BB8\\u53EF\";",
  "after": "d?.pickup&&n8(d.pickup.proof,G)){const old=d.pickup;s(X(old.expiresAtReal)&&old.expiresAtReal>0,\"原提车许可时间未核实\");if(old.expiresAtReal>=A.serverNow)return\"\\u5DF2\\u6838\\u9A8C\\u539F\\u63D0\\u8F66\\u8BB8\\u53EF\";s([\"parked\",\"stopped\"].includes(d.status)&&typeof old.id===\"string\"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(old.id)&&old.proof?.source===G.source&&old.title===JSON.stringify(U4(a,c))&&old.revision===d.revision&&S4(old.pose)&&old.pose.x===g.x&&old.pose.y===g.y&&old.pose.angle===g.angle,\"原提车许可归属或车辆状态已变化，未签发新许可\")}"
});
export function composeR1260ExpiryPickup(original){
 check(typeof original==='string'&&original.length===pins.sourceLen&&sha(original)===pins.source,'exact actual R1260 parking module only');
 check(edit.start===pins.start&&edit.end===pins.end&&sha(edit.before)===pins.beforeSHA&&sha(edit.after)===pins.afterSHA&&original.slice(edit.start,edit.end)===edit.before&&original.indexOf(edit.before)===edit.start&&original.lastIndexOf(edit.before)===edit.start,'exact unique original interval');
 const candidate=original.slice(0,edit.start)+edit.after+original.slice(edit.end);
 check(candidate.length===pins.candidateLen&&sha(candidate)===pins.candidate&&candidate.slice(0,edit.start)+edit.before+candidate.slice(edit.start+edit.after.length)===original,'exact candidate/inverse mismatch');
 return candidate;
}
