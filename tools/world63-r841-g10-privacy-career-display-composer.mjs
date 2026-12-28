import {createHash} from 'node:crypto';
export const originalR840Pins={
  "/city2d-society.js": "327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101",
  "/city2d.js": "96cb70094fc04b80348b710f15cb09aa2feeb90f573d489d056de880e80475e2",
  "/open-world.html": "0ce431929a534016c05ef2fd108ca01af450ccfe0563628cb216d9b3fe0b11f8",
  "/city2d-pocket.js": "2cec41a345fdebbedfc22a15f15f4dbec15e6e0e4b11fcfb3cb047a0fa7cda89",
  "/city2d-world-calendar.js": "4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c"
};
export const exactR841Base={
  "/city2d-society.js": "327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101",
  "/city2d.js": "ec32b4a4a586011b06bf1fbade511a319584711f50b8654ec96b7c3e68554a91",
  "/open-world.html": "3c2e41f1993535e9b432a13cfde658f151f92499ccbde94b12c2a8a16d3f68d9",
  "/city2d-pocket.js": "2cec41a345fdebbedfc22a15f15f4dbec15e6e0e4b11fcfb3cb047a0fa7cda89",
  "/city2d-world-calendar.js": "4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c"
};
export const exactR841Output={
  "/city2d-society.js": "4ed6c029c529ffc5822f84ca19cc4b527477872ba9e33e16627904ae3bddc5e4",
  "/city2d.js": "f8cf24689587b947ec50cc278f9d9c054fd36dba83864c4feb6dcac7ff952f4a",
  "/open-world.html": "a9211c909edda53ef1cb883844e4147df27877373160c7ec18871fd5e3a5396f",
  "/city2d-pocket.js": "2cec41a345fdebbedfc22a15f15f4dbec15e6e0e4b11fcfb3cb047a0fa7cda89",
  "/city2d-world-calendar.js": "4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c"
};
export const exactR842Base={
  "/city2d-society.js": "327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101",
  "/city2d.js": "79cfb2c81ba1e3e89a1dc93af4519c470a5daf1bd9ce8ff143d2f950638ca81e",
  "/open-world.html": "18b82d703a3bbf3e1250c33ee4a4a5bd7559a1d081da38637ce13031993b7596",
  "/city2d-pocket.js": "2cec41a345fdebbedfc22a15f15f4dbec15e6e0e4b11fcfb3cb047a0fa7cda89",
  "/city2d-world-calendar.js": "4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c"
};
export const exactR842Output={
  "/city2d-society.js": "4ed6c029c529ffc5822f84ca19cc4b527477872ba9e33e16627904ae3bddc5e4",
  "/city2d.js": "ff9f9fb34b4a011abb902ca156c18c11b6f20c4fa2f34db071222a7b74844922",
  "/open-world.html": "d4873e4e663ff742f68d3d2a2c996800c1d2118811295a236eeab1d27a04fe8b",
  "/city2d-pocket.js": "2cec41a345fdebbedfc22a15f15f4dbec15e6e0e4b11fcfb3cb047a0fa7cda89",
  "/city2d-world-calendar.js": "4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c"
};
export const privacyPrs=[1372,1378,1367,1338];
export const exactPrivacyPatches=[
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": " let drafting;\n function showProfile(box){\n  const current=data.avatar;\n  if(!current)return;",
    "after": " let drafting,draftingScope=null;\n function avatarEditorScope(){\n  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||\n   !dialog.open||tab!==3||!data?.me||data?.visualReturnScope!==visualReturnScope||\n   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||\n   typeof data.me.cid!=='string'||!data.me.cid||!Number.isSafeInteger(roleGeneration(data)))return null;\n  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])\n }\n function showProfile(box){\n  const current=data.avatar;\n  if(!current)return;\n  const editorScope=world63OwnerPlay?avatarEditorScope():null;\n  if(world63OwnerPlay&&(!editorScope||draftingScope!==editorScope)){drafting=null;draftingScope=null}\n  if(world63OwnerPlay&&!editorScope){el(box,'p','等待核对当前角色，暂不编辑人物资料。');return}"
  },
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": "  if(drafting?.generation!==data.life.generation)drafting=null;\n  panel.open=!!drafting;\n  const draft=drafting||{...current,generation:data.life.generation};\n  panel.ontoggle=()=>{if(panel.isConnected)drafting=panel.open?draft:null};",
    "after": "  if(drafting?.generation!==data.life.generation)drafting=null;\n  panel.open=!!drafting;\n  const draft=drafting||{...current,generation:data.life.generation};\n  const currentEditor=()=>panel.isConnected&&(!world63OwnerPlay||editorScope===avatarEditorScope()&&\n   draft.generation===roleGeneration(data));\n  panel.ontoggle=()=>{\n   if(!currentEditor())return;\n   drafting=panel.open?draft:null;\n   if(world63OwnerPlay)draftingScope=panel.open?editorScope:null\n  };"
  },
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": "   field.oninput=()=>{\n    draft[key]=key==='gender'?field.value:Number(field.value);",
    "after": "   field.oninput=()=>{\n    if(world63OwnerPlay&&!currentEditor())return;\n    draft[key]=key==='gender'?field.value:Number(field.value);"
  },
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": "  const save=button(panel,'保存人物资料',()=>sync({type:'avatar',...draft}));",
    "after": "  const save=button(panel,'保存人物资料',()=>{\n   if(world63OwnerPlay){\n    if(!currentEditor()||!panel.open||save.disabled||data.paused)return;\n    if(busy||pending||syncAfterError){notice.textContent='正在核对人物资料，请待同步完成后重新保存。';return}\n   }\n   return sync({type:'avatar',...draft})\n  });"
  },
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": "   save.disabled=data.paused||!draft.age||!draft.height||!fields.age.validity.valid||!fields.height.validity.valid;",
    "after": "   save.disabled=data.paused||!draft.age||!draft.height||!fields.age.validity.valid||!fields.height.validity.valid||world63OwnerPlay&&!currentEditor();"
  },
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": " function resetPersonalView(){\n  workforceCapacityReadState.clear?.();",
    "after": " function resetPersonalView(){\n  if(world63OwnerPlay){drafting=null;draftingScope=null}\n  workforceCapacityReadState.clear?.();"
  },
  {
    "pr": 1372,
    "path": "/city2d-society.js",
    "before": "    if(command.type==='avatar')drafting=null;",
    "after": "    if(command.type==='avatar'){drafting=null;draftingScope=null}"
  },
  {
    "pr": 1378,
    "path": "/city2d-society.js",
    "before": " const journal=world63OwnerPlay?createJournalReader((path,options)=>fetch(path,options)):null;\n function renderJournal(){\n  const snapshot=journal.state();\n  const box=card('正式个人记录','仅当前账号可见，按各类别由近到远。记录查询不会代办。');\n  box.dataset.personalJournal='';",
    "after": " const journal=world63OwnerPlay?createJournalReader((path,options)=>fetch(path,options)):null;\n let journalScope=null;\n function journalIdentity(){\n  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||!data?.me||\n   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||\n   data.visualReturnScope!==visualReturnScope||typeof data.me.cid!=='string'||!data.me.cid||\n   !Number.isSafeInteger(roleGeneration(data)))return null;\n  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])\n }\n const journalCurrent=ticket=>!!ticket&&ticket===journalIdentity()&&dialog.open&&tab===3;\n function bindJournalScope(){\n  const next=journalIdentity();\n  if(next!==journalScope||!next){journal.reset();journalScope=next}\n  return next\n }\n function loadOwnJournal(ticket){\n  if(!journalCurrent(ticket)||bindJournalScope()!==ticket)return;\n  return journal.load(()=>{\n   if(journalCurrent(ticket)&&journalScope===ticket){render();return}\n   if(journalScope===ticket){journal.reset();journalScope=null}\n  })\n }\n function renderJournal(){\n  const ticket=bindJournalScope();\n  const box=card('正式个人记录','仅当前账号可见，按各类别由近到远。记录查询不会代办。');\n  box.dataset.personalJournal='';\n  if(!journalCurrent(ticket)){el(box,'p','等待核对当前角色，暂不显示个人记录。');return}\n  const snapshot=journal.state();"
  },
  {
    "pr": 1378,
    "path": "/city2d-society.js",
    "before": "   const scope=visualReturnScope;\n   const offer=()=>{\n    if(scope!==visualReturnScope||!box.isConnected)return;\n    const link=el(box,'a',birth?'查看出生登记和楼层':'首次出生登记 · 选择出生地');\n    link.href='/open-world/birth-trial';link.target='_blank';link.rel='noopener'\n   };\n   if(birth)offer();\n   else if(scope)fetch('/open-world/birth-trial?eligibility',{cache:'no-store'})",
    "after": "   const offer=()=>{\n    if(!journalCurrent(ticket)||!box.isConnected)return;\n    const link=el(box,'a',birth?'查看出生登记和楼层':'首次出生登记 · 选择出生地');\n    link.href='/open-world/birth-trial';link.target='_blank';link.rel='noopener';\n    link.onclick=e=>{if(!journalCurrent(ticket)||!box.isConnected)e.preventDefault()}\n   };\n   if(birth)offer();\n   else fetch('/open-world/birth-trial?eligibility',{cache:'no-store'})"
  },
  {
    "pr": 1378,
    "path": "/city2d-society.js",
    "before": "   ()=>journal.load(()=>{if(dialog.open&&tab===3&&data)render()}),snapshot.status==='busy');",
    "after": "   ()=>{if(box.isConnected&&journalCurrent(ticket))return loadOwnJournal(ticket)},snapshot.status==='busy');"
  },
  {
    "pr": 1378,
    "path": "/city2d-society.js",
    "before": " function openPersonalJournal(){\n  if(!journal||!data?.me||document.hidden)return false;\n  open();show(3);\n  journal.load(()=>{if(dialog.open&&tab===3&&data)render()});return true\n }",
    "after": " function openPersonalJournal(){\n  if(!journal||!journalIdentity())return false;\n  open();show(3);\n  const ticket=bindJournalScope();\n  if(!journalCurrent(ticket))return false;\n  void loadOwnJournal(ticket);return true\n }"
  },
  {
    "pr": 1367,
    "path": "/city2d-society.js",
    "before": " function observePersonalScope(next){\n  if(next!==visualReturnScope)resetPersonalView();\n  visualReturnScope=next\n }",
    "after": " function observePersonalScope(next){\n  const changed=next!==visualReturnScope;\n  if(changed)resetPersonalView();\n  visualReturnScope=next;\n  if(changed&&world63OwnerPlay)window.dispatchEvent(new Event('xile-npc-communication-scope'))\n }"
  },
  {
    "pr": 1367,
    "path": "/city2d-society.js",
    "before": "  communications=visible;\n  const button=document.getElementById('npcOpen');",
    "after": "  const changed=communications!==visible;\n  communications=visible;\n  if(changed&&world63OwnerPlay)window.dispatchEvent(new Event('xile-npc-communication-scope'));\n  const button=document.getElementById('npcOpen');"
  },
  {
    "pr": 1367,
    "path": "/city2d-society.js",
    "before": "   data=result;syncMap(sceneCompaniesFromCrew(data.firms)",
    "after": "   const npcPrevious=data, npcIdentityChanged=world63OwnerPlay&&(\n    npcPrevious?.me?.cid!==result.me?.cid||roleGeneration(npcPrevious)!==roleGeneration(result)||\n    npcPrevious?.trafficClock?.epoch!==result.trafficClock?.epoch);\n   data=result;\n   if(npcIdentityChanged)window.dispatchEvent(new Event('xile-npc-communication-scope'));\n   syncMap(sceneCompaniesFromCrew(data.firms)"
  },
  {
    "pr": 1367,
    "path": "/city2d-society.js",
    "before": "communicationsAllowed:()=>communications,compete:",
    "after": "communicationsAllowed:()=>communications,npcCommunicationScope:()=>{\n   if(!world63OwnerPlay||!communications||sessionRejected||!visualReturnScope||\n    !/^[a-f0-9]{64}$/.test(visualReturnScope)||data?.visualReturnScope!==visualReturnScope||\n    typeof data?.me?.cid!=='string'||!data.me.cid||!Number.isSafeInteger(roleGeneration(data)))return null;\n   return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])\n  },compete:"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "  let controller,session=0,ready=false,busy=false,recipient=clerk;\n  const pending=new Map();",
    "after": "  let controller,session=0,ready=false,busy=false,recipient=clerk;\n  let openedScope=null,pendingScope=null;\n  const pending=new Map();\n  const verifiedScope=()=>world63OwnerPlay&&admitted()?society?.npcCommunicationScope?.()??null:null;\n  const sameScope=()=>!world63OwnerPlay||!!openedScope&&openedScope===verifiedScope();\n  function observeScope(){\n    if(!world63OwnerPlay)return;\n    const next=verifiedScope();\n    // Retain only an opaque retry token for a transient loss of the same scope.\n    // A different verified identity cannot see or reuse the earlier token.\n    if(next&&next!==pendingScope){pending.clear();pendingScope=next}\n    if(talk.open&&(!next||next!==openedScope)){\n      clear();openedScope=null;talk.close()\n    }\n  }\n  if(world63OwnerPlay)window.addEventListener('xile-npc-communication-scope',observeScope);"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "  const current=id=>id===session&&talk.open;",
    "after": "  const current=id=>id===session&&talk.open&&sameScope();"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "    send.disabled=!admitted()||!ready||busy||!n||n>240;",
    "after": "    send.disabled=!admitted()||!sameScope()||!ready||busy||!n||n>240;"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "    if(!admitted()){fail(403,!!payload);return}",
    "after": "    if(!current(id)){observeScope();return}\n    if(!admitted()){fail(403,!!payload);return}"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "    const draft=message.value;\n    clear();message.value=draft;",
    "after": "    if(!sameScope()){observeScope();return}\n    const draft=message.value;\n    clear();message.value=draft;"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "    if(!admitted()||talk.open||modal.open||!Object.hasOwn(residents,key))return;\n    clearInput();talk.showModal();select(key)",
    "after": "    if(!admitted()||talk.open||modal.open||!Object.hasOwn(residents,key))return;\n    if(world63OwnerPlay){observeScope();openedScope=verifiedScope();if(!openedScope)return}\n    clearInput();talk.showModal();select(key)"
  },
  {
    "pr": 1367,
    "path": "/city2d.js",
    "before": "    if(!talk.open||send.disabled)return;",
    "after": "    if(!current(session)){observeScope();return}\n    if(send.disabled)return;"
  },
  {
    "pr": 1338,
    "path": "/city2d-society.js",
    "before": " const action=(root,label,type,args={},disabled=false)=>{",
    "after": " const careerShiftDisplay=(function createCareerShiftDisplay(readClock,shiftMs){\n const duration=ms=>{\n  if(!Number.isFinite(ms)||ms<0)return null;\n  let seconds=Math.ceil(ms/1000),h=Math.floor(seconds/3600);seconds-=h*3600;\n  const m=Math.floor(seconds/60);seconds-=m*60;\n  return [h?h+' 小时':'',m?m+' 分钟':'',seconds||!h&&!m?seconds+' 秒':''].filter(Boolean).join(' ');\n };\n function timing(snapshot,elapsed,{official=false,accepted=false}={}){\n  if(!Number.isSafeInteger(shiftMs)||shiftMs<=0||!Number.isSafeInteger(elapsed)||elapsed<0||typeof snapshot?.paused!=='boolean')return null;\n  const remaining=Math.max(0,shiftMs-elapsed);\n  if(!remaining)return {remaining,realMs:0,paused:snapshot.paused,rate:null};\n  // A missing/mismatched/unaccepted formal clock must never inherit 50x.\n  const verified=official?accepted&&readClock(snapshot.trafficClock):{paused:snapshot.paused,rate:snapshot.paused?0:50};\n  const clock=verified&&verified.paused===snapshot.paused?verified:null;\n  const rate=clock&&!clock.paused&&Number.isFinite(clock.rate)&&clock.rate>0?clock.rate:null;\n  return {remaining,realMs:rate?Math.ceil(remaining/rate):null,paused:!!clock?.paused,rate};\n }\n function remainingText(t){\n  if(!t)return '工时暂未核实，请同步正式记录。';\n  if(!t.remaining)return '剩余 0 秒（游戏工时）';\n  const text='截至同步，剩余 '+duration(t.remaining)+'（游戏工时）';\n  if(t.paused)return text+' · 世界已暂停';\n  if(t.realMs===null)return text+' · 当前倍速待核实';\n  return text+' · 若连续在岗约 '+duration(t.realMs)+'（现实时间，'+t.rate+' 倍）';\n }\n function terms(t){\n  const pre='每班 '+duration(shiftMs)+'（游戏工时）';\n  const suffix='。离线暂停计时。';\n  if(t?.paused)return pre+' · 世界已暂停'+suffix;\n  if(t?.realMs==null)return pre+' · 当前倍速待核实'+suffix;\n  return pre+'，持续在岗约 '+duration(t.realMs)+'（现实时间，'+t.rate+' 倍）'+suffix;\n }\n const pulseDelay=t=>t&&t.remaining>0&&!t.paused&&t.realMs!==null&&t.realMs>0&&t.realMs<=12000?t.realMs+30:null;\n return {timing,remainingText,terms,pulseDelay};\n})(readPublicClock,shiftMs);\n const careerTiming=elapsed=>careerShiftDisplay.timing(data,elapsed,{official:world63OwnerPlay||world63ReadOnly,accepted:enterpriseClockAccepted});\n const action=(root,label,type,args={},disabled=false)=>{"
  },
  {
    "pr": 1338,
    "path": "/city2d-society.js",
    "before": "(me.xp[me.firm]||0)+' 班履历 · 每班 4 游戏小时，约 4 分 48 秒。离线暂停计时。'",
    "after": "(me.xp[me.firm]||0)+' 班履历 · '+careerShiftDisplay.terms(careerTiming(0))"
  },
  {
    "pr": 1338,
    "path": "/city2d-society.js",
    "before": "'剩余约 '+Math.ceil((shiftMs-work.elapsed)/50000)+' 秒 · '+(work.done?'任务已完成':'待完成任务')",
    "after": "careerShiftDisplay.remainingText(careerTiming(work.elapsed))+' · '+(work.done?'任务已完成':'待完成任务')"
  },
  {
    "pr": 1338,
    "path": "/city2d-society.js",
    "before": "(a.done?'协作已完成':'请参与本队行动')+' · 剩余 '+Math.ceil((shiftMs-a.elapsed)/50000)+' 秒'",
    "after": "(a.done?'协作已完成':'请参与本队行动')+' · '+careerShiftDisplay.remainingText(careerTiming(a.elapsed))"
  },
  {
    "pr": 1338,
    "path": "/city2d-society.js",
    "before": "   const work=data.me.work||data.me.assignment||(cab.active()&&data.me.tram);\n   if(work&&!data.me.incident&&!data.paused&&!data.me.suspended&&work.elapsed<shiftMs){\n    const remaining=(shiftMs-work.elapsed)/50;\n    if(remaining<=12000)endTimer=setTimeout(()=>{\n     if(!document.hidden)sync({type:'pulse'})\n    },remaining+30)\n   }",
    "after": "   const careerWork=data.me.work||data.me.assignment,work=careerWork||(cab.active()&&data.me.tram);\n   if(work&&!data.me.incident&&!data.paused&&!data.me.suspended&&work.elapsed<shiftMs){\n    // Career uses the same accepted server clock as this received snapshot.\n    // The existing tram timer remains untouched; transit has its own owner.\n    const remaining=careerWork?careerShiftDisplay.pulseDelay(careerTiming(work.elapsed)):(shiftMs-work.elapsed)/50+30;\n    const timedSnapshot=data;\n    if(remaining!==null&&remaining<=12030)endTimer=setTimeout(()=>{\n     if(!document.hidden&&(!careerWork||data===timedSnapshot&&!data.paused&&!data.me.incident&&!data.me.suspended))sync({type:'pulse'})\n    },remaining)\n   }"
  }
];
const sha=s=>createHash('sha256').update(s).digest('hex');
const keys=Object.keys(originalR840Pins);
const pins=values=>Object.fromEntries(keys.map(path=>[path,sha(values[path])]));
function verify(values,expected){
 for(const path of keys)if(typeof values[path]!=='string'||sha(values[path])!==expected[path])throw Error('exact privacy input '+path);
}
export function applyCanonicalPrivacy(city,society){
 const values={'/city2d.js':city,'/city2d-society.js':society};
 for(const p of exactPrivacyPatches){
  if(values[p.path].split(p.before).length!==2)throw Error('canonical exact privacy anchor '+p.pr+' '+p.path);
  values[p.path]=values[p.path].replace(p.before,()=>p.after)
 }
 return {city:values['/city2d.js'],society:values['/city2d-society.js']}
}
export function composeG10Privacy(assets,{expectedBase,expectedOutput}={}){
 if(!expectedBase)throw Error('explicit verified active release required');
 verify(assets,expectedBase);
 if(!assets['/city2d-world-calendar.js'].includes('if(paused?rate!==0:rate!==50&&rate!==1.5)return null;'))throw Error('verified clock implementation changed');
 const out={...assets},patches=[];
 const swap=(path,before,after,pr=null)=>{
  if(out[path].split(before).length!==2)throw Error('unique privacy patch anchor '+pr+' '+path+' '+before.slice(0,60));
  out[path]=out[path].replace(before,()=>after);patches.push({path,before,after,pr})
 };
 for(const p of exactPrivacyPatches)swap(p.path,p.before,p.after,p.pr);
 const bump=(path,ref,target)=>{
  const re=new RegExp(ref.split('.').join('\\.')+'\\?v=[^\'"\\n]+','g');
  const matches=[...out[path].matchAll(re)];
  if(matches.length!==1)throw Error('private cache anchor '+path+' '+ref);
  const a=matches[0][0];swap(path,a,a+'-g10-privacy-'+sha(out[target]).slice(0,12));
 };
 bump('/city2d.js','./city2d-society.js','/city2d-society.js');
 bump('/open-world.html','/world63-assets/city2d.js','/city2d.js');
 const before=pins(assets),after=pins(out),changed=keys.filter(k=>before[k]!==after[k]);
 if(expectedOutput)verify(out,expectedOutput);
 if(changed.length!==3||!['/city2d-society.js','/city2d.js','/open-world.html'].every(k=>changed.includes(k)))throw Error('unexpected privacy asset change');
 const receipt={before,after,changed,patches,prNumbers:privacyPrs};
 const restored=reverseG10Privacy(out,receipt);
 for(const k of keys)if(restored[k]!==assets[k])throw Error('privacy inverse mismatch');
 return {assets:out,receipt}
}
export function reverseG10Privacy(assets,receipt){
 verify(assets,receipt.after);const restored={...assets};
 for(const p of [...receipt.patches].reverse()){
  if(restored[p.path].split(p.after).length!==2)throw Error('unique privacy rollback anchor '+p.path);
  restored[p.path]=restored[p.path].replace(p.after,()=>p.before)
 }
 verify(restored,receipt.before);return restored
}
