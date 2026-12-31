// Native simulated DOM, exact R885 original button/action and candidate
// render block. All sync calls are fixture-only; no production transport.
import assert from 'node:assert/strict';
const old="     action(box,'领薪 '+j.pay,'pay',{},!work.done||work.elapsed<shiftMs);",candidate="     // Original own formal read distinguishes an absent account (null)\n     // from zero deposit, unknown/missing fields or an already open account.\n     // The link is navigation only; never open an account or replay payment.\n     const ownPayBankMissing=world63OwnerPlay&&!world63ReadOnly&&!sessionRejected&&data?.me===me&&\n      data.preview!==true&&Object.hasOwn(data,'account')&&data.account===null;\n     if(ownPayBankMissing){\n      const prerequisite=el(box,'p','尚未开立原耽银行账户，工资无法入账。请先通过本人的正规银行页面免费开户，再回到本班次领取工资。');\n      prerequisite.id='career-pay-bank-prerequisite';prerequisite.setAttribute('role','status');\n      const link=el(box,'a','前往原耽银行（新窗口）');link.href='/bank.html';link.target='_blank';link.rel='noopener noreferrer';\n     }\n     const payControl=action(box,'领薪 '+j.pay,'pay',{},!work.done||work.elapsed<shiftMs||ownPayBankMissing);\n     if(ownPayBankMissing)payControl.setAttribute('aria-describedby','career-pay-bank-prerequisite');",elements="const el=(root,tag,value='')=>{\n  const x=document.createElement(tag);x.textContent=value;root.append(x);return x\n };\n const button=(root,label,fn,disabled=false)=>{\n  const b=el(root,'button',label);b.onclick=fn;b.disabled=disabled;return b\n };\n ",action="const action=(root,label,type,args={},disabled=false)=>{\n  if(!world63OwnerPlay||tab!==6||type!=='volunteer')return button(root,label,()=>sync({type,...args}),disabled||data.paused);\n  const key=args.project,control={disabled:disabled||data.paused};\n  control.button=button(root,label,()=>{\n   const command={type,...args},ticket=volunteerScope(),row=volunteerPending.begin(key,command,ticket,control);\n   if(!row){\n    // Unknown identity retains the existing server path; duplicate protected\n    // clicks already have their own disabled current control.\n    if(!control.button.disabled&&!volunteerCurrent(ticket))return sync(command);\n    return\n   }\n   return sync(command).finally(()=>volunteerPending.finish(row))\n  },control.disabled);\n  control.note=el(root,'small','');control.note.hidden=true;control.note.setAttribute('role','status');\n  volunteerPending.attach(key,control);\n  return control.button\n };\n ";
class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.textContent='';this.disabled=false}append(x){this.children.push(x)}setAttribute(k,v){this.attrs[k]=v}click(){if(!this.disabled)return this.onclick?.()}}
const document={createElement:tag=>new El(tag)},shiftMs=14400000;
let tests=0;const check=(a,b)=>{assert.equal(a,b);tests++};
const build=source=>new Function('document','data','me','work','j','box','world63OwnerPlay','world63ReadOnly','sessionRejected','tab','sync','shiftMs',elements+action+source);
const run=(source,{account,unknown=false,own=true,official=true,readonly=false,preview=false,sessionRejected=false,work={done:true,elapsed:shiftMs},paused=false,reply={ok:true}}={})=>{
 const me={firm:7,role:2,work},data={me:own?me:{firm:7,role:1},paused,preview,...unknown?{}:{account}};
 const box=new El('article'),calls=[];const sync=cmd=>{calls.push(cmd);return reply};build(source)(document,data,me,work,{pay:16},box,official,readonly,sessionRejected,3,sync,shiftMs);
 const button=box.children.find(x=>x.tagName==='BUTTON'),link=box.children.find(x=>x.tagName==='A'),note=box.children.find(x=>x.tagName==='P');return {button,link,note,calls,box}
};
// Exact old renderer unnecessarily offers pay even when verified bank missing.
let b=run(old,{account:null});check(b.button.disabled,false);check(b.link,undefined);check(b.calls.length,0);
// Candidate known absent account: explicit prerequisite, normal same-host page,
// dry navigation only; no implicit create, POST, request id, replay or quit.
b=run(candidate,{account:null});check(b.button.disabled,true);check(b.calls.length,0);check(b.note.id,'career-pay-bank-prerequisite');check(b.note.attrs.role,'status');check(b.button.attrs['aria-describedby'],b.note.id);check(b.link.tagName,'A');check(b.link.href,'/bank.html');check(b.link.target,'_blank');check(b.link.rel,'noopener noreferrer');b.button.click();check(b.calls.length,0);
for(const host of ['https://qa5.xn--fjqs1p.shop','https://xn--fjqs1p.shop'])check(new URL(b.link.href,host).origin,host);
// The ordinary authoritative account snapshot later has zero but is opened.
// No extra automatic fetch or replay; original click remains exact {type:pay}.
b=run(candidate,{account:{deposit:0,frozen:false}});check(b.button.disabled,false);check(b.link,undefined);check(b.calls.length,0);b.button.click();assert.deepEqual(b.calls,[{type:'pay'}]);tests++;
// An open but frozen account is still governed by exact original server
// response and original pay command; new UI never treats it as absent or
// unfrozen, edits no amount, and does not add a new command.
const rejection={error:'请检查银行开户、冻结状态和存款余额'};
for(const acc of [{deposit:0,frozen:true},{deposit:25,frozen:false}]){
 const before=run(old,{account:acc,reply:rejection}),after=run(candidate,{account:acc,reply:rejection});
 check(after.button.disabled,before.button.disabled);check(after.link,undefined);check(after.button.click(),before.button.click());assert.deepEqual(after.calls,before.calls);tests++;
}
// Missing, malformed or unrelated snapshots are not used to infer missing
// account. Preview, read-only and rejected old sessions do not display link.
for(const opts of [{unknown:true},{account:undefined},{account:{deposit:null}},{account:null,own:false},{account:null,official:false},{account:null,readonly:true},{account:null,preview:true},{account:null,sessionRejected:true}]){
 const before=run(old,opts),after=run(candidate,opts);check(after.button.disabled,before.button.disabled);check(after.link,undefined);check(after.calls.length,0);
}
// Earlier incomplete/paused shifts remain unpayable exactly as before.
for(const opts of [{account:{deposit:0,frozen:false},work:{done:false,elapsed:shiftMs}},{account:{deposit:0,frozen:false},work:{done:true,elapsed:shiftMs-1}},{account:{deposit:0,frozen:false},paused:true}]){
 const before=run(old,opts),after=run(candidate,opts);check(before.button.disabled,true);check(after.button.disabled,true);check(after.link,undefined);after.button.click();check(after.calls.length,0)
}
console.log(JSON.stringify({checks:tests,oldOfferedKnownMissingAccount:true,candidatePrerequisiteVisible:true,knownMissingPayBlocked:true,sameOriginBankLink:true,ordinaryPayPayloadUnchanged:true,zeroOpenedAccountNotBlocked:true,pendingTransportSourceUnchanged:'a69d77b1ce2a55297fc74b93f82a3ff76fc62e4524d1fdb8fd64f9ae95850099',automaticRequests:0,syntheticNativeDom:true,productionWrites:0}));
