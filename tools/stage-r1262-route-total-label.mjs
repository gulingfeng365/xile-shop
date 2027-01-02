import {createHash} from 'node:crypto';
const sha = value => createHash('sha256').update(value).digest('hex');
export const parentGuideSha = '4eaf39747529595c6a023f6fee68556b48e6b187a65f8e92f51bc7040ab07d14';
// The route status is set once via ui.follow(). It is the verified plan
// length, not the remaining path after steps, yielding, or detours.
const anchors = [
  ["transfer.toName+' · 步行 '+walkLabel(route.walkM)", "transfer.toName+' · 规划步行共约 '+walkLabel(route.walkM)"],
  ["'步行到'+publicTitle(to)+' · '+walkLabel(route.distanceM)", "'步行到'+publicTitle(to)+' · 规划全程约 '+walkLabel(route.distanceM)"],
  ["message:'步行到'+g.entry.name+' · '+walkLabel(route.distanceM)", "message:'步行到'+g.entry.name+' · 规划全程约 '+walkLabel(route.distanceM)"]
];
export function stageRouteTotalLabel(source) {
  if (typeof source !== 'string' || sha(source) !== parentGuideSha) throw Error('exact R1262 guide leaf required');
  let next = source;
  for (const [before, after] of anchors) {
    if (next.split(before).length !== 2 || next.includes(after)) throw Error('route label anchor changed');
    next = next.replace(before, after);
  }
  let inverse = next;
  for (const [before, after] of anchors.slice().reverse()) inverse = inverse.replace(after, before);
  if (inverse !== source) throw Error('inverse mismatch');
  return {source:next, parent:parentGuideSha, candidate:sha(next), anchors:anchors.length, displayOnly:true, formalWrites:0, mayDeploy:false};
}
