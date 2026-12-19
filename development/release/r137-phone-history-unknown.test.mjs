import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const beforeLine="   fallback||(data.call?'可查看上一次提交的正式记录。':'暂无你的接警记录。');",afterLine="   fallback||(data.call?'可查看上一次提交的正式记录。':'本次未读取到可显示的游戏内接警记录。');";
const source="// Unlike the legacy /life iframe, this uses the same scoped world and actor\n// as the map. No phone number, target or asserted coordinates are submitted.\nconst mapPoliceReasons=Object.freeze({hazard:'现场险情',property:'财物纠纷',help:'请求协助'});\nfunction normalizeMapPoliceDesk(data){\n if(typeof data?.paused!=='boolean'||typeof data?.atScene!=='boolean'||\n    !Number.isSafeInteger(data?.revision))return null;\n const call=data.call;\n if(call!=null&&(!Number.isSafeInteger(call.at)||call.at<0||\n    !Object.values(mapPoliceReasons).includes(call.reason)||!['awaiting-review','review-assigned','review-completed'].includes(call.status)||\n    typeof call.locationAttached!=='boolean'||call.status==='review-assigned'&&\n    (!call.locationAttached||!Number.isSafeInteger(call.assignedAt)||call.assignedAt<call.at)||\n    call.status==='review-completed'&&\n    (!call.locationAttached||!Number.isSafeInteger(call.completedAt)||call.completedAt<call.at)))return null;\n const queue=data.reviewQueue;\n if(queue!=null&&(!Array.isArray(queue)||queue.length>12||queue.some(q=>!Number.isSafeInteger(q?.number)||\n  q.number<1||!Object.values(mapPoliceReasons).includes(q.reason)||!Number.isSafeInteger(q.at)||q.at<0||q.mine!==undefined&&q.mine!==true)))return null;\n return {paused:data.paused,call:call??null,queue:queue??null};\n}\nconst mapPoliceRequest=kind=>typeof kind==='string'&&Object.hasOwn(mapPoliceReasons,kind)\n ?{type:'legal',op:'call',kind}:null;\n\nfunction installWorld63Phone({link,dialog,frame,scope,submit,refreshPosition,fetchDesk,button}){\n if(!link||!dialog)return;\n link.textContent='手机';link.setAttribute('aria-label','打开随身手机');\n link.setAttribute('aria-haspopup','dialog');link.setAttribute('aria-controls',dialog.id);\n frame?.remove();\n const node=(name,text,attrs={})=>{\n  const el=document.createElement(name);el.textContent=text;\n  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);\n  return el;\n };\n const panel=node('section','',{id:'world63PolicePanel','aria-labelledby':'world63PoliceTitle'});\n const telecom=node('a','打开站内电话与短信 ↗',{href:'/phone?app=calls',target:'_blank',rel:'noopener noreferrer'});\n const title=node('h2','游戏接警台',{id:'world63PoliceTitle'});\n const about=node('p','只有主动提交才会留下游戏内记录。这不接入现实电话，也不会自动派警。');\n const status=node('p','',{id:'world63PoliceStatus',role:'status'});\n const receipt=node('p','',{id:'world63PoliceReceipt'});\n const choices=node('div','',{id:'world63PoliceReasons'});\n const desk=node('section','',{id:'world63OnDutyReview',hidden:''});desk.hidden=true;\n const refresh=button('刷新接警记录',()=>read());\n panel.append(telecom,title,about,status,receipt,choices,desk,refresh);dialog.append(panel);\n let openedScope=null,sequence=0,posting=null,data=null;\n const same=(n=sequence)=>dialog.open&&n===sequence&&!!openedScope&&openedScope===scope();\n const clear=()=>{data=null;receipt.textContent='';receipt.hidden=true};\n function render(){\n  for(const choice of choices.children)choice.disabled=!!posting||!data||data.paused||!same();\n  refresh.disabled=!!posting||!same();\n  const call=data?.call;\n  receipt.hidden=!call;\n  const stage=call?.status==='review-completed'?'已完成来电初核，未派警':\n   call?.status==='review-assigned'?'已分派核实，未派警':'已记录，待核实';\n  receipt.textContent=call?call.reason+' · '+stage+' · '+(call.locationAttached?'已附游戏内位置':'未附游戏内位置'):'';\n  desk.hidden=!data?.queue||!same();\n  desk.replaceChildren();\n  if(!desk.hidden){\n   desk.append(node('h3','在岗核实台'));\n   if(!data.queue.length)desk.append(node('p','本市暂无可接手的来电。'));\n   for(const entry of data.queue){\n    const take=button((entry.mine?'完成来电初核 #':'接手核实 #')+entry.number+' · '+entry.reason,()=>{\n     const command=data?.queue?.some(q=>q.number===entry.number&&q.mine===entry.mine)?\n      {type:'legal',op:entry.mine?'finishCallReview':'reviewCall',number:entry.number}:null;\n     return send(command)\n    });\n    take.disabled=!!posting||data.paused||!same();desk.append(take)\n   }\n  }\n }\n async function read(fallback=''){\n  const n=++sequence;clear();render();\n  if(!same(n)){status.textContent='登录并进入正式世界后才能使用游戏接警台。';return false}\n  status.textContent='正在读取正式接警记录…';\n  let projected;\n  try{projected=normalizeMapPoliceDesk(await fetchDesk())}catch{}\n  if(!same(n)){\n   if(dialog.open&&n===sequence){status.textContent='角色或会话已变化，请重新打开手机。';clear();render()}\n   return false\n  }\n  if(!projected){status.textContent=fallback||'接警台暂不可用，未核实任何新记录。';render();return false}\n  data=projected;\n  status.textContent=projected.paused?'正式世界已暂停，不能提交新请求。':\n   fallback||(data.call?'可查看上一次提交的正式记录。':'暂无你的接警记录。');\n  render();return true\n }\n async function send(command){\n  if(!command||posting||data?.paused!==false||!same())return;\n  const token=Symbol();posting=token;render();\n  const n=sequence;\n  try{\n   await refreshPosition();\n   if(!same(n))return;\n   const result=await submit(command);\n   if(!same(n))return;\n   await read(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));\n  }catch{\n   if(same(n))await read('未确认提交结果，请查看正式记录。');\n  }finally{\n   if(posting===token){posting=null;render()}\n  }\n }\n for(const [kind,caption] of Object.entries(mapPoliceReasons))\n  choices.append(button(caption,()=>send(mapPoliceRequest(kind))));\n dialog.addEventListener('close',()=>{\n  sequence++;openedScope=null;posting=null;clear();render();\n });\n link.addEventListener('click',e=>{\n  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;\n  e.preventDefault();if(dialog.open)return;\n  openedScope=scope();posting=null;dialog.showModal();void read();\n });\n return ()=>{if(dialog.open&&openedScope&&openedScope!==scope())dialog.close()};\n}";
const candidate=source.replace(beforeLine,afterLine);
const producer=new Function('c','m','u','r4',"return {paused:false,atScene:false,revision:42,...c&&r4.has(c.kind)?{call:{at:c.at,reason:r4.get(c.kind),status:m?\"review-completed\":u?\"review-assigned\":\"awaiting-review\",locationAttached:!!c.location,...m?{completedAt:c.review.finishedAt}:u?{assignedAt:c.review.at}:{}}}:{}}");
const project=record=>producer(record,false,false,new Map([['help','请求协助']]));
const canonical={clean:project(null),legacy:project({kind:'legacy-fictional-record',at:1}),present:project({kind:'help',at:1})};
const textAfter='本次未读取到可显示的游戏内接警记录。';
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.listeners={};this.textContent='';this.open=false;this.hidden=false;this.disabled=false;}
 setAttribute(k,v){this.attrs[k]=v;if(k==='id')this.id=v;}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
 click(){for(const f of this.listeners.click??[])f({preventDefault(){}});}
 append(...els){for(const e of els){e.parent=this;this.children.push(e);}}
 replaceChildren(...els){this.children.length=0;this.append(...els);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);}
 showModal(){this.open=true;}
}
const compile=module=>new Function('document',module+'\nreturn installWorld63Phone;')({createElement:tag=>new Element(tag)});
const ui=(module,get)=>{
 const counts={read:0,submit:0,presence:0,telecom:0},link=new Element('a'),dialog=new Element('dialog'),frame=new Element('iframe');
 dialog.append(new Element('form'),frame);dialog.id='streetPhoneDialog';
 const button=(label,action)=>{const b=new Element('button');b.textContent=label;b.action=action;return b};
 compile(module)({link,dialog,frame,button,scope:()=> 'fictional-confirmed-reader',fetchDesk:async()=>{counts.read++;return get();},
  submit:()=>{counts.submit++;throw Error('no submission permitted')},refreshPosition:()=>{counts.presence++;throw Error('no presence write permitted')}});
 const panel=dialog.children.at(-1),find=id=>panel.children.find(e=>e.id===id);
 return{open:()=>link.click(),get:()=>({status:find('world63PoliceStatus').textContent,receipt:find('world63PoliceReceipt').textContent,hidden:find('world63PoliceReceipt').hidden,disabled:find('world63PoliceReasons').children.every(e=>e.disabled),counts:{...counts}})};
};
const tick=async()=>{for(let n=0;n<7;n++)await Promise.resolve()};
const cases=[
 ["successful read with neither record nor projected body",async src=>{const q=ui(src,()=>canonical.clean);q.open();await tick();const p=q.get();return p.status===textAfter&&p.hidden&&!p.disabled&&p.counts.read===1&&!p.counts.submit&&!p.counts.presence}],
 ["existing old game record not returned by current projection never claims no history",async src=>{const q=ui(src,()=>canonical.legacy);q.open();await tick();const p=q.get();return p.status===textAfter&&p.hidden&&p.counts.read===1&&!p.counts.submit}],
 ["actual returned read-model record keeps original receipt and positive message",async src=>{const q=ui(src,()=>canonical.present);q.open();await tick();const p=q.get();return p.status==='可查看上一次提交的正式记录。'&&!p.hidden&&p.receipt.includes('请求协助 · 已记录，待核实')&&!p.counts.submit}],
 ["invalid response still means unknown and actions remain disabled",async src=>{const q=ui(src,()=>({revision:42}));q.open();await tick();const p=q.get();return p.status==='接警台暂不可用，未核实任何新记录。'&&p.hidden&&p.disabled&&p.counts.read===1&&!p.counts.submit}],
 ["undelivered read is visibly pending and cannot imply empty",async src=>{let resolve;const x=new Promise(r=>resolve=r);const q=ui(src,()=>x);q.open();const pending=q.get();resolve(null);await tick();return pending.status==='正在读取正式接警记录…'&&pending.hidden&&pending.disabled&&pending.counts.read===1&&!pending.counts.submit}],
 ["pause is visibly a distinct state and does not offer actions",async src=>{const q=ui(src,()=>({...canonical.clean,paused:true}));q.open();await tick();const p=q.get();return p.status==='正式世界已暂停，不能提交新请求。'&&p.hidden&&p.disabled&&p.counts.read===1&&!p.counts.submit}]
];

test('authoritative read projection alone cannot distinguish no record from an unprojected record',()=>{
 assert.deepEqual(canonical.clean,canonical.legacy);assert.equal(Object.hasOwn(canonical.legacy,'call'),false);
 assert.equal(canonical.present.call.reason,'请求协助');
});
test('one display line only in actual product source and no wider read/write change',()=>{
 assert.equal(source.split(beforeLine).length,2);assert.equal(candidate.replace(afterLine,beforeLine),source);
 const product=readFileSync(new URL('../../site/city2d-pocket.js',import.meta.url),'utf8');
 assert.equal(product.split(afterLine).length,2);assert.equal(product.includes(beforeLine),false);
});
test('six open-only reads: two empty-state failures corrected; pending, paused, failed, and existing receipt remain unchanged',async()=>{
 let passBefore=0;
 for(const [name,fn] of cases){
  if(await fn(source))passBefore++;
  assert.equal(await fn(candidate),true,name);
 }
 assert.equal(passBefore,4);
});
