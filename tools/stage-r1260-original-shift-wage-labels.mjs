import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const originalSocietySHA='67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01';
const edits=[
 ["'往返八站，交通从业者 20 联邦币，其他居民 14 联邦币。消耗 8 点体力，须在驾驶室累计四小时。'","'往返八站，原值乘任务津贴：交通从业者 20 联邦币，其他居民 14 联邦币（非新版岗位工资）。消耗 8 点体力，须在驾驶室累计四小时。'"],
 ["'领取值乘津贴 '+q.amount","'领取原值乘津贴'+(Number.isSafeInteger(q.amount)&&q.amount>=0?' '+q.amount+' 联邦币':'（金额待核实）')"],
 ["'领取勤务津贴 '+a.amount","'领取原勤务津贴'+(Number.isSafeInteger(a.amount)&&a.amount>=0?' '+a.amount+' 联邦币':'（金额待核实）')"],
 ["'报到值勤 · 四小时 '+(14+u.role*2)","'报到值勤 · 四小时原任务津贴 '+(14+u.role*2)+' 联邦币（非新版岗位工资）'"],
 ["    firmNavigationButton(box,'去单位',me.firm,employer.sites?.[0],true);","    el(box,'small','既有原班次按实际有效工时及本人原托管金额结算；不能视为新版工资报价。');\n    firmNavigationButton(box,'去单位',me.firm,employer.sites?.[0],true);"],
 ["     const payTicket={...careerPayTicket,anchor:box};\n     const payControl=formalCareerPay?button(box,'领薪 '+j.pay,async()=>{","     const payTicket={...careerPayTicket,anchor:box};\n     const originalShiftEscrow=Number.isSafeInteger(work.escrow)&&work.escrow>=0?work.escrow:null;\n     const originalShiftElapsed=Number.isSafeInteger(work.elapsed)&&work.elapsed>=0&&work.elapsed<=shiftMs?work.elapsed:null;\n     const originalShiftProduct=originalShiftEscrow===null||originalShiftElapsed===null?null:originalShiftEscrow*originalShiftElapsed;\n     const recordedShiftEarned=work.done===true&&Number.isSafeInteger(originalShiftProduct)?Math.floor(originalShiftProduct/shiftMs):null;\n     const wageLabel=work.done===true?(originalShiftEscrow===null?'领薪（托管金额待核实）':'领薪 · 本班原托管 '+originalShiftEscrow+' 联邦币（未入账）'):'领薪（完成班次后核实）';\n     const payControl=formalCareerPay?button(box,wageLabel,async()=>{"],
 ["action(box,'领薪 '+j.pay,'pay',{},!work.done||work.elapsed<shiftMs||ownPayBankMissing)","action(box,wageLabel,'pay',{},!work.done||work.elapsed<shiftMs||ownPayBankMissing)"],
 ["     const earned=Math.floor(work.elapsed*(work.escrow||0)/shiftMs);\n     careerExitAction(box,work.done?'提前结算 '+earned+' 联邦币':'放弃本班','cancel');\n     if(work.done)careerExitAction(box,'结清工资并离职 · '+earned+' 联邦币','quit',{settle:true});","     const settlementText=recordedShiftEarned===null?'原托管结算金额待核实':'原托管预计结算 '+recordedShiftEarned+' 联邦币（未入账）';\n     careerExitAction(box,work.done?'提前结算 · '+settlementText:'放弃本班','cancel');\n     if(work.done)careerExitAction(box,'结清工资并离职 · '+settlementText,'quit',{settle:true});"]
];
export function stageR1260OriginalShiftWageLabels(raw){
 if(typeof raw!=='string'||hash(raw)!==originalSocietySHA)throw Error('wrong modern society leaf');
 const spans=edits.map(([old,replacement])=>{const start=raw.indexOf(old);if(start<0||raw.lastIndexOf(old)!==start)throw Error('nonunique display anchor '+old);return {start,end:start+old.length,old,replacement,originalSHA256:hash(old),replacementSHA256:hash(replacement)}}).sort((a,b)=>a.start-b.start);
 if(spans.some((e,i)=>i&&spans[i-1].end>e.start))throw Error('overlap');
 let candidate=raw;for(const e of [...spans].reverse())candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end);
 let inverse=candidate;for(const e of spans){if(inverse.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse span');inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length)}
 if(inverse!==raw)throw Error('inverse mismatch');
 return {candidate,originalSHA256:hash(raw),candidateSHA256:hash(candidate),inverseSHA256:hash(inverse),edits:spans};
}
