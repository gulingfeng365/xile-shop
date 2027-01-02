// Exact current R1273 display-only caption. No gameplay, authority or writes.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(ok,m)=>{if(!ok)throw Error(m)};
export const proof=Object.freeze({
  "version": "c3f5a248-be8e-44b8-bfda-c190541fd2dc",
  "entry": "d98a8557421043b57a8aa27cb8ec8dd10d29a5d3bb351cd20d9df9c532d06031",
  "raw": "a684d53dce68c7aa9a78f2e9760fedda629c41846de38cc4d2de67f7a2fdb812",
  "candidate": "6d7383ccce46905e286bdb2d333888e894b94c0da7e1756a8f2b210983306b37",
  "length": 953895,
  "candidateLength": 954185,
  "span": {
    "start": 449127,
    "end": 449304,
    "beforeSHA": "279ed8b6612662fe993e65a8a639bb361ae1b0ea6799fc227edd582a055a4744",
    "afterSHA": "713de626f5e5ebd0a90aac7b7f9a5715cc7f5bc7dc1832a28183995be745d9cc"
  },
  "inverse": true
});
export const before="   const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?'跑步结束确认中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';",after="   const walkingWhileStopping=world63OwnerPlay&&wasMoving&&!sprintedThisFrame&&Number.isFinite(footPaceThisFrame)&&footPaceThisFrame>0&&\n    !indoor()&&!car&&!cab&&!cycleRide&&!passage&&!bridgeRide&&!trainRide&&!silverRide&&!coastRide&&!streetTramRide;\n   const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?(walkingWhileStopping?'步行（跑步结束待确认）':'跑步结束确认中'):stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';";
export function stageWalkingSprintStopCaption(raw){
 check(typeof raw==='string'&&raw.length===proof.length&&sha(raw)===proof.raw,'actual R1273 city');
 check(raw.slice(proof.span.start,proof.span.end)===before&&raw.split(before).length===2&&sha(before)===proof.span.beforeSHA&&sha(after)===proof.span.afterSHA,'exact single caption span');
 const next=raw.replace(before,after);
 check(next.length===proof.candidateLength&&sha(next)===proof.candidate&&next.split(after).length===2&&next.replace(after,before)===raw,'candidate exact inverse');
 return next
}
