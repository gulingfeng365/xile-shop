// Read-only view over the existing authenticated police feed. No caller
// identity, street positions, proof keys or unrelated properties can cross
// this boundary. An old owner without either projection remains usable.
export function normalizePoliceReturns(data,field) {
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  const event=(r,stage)=>r&&r.stage===stage&&natural(r.number)&&r.number>0&&
    natural(r.city)&&r.city<63&&natural(r.resolvedAt);
  const pending=data?.returnAssignment,receipt=data?.returnReceipt,visible={};
  if (!field && event(pending,'returning')) {
    const {number,city,resolvedAt}=pending;
    visible.returnAssignment={number,city,resolvedAt,stage:'returning'};
  }
  if (!event(receipt,'returned') || receipt.floor!==1 || receipt.payable!==false ||
      !natural(receipt.role) || receipt.role>=5 || !natural(receipt.streetSamples) ||
      receipt.streetSamples<2 || typeof receipt.observedMetres!=='number' ||
      !Number.isSafeInteger(receipt.observedMetres*10) || receipt.observedMetres<0.7) return visible;
  const {number,city,role,at,dispatchAt,departedAt,arrivedAt,resolvedAt,enteredAt,returnedAt,
    streetSamples,observedMetres}=receipt;
  const times=[at,dispatchAt,departedAt,arrivedAt,resolvedAt,enteredAt,returnedAt];
  if (times.some((t,i)=>!natural(t)||i>0&&t<times[i-1]) || enteredAt<=resolvedAt) return visible;
  // An earlier receipt may coexist with a new dispatch or return. Never
  // conflate an active assignment with a confirmation for the same event.
  const active=field??visible.returnAssignment;
  if (active && (active.number===number || returnedAt>(field?field.dispatchAt:active.resolvedAt))) return visible;
  visible.returnReceipt={number,city,role,at,dispatchAt,departedAt,arrivedAt,resolvedAt,enteredAt,
    returnedAt,streetSamples,observedMetres,floor:1,stage:'returned',payable:false};
  return visible;
}

export function renderPoliceReturns(panel,data,{node,cityNames,industries}) {
  panel.replaceChildren();
  const due=data?.returnAssignment,r=data?.returnReceipt;
  panel.hidden=!due&&!r;
  if (panel.hidden) return;
  const station=city=>(cityNames[city]??'城市编号 '+city)+industries[1].place;
  if (due) {
    const group=node('section','',{id:'world63PoliceReturnAssignment'});
    group.append(node('h3','待归队 #'+due.number),
      node('p','现场处置已完成。请在“找地点”中选择步行，返回'+station(due.city)+'。'),
      node('p','在正门停稳，进入一楼稍候，再刷新接警记录。'));
    panel.append(group);
  }
  if (!r) return;
  const elapsed=stamp=>{
    const seconds=Math.floor((stamp-r.dispatchAt)/1000);
    return Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒';
  };
  const group=node('section','',{id:'world63PoliceReturnReceipt'});
  const role=industries[1].jobs[r.role].title;
  group.append(node('h3','最近归队凭证 #'+r.number),
    node('p',station(r.city)+'一楼 · '+role+'已归队'),
    node('p','返程步行至少 '+r.observedMetres.toFixed(1)+' 米 · 核实 '+r.streetSamples+' 段'),
    node('p','本凭证不计薪，班次工资按原规则结算。'));
  // Native details are keyboard and touch accessible. Opening the
  // timeline performs no navigation, request or change to the receipt.
  const timeline=node('details','',{id:'world63PoliceReturnTimeline'});
  timeline.append(node('summary','派警至归队 · 游戏用时 '+elapsed(r.returnedAt)));
  const list=node('ol','',{'aria-label':'自派警起的游戏用时'});
  for (const [name,time] of [['派警',r.dispatchAt],['出发',r.departedAt],['到场',r.arrivedAt],
    ['处置完成',r.resolvedAt],['进入一楼',r.enteredAt],['归队核实',r.returnedAt]])
    list.append(node('li',name+' · '+elapsed(time)));
  timeline.append(list);
  group.append(timeline);
  panel.append(group);
}
