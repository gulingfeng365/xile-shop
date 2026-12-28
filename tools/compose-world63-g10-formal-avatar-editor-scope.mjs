import {createHash} from 'node:crypto';
export const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique avatar scope anchor');return s.replace(a,()=>b)};
export function composeAvatarScope(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified avatar host');
 let s=once(host,' let drafting;\n function showProfile(box){\n  const current=data.avatar;\n  if(!current)return;',` let drafting,draftingScope=null;
 function avatarEditorScope(){
  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||
   !dialog.open||tab!==3||!data?.me||data?.visualReturnScope!==visualReturnScope||
   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||
   typeof data.me.cid!=='string'||!data.me.cid||!Number.isSafeInteger(roleGeneration(data)))return null;
  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])
 }
 function showProfile(box){
  const current=data.avatar;
  if(!current)return;
  const editorScope=world63OwnerPlay?avatarEditorScope():null;
  if(world63OwnerPlay&&(!editorScope||draftingScope!==editorScope)){drafting=null;draftingScope=null}
  if(world63OwnerPlay&&!editorScope){el(box,'p','等待核对当前角色，暂不编辑人物资料。');return}`);
 s=once(s,'  if(drafting?.generation!==data.life.generation)drafting=null;\n  panel.open=!!drafting;\n  const draft=drafting||{...current,generation:data.life.generation};\n  panel.ontoggle=()=>{if(panel.isConnected)drafting=panel.open?draft:null};',`  if(drafting?.generation!==data.life.generation)drafting=null;
  panel.open=!!drafting;
  const draft=drafting||{...current,generation:data.life.generation};
  const currentEditor=()=>panel.isConnected&&(!world63OwnerPlay||editorScope===avatarEditorScope()&&
   draft.generation===roleGeneration(data));
  panel.ontoggle=()=>{
   if(!currentEditor())return;
   drafting=panel.open?draft:null;
   if(world63OwnerPlay)draftingScope=panel.open?editorScope:null
  };`);
 s=once(s,"   field.oninput=()=>{\n    draft[key]=key==='gender'?field.value:Number(field.value);",`   field.oninput=()=>{
    if(world63OwnerPlay&&!currentEditor())return;
    draft[key]=key==='gender'?field.value:Number(field.value);`);
 s=once(s,"  const save=button(panel,'保存人物资料',()=>sync({type:'avatar',...draft}));",`  const save=button(panel,'保存人物资料',()=>{
   if(world63OwnerPlay){
    if(!currentEditor()||!panel.open||save.disabled||data.paused)return;
    if(busy||pending||syncAfterError){notice.textContent='正在核对人物资料，请待同步完成后重新保存。';return}
   }
   return sync({type:'avatar',...draft})
  });`);
 s=once(s,'   save.disabled=data.paused||!draft.age||!draft.height||!fields.age.validity.valid||!fields.height.validity.valid;', '   save.disabled=data.paused||!draft.age||!draft.height||!fields.age.validity.valid||!fields.height.validity.valid||world63OwnerPlay&&!currentEditor();');
 // Personal view invalidation is already called by scope change, hidden, close and tab changes.
 // It also clears the draft for the same role when intentionally leaving its editor.
 s=once(s,' function resetPersonalView(){\n  workforceCapacityReadState.clear?.();',` function resetPersonalView(){
  if(world63OwnerPlay){drafting=null;draftingScope=null}
  workforceCapacityReadState.clear?.();`);
 s=once(s,"    if(command.type==='avatar')drafting=null;","    if(command.type==='avatar'){drafting=null;draftingScope=null}");
 return {output:s,before:expected,after:sha(s)};
}
