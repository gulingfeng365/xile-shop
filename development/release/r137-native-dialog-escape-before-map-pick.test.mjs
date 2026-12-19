import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const exact={"keyBefore":"addEventListener('keydown',e=>{\n  if(e.target===document.activeElement&&e.target.tagName==='SELECT'&&e.code.startsWith('Arrow'))return;\n  if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='INPUT')return;\n  // The preview's native Escape has the same meaning as its Cancel button.\n  if(e.code==='Escape'&&tripApproval.open&&tripApproval.matches(':modal')&&tripApproval.contains(e.target))return;\n  if(perspective&&['KeyQ','KeyC'].includes(e.code)){\n   e.preventDefault();if(!e.repeat)perspective.turn(e.code==='KeyQ'?-.36:.36);return;\n  }\n  if(canOrbit()&&['KeyQ','KeyC','KeyX'].includes(e.code)){\n   e.preventDefault();if(!e.repeat)turn(e.code==='KeyX'?0:yaw+(e.code==='KeyQ'?-1:1));return\n  }\n  if(!e.repeat&&['Space','ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code)&&\n    leverInput(['ArrowUp','KeyW'].includes(e.code)?-1:1)){e.preventDefault();return}\n  if(pickingDestination&&e.code==='Escape'){\n   if($('inventory').open)return; // Let the native dialog close before handling map selection.\n   e.preventDefault();pickingDestination=false;openDestinationFinder();return\n  }\n  if(paused())return;","keyAfter":"addEventListener('keydown',e=>{\n  if(e.target===document.activeElement&&e.target.tagName==='SELECT'&&e.code.startsWith('Arrow'))return;\n  if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='INPUT')return;\n  // The preview's native Escape has the same meaning as its Cancel button.\n  if(e.code==='Escape'&&tripApproval.open&&tripApproval.matches(':modal')&&tripApproval.contains(e.target))return;\n  if(perspective&&['KeyQ','KeyC'].includes(e.code)){\n   e.preventDefault();if(!e.repeat)perspective.turn(e.code==='KeyQ'?-.36:.36);return;\n  }\n  if(canOrbit()&&['KeyQ','KeyC','KeyX'].includes(e.code)){\n   e.preventDefault();if(!e.repeat)turn(e.code==='KeyX'?0:yaw+(e.code==='KeyQ'?-1:1));return\n  }\n  if(!e.repeat&&['Space','ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code)&&\n    leverInput(['ArrowUp','KeyW'].includes(e.code)?-1:1)){e.preventDefault();return}\n  if(pickingDestination&&e.code==='Escape'){\n   if($('inventory').open||$('streetPhoneDialog')?.open||talk?.open)return; // Let the native dialog close before handling map selection.\n   e.preventDefault();pickingDestination=false;openDestinationFinder();return\n  }\n  if(paused())return;","start":" const startMapPick=mode=>{\n  if(!canPlanAtFeet()){tell('请先回到街上，再从地图选点。');return}\n  const hint=(mode==='ground'?'请点可走的地面，屋顶不会拦截点选。':'请点地图上的建筑或路面选作目的地。')+'再点「找地点」或按 Esc 可取消。';\n  mapPickSearch={term:$('findMapDestination')?.value??'',control:mode==='ground'?'findMapGround':'findMapMarker',\n   hint,priorStatus:$('status').textContent};\n  finder.close();mapPickPress=null;pickingDestination=mode;\n  tell(hint);\n  canvas.focus({preventScroll:true});\n };","npc":"  talkTo=key=>{\n    if(!admitted()||talk.open||modal.open||!Object.hasOwn(residents,key))return;\n    clearInput();talk.showModal();select(key)\n  };\n  open.onclick=()=>talkTo('desk');\n  close.onclick=()=>{clear();talk.close()};\n  talk.addEventListener('cancel',clear);\n  talk.addEventListener('close',()=>{if(!talk.open)clear()});","phone":"// Unlike the legacy /life iframe, this uses the same scoped world and actor\n// as the map. No phone number, target or asserted coordinates are submitted.\nconst mapPoliceReasons=Object.freeze({hazard:'现场险情',property:'财物纠纷',help:'请求协助'});\nfunction normalizeMapPoliceDesk(data){\n if(typeof data?.paused!=='boolean'||typeof data?.atScene!=='boolean'||\n    !Number.isSafeInteger(data?.revision))return null;\n const call=data.call;\n if(call!=null&&(!Number.isSafeInteger(call.at)||call.at<0||\n    !Object.values(mapPoliceReasons).includes(call.reason)||!['awaiting-review','review-assigned','review-completed'].includes(call.status)||\n    typeof call.locationAttached!=='boolean'||call.status==='review-assigned'&&\n    (!call.locationAttached||!Number.isSafeInteger(call.assignedAt)||call.assignedAt<call.at)||\n    call.status==='review-completed'&&\n    (!call.locationAttached||!Number.isSafeInteger(call.completedAt)||call.completedAt<call.at)))return null;\n const queue=data.reviewQueue;\n if(queue!=null&&(!Array.isArray(queue)||queue.length>12||queue.some(q=>!Number.isSafeInteger(q?.number)||\n  q.number<1||!Object.values(mapPoliceReasons).includes(q.reason)||!Number.isSafeInteger(q.at)||q.at<0||q.mine!==undefined&&q.mine!==true)))return null;\n return {paused:data.paused,call:call??null,queue:queue??null};\n}\nconst mapPoliceRequest=kind=>typeof kind==='string'&&Object.hasOwn(mapPoliceReasons,kind)\n ?{type:'legal',op:'call',kind}:null;\n\nfunction installWorld63Phone({link,dialog,frame,scope,submit,refreshPosition,fetchDesk,button}){\n if(!link||!dialog)return;\n link.textContent='手机';link.setAttribute('aria-label','打开随身手机');\n link.setAttribute('aria-haspopup','dialog');link.setAttribute('aria-controls',dialog.id);\n frame?.remove();\n const node=(name,text,attrs={})=>{\n  const el=document.createElement(name);el.textContent=text;\n  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);\n  return el;\n };\n const panel=node('section','',{id:'world63PolicePanel','aria-labelledby':'world63PoliceTitle'});\n const telecom=node('a','打开站内电话与短信 ↗',{href:'/phone?app=calls',target:'_blank',rel:'noopener noreferrer'});\n const title=node('h2','游戏接警台',{id:'world63PoliceTitle'});\n const about=node('p','只有主动提交才会留下游戏内记录。这不接入现实电话，也不会自动派警。');\n const status=node('p','',{id:'world63PoliceStatus',role:'status'});\n const receipt=node('p','',{id:'world63PoliceReceipt'});\n const choices=node('div','',{id:'world63PoliceReasons'});\n const desk=node('section','',{id:'world63OnDutyReview',hidden:''});desk.hidden=true;\n const refresh=button('刷新接警记录',()=>read());\n panel.append(telecom,title,about,status,receipt,choices,desk,refresh);dialog.append(panel);\n let openedScope=null,sequence=0,posting=null,data=null;\n const same=(n=sequence)=>dialog.open&&n===sequence&&!!openedScope&&openedScope===scope();\n const clear=()=>{data=null;receipt.textContent='';receipt.hidden=true};\n function render(){\n  for(const choice of choices.children)choice.disabled=!!posting||!data||data.paused||!same();\n  refresh.disabled=!!posting||!same();\n  const call=data?.call;\n  receipt.hidden=!call;\n  const stage=call?.status==='review-completed'?'已完成来电初核，未派警':\n   call?.status==='review-assigned'?'已分派核实，未派警':'已记录，待核实';\n  receipt.textContent=call?call.reason+' · '+stage+' · '+(call.locationAttached?'已附游戏内位置':'未附游戏内位置'):'';\n  desk.hidden=!data?.queue||!same();\n  desk.replaceChildren();\n  if(!desk.hidden){\n   desk.append(node('h3','在岗核实台'));\n   if(!data.queue.length)desk.append(node('p','本市暂无可接手的来电。'));\n   for(const entry of data.queue){\n    const take=button((entry.mine?'完成来电初核 #':'接手核实 #')+entry.number+' · '+entry.reason,()=>{\n     const command=data?.queue?.some(q=>q.number===entry.number&&q.mine===entry.mine)?\n      {type:'legal',op:entry.mine?'finishCallReview':'reviewCall',number:entry.number}:null;\n     return send(command)\n    });\n    take.disabled=!!posting||data.paused||!same();desk.append(take)\n   }\n  }\n }\n async function read(fallback=''){\n  const n=++sequence;clear();render();\n  if(!same(n)){status.textContent='登录并进入正式世界后才能使用游戏接警台。';return false}\n  status.textContent='正在读取正式接警记录…';\n  let projected;\n  try{projected=normalizeMapPoliceDesk(await fetchDesk())}catch{}\n  if(!same(n)){\n   if(dialog.open&&n===sequence){status.textContent='角色或会话已变化，请重新打开手机。';clear();render()}\n   return false\n  }\n  if(!projected){status.textContent=fallback||'接警台暂不可用，未核实任何新记录。';render();return false}\n  data=projected;\n  status.textContent=projected.paused?'正式世界已暂停，不能提交新请求。':\n   fallback||(data.call?'可查看上一次提交的正式记录。':'暂无你的接警记录。');\n  render();return true\n }\n async function send(command){\n  if(!command||posting||data?.paused!==false||!same())return;\n  const token=Symbol();posting=token;render();\n  const n=sequence;\n  try{\n   await refreshPosition();\n   if(!same(n))return;\n   const result=await submit(command);\n   if(!same(n))return;\n   await read(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));\n  }catch{\n   if(same(n))await read('未确认提交结果，请查看正式记录。');\n  }finally{\n   if(posting===token){posting=null;render()}\n  }\n }\n for(const [kind,caption] of Object.entries(mapPoliceReasons))\n  choices.append(button(caption,()=>send(mapPoliceRequest(kind))));\n dialog.addEventListener('close',()=>{\n  sequence++;openedScope=null;posting=null;clear();render();\n });\n link.addEventListener('click',e=>{\n  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;\n  e.preventDefault();if(dialog.open)return;\n  openedScope=scope();posting=null;dialog.showModal();void read();\n });\n return ()=>{if(dialog.open&&openedScope&&openedScope!==scope())dialog.close()};\n}","button":"function button(label,action){\n  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b\n}"};
const simulate=(src,edited)=>new Function(`
const pending=[],counts={finder:0,phoneReads:0,submits:0,npcSelections:0,npcSends:0,clears:0},document={
 activeElement:null,createElement:tag=>element(tag)
},stack=[];
function element(tagName,id){
 const attrs={},listeners={};
 return {tagName:tagName.toUpperCase(),id,textContent:'',attrs,children:[],dataset:{},
  focus(){document.activeElement=this},
  addEventListener(k,cb){(listeners[k]??=[]).push(cb)},
  fire(k,event){for(const cb of listeners[k]??[])cb(event)},
  setAttribute(k,v){attrs[k]=v;if(k==='id')this.id=v},append(...all){for(const c of all){this.children.push(c);c.parent=this}},
  replaceChildren(...all){this.children=[];this.append(...all)},remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 };
}
function dialog(id){
 const d=element('dialog',id);d.open=false;d.initial=element('button',id+'-first');d.append(d.initial);
 d.showModal=function(){const from=document.activeElement;this.from=from;this.open=true;stack.push(this);this.initial.focus()};
 d.close=function(){if(!this.open)return;this.open=false;stack.splice(stack.lastIndexOf(this),1);this.from?.focus();this.fire('close',{});};
 d.matches=s=>s===':modal'&&d.open&&stack.includes(d);d.contains=e=>e===d||e===d.initial;
 return d;
}
const canvas=element('canvas','game'),finder=dialog('finder'),talk=dialog('npc-talk'),modal=dialog('place-note'),
  phone=dialog('street-phone'),inventory=dialog('inventory'),tripApproval=dialog('trip-approval'),frame=element('iframe');
const open=element('button','npc-opener'),close=talk.initial,link=element('a','phone-opener'),pack=element('button','pack-opener'),
  trip=element('button','trip-opener'),menu=element('button','finder-opener'),status=element('p','status');
const nodes={'inventory':inventory,'streetPhoneDialog':phone,'findMapDestination':{value:'当前筛选'},status};
const $=id=>nodes[id];
phone.append(frame);
const routes={};
const addEventListener=(name,cb)=>{routes[name]=cb};
let pickingDestination=false,mapPickSearch=null,mapPickPress=null,talkTo,perspective=null,yaw=0;
const canPlanAtFeet=()=>true,tell=s=>{status.textContent=s},canOrbit=()=>false,leverInput=()=>false;
const paused=()=>stack.some(d=>[phone,talk,inventory,tripApproval].includes(d));
const openDestinationFinder=()=>{counts.finder++;finder.showModal()};
const admitted=()=>true,residents={desk:{}},clearInput=()=>{},select=()=>{counts.npcSelections++},clear=()=>{counts.clears++};
${src.start}
${src.npc}
${src.phone}
${src.button}
${edited?src.keyAfter:src.keyBefore}
});
installWorld63Phone({link,dialog:phone,frame,scope:()=> 'fake-ordinary',button,
 fetchDesk:async()=>{counts.phoneReads++;return {paused:false,atScene:false,revision:1,call:null}},
 submit:()=>{counts.submits++;throw Error('offline no submission allowed')},
 refreshPosition:()=>{counts.submits++;throw Error('offline no position write allowed')}
});
function escape(){
 const e={code:'Escape',target:document.activeElement,defaultPrevented:false,preventDefault(){this.defaultPrevented=true}};
 routes.keydown(e);
 if(!e.defaultPrevented&&stack.length) {
  const top=stack.at(-1);
  top.fire('cancel',{});top.close(); // Model the platform's native action only if the exact game handler allowed it.
 }
 return e.defaultPrevented;
}
return {
 arm() {menu.focus();finder.showModal();startMapPick('places')},
 activate(id) {
  if(id==='phone'){link.focus();link.fire('click',{preventDefault(){}})}
  else if(id==='npc'){open.focus();open.onclick()}
  else if(id==='inventory'){pack.focus();inventory.showModal()}
  else if(id==='preview'){trip.focus();tripApproval.showModal()}
 },
 closeByButton(id){if(id==='npc')close.onclick();if(id==='phone')phone.close();},
 escape,result:()=>({pick:pickingDestination,focus:document.activeElement?.id,layer:stack.map(d=>d.id),counts:{...counts}})
};
`)();
const cases=[
 ["phone then Esc focuses the original map opener and leaves the map picker mode",f=>{f.arm();f.activate('phone');const e=f.escape(),s=f.result();return !e&&s.focus==='phone-opener'&&s.pick==='places'&&!s.layer.length&&!s.counts.finder&&s.counts.phoneReads===1&&!s.counts.submits}],
 ["NPC then Esc focuses the original map opener without losing the marked mode",f=>{f.arm();f.activate('npc');const e=f.escape(),s=f.result();return !e&&s.focus==='npc-opener'&&s.pick==='places'&&!s.layer.length&&!s.counts.finder&&s.counts.npcSelections===1&&!s.counts.submits&&!s.counts.npcSends}],
 ["armed picker alone uses the original second Esc path",f=>{f.arm();const e=f.escape(),s=f.result();return e&&s.layer[0]==='finder'&&s.counts.finder===1&&s.pick===false}],
 ["existing inventory gets native Escape priority",f=>{f.arm();f.activate('inventory');const e=f.escape(),s=f.result();return !e&&!s.layer.length&&s.pick==='places'&&s.focus==='pack-opener'}],
 ["existing trip preview gets native Escape priority",f=>{f.arm();f.activate('preview');const e=f.escape(),s=f.result();return !e&&!s.layer.length&&s.pick==='places'&&s.focus==='trip-opener'}],
 ["when selection is not armed both native modal Escape paths remain unchanged",f=>{f.activate('phone');if(f.escape()||f.result().focus!=='phone-opener')return false;f.activate('npc');return !f.escape()&&f.result().focus==='npc-opener'&&f.result().pick===false}],
 ["existing touch/close controls do not cancel the highlighted map mode",f=>{f.arm();f.activate('npc');f.closeByButton('npc');if(f.result().focus!=='npc-opener')return false;f.activate('phone');f.closeByButton('phone');const s=f.result();return s.focus==='phone-opener'&&s.pick==='places'&&!s.layer.length&&!s.counts.finder&&!s.counts.submits}],
 ["second Escape after local phone close reopens the original Finder",f=>{f.arm();f.activate('phone');if(f.escape()||f.result().layer.length)return false;const e=f.escape(),s=f.result();return e&&s.layer.join(',')==='finder'&&s.counts.finder===1&&s.pick===false&&s.counts.phoneReads===1}]
];

test('official keyboard handler: only the existing inventory ownership line changes',()=>{
 const before="   if($('inventory').open)return; // Let the native dialog close before handling map selection.",after="   if($('inventory').open||$('streetPhoneDialog')?.open||talk?.open)return; // Let the native dialog close before handling map selection.";
 assert.equal(exact.keyBefore.split(before).length,2);
 assert.equal(exact.keyAfter.replace(after,before),exact.keyBefore);
 assert.ok(once(readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8'),after));
 function once(s,a){return s.split(a).length===2}
});
test('five unchanged controls, three old failures, all eight completed via the ordinary event path',()=>{
 let old=0,newer=0;
 for(const [name,run] of cases){
  const a=run(simulate(exact,false)),b=run(simulate(exact,true));
  if(a) old++;
  if(b) newer++;
  assert.equal(b,true,name);
 }
 assert.equal(old,5);
 assert.equal(newer,8);
});
