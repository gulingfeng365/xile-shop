import {createHash} from 'node:crypto';
export const verifiedRecruitmentSocietyBefore='4ed6c029c529ffc5822f84ca19cc4b527477872ba9e33e16627904ae3bddc5e4';
export const verifiedRecruitmentSocietyAfter='f382ddc772ab52f2997aafb9b8afa9629eb8797df5915393483b2adf2ace2a7b';
export const exactR846RecruitmentBase={
  "/city2d-society.js": "d8f04c9c86aeb5389e79f7a0851ac6de7cad6e57308a760df205bd3c34562180",
  "/city2d.js": "05d5052526f291659925d7e41cc54c228bff0dd28e25c88650104fe71bac2acd",
  "/open-world.html": "ca69a92f5b1c84b2b362aabe799ed9af31dfa0faaba4f24d36b2efc1d8d21ec8"
};
export const exactR846RecruitmentOutput={
  "/city2d-society.js": "2ec2f074ad40226fc8cce36e46e555d1c181715b14d72c77636d7f6c945361bb",
  "/city2d.js": "c5402aac9035472877efde439f190e7b12222a350d35f03d0ea29e0500f223cc",
  "/open-world.html": "e35dbae9ba14ff78299f44f98084c7c8272766146eb8ef868809d5b3bbdadc2d"
};
export const exactRecruitmentRelevantSpans={
  "role": "540929183ebbade1351e8f72bde5aabffaeea351fcf254fe27eb74a9fc02f207",
  "action": "551bf4683dcf2762dbf5136905a1ebfa0cd891e513388994d706ea53f919cf9c",
  "sync": "f02a67408658c768456f953f1b46f1dad9100e2d16358df57b3208f64875335d",
  "oldBlock": "918c7f7aebe3f0e67b28e66dc4ac9dbdf691b4b98bbb0fbe707e1f3c26520741",
  "newBlock": "510eeef5d72a9e4532b8f372a1bdc5a07944e854e6cfac7e536bec6171f560b7"
};
export const recruitmentPatches=[
  {
    "path": "/city2d-society.js",
    "before": "    s.jobs.forEach((_,i)=>{",
    "after": "    const recruitmentTicket={role:volunteerScope(),snapshot:data,city,sector,firm,tab};\n    const recruitmentGate=(function createRecruitmentClickGate({sameView,isBusy,send,openMyShift,feedback}){\n return (row,command,{blocked=false,mine=false}={})=>{\n  if(blocked||!row?.isConnected||!sameView())return false;\n  if(isBusy()){feedback('正在同步岗位，请稍候在当前招聘页重新选择。');return false}\n  if(mine){openMyShift();return true}\n  if(!command||!Number.isSafeInteger(command.firm)||command.firm<0||!Number.isSafeInteger(command.role)||command.role<0||\n    !(command.type==='apply'||command.type==='exam'&&command.op==='begin'))return false;\n  return send(command);\n };\n})({\n     sameView:()=>world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(recruitmentTicket.role)&&\n      recruitmentTicket.snapshot===data&&recruitmentTicket.city===city&&recruitmentTicket.sector===sector&&\n      recruitmentTicket.firm===firm&&recruitmentTicket.tab===tab&&tab===1&&\n      !visualReturnPending&&!sceneWakePending&&!sceneAsleep&&!sessionRejected,\n     isBusy:()=>busy,send:command=>sync(command),openMyShift:()=>show(3),feedback:text=>{notice.textContent=text}\n    });\n    s.jobs.forEach((_,i)=>{"
  },
  {
    "path": "/city2d-society.js",
    "before": "      action(row,rule.civil?'公务员招考':'岗位考核','exam',{op:'begin',firm,role:i},!!me.exam||!f.hiring||!f.open||!!f.sealed);",
    "after": "      if(world63OwnerPlay){\n       const blocked=!!me.exam||!f.hiring||!f.open||!!f.sealed||data.paused;\n       const command={type:'exam',op:'begin',firm:recruitmentTicket.firm,role:i};\n       button(row,rule.civil?'公务员招考':'岗位考核',()=>recruitmentGate(row,command,{blocked}),blocked);\n      }else action(row,rule.civil?'公务员招考':'岗位考核','exam',{op:'begin',firm,role:i},!!me.exam||!f.hiring||!f.open||!!f.sealed);"
  },
  {
    "path": "/city2d-society.js",
    "before": "     button(row,mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘',()=>{\n      if(mine)show(3);else sync({type:'apply',firm,role:i})\n     },!mine&&(data.paused||!f.open||!f.hiring||!!f.sealed||occupied||!!work||j.requires>(me.xp[firm]||0)+(me.training?.[firm]||0)))",
    "after": "     const blocked=!mine&&(data.paused||!f.open||!f.hiring||!!f.sealed||occupied||!!work||j.requires>(me.xp[firm]||0)+(me.training?.[firm]||0));\n     const command={type:'apply',firm:recruitmentTicket.firm,role:i};\n     button(row,mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘',()=>{\n      if(world63OwnerPlay)return recruitmentGate(row,command,{blocked,mine});\n      if(mine)show(3);else sync({type:'apply',firm,role:i})\n     },blocked)"
  }
];
const keys=['/city2d-society.js','/city2d.js','/open-world.html'];
const sha=s=>createHash('sha256').update(s).digest('hex');
function verify(values,expected){for(const k of keys)if(typeof values[k]!=='string'||sha(values[k])!==expected[k])throw Error('exact recruitment input '+k);}
export function composeRecruitmentRelease(assets,{expectedBase,expectedOutput}={}){
 if(!expectedBase)throw Error('explicit current verified baseline required');
 verify(assets,expectedBase);
 const expectedSociety=expectedBase['/city2d-society.js']===verifiedRecruitmentSocietyBefore?verifiedRecruitmentSocietyAfter:expectedBase['/city2d-society.js']===exactR846RecruitmentBase['/city2d-society.js']?exactR846RecruitmentOutput['/city2d-society.js']:null;
 if(!expectedSociety)throw Error('changed host needs relevant recruitment retest');
 const out={...assets},patches=[];
 function swap(path,before,after){if(out[path].split(before).length!==2)throw Error('exact recruitment anchor '+path);out[path]=out[path].replace(before,()=>after);patches.push({path,before,after})}
 for(const p of recruitmentPatches)swap(p.path,p.before,p.after);
 const bump=(path,ref,target)=>{
  const re=new RegExp(ref.split('.').join('\\.')+'\\?v=[^\'"\\n]+','g'),matches=[...out[path].matchAll(re)];
  if(matches.length!==1)throw Error('cache anchor '+path+' '+ref);
  const token=matches[0][0];swap(path,token,token+'-g10-recruitment-'+sha(out[target]).slice(0,12));
 };
 bump('/city2d.js','./city2d-society.js','/city2d-society.js');
 bump('/open-world.html','/world63-assets/city2d.js','/city2d.js');
 const before=Object.fromEntries(keys.map(k=>[k,sha(assets[k])])),after=Object.fromEntries(keys.map(k=>[k,sha(out[k])]));
 if(after['/city2d-society.js']!==expectedSociety)throw Error('exact tested host changed');
 if(expectedOutput)verify(out,expectedOutput);
 const receipt={before,after,patches,changed:keys,prNumber:1348};
 const restored=reverseRecruitmentRelease(out,receipt);for(const k of keys)if(restored[k]!==assets[k])throw Error('inverse mismatch');
 return {assets:out,receipt}
}
export function reverseRecruitmentRelease(assets,receipt){
 verify(assets,receipt.after);const out={...assets};for(const p of [...receipt.patches].reverse()){if(out[p.path].split(p.after).length!==2)throw Error('inverse recruitment anchor');out[p.path]=out[p.path].replace(p.after,()=>p.before)}
 verify(out,receipt.before);return out
}
