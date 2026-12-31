// Formal city hall, using the existing owner-authenticated society action API.
// No own network transport, private store, fabricated attendance or local receipts.
const names={'residence-register':'居住登记材料','residence-correction':'居住更正材料','identity-copy':'证件复印材料'};
const labels={submitted:'待实际人员审核','accepted-for-review':'材料已受理','returned-incomplete':'退回补件',withdrawn:'已撤回'};
const reasons={'verified-character':'已核实本代角色证件','registered-owner':'已核实本城产权记录','active-lease':'已核实本城有效租约','identity-unavailable':'缺少正式角色证件','residence-unavailable':'缺少本城产权或有效租约'};
const validScope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
// Time comes only from the processed formal world snapshot already supplying
// each public case; never fabricate a fixed review length, promise, shift, or
// workstation attendance. The browser wall clock is deliberately unused.
const ms=n=>Number.isSafeInteger(n)&&n>=0;
function gameDuration(value){
 if(value===0)return '0 游戏分钟';
 if(value<60000)return '不足 1 游戏分钟';
 const minutes=Math.floor(value/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24,rest=minutes%60;
 return [days?days+' 天':'',hours?hours+' 小时':'',rest||(!days&&!hours)?rest+' 分钟':''].filter(Boolean).join(' ')+'（游戏时间，按完整分钟显示）';
}
const formalRead=(data,scope)=>validScope(scope)&&data?.visualReturnScope===scope&&data.readOnly===true&&data.preview===false&&
 data.formal!==false&&!data.synthetic&&!data.simulationOnly&&ms(data.now)&&ms(data.worldVersion)&&data.worldVersion>0;
export function municipalCaseTimeline(q,data,scope){
 if(!formalRead(data,scope)||!ms(q?.submittedAt)||q.submittedAt>data.now||!ms(q.id)||q.id===0||!ms(q.revision))return null;
 if(q.status==='submitted'){
  if(q.resolvedAt!==null&&q.resolvedAt!==undefined)return null;
  return '截至本次正式记录，已等待 '+gameDuration(data.now-q.submittedAt)+'；不是预计办结时间。';
 }
 if(!['accepted-for-review','returned-incomplete','withdrawn'].includes(q.status)||!ms(q.resolvedAt)||
    q.resolvedAt<q.submittedAt||q.resolvedAt>data.now)return null;
 return '本件递交至形成结果的实际记录间隔：'+gameDuration(q.resolvedAt-q.submittedAt)+'；不等于经办员工时。';
}
function orderVisible(queue,city,data,scope){
 return formalRead(data,scope)&&queue.length>0&&queue.length<=32&&queue.every((q,i)=>q.city===city&&q.status==='submitted'&&ms(q.id)&&q.id>0&&(!i||q.id>queue[i-1].id));
}
const rowFor=(q,el,target,data,scope)=>{
 const row=el(target,'div');row.className='municipal-case-row';
 el(row,'p','#'+q.id+' · '+names[q.kind]+' · '+(labels[q.status]??'状态尚未核实'));
 if(q.reason&&reasons[q.reason])el(row,'small',reasons[q.reason]);
 el(row,'small',municipalCaseTimeline(q,data,scope)??'正式办理历时暂不可核实。');
 return row;
};
const identityLabels={'unverified':'正式身份尚未核证','legacy-source-registered':'旧源正式身份已登记','materialized':'正式成员已经登记','range-admitted':'正式身份已准入'};
const employmentLabels={'unknown':'正式任用未知','ordinal-unassociated':'尚未关联正式成员，不发任用','identity-member-unverified':'正式成员未核证','no-verified-appointment':'尚无正式任用回执','not-appointed':'正式成员未任用','appointed':'已正式任用','assignment-not-this-verified-slot':'本岗位任用未核证'};
const attendanceLabels={'unknown':'实际到岗未知','no-attendance-receipt':'暂无正式签到回执，实际到岗未知','recorded-on-duty-location-unknown':'已有签到回执，当前实际位置未知','recorded-off-duty':'已有正式离岗回执','confirmed-at-workstation':'已核证当前实际到岗'};
function renderDutyCoverage(box,data,city,coverage,refresh,current,el,button){
 el(box,'h3','真实市政岗位与正式人口');
 const report=coverage?.report,valid=coverage?.state==='ready'&&report?.city===city&&report.processedMs===data.now&&Number.isSafeInteger(data.worldVersion)&&report.worldVersion===data.worldVersion;
 if(valid){
  const n=report.national??{};
  el(box,'p','正式持久成员 '+(Number.isSafeInteger(n.persistedMaterialized)?n.persistedMaterialized.toLocaleString():'未知')+'（其中生成成员 '+(Number.isSafeInteger(n.persistedGenerated)?n.persistedGenerated.toLocaleString():'未知')+'）。身份登记不等于任用或实际到岗；全国真实任用／到岗人数未核证。');
  if(n.rangeAdmitted==null)el(box,'small','独立批次身份准入详见正式人口目录；本处不把模型人口当已任用者。');
  else el(box,'small','首批正式生成身份已准入 '+n.rangeAdmitted.toLocaleString()+'；身份准入不等于正式任用或实际到岗。');
  for(const slot of report.slots??[]){const row=el(box,'p',slot.title+' · '+(identityLabels[slot.identity]??'身份未知')+' · '+(employmentLabels[slot.employment]??'任用未知')+' · '+(attendanceLabels[slot.attendance]??'实际到岗未知'));row.dataset.municipalDutySlot=slot.roleKey;}
  el(box,'small','本窗口当前现场核证人数 '+report.verifiedAtWorkstation+'；实际在岗总人数'+(report.actualNpcOnDuty==null?'未知':report.actualNpcOnDuty)+'。0 个核证不等于实际无人。');
 }else if(coverage?.state==='loading')el(box,'small','正在核对真实正式岗位与人口…');
 else if(coverage?.state==='error')el(box,'small','正式岗位读取暂不可用；实际身份、任用与到岗不按零处理。');
 else if(report)el(box,'small','已读取的世界版本发生变化，当前实际在岗未知。请重新核验。');
 else el(box,'small','尚未核验当前正式岗位；任用、到岗不能从 NPC 槽位或活动提示推断。');
 if(typeof refresh==='function')button(box,'核对真实岗位与人口',()=>{if(current())return refresh()},coverage?.state==='loading');
}
export function municipalPanel({data,city,scope,card,el,button,sync,current,visit,dutyCoverage,refreshDutyCoverage}){
 const m=data?.municipal;
 if(!m||!validScope(scope))return false;
 const box=card('正式政务窗口','提交与审核使用当前正式角色及本城市政厅，不是试点账号。材料受理不等于变更户籍、产权或发放证件。');
 box.dataset.municipalFormal='1';
 if(typeof refreshDutyCoverage==='function'||dutyCoverage)renderDutyCoverage(box,data,city,dutyCoverage,refreshDutyCoverage,current,el,button);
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
  const row=rowFor(q,el,box,data,scope);
  if(q.status==='submitted')button(row,'撤回申请',()=>{if(current())return sync({type:'works',op:'municipal-withdraw',city,scope,caseId:q.id,revision:q.revision})},data.paused===true);
 }
 if(m.mayReview===city){
  el(box,'h3','本城市政待办（仅实际签到职员）');
  const queue=(m.queue??[]).filter(q=>q.city===city&&q.status==='submitted');
  if(!queue.length)el(box,'small','暂无待办材料。');
  const visibleOrder=orderVisible(queue,city,data,scope);
  for(const [i,q]of queue.entries()){
   const row=rowFor(q,el,box,data,scope);
   if(visibleOrder)el(row,'small','当前可见待办顺序 '+(i+1)+' / '+queue.length+'；不是预约或保证的审核顺序。');
   button(row,'核验当前材料并生成回执',()=>{if(current())return sync({type:'works',op:'municipal-review',city,scope,caseId:q.id,revision:q.revision})},data.paused===true);
  }
 }
 return true;
}
