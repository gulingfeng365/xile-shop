import {createHash} from 'node:crypto';
export const originalSocietySHA='67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01';
const hash=s=>createHash('sha256').update(s).digest('hex');
// Exact modern leaf display changes only. Current legacy command behavior is
// unchanged until the separate employment authority/guard release is approved.
export const labelEdits=Object.freeze([
 ['当前公示条件初筛可直接应聘','原岗位资格初筛通过；正式新工资与劳动合同未核实'],
 ['按工资、行业、条件与登记住房比较现有岗位','按原公示条件、行业与登记住房比较岗位（正式新薪档待核）'],
 ['岗位推荐范围','原岗位比较范围'],
 ['公示初筛可直接应聘','原资格初筛通过（不等于新聘获准）'],
 ['直接／内部任命／考核路径','原应聘／内部任命／考核路径（正式合同待核）'],
 ['按本次原公示条件及选定排序比较，实际招聘仍须原单位审核。','按原公示条件及选定排序比较；实际新聘仍须正式雇主核定工资、合同、预算与资格。'],
 ["passed?'考核已通过':needs?'须答对 '+rule.pass+' / '+rule.questions+' 题':'可直接应聘'","passed?'原考核已通过':needs?'须答对 '+rule.pass+' / '+rule.questions+' 题':'原资格初筛通过；正式新聘待核实'"],
 ["'候补 '+npc.name+'　'+npc.activity","'原经营槽位 '+npc.name+'　原活动状态：'+npc.activity+'（非正式新聘或当前在场证明）'"],
 ["mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘'","mine?'我的班次':occupied?'在职':j.requires?'原任命入口（新合同待核）':'原应聘入口（新合同待核）'"],
].map(Object.freeze));
export function stageR1260CurrentRecruitmentLabels(original){
 if(typeof original!=='string'||hash(original)!==originalSocietySHA)throw Error('wrong modern society source');
 const edits=labelEdits.map(([old,replacement])=>{
  const start=original.indexOf(old);
  if(start<0||original.lastIndexOf(old)!==start)throw Error('nonunique display anchor');
  return {start,end:start+old.length,old,replacement,originalSHA256:hash(old),replacementSHA256:hash(replacement)};
 }).sort((a,b)=>a.start-b.start);
 if(edits.some((e,i)=>i&&edits[i-1].end>e.start))throw Error('overlap');
 let candidate=original;for(const e of [...edits].reverse())candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end);
 let inverse=candidate;for(const e of edits){if(inverse.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse span');inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length)}
 if(inverse!==original)throw Error('bad inverse');
 return {candidate,originalSHA256:hash(original),candidateSHA256:hash(candidate),inverseSHA256:hash(inverse),edits};
}
