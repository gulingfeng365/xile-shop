// Exact current R1274 display-only caption. No gameplay, authority or writes.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(ok,m)=>{if(!ok)throw Error(m)};
export const proof=Object.freeze({
  "version": "6aaa68d5-ea30-4cb7-bcb9-eae8b7104ee3",
  "entry": "22611ebd19a36aa08a049f8bc4db4cfacd21171e192029cc8e5d114c3c6ceba9",
  "raw": "ebb8423cca5468b23e5a42abbe9efd7128d448c4263b559fe7b208026da0c10d",
  "candidate": "f63232fdd7274b7d9e078901c9096e9d0843ac21298bf38a85ee57c63dc530d8",
  "length": 953951,
  "candidateLength": 954241,
  "span": {
    "start": 449183,
    "end": 449360,
    "beforeSHA": "279ed8b6612662fe993e65a8a639bb361ae1b0ea6799fc227edd582a055a4744",
    "afterSHA": "713de626f5e5ebd0a90aac7b7f9a5715cc7f5bc7dc1832a28183995be745d9cc"
  },
  "inverse": true
});
export const before="   const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?'跑步结束确认中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';",after="   const walkingWhileStopping=world63OwnerPlay&&wasMoving&&!sprintedThisFrame&&Number.isFinite(footPaceThisFrame)&&footPaceThisFrame>0&&\n    !indoor()&&!car&&!cab&&!cycleRide&&!passage&&!bridgeRide&&!trainRide&&!silverRide&&!coastRide&&!streetTramRide;\n   const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?(walkingWhileStopping?'步行（跑步结束待确认）':'跑步结束确认中'):stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';";
export function stageWalkingSprintStopCaption(raw){
 check(typeof raw==='string'&&raw.length===proof.length&&sha(raw)===proof.raw,'actual R1274 city');
 check(raw.slice(proof.span.start,proof.span.end)===before&&raw.split(before).length===2&&sha(before)===proof.span.beforeSHA&&sha(after)===proof.span.afterSHA,'exact single caption span');
 const next=raw.replace(before,after);
 check(next.length===proof.candidateLength&&sha(next)===proof.candidate&&next.split(after).length===2&&next.replace(after,before)===raw,'candidate exact inverse');
 return next
}
