// R849 re-pin and closed handling for all six existing formal manufacturing opcodes.
import {createHash} from 'node:crypto';
import {composeFormalManufacturing} from './compose-world63-g10-formal-manufacturing-recovery.mjs';
export const r849ManufacturingHost='d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407';
export const r849BaseCandidate='75c10162f2981e74b2c3dc8581974eea52d6e2edb9c7c56aaf64038f3a3f7cef';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function knownManufacturingOperation(op){
 return ['manufacturing-batch','manufacturing-inspect','manufacturing-release','manufacturing-freight-cancel','manufacturing-freight-offer','manufacturing-ship'].includes(op);
}
export function precommitManufacturingRejection(op,status,error){
 if(status!==409||typeof error!=='string')return false;
 const reasons={
  'manufacturing-batch':['需现有正式操作岗位、实际到岗及保留量余量','实际来源、产量或保留库存发生变化，未完成本次交易'],
  'manufacturing-inspect':['需独立正式质检岗位、实际到岗及足够托管工资'],
  'manufacturing-release':['需实际到岗的质检员或厂长及已检批次'],
  'manufacturing-freight-offer':['需实际到岗、已检保留量及现有跨城供货合同原权限'],
  'manufacturing-freight-cancel':['需实际到岗、已检保留量及现有跨城供货合同原权限'],
  'manufacturing-ship':['只有实际到岗且通过独立质检的批次可交货','实际交货账目变化，未完成本次交易']};
 return reasons[op]?.includes(error)===true;
}
// Preserve predecessor's exact six-op shapes and storage; invalid shapes or
// asynchronous generic sync calls cannot fall back to the shared queue.
export function composeFormalManufacturingR849(host,expected=r849ManufacturingHost){
 const original=composeFormalManufacturing(host,expected);
 if(expected===r849ManufacturingHost&&original.after!==r849BaseCandidate)throw Error('wrong R849 predecessor');
 let s=original.output;const edits=[];
 function once(a,b){if(s.split(a).length!==2)throw Error('R849 anchor not unique: '+a.slice(0,60));s=s.replace(a,()=>b);edits.push([a,b])}
 const anchor=' const manufacturingRecovery=';
 once(anchor,' const knownManufacturingOperation='+knownManufacturingOperation.toString()+';\n const precommitManufacturingRejection='+precommitManufacturingRejection.toString()+';\n'+anchor);
 const a='if(world63OwnerPlay&&manufacturingRecovery.command({type,...args})){';
 once(a,'if(world63OwnerPlay&&knownManufacturingOperation(args.op)){\n   if(!manufacturingRecovery.command({type,...args}))return button(root,label,()=>{},true);');
 const gate=' async function sync(command,manufacturingTicket){';
 once(gate,gate+"\n  if(world63OwnerPlay&&knownManufacturingOperation(command?.op)&&!manufacturingTicket)return {error:'制造操作必须使用当前明确核验的原请求编号。'};");
 const start="else if(manufacturingTicket&&res.status===409&&typeof result.error==='string'&&";
 const pos=s.indexOf(start),end=s.indexOf("manufacturingRecovery.resolve(manufacturingTicket,'rejected');",pos);
 if(pos<0||end<=pos)throw Error('R849 rejection anchor');
 const old=s.slice(pos,end);
 once(old,'else if(manufacturingTicket&&precommitManufacturingRejection(manufacturingTicket.command.op,res.status,result.error))');
 let inverse=s;for(const [a,b] of edits.reverse()){if(inverse.split(b).length!==2)throw Error('R849 inverse anchor');inverse=inverse.replace(b,()=>a)}
 if(inverse!==original.output)throw Error('R849 inverse failed');
 return {output:s,before:expected,predecessor:original.after,after:sha(s),narrowInverse:true};
}
