(()=>{
 const VERSION=1, CHANNEL='xile-story-workbench-v1';
 const nodes={
  hub:{name:'线索核对台',kind:'场景跳转',help:'可以先查档案，也可以先核对口头线索。两种顺序互不限制。',menu:['hub-talk','hub-files','hub-meet','hub-review']},
  talk:{name:'对话节点',kind:'对话与回应',help:'初始话题开放。确认回应后，追问话题才会解锁；取消不扣行动。',menu:['talk-basic','talk-follow','back']},
  files:{name:'线索台',kind:'线索与调查',help:'两份线索各自记录。拥有两份线索就能独立提交，无需完成会谈线。',menu:['files-a','files-b','files-combine','back']},
  meeting:{name:'会谈节点',kind:'关系与条件',help:'这条路线使用对话回应解锁的议程，不要求完成独立调查。',menu:['meet-docket','meet-position','back']},
  review:{name:'分支验收台',kind:'结局分支',help:'不同条件解锁不同结局。只会提交你确认的一个结局；可在另一个存档槽验证另一条路线。',menu:['end-a','end-b','back']},
  ending:{name:'已结算结局',kind:'独立后续',help:'后续进度与主流程分开；继续后续不会推进主流程的行动计数。',menu:['after-a','after-b','finish-a','finish-b']},
 };
 const actions={
  'hub-talk':{label:'打开对话节点',next:'talk'}, 'hub-files':{label:'打开线索台',next:'files'},
  'hub-meet':{label:'打开会谈节点',next:'meeting'}, 'hub-review':{label:'检查分支解锁',next:'review'},
  back:{label:'回到线索核对台',next:'hub'},
  'talk-basic':{label:'确认初始话题的回应',cost:1,add:'reply',result:'已记录回应；追问话题解锁，会谈议程也可申请。'},
  'talk-follow':{label:'继续追问细节',cost:1,requires:['reply'],add:'follow',result:'已保存追问记录，不改动调查线索。'},
  'files-a':{label:'收录线索 A',cost:1,add:'a',result:'线索 A 已写入线索簿。'},
  'files-b':{label:'收录线索 B',cost:1,add:'b',result:'线索 B 已写入线索簿。'},
  'files-combine':{label:'核对两条线索并提交',cost:1,requires:['a','b'],add:'verified',result:'独立调查条件成立。无需会谈进度，即可选择结局 A。'},
  'meet-docket':{label:'开启会谈议程',cost:1,requires:['reply'],add:'docket',result:'议程开放，可提交回应立场。'},
  'meet-position':{label:'提交会谈立场',cost:1,requires:['docket'],add:'position',result:'会谈路线条件成立。无需调查，即可选择结局 B。'},
  'end-a':{label:'提交结局 A：调查验收',requires:['verified'],next:'ending',ending:'a',result:'验收 A 已结算，A 的独立后续可以进入。'},
  'end-b':{label:'提交结局 B：会谈验收',requires:['position'],next:'ending',ending:'b',result:'验收 B 已结算，B 的独立后续可以进入。'},
  'after-a':{label:'进入 A 后续',track:'a',step:1,result:'只写入 A 后续记录；行动态势未推进。'},
  'after-b':{label:'进入 B 后续',track:'b',step:1,result:'只写入 B 后续记录；行动态势未推进。'},
  'finish-a':{label:'结算 A 的后续测试',track:'a',step:2,result:'A 后续已结束，B 的记录未受影响。'},
  'finish-b':{label:'结算 B 的后续测试',track:'b',step:2,result:'B 后续已结束，A 的记录未受影响。'}
 };
 const names={reply:'初始话题回应',follow:'追问记录',a:'线索 A',b:'线索 B',verified:'已核对的两条线索',docket:'会谈议程',position:'会谈立场'};
 const fresh=()=>({version:VERSION,revision:0,node:'hub',spent:0,flags:[],ending:null,follow:{a:0,b:0},history:[]});
 function availability(state,id){
   const action=actions[id],here=nodes[state.node];
   if(!action||!here?.menu.includes(id))return '当前节点不提供这个操作。';
   if(action.add&&state.flags.includes(action.add))return '已结算。';
   if(action.ending&&state.ending)return '本存档已提交结局。';
   if(action.track&&state.ending!==action.track)return '需要先完成结局 '+action.track.toUpperCase()+'。';
   if(action.track&&state.follow[action.track]>=action.step)return '已完成这一步。';
   if(action.track&&state.follow[action.track]!==action.step-1)return '需要先进入对应后续。';
   const missing=(action.requires||[]).filter(x=>!state.flags.includes(x));
   if(missing.length)return '待解锁：'+missing.map(x=>names[x]).join('、')+'。';
   if(state.spent+(action.cost||0)>8)return '本次演练行动次数已用完；仍可查看已解锁的分支。';
   return '';
 }
 function step(state,command){
   if(!command||typeof command.id!=='string'||! /^[\w-]{8,90}$/.test(command.id)||typeof command.action!=='string'||!Number.isInteger(command.revision))throw Error('指令格式无效。');
   const old=state.history.find(r=>r.id===command.id);
   if(old){
     if(old.action!==command.action||old.revision!==command.revision)throw Error('同一操作编号不能用于不同选择。');
     return {state,receipt:old,reused:true};
   }
   if(command.revision!==state.revision)throw Error('这份预览已过期，请重新选择。');
   const denial=availability(state,command.action);
   if(denial)throw Error(denial);
   if(state.history.length>=180)throw Error('这份演练已达到记录上限，请导出后开启新存档。');
   const action=actions[command.action],receipt={id:command.id,action:command.action,revision:command.revision,result:action.result||'已移动到「'+nodes[action.next].name+'」。'};
   const next={...state,revision:state.revision+1,spent:state.spent+(action.cost||0),node:action.next||state.node,ending:action.ending||state.ending,
     flags:action.add?[...state.flags,action.add]:state.flags.slice(),follow:{...state.follow},history:[...state.history,receipt]};
   if(action.track)next.follow[action.track]=action.step;
   return {state:next,receipt,reused:false};
 }
 function decode(record){
   if(!record||record.version!==VERSION||!Array.isArray(record.commands)||record.commands.length>180)throw Error('存档版本不兼容或记录损坏，旧存档未被覆盖。');
   let state=fresh();
   for(const c of record.commands){const result=step(state,c);if(result.reused)throw Error('存档有重复指令，未导入。');state=result.state;}
   return state;
 }
 const encode=state=>({version:VERSION,commands:state.history.map(({id,action,revision})=>({id,action,revision}))});
 window.XileStoryKit={fresh,step,availability,decode,encode,nodes,actions};
 if(!document.body.classList.contains('page-archive')&&!document.body.classList.contains('page-story'))return;
 const q=(s)=>document.querySelector(s), ui=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 let slot='1',state=fresh(),pending=null,resumeError='',storageOK=true,lastReceipt='';
 const slotKey=()=>CHANNEL+':'+slot;
 const announcement=q('#storykit-notice'),preview=q('#storykit-preview');
 function load(){
   resumeError='';lastReceipt='';
   try{const raw=localStorage.getItem(slotKey());state=raw?decode(JSON.parse(raw)):fresh();}
   catch(e){state=fresh();resumeError=e.message||'存档无法读取，未覆盖。';}
   render();
 }
 function persist(next){
   try{localStorage.setItem(slotKey(),JSON.stringify(encode(next)));storageOK=true;}
   catch{storageOK=false;}
 }
 function currentSnapshot(){
   try{const raw=localStorage.getItem(slotKey());return raw?JSON.stringify(encode(decode(JSON.parse(raw)))):JSON.stringify(encode(fresh()));}
   catch{return null;}
 }
 function render(){
   const node=nodes[state.node],label=q('#storykit-node'),guide=q('#storykit-guide');
   label.textContent=node.name;q('#storykit-kind').textContent=node.kind;guide.textContent=node.help;
   q('#storykit-rev').textContent='行动 '+state.spent+' / 8 · 提交 '+state.revision+' 次';
   q('#storykit-storage').textContent=!storageOK?'浏览器无法保存，当前页面仍可演练。':resumeError?'检测到无法读入的存档。':'本机自动存档 · 不影响账户、余额或背包';
   q('#storykit-ending').textContent=state.ending?'已结局 '+state.ending.toUpperCase():'尚未提交结局';
   const choices=q('#storykit-actions');choices.replaceChildren();
   for(const id of node.menu){
     if(state.node==='ending'&&actions[id].track!==state.ending)continue;
     const action=actions[id], denial=availability(state,id);
     const card=ui('div',undefined,'storykit-choice'), b=ui('button',action.label,'button button-outline');
     b.type='button';b.disabled=!!denial;
     if(denial)card.append(ui('small',denial));else card.append(ui('small',action.cost?'消耗 '+action.cost+' 行动':'不消耗行动'));
     b.onclick=()=>previewChoice(id);card.prepend(b);choices.append(card);
   }
   const journal=q('#storykit-evidence');journal.replaceChildren();
   for(const [key,name] of Object.entries(names)){
     const row=ui('li',(state.flags.includes(key)?'✓  ':'○  ')+name);if(state.flags.includes(key))row.classList.add('collected');journal.append(row);
   }
   q('#storykit-tracks').textContent='A 后续：'+state.follow.a+'/2 · B 后续：'+state.follow.b+'/2';
   const log=q('#storykit-log');log.replaceChildren();
   if(!state.history.length)log.append(ui('li','尚无已确认的操作。'));
   for(const x of state.history.slice(-6).reverse())log.append(ui('li',x.result));
   announcement.textContent=resumeError||lastReceipt||'请选择功能节点。';
 }
 function previewChoice(id){
   if(availability(state,id)||resumeError)return;
   const action=actions[id];pending={id:crypto.randomUUID(),action:id,revision:state.revision};
   q('#storykit-preview-title').textContent=action.label;
   q('#storykit-preview-text').textContent=(action.result||'将打开「'+nodes[action.next].name+'」。')+(action.cost?' 行动次数将增加 '+action.cost+'。':' 不消耗行动。');
   if(!preview.open)preview.showModal();
 }
 q('#storykit-confirm').onclick=()=>{
   if(!pending)return;
   try{
     const snapshot=currentSnapshot();
     if(storageOK&&snapshot!==null&&snapshot!==JSON.stringify(encode(state))){preview.close();load();lastReceipt='另一个页面更新了这个存档。请选择后重新提交。';render();return;}
     const result=step(state,pending);persist(result.state);state=result.state;lastReceipt=result.receipt.result;preview.close();render();
   }catch(e){preview.close();lastReceipt=e.message;render();}
 };
 preview.addEventListener('close',()=>{pending=null;});
 q('#storykit-slot').onchange=e=>{if(preview.open)preview.close();slot=e.target.value;load();};
 q('#storykit-reset').onclick=()=>{if(!window.confirm('清空当前浏览器的第 '+slot+' 槽演练存档？其他槽和账户不受影响。'))return;resumeError='';state=fresh();persist(state);lastReceipt='当前存档已重开。';render();};
 q('#storykit-export').onclick=()=>{
   const url=URL.createObjectURL(new Blob([JSON.stringify(encode(state),null,2)],{type:'application/json'})),a=ui('a');
   a.href=url;a.download='xile-story-slot-'+slot+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 q('#storykit-import').onchange=async event=>{
   const file=event.target.files?.[0];if(!file)return;const currentSlot=slot;
   try{
     if(file.size>64000)throw Error('存档超过 64 KB。');
     const next=decode(JSON.parse(await file.text()));
     if(currentSlot!==slot)return;
     if((state.revision||resumeError)&&!window.confirm('导入将替换第 '+slot+' 槽，继续？'))return;
     resumeError='';persist(next);state=next;lastReceipt='存档已导入。';render();
   }catch(e){lastReceipt=e.message;render();}finally{event.target.value='';}
 };
 window.addEventListener('storage',e=>{if(e.key!==slotKey())return;if(preview.open)preview.close();load();});
 load();
})();
