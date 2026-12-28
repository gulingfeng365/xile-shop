// Read-only Cloudflare execution source. Fetches only currently deployed code;
// composes candidate in memory, returns hashes and inverse proof. Never deploys.
// The source transformations below are copied exactly from #1357 for isolated replay.
export default async()=>{const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(c=>c.toString(16).padStart(2,'0')).join('');const unzip=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();const x=await cloudflare.request({method:'GET',path:'/accounts/'+accountId+'/workers/scripts/xile-world63-official/content/v2'}),s=typeof x==='string'?x:new TextDecoder().decode(x),boundary=s.slice(0,s.indexOf('\r\n'));const parts=s.split(boundary).filter(p=>/name="[^"]+"/.test(p)).map(p=>{const at=p.indexOf('\r\n\r\n');return {name:p.slice(0,at).match(/name="([^"]+)"/)[1],code:p.slice(at+4,-2)}});const main=parts.find(p=>p.code.includes('"/city2d.js":"H4sI'));if(!main)throw Error('missing main');const m=new Map([...main.code.matchAll(/"([^"]+)":"(H4sI[^"]+)"/g)].map(x=>[x[1],x[2]]));const society=await unzip(m.get('/city2d-society.js')),schools=await unzip(m.get('/city2d-schools.js')),city=await unzip(m.get('/city2d.js')),shell=await unzip(m.get('/open-world.html'));function createFormalStudentSelection(){
 const valid=t=>typeof t?.scope==='string'&&/^[a-f0-9]{64}$/.test(t.scope)&&typeof t.cid==='string'&&t.cid.length>0&&Number.isSafeInteger(t.generation)&&t.generation>0;
 const same=(a,b)=>valid(a)&&valid(b)&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation;
 let owner=null,person='self';
 function clear(){owner=null;person='self'}
 function reconcile(t){if(!valid(t)){clear();return null}if(!same(owner,t)){owner={scope:t.scope,cid:t.cid,generation:t.generation};person='self'}return person}
 const current=t=>same(owner,t)?person:null;
 function choose(t,id){if(!same(owner,t)||!['self','child'].includes(id))return false;person=id;return true}
 return {reconcile,current,choose,clear};
}
function createEducationClickGate({current,busy,feedback}){
 return (row,fn,{mutate=false,blocked=false}={})=>()=>{
  if(blocked||!row?.isConnected||!current())return false;
  if(mutate&&busy()){feedback('正在同步学业或岗位考核，请在当前页面重新确认。');return false}
  return fn();
 };
}
function matchesFormalExamCancellation(exam,command){
 return !!exam&&command?.op==='cancel'&&Number.isSafeInteger(command.firm)&&command.firm>=0&&
  Number.isSafeInteger(command.role)&&command.role>=0&&Number.isSafeInteger(command.ticket)&&command.ticket>0&&
  typeof command.scope==='string'&&/^[a-f0-9]{64}$/.test(command.scope)&&exam.firm===command.firm&&
  exam.role===command.role&&exam.question?.ticket===command.ticket;
}
const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const schoolHash='e7b77e9a6ec4e7a32255ed06a59ba86a296cf352bb3877662ff38790ea40d700';
const workerHash='1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d';

const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique formal education anchor '+a.slice(0,60));return s.replace(a,()=>b)};
async function composeFormalEducationView(host,school,{expectedHost=hostHash,expectedSchool=schoolHash}={}){
 if(await sha(host)!==expectedHost||await sha(school)!==expectedSchool)throw Error('wrong verified school source');
 const initial=" let studentId='self',reading,endTimer,fleetGroup=0,offer;";
 let s=once(host,initial,initial+`\n const formalStudentSelection=(${createFormalStudentSelection.toString()})();\n const educationClickGate=${createEducationClickGate.toString()};`);
 // Formal role revocation starts a new school selection; ordinary same-role tab
 // switching does not reset the selected pupil.
 s=once(s,'sessionRejected=true;clearCampusVocational();workforceCapacityReadState.clear?.();ownerLease.revoke()','sessionRejected=true;clearCampusVocational();formalStudentSelection.clear();workforceCapacityReadState.clear?.();ownerLease.revoke()');
 s=once(s,'sessionRejected=true;clearCampusVocational();workforceCapacityReadState.clear?.();observePersonalScope(null)','sessionRejected=true;clearCampusVocational();formalStudentSelection.clear();workforceCapacityReadState.clear?.();observePersonalScope(null)');
 const old="  if(tab===11)return schoolPanel({el,body,button,action,card,data,city,travel,dialog,show,person:studentId,setPerson:id=>studentId=id});";
 s=once(s,old,`  if(tab===11){
   if(!world63OwnerPlay)return schoolPanel({el,body,button,action,card,data,city,travel,dialog,show,person:studentId,setPerson:id=>studentId=id});
   const ticket=volunteerScope(),snapshot=data,selectedCity=city;
   const person=formalStudentSelection.reconcile(ticket);
   if(!person||!volunteerCurrent(ticket)||world63ReadOnly){formalStudentSelection.clear();return card('正式学籍待核实','请刷新当前角色的正式记录。')}
   const student=data.me.students?.[person],schoolId=student?.school,paper=student?.question?.ticket,finished=student?.finished,graduated=student?.graduated;
   const current=()=>volunteerCurrent(ticket)&&!world63ReadOnly&&snapshot===data&&selectedCity===city&&tab===11&&
    formalStudentSelection.current(ticket)===person&&data.me.students?.[person]?.school===schoolId&&
    data.me.students?.[person]?.question?.ticket===paper&&data.me.students?.[person]?.finished===finished&&data.me.students?.[person]?.graduated===graduated;
   const gate=educationClickGate({current,busy:()=>busy||visualReturnPending||sceneWakePending||sceneAsleep,feedback:text=>{notice.textContent=text}});
   const scopedButton=(row,label,fn,disabled=false)=>button(row,label,gate(row,fn,{blocked:disabled}),disabled);
   const scopedAction=(row,label,type,args={},disabled=false)=>{
    const blocked=disabled||data.paused||type!=='school'||args.person!==person||!['enroll','attend','review','major','practice','answer','exam','graduate'].includes(args.op);
    return button(row,label,gate(row,()=>sync({type,...args}),{mutate:true,blocked}),blocked);
   };
   return schoolPanel({el,body,button:scopedButton,action:scopedAction,card,data,city,travel,dialog,show,person,setPerson:id=>formalStudentSelection.choose(ticket,id)});
  }`);
 const exam=`  if(tab===1&&me.exam){
   const e=me.exam,q=e.question;
   const box=card(firms[e.firm].name+' · 第 '+(e.done+1)+' / '+e.total+' 题',q.title);
   q.choices.forEach((label,answer)=>action(box,label,'exam',{op:'answer',firm:e.firm,role:e.role,answer,ticket:q.ticket}));
   action(box,'放弃考核','exam',{op:'cancel',firm:e.firm})
  }`;
 s=once(s,exam,`  if(tab===1&&me.exam){
   const e=me.exam,q=e.question;
   if(world63OwnerPlay&&(!firms[e.firm]||!Number.isSafeInteger(e.firm)||!Number.isSafeInteger(e.role)||!Number.isSafeInteger(q?.ticket)||q.ticket<=0||!Array.isArray(q.choices))){
    card('岗位考核待核实','原试卷资料不完整，请刷新当前正式记录。');
   }else{
   const box=card(firms[e.firm].name+' · 第 '+(e.done+1)+' / '+e.total+' 题',q.title);
   if(world63OwnerPlay){
    const ticket=volunteerScope(),snapshot=data,selectedCity=city,selectedFirm=firm,examFirm=e.firm,examRole=e.role,examTicket=q.ticket;
    const current=()=>volunteerCurrent(ticket)&&!world63ReadOnly&&snapshot===data&&selectedCity===city&&selectedFirm===firm&&tab===1&&
      data.me.exam?.firm===examFirm&&data.me.exam?.role===examRole&&data.me.exam?.question?.ticket===examTicket;
    const gate=educationClickGate({current,busy:()=>busy||visualReturnPending||sceneWakePending||sceneAsleep,feedback:text=>{notice.textContent=text}});
    const examButton=(label,command)=>button(box,label,gate(box,()=>sync(command),{mutate:true,blocked:data.paused}),data.paused);
    q.choices.forEach((label,answer)=>examButton(label,{type:'exam',op:'answer',firm:examFirm,role:examRole,answer,ticket:examTicket}));
    examButton('放弃考核',{type:'exam',op:'cancel',firm:examFirm,role:examRole,ticket:examTicket,scope:ticket.scope});
   }else{
    q.choices.forEach((label,answer)=>action(box,label,'exam',{op:'answer',firm:e.firm,role:e.role,answer,ticket:q.ticket}));
    action(box,'放弃考核','exam',{op:'cancel',firm:e.firm})
   }
   }
  }`);
 return {output:s,before:expectedHost,after:await sha(s)};
}
function replaceFormalExamCancelAnchors(worker){
 let s=once(worker,'case"exam":w=He(e,c,f,n,Y);break;',
 `case"exam":if(l===!0&&n.op==="cancel")Y((${matchesFormalExamCancellation.toString()})(c.exam,n),"原岗位考核已变化，请刷新当前试卷。");w=He(e,c,f,n,Y);break;`);
 const before='if(e[u2]&&n?.type==="homeMarket"){';
 return once(s,before,'if(e[u2]&&n?.type==="exam"&&n.op==="cancel"){const scope=await H3(A,t,f.state.people[t]);if(!scope||scope!==n.scope)throw new d0("当前角色或原试卷尚未核实，请刷新岗位考核。");}'+before);
}
async function composeFormalExamCancel(worker,expected=workerHash){
 if(await sha(worker)!==expected)throw Error('wrong verified exam Worker');
 const output=replaceFormalExamCancelAnchors(worker);return {output,before:expected,after:await sha(output)};
}
const pin={main:'cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518',society:'d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407',school:'e7b77e9a6ec4e7a32255ed06a59ba86a296cf352bb3877662ff38790ea40d700',city:'d66c9d0f8275e701f1442903f1b002ac4df0de3e8482b8648f96c9dacac3d34a',shell:'acdd623db859e3a4c8b97c344e36f404b18f0bed217ea25f06aa5b1c7280b3d2'};if(parts.length!==43||m.size!==267||await sha(main.code)!==pin.main||await sha(society)!==pin.society||await sha(schools)!==pin.school||await sha(city)!==pin.city||await sha(shell)!==pin.shell)throw Error('R849 pin changed');const candidate=await composeFormalEducationView(society,schools,{expectedHost:pin.society,expectedSchool:pin.school});const worker=await composeFormalExamCancel(main.code,pin.main);const zip=async s=>{const ab=await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();let str='';const a=new Uint8Array(ab);for(let i=0;i<a.length;i+=32768)str+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(str)};const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique packed anchor');return s.replace(a,()=>b)};const withCache=(s,re,h)=>{const refs=[...s.matchAll(re)];if(refs.length!==1)throw Error('cache reference');const a=refs[0][0];return one(s,a,a+'-g10exam849-'+h.slice(0,12))};const nextCity=withCache(city,/\.\/city2d-society\.js\?v=[^'"]+/g,candidate.after),nextShell=withCache(shell,/src="\/world63-assets\/city2d\.js\?v=[^"]+/g,await sha(nextCity));let result=worker.output;const rows=[];for(const [name,raw,next] of [['/city2d-society.js',society,candidate.output],['/city2d.js',city,nextCity],['/open-world.html',shell,nextShell]]){const gz=await zip(next);result=one(result,'"'+name+'":"'+m.get(name)+'"','"'+name+'":"'+gz+'"');rows.push({name,before:await sha(raw),after:await sha(next),gzip:gz})}const actual=new Map([...result.matchAll(/"([^"]+)":"(H4sI[^"]+)"/g)].map(x=>[x[1],x[2]]));if(actual.size!==267||[...m].some(([name,gz])=>!rows.some(r=>r.name===name)&&gz!==actual.get(name)))throw Error('unrelated asset changed');let reverse=result;for(const row of rows)reverse=one(reverse,'"'+row.name+'":"'+row.gzip+'"','"'+row.name+'":"'+m.get(row.name)+'"');if(reverse!==worker.output)throw Error('asset inverse');const ca='case"exam":w=He(e,c,f,n,Y);break;',sc='if(e[u2]&&n?.type==="homeMarket"){';const sample=replaceFormalExamCancelAnchors(ca+'\n'+sc),offset=sample.indexOf('if(e[u2]&&n?.type==="exam"'),casePatch=sample.slice(0,offset).trim(),guardPatch=sample.slice(offset,sample.indexOf(sc));reverse=one(reverse,casePatch,ca);reverse=one(reverse,guardPatch+sc,sc);if(reverse!==main.code)throw Error('worker inverse');return{before:pin.main,candidate:await sha(result),assets:rows.map(({gzip,...r})=>r),unchangedAssets:264,schoolSignedUnchanged:actual.get('/city2d-schools.js')===m.get('/city2d-schools.js'),moduleCount:43,untouchedModules:42,exactInverse:true,productionWrites:0,workerNoAssetCandidate:worker.after}};
