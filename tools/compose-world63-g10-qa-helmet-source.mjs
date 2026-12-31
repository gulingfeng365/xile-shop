// Source-only narrow QA helmet integration. The caller must first apply the
// already reviewed independent QA police fixture patch in an isolated tree.
// Never writes files, production settings, or an actual service.
import {createHash} from 'node:crypto';
export const workerSteps=[
  {
    "before": "import {formalQaPoliceEntry,qaPoliceCommand,checkQaPoliceCommand} from './world63-qa-police-write-gate.mjs';",
    "after": "import {formalQaPoliceEntry,qaPoliceCommand,checkQaPoliceCommand} from './world63-qa-police-write-gate.mjs';\nimport {formalQaHelmetEntry,qaHelmetCommand,checkQaHelmetCommand,applyQaHelmetStage,validateQaHelmetResult} from './world63-qa-helmet-write-gate.mjs';"
  },
  {
    "before": " const qaPolice=env[formalQaPoliceEntry];\n if(qaPolice){\n  command=qaPoliceCommand(qaPolice,user,command,env[existingWorld63]===true);\n  if(!command)throw new RuleError('警务验收范围不匹配');\n }",
    "after": " const qaPolice=env[formalQaPoliceEntry],qaHelmet=env[formalQaHelmetEntry];\n if(qaPolice&&qaHelmet)throw new RuleError('独立验收范围不得重叠');\n if(qaPolice){\n  command=qaPoliceCommand(qaPolice,user,command,env[existingWorld63]===true);\n  if(!command)throw new RuleError('警务验收范围不匹配');\n }\n if(qaHelmet){\n  command=qaHelmetCommand(qaHelmet,user,command,env[existingWorld63]===true);\n  if(!command)throw new RuleError('护具验收范围不匹配');\n }"
  },
  {
    "before": "let delta=0,replay=false,payout,parkingFence,qaPoliceFence;",
    "after": "let delta=0,replay=false,payout,parkingFence,qaPoliceFence,qaHelmetFence;"
  },
  {
    "before": "    if(qaPolice&&!await checkQaPoliceCommand(db,qaPolice,s,row.version,await query('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',user,walkingPresenceSince()).first(),true))throw new RuleError('警务验收范围已结束或变更');\n   }",
    "after": "    if(qaPolice&&!await checkQaPoliceCommand(db,qaPolice,s,row.version,await query('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',user,walkingPresenceSince()).first(),true))throw new RuleError('警务验收范围已结束或变更');\n    if(qaHelmet&&!await checkQaHelmetCommand(db,qaHelmet,s,row.version,await query('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',user,walkingPresenceSince()).first(),true))throw new RuleError('护具验收范围已结束或变更');\n   }"
  },
  {
    "before": "    if(qaPolice){\n     qaPoliceFence=await checkQaPoliceCommand(db,qaPolice,s,row.version,at,false);\n     if(!qaPoliceFence)throw new RuleError('警务验收范围已结束或变更');\n    }\n    if(!pursuitExpired)",
    "after": "    if(qaPolice){\n     qaPoliceFence=await checkQaPoliceCommand(db,qaPolice,s,row.version,at,false);\n     if(!qaPoliceFence)throw new RuleError('警务验收范围已结束或变更');\n    }\n    if(qaHelmet){\n     qaHelmetFence=await checkQaHelmetCommand(db,qaHelmet,s,row.version,at,false);\n     if(!qaHelmetFence||!applyQaHelmetStage(qaHelmetFence,s,user))throw new RuleError('护具验收范围已结束或变更');\n    }\n    if(!pursuitExpired)"
  },
  {
    "before": "    if(qaPolice&&(delta!==0||payout))throw new RuleError('警务验收不得改变资产');",
    "after": "    if(qaPolice&&(delta!==0||payout))throw new RuleError('警务验收不得改变资产');\n    if(qaHelmet&&!validateQaHelmetResult(qaHelmetFence,s,user,delta,payout))throw new RuleError('护具验收不得改变非授权物资或资金');"
  },
  {
    "before": "const receiptFence=qaPoliceFence??parkingFence;",
    "after": "const receiptFence=qaPoliceFence??qaHelmetFence??parkingFence;"
  }
];
export const ownerSteps=[
  {
    "before": "import {gateQaPoliceWrite,formalQaPoliceEntry} from './world63-qa-police-write-gate.mjs';",
    "after": "import {gateQaPoliceWrite,formalQaPoliceEntry} from './world63-qa-police-write-gate.mjs';\nimport {gateQaHelmetWrite,formalQaHelmetEntry} from './world63-qa-helmet-write-gate.mjs';"
  },
  {
    "before": "   let qaPolice;\n   if(qaGate.handled&&!qaGate.allowed){\n    qaPolice=await gateQaPoliceWrite(request,env,authorizeWorld63);\n    if(!qaPolice.allowed)return qaGate.response;\n   }",
    "after": "   let qaPolice,qaHelmet;\n   if(qaGate.handled&&!qaGate.allowed){\n    if(env.WORLD63_QA_ARMOR_ACTIVE==='owner-approved-qa-helmet-v1'&&['owner-approved-qa-police-v1','owner-approved-qa-police-caller5-v1'].includes(env.WORLD63_QA_POLICE_ACTIVE))return qaGate.response;\n    qaPolice=await gateQaPoliceWrite(request,env,authorizeWorld63);\n    if(!qaPolice.allowed){\n     qaHelmet=await gateQaHelmetWrite(request,env,authorizeWorld63);\n     if(!qaHelmet.allowed)return qaGate.response;\n    }\n   }"
  },
  {
    "before": "[existingWorld63]:true,[formalQaPoliceEntry]:qaPolice?.proof",
    "after": "[existingWorld63]:true,[formalQaPoliceEntry]:qaPolice?.proof,[formalQaHelmetEntry]:qaHelmet?.proof"
  }
];
const hash=s=>createHash('sha256').update(s).digest('hex');
const tally=(s,k)=>s.split(k).length-1;
function transform(source,steps,reverse){
 for(const p of reverse?steps.slice().reverse():steps){
  const a=reverse?p.after:p.before,b=reverse?p.before:p.after;
  // Some earlier lines are retained as exact substrings in a successor.
  if(tally(source,a)!==1||(!reverse&&tally(source,b)!==0))throw Error('exact existing approved QA source anchor differs');
  source=source.replace(a,()=>b);
 }return source;
}
export function composeQaHelmetSource(worker,owner){
 const w=transform(worker,workerSteps,false),o=transform(owner,ownerSteps,false);
 if(transform(w,workerSteps,true)!==worker||transform(o,ownerSteps,true)!==owner)throw Error('exact source inverse failed');
 return {worker:w,owner:o,workerBefore:hash(worker),workerAfter:hash(w),ownerBefore:hash(owner),ownerAfter:hash(o),anchors:workerSteps.length+ownerSteps.length,restoredExact:true};
}
export function restoreQaHelmetSource(worker,owner,proof){
 if(hash(worker)!==proof.workerAfter||hash(owner)!==proof.ownerAfter)throw Error('exact candidate source hash required');
 const w=transform(worker,workerSteps,true),o=transform(owner,ownerSteps,true);
 if(hash(w)!==proof.workerBefore||hash(o)!==proof.ownerBefore)throw Error('exact prior source hash mismatch');
 return {worker:w,owner:o};
}
