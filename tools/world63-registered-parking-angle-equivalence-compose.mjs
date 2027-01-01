// Exact R1244 Worker source-only candidate. This addresses representation
// equality only; normal registered motion owner, elapsed/distance limits,
// swept hull, identity, paired-row CAS, water handling and parking remain
// byte-identical. No request, database, deployment or runtime invocation.
import {createHash} from 'node:crypto';
const before='0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580';
const after='d270b514edfecca6605f9e33dced7a5d051f76d3eb26d4fcf2e8ae1aa5face46';
const old='motion.pose?.angle!==m.angle';
const replacement='!Number.isFinite(motion.pose?.angle)||!Number.isFinite(m.angle)||Math.abs(Math.atan2(Math.sin(motion.pose.angle-m.angle),Math.cos(motion.pose.angle-m.angle)))>1e-9';
const sha=source=>createHash('sha256').update(source).digest('hex');
const must=(ok,msg)=>{if(!ok)throw Error('登记车角度表示兼容组装失败 '+msg)};
const replace=(source,one,two)=>{must(source.split(one).length===2,'锚点不唯一');return source.replace(one,()=>two)};
export function composeRegisteredParkingAngleEquivalence(source){
 must(typeof source==='string'&&sha(source)===before,'非本次正式 Worker 原始模块');
 const anchor='!motion||motion.seen!==r||motion.pose?.x!==a||motion.pose?.y!==A||'+old;
 must(source.split(anchor).length===2,'原登记车回执锚点');
 const candidate=replace(source,old,replacement);
 must(sha(candidate)===after,'候选摘要');
 const restore=value=>{
  must(typeof value==='string'&&sha(value)===after,'候选已变化');
  const inverse=replace(value,replacement,old);must(sha(inverse)===before,'回退摘要');return inverse;
 };
 must(restore(candidate)===source,'逐字回退');
 return {candidate,restore,proof:{before,after,changes:1,scope:'orientation-representation-only',officialAcceptance:false}};
}
