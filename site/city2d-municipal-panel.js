// Formal city hall, using the existing owner-authenticated society action API.
// No own network transport, private store, fabricated attendance or local receipts.
const names={'residence-register':'居住登记材料','residence-correction':'居住更正材料','identity-copy':'证件复印材料'};
const labels={submitted:'待实际人员审核','accepted-for-review':'材料已受理','returned-incomplete':'退回补件',withdrawn:'已撤回'};
const reasons={'verified-character':'已核实本代角色证件','registered-owner':'已核实本城产权记录','active-lease':'已核实本城有效租约','identity-unavailable':'缺少正式角色证件','residence-unavailable':'缺少本城产权或有效租约'};
const validScope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const rowFor=(q,el,target)=>{
 const row=el(target,'div');row.className='municipal-case-row';
 el(row,'p','#'+q.id+' · '+names[q.kind]+' · '+(labels[q.status]??'状态尚未核实'));
 if(q.reason&&reasons[q.reason])el(row,'small',reasons[q.reason]);
 return row;
};
export function municipalPanel({data,city,scope,card,el,button,sync,current,visit}){
 const m=data?.municipal;
 if(!m||!validScope(scope))return false;
 const box=card('正式政务窗口','提交与审核使用当前正式角色及本城市政厅，不是试点账号。材料受理不等于变更户籍、产权或发放证件。');
 box.dataset.municipalFormal='1';
 if(!m.available){el(box,'p','当前角色缺少可核验的正式 CID 或代际。完成角色登记后再办理。');return true}
 const office=m.offices?.find(q=>q.city===city),firm=data.firms?.[city*12];
 const open=office?.available===true||(!office&&firm?.city===city&&firm.sector===0&&firm.open&&!firm.sealed&&!firm.publicOffice);
 if(!open){el(box,'p','当前城市窗口未开放。');return true}
 button(box,'前往本城市政厅',()=>{if(current())visit(city,0)});
 el(box,'p','申请人请进入一楼服务台；经办人员请到各自工作位。实际位置和在岗状态由服务器核验。');
 if(office){
  el(box,'small','现有相关 NPC 岗位槽位 '+office.existingNpcSlots+'；实际到岗未核验，不自动替人办理。已签到玩家职员 '+office.signedInHumanClerks+'，现场工作位待操作核验。');
 }
 const submit=(label,args,disabled=false)=>button(box,label,()=>{
  if(!current())return;
  return sync({type:'works',scope,city,...args});
 },disabled||data.paused===true);
 const own=(m.ownCases??[]).filter(q=>q.city===city);
 for(const [kind,title] of Object.entries(names))submit('提交'+title,{op:'municipal-submit',kind},own.some(q=>q.kind===kind&&q.status==='submitted'));
 el(box,'h3','我的办件');
 if(!own.length)el(box,'small','暂无本城正式回执。');
 for(const q of own){
  const row=rowFor(q,el,box);
  if(q.status==='submitted')button(row,'撤回申请',()=>{if(current())return sync({type:'works',op:'municipal-withdraw',city,scope,caseId:q.id,revision:q.revision})},data.paused===true);
 }
 if(m.mayReview===city){
  el(box,'h3','本城市政待办（仅实际签到职员）');
  const queue=(m.queue??[]).filter(q=>q.city===city&&q.status==='submitted');
  if(!queue.length)el(box,'small','暂无待办材料。');
  for(const q of queue){
   const row=rowFor(q,el,box);
   button(row,'核验当前材料并生成回执',()=>{if(current())return sync({type:'works',op:'municipal-review',city,scope,caseId:q.id,revision:q.revision})},data.paused===true);
  }
 }
 return true;
}
