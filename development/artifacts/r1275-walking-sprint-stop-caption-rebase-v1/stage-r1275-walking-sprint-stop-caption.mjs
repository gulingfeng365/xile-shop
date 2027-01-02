// Exact current R1275 display-only caption. No gameplay, authority or writes.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(ok,m)=>{if(!ok)throw Error(m)};
export const proof=Object.freeze({
  "version": "4cc8a82a-11e7-4513-807b-6e3ef369fb01",
  "entry": "68645431acb63db100856c761a6927c1105ba0e386a856f8d6d365ac75025e63",
  "raw": "e06c05ca82a33a62a1441d8ed6d260ba6fbf795c7f21b395a8467cd0b176caef",
  "candidate": "5a8cf79411dcccbfdcc60eaca004674e6b86373bb8ccb4f1b352a2c1865ca8c5",
  "length": 955854,
  "candidateLength": 956144,
  "span": {
    "start": 450236,
    "end": 450413,
    "beforeSHA": "279ed8b6612662fe993e65a8a639bb361ae1b0ea6799fc227edd582a055a4744",
    "afterSHA": "713de626f5e5ebd0a90aac7b7f9a5715cc7f5bc7dc1832a28183995be745d9cc"
  },
  "inverse": true
});
export const before="   const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?'跑步结束确认中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';",after="   const walkingWhileStopping=world63OwnerPlay&&wasMoving&&!sprintedThisFrame&&Number.isFinite(footPaceThisFrame)&&footPaceThisFrame>0&&\n    !indoor()&&!car&&!cab&&!cycleRide&&!passage&&!bridgeRide&&!trainRide&&!silverRide&&!coastRide&&!streetTramRide;\n   const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?(walkingWhileStopping?'步行（跑步结束待确认）':'跑步结束确认中'):stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';";
export function stageWalkingSprintStopCaption(raw){
 check(typeof raw==='string'&&raw.length===proof.length&&sha(raw)===proof.raw,'actual R1275 city');
 check(raw.slice(proof.span.start,proof.span.end)===before&&raw.split(before).length===2&&sha(before)===proof.span.beforeSHA&&sha(after)===proof.span.afterSHA,'exact single caption span');
 const next=raw.replace(before,after);
 check(next.length===proof.candidateLength&&sha(next)===proof.candidate&&next.split(after).length===2&&next.replace(after,before)===raw,'candidate exact inverse');
 return next
}
