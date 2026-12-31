// P0 game police report feedback, exact isolated source/composition.
// No new permission, server code, map geometry, database or automatic retry.
const PATCHES=[
  {
    "f": "pocket",
    "old": "export function installWorld63Phone({link,dialog,frame,scope,submit,refreshPosition,fetchDesk,button,navigateField})",
    "next": "// One current-page gate shared by both official report entry points. Never\n// retry a potentially committed command or send asserted client coordinates.\nexport function createMapPoliceSubmission({scope,refreshPosition,submit}){\n let pending=null;\n const operations=new Set(['call','report','reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall','releaseCall']);\n const presenceRequired=new Set(['reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall']);\n return async (command,{onPhase,stillCurrent}={})=>{\n  if(command?.type!=='legal'||!operations.has(command.op))return {error:'无效游戏接警请求，未提交。'};\n  const role=scope(),current=()=>!!role&&scope()===role&&(!stillCurrent||stillCurrent()===true);\n  if(!current())return {error:'角色或会话未确认，未提交请求。'};\n  if(pending)return {error:'已有游戏接警请求正在处理，请勿重复提交。'};\n  const token={role};pending=token;let sent=false;\n  try{\n   const release=command.op==='releaseCall';\n   onPhase?.(release?'preparing':'position');\n   const position=release?null:await refreshPosition();\n   if(!current())return {error:'角色、会话或接警窗口已变化，未提交此次请求。'};\n   if(presenceRequired.has(command.op)&&position!==true)return {error:'尚未确认当前位置，未提交本次操作。请在所需地点重试。'};\n   sent=true;onPhase?.('submission');\n   const result=await submit(command);\n   return result??{error:'请求结果未确认，请查看正式接警记录，勿重复提交。'};\n  }catch{\n   return {error:sent?'请求结果未确认，请查看正式接警记录，勿重复提交。':'位置同步暂不可用，未提交请求。请稍后重试。'};\n  }finally{if(pending===token)pending=null}\n }\n}\n\nexport function installWorld63Phone({link,dialog,frame,scope,submit,refreshPosition,fetchDesk,button,navigateField,submitPolice})"
  },
  {
    "f": "pocket",
    "old": "  const token=Symbol();posting=token;render();\n  const n=sequence;let sent=false;\n  try{",
    "next": "  const token={scope:openedScope};posting=token;render();\n  const n=sequence;let sent=false;\n  status.textContent='正在准备游戏接警请求…';\n  const timer=setTimeout(()=>{if(same(n))status.textContent=sent?'请求仍待确认，请勿重复提交，可稍后查看正式接警记录。':'正在同步位置，尚未提交请求…'},6000);\n  try{\n   if(typeof submitPolice==='function'){\n    const result=await submitPolice(command,{stillCurrent:()=>same(n),onPhase:phase=>{\n     if(phase==='submission')sent=true;\n     if(same(n))status.textContent=sent?'正在提交游戏接警请求，等待正式回执…':phase==='position'?'正在同步位置，尚未提交请求…':'正在准备勤务操作…';\n    }});\n    if(!same(n))return;\n    await read(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));\n    return\n   }"
  },
  {
    "f": "pocket",
    "old": "   const result=await submit(command);\n   if(!same(n))return;",
    "next": "   status.textContent='正在提交游戏接警请求，等待正式回执…';\n   const result=await submit(command);\n   if(!same(n))return;"
  },
  {
    "f": "pocket",
    "old": "  }finally{\n   if(posting===token){posting=null;render()}\n  }\n }\n for(const [kind,caption]",
    "next": "  }finally{\n   clearTimeout(timer);\n   if(posting===token){\n    posting=null;render();\n    if(dialog.open&&n!==sequence&&token.scope===openedScope&&same()&&!data)\n     void read('先前请求已结束等待，请核对正式接警记录。')\n   }\n  }\n }\n for(const [kind,caption]"
  },
  {
    "f": "pocket",
    "old": "  sequence++;openedScope=null;posting=null;clear();render();",
    "next": "  sequence++;openedScope=null;clear();render();"
  },
  {
    "f": "pocket",
    "old": "  openedScope=scope();posting=null;dialog.showModal();void read();",
    "next": "  openedScope=scope();dialog.showModal();\n  void read(posting?'已有请求尚待确认，请勿重复提交；以下以正式记录为准。':'');"
  },
  {
    "f": "everyday",
    "old": " let act=null,watch;\n function update(){",
    "next": " let act=null,watch,policePending=null;\n const policeCommand=command=>command?.type==='legal'&&['call','report'].includes(command.op);\n const paintPolicePending=()=>{for(const b of document.querySelectorAll('#rides [data-police-report]'))b.disabled=!!policePending};\n function update(){"
  },
  {
    "f": "everyday",
    "old": "    const response=await post(action.command);\n    if(!modal.open||!choices.contains(b))return;",
    "next": "    if(policeCommand(action.command)){\n     const current=()=>modal.open&&choices.contains(b);\n     if(policePending){body.textContent='已有游戏报警正在处理，请勿重复提交。';return}\n     const token={};policePending=token;paintPolicePending();\n     let sent=false,response;\n     body.textContent='正在准备游戏报警，等待正式接警台…';\n     const timer=setTimeout(()=>{if(current())body.textContent=sent?'请求仍待确认，请勿重复提交，可稍后在手机查看正式接警记录。':'正在同步位置，尚未确认提交…'},6000);\n     try{\n      response=await post(action.command,{stillCurrent:current,onPhase:phase=>{\n       if(phase==='submission')sent=true;\n       if(current())body.textContent=sent?'正在提交游戏报警，等待正式回执…':'正在同步位置，尚未提交请求…';\n      }})\n     }catch{response={error:'报警结果未确认，请打开手机查看正式接警记录，勿重复提交。'}}\n     finally{clearTimeout(timer);if(policePending===token){policePending=null;paintPolicePending()}}\n     if(!current())return;\n     if(response?.error||!response?.me){\n      body.textContent=response?.error||'报警结果未确认，请打开手机查看正式接警记录，勿重复提交。';b.disabled=false;return\n     }\n     modal.close();tell(typeof response.me.history?.[0]==='string'&&response.me.history[0]?response.me.history[0]:'已收到服务端响应，请打开手机核对正式接警记录。');return\n    }\n    const response=await post(action.command);\n    if(!modal.open||!choices.contains(b))return;"
  },
  {
    "f": "everyday",
    "old": "   if(action.command?.alias||action.command?.resident!=null)pairActions.push(choice);",
    "next": "   if(policeCommand(action.command)){\n    choice.dataset.policeReport='1';\n    if(policePending){choice.disabled=true;body.textContent='已有游戏报警尚待确认，请勿重复提交；可稍后在手机查看正式记录。'}\n   }\n   if(action.command?.alias||action.command?.resident!=null)pairActions.push(choice);"
  },
  {
    "f": "city",
    "old": "import {pocket,renderItem,installCompactMapTools,installWorld63Phone} from './city2d-pocket.js?",
    "next": "import {pocket,renderItem,installCompactMapTools,installWorld63Phone,createMapPoliceSubmission} from './city2d-pocket.js?"
  },
  {
    "f": "city",
    "old": "const daily=everyday({follow:id=>",
    "next": "const submitPoliceMapCommand=createMapPoliceSubmission({\n scope:()=>mapEntryPainted&&!society?.sessionRejected()?society?.visualReturnScope():null,\n refreshPosition:()=>online.refresh(),\n submit:command=>society?.live()===true?society.compete(command):{error:'正式世界未连接，未提交请求。'}\n});\nconst daily=everyday({follow:id=>"
  },
  {
    "f": "city",
    "old": " state:()=>society?.tradeSnapshot(),post:async a=>{if(a?.type==='outing')return socialAction(a);await online.refresh();return society.compete(a)}});",
    "next": " state:()=>society?.tradeSnapshot(),post:async (a,options)=>{if(a?.type==='outing')return socialAction(a);if(world63OwnerPlay&&a?.type==='legal'&&['call','report'].includes(a.op))return submitPoliceMapCommand(a,options);await online.refresh();return society.compete(a)}});"
  },
  {
    "f": "city",
    "old": " refreshPosition:()=>online.refresh(),\n navigateField:assignment=>{",
    "next": " refreshPosition:()=>online.refresh(),submitPolice:submitPoliceMapCommand,\n navigateField:assignment=>{"
  },
  {
    "f": "city",
    "old": "   cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});\n  return response.ok?await response.json():null;\n }\n}):null;",
    "next": "   cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'},signal:AbortSignal.timeout(8000)});\n  return response.ok?await response.json():null;\n }\n}):null;"
  },
  {
    "f": "city",
    "old": "$('streetPhone').onclick=async()=>{\n if(world63ReadOnly||world63ScopedPlay)return;\n clearInput();stop();\n await online.refresh();\n $('streetPhoneFrame').src='/phone?embed=city2d&app=police';\n $('streetPhoneDialog').showModal();\n};",
    "next": "$('streetPhone').onclick=async()=>{\n if(world63ReadOnly||world63ScopedPlay)return;\n clearInput();stop();\n if(world63OwnerPlay){\n  // The official installer removed the old iframe; both phone openers\n  // must enter its same real read-only/authorized report panel.\n  const opener=$('world63PhoneLink');\n  if(opener)opener.click();else tell('游戏接警台暂不可用，请刷新后重试。');\n  return\n }\n await online.refresh();\n const frame=$('streetPhoneFrame');\n if(!frame){tell('随身手机暂不可用，请刷新后重试。');return}\n frame.src='/phone?embed=city2d&app=police';\n $('streetPhoneDialog').showModal();\n};"
  }
];
export const R833=Object.freeze({main:'0d2f79b637b2896d848279dec72312b1b1c717485af8cc8128a2531d8f732e6e',pocket:'30e1c8a9fc69d4ef4d6797ba3040cea1c06a11b00f223127a392f66f021ba82f',everyday:'0a0b19625288cdc257ca438051adf23ee4eaf78749a24aed993c2f7e640d4671',city:'bad0f14c39f733ee3bf53f3966baeaea5a03a4d192a0e2293076bd8e16de95a4',shell:'d500c62d40bc2e5da97ed96f566c7e0b37034b6c3bc41fe3dea5e3ee06056b06'});
const names={pocket:'/city2d-pocket.js',everyday:'/city2d-everyday.js',city:'/city2d.js',shell:'/open-world.html'};
const enc=new TextEncoder(),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),v=>v.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(s.split(a).length!==2||a===b)throw Error('exact independent police hunk missing or duplicated');return s.replace(a,b)}
export function patchPoliceSource(key,s){let v=s;for(const p of PATCHES.filter(x=>x.f===key))v=one(v,p.old,p.next);return v}
export function undoPoliceSource(key,s){let v=s;for(const p of PATCHES.filter(x=>x.f===key).reverse())v=one(v,p.next,p.old);return v}
const reEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const slot=(main,n)=>{const ms=[...main.matchAll(new RegExp('"'+reEscape(n)+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('exact packed slot missing '+n);return ms[0][1]};
const decode=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const gzip=async text=>{const b=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=24576)out+=String.fromCharCode(...b.subarray(i,i+24576));return btoa(out)};
function cache(s,name,id){
 const ms=[...s.matchAll(new RegExp(reEscape(name)+'\\?v=[^"\'\\s<>]+','g'))];
 if(ms.length!==1||ms[0][0].includes('-g10alarm-'))throw Error('exact unique cache reference missing or already patched '+name);
 const old=ms[0][0],next=old+'-g10alarm-'+id.slice(0,12);
 return {text:one(s,old,next),old,next};
}
// explicit caller pins are mandatory when composing on a newer active
// version (e.g. independently tested HUD changes). We preserve unrelated
// anchors and every other packed slot exactly. No environment access.
export async function composePoliceFeedback(main,expect=R833){
 if(await sha(main)!==expect.main)throw Error('packed parent main hash changed');
 const old={},z={},after={},hashes={},cacheEdits=[];
 for(const k of Object.keys(names)){z[k]=slot(main,names[k]);old[k]=await decode(z[k]);if(await sha(old[k])!==expect[k])throw Error('packed asset parent hash changed '+k)}
 after.everyday=patchPoliceSource('everyday',old.everyday);after.pocket=patchPoliceSource('pocket',old.pocket);
 hashes.everyday=await sha(after.everyday);hashes.pocket=await sha(after.pocket);
 let c=patchPoliceSource('city',old.city);
 for(const k of ['everyday','pocket']){const v=cache(c,names[k].slice(1),hashes[k]);c=v.text;cacheEdits.push({key:'city',old:v.old,next:v.next})}
 after.city=c;hashes.city=await sha(c);
 const shell=cache(old.shell,'city2d.js',hashes.city);after.shell=shell.text;cacheEdits.push({key:'shell',old:shell.old,next:shell.next});hashes.shell=await sha(after.shell);
 // Check independent source reversal even when unrelated later source
 // changes existed in the pinned parent.
 for(const k of ['everyday','pocket','city','shell']){
  let v=after[k];for(const item of cacheEdits.filter(x=>x.key===k).reverse())v=one(v,item.next,item.old);
  if(undoPoliceSource(k,v)!==old[k])throw Error('source undo differs '+k)
 }
 let out=main;const packed={};
 for(const k of Object.keys(names)){packed[k]=await gzip(after[k]);if(await decode(packed[k])!==after[k])throw Error('candidate gzip roundtrip differs');out=one(out,z[k],packed[k])}
 let reversed=out;for(const k of Object.keys(names).reverse())reversed=one(reversed,packed[k],z[k]);if(reversed!==main)throw Error('packed main undo differs');
 return {main:out,sha:await sha(out),old:expect,assets:hashes,keys:Object.values(names),inverseVerified:true,sourceInverseVerified:true,cacheEdits,oldSources:old,newSources:after};
}

// Local test input only. Exclude the rest of the server bundle and never
// place production records/credentials in the test fixture. Requires the
// exact verified parent bundle (e.g. read-only R833 artifact).
export async function extractPoliceFeedbackFixture(main,expect=R833){
 if(await sha(main)!==expect.main)throw Error('fixture parent mismatch');
 const st=main.indexOf('async function caseDesk(db,s,id,{worldMs,paused},formal=false)');
 if(st<0||main.indexOf('async function caseDesk(db,s,id,{worldMs,paused},formal=false)',st+1)>=0)throw Error('unique original report owner absent');
 const origin=main.lastIndexOf('_xilePoliceFieldResponseV1=',st),en=main.indexOf('return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment};',st);
 const identityStart=main.indexOf('const identity=p=>',origin),identityEnd=main.indexOf('const finalDispatch=',identityStart);
 const reviewStart=main.indexOf('const reviewLocation=',origin),reviewEnd=main.indexOf('function handleReview(',reviewStart);
 if(!(origin>=0&&identityStart>origin&&identityEnd>identityStart&&reviewStart>identityEnd&&reviewEnd>reviewStart&&st>reviewEnd&&en>st))throw Error('fixture scope changed');
 const phone=PATCHES.find(x=>x.f==='city'&&x.old.startsWith("$('streetPhone').onclick"));
 return {everyday:slot(main,names.everyday),pocket:slot(main,names.pocket),shell:slot(main,names.shell),cityHash:expect.city,server:main.slice(st,en),identity:main.slice(identityStart,identityEnd),review:main.slice(reviewStart,reviewEnd),oldPhoneHandler:phone.old,newPhoneHandler:phone.next};
}
