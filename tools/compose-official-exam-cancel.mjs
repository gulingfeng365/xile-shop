// Exact paired patch for the single active society command handler. All
// retained assets, including old client scripts, remain byte-identical.
import {createHash} from 'node:crypto';
import {currentExamCancellation} from '../development/society/world63-exam-cancel.mjs';
export const baseWorker='a99fafc8fabee8511a3e5e9d15242c80abf4400a88ae79eb908bbb7da084cd47';
export const guardAnchor='const __g10R58Role=n.type==="railLife"';
export const guardSource=`if(e[u2]===!0&&n.type==="exam"&&n.op==="cancel"){const actor=h.people[t],scope=await H3(A,t,actor);if(!scope||scope!==n.scope)throw new d0("请刷新页面，重新核对当前角色和试卷。");if(!R&&!(${currentExamCancellation.toString()})(actor?.exam,n,scope))throw new d0("原岗位考核已变化，请重新查看当前试卷。");}`;
const digest=text=>createHash('sha256').update(text).digest('hex');
export function composeExamGuard(worker){
 if(digest(worker)!==baseWorker||worker.split(guardAnchor).length!==2)throw Error('unexpected society owner');
 const next=worker.replace(guardAnchor,()=>guardSource+guardAnchor);
 if(next.split(guardSource).length!==2||next.replace(guardSource,'')!==worker)throw Error('inverse mismatch');
 return {next,sha256:digest(next)};
}
