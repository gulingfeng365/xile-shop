// The authenticated host resolves the selected family member, expiry and
// order nonce. The UI sends one operation only, never street coordinates.
const phases={
 available:['等候车主确认','仅限本次使用，车辆仍登记在原车主名下。'],
 waiting:['等候授权','获准后，请步行到车辆停放处。'],
 offered:['已获一次用车授权','到达原车位后，在车门一侧提车。'],
 reserved:['已核验车门','请在车旁上车。提车许可过期后可取消。'],
 pending:['已预留','出发前可以取消提车，车辆留在原处。'],
 driving:['行驶中','请使用地图驾驶，进入合法车位并停稳。'],
 parked:['已停好','车辆将保留在当前车位。请沿步行路线前往入口。'],
 entrance:['已到入口','请按场所提示进入。'],
 returning:['步行返回','请沿原路回到下车处。'],
 door:['已回到下车处','返程需重新核验车辆位置和用车授权。'],
 expired:['授权已过期','车辆已保留原位置，请由车主确认续期。'],
 unavailable:['暂不可用','请核对家庭授权和车辆状态。']
};
const actions={turnBack:'步行返回下车处',renew:'同意续期',grant:'同意本次用车',revoke:'撤回授权',preparePickup:'在车门提车',cancel:'取消提车',depart:'上车出发',park:'确认停放'};
export function renderFamilyDrive(root,summary,submit,{memberLabel,expiryLabel,purposeLabel}={}){
 const doc=root.ownerDocument;
 const panel=doc.createElement('section');
 panel.lang='zh-CN';
 panel.style.cssText='box-sizing:border-box;padding:18px;max-width:384px;background:#f4f8f5;color:#123a31;overflow-wrap:anywhere;border:1px solid #c9dbd2;border-radius:16px;font:16px/1.55 system-ui';
 const add=(node,text,style='')=>{
  const el=doc.createElement(node);
  el.textContent=text;
  el.style.cssText=style;
  panel.append(el);
  return el;
 };
 const [title,copy]=phases[summary.phase]??phases.unavailable;
 add('span','家庭用车','color:#376356;font-size:14px');
 add('h2',title,'font-size:22px;margin:6px 0');
 if(['available','expired'].includes(summary.phase)&&memberLabel&&expiryLabel)
  add('strong',[memberLabel,purposeLabel,expiryLabel].filter(Boolean).join(' · '));
 add('p',copy,'margin:8px 0 16px');
 if(summary.phase==='offered'&&summary.footing!==undefined){
  add('p',summary.footing?'确认提车时将原地核对步行位置。':'请在实际车门一侧完成正式步行核验，再重新打开用车。');
 }
 const status=add('div','','color:#8a301b');
 status.setAttribute('role','status');
 const buttons=[];
 for(const op of summary.actions){
  if(!Object.hasOwn(actions,op)||['grant','renew'].includes(op)&&(!memberLabel||!expiryLabel))continue;
  const button=add('button',actions[op],'box-sizing:border-box;width:100%;min-height:44px;border-radius:9px;border:1px solid #17614e;font:inherit;margin-top:6px;cursor:pointer;'+
   (['cancel','revoke'].includes(op)?'background:white;color:#154937':'background:#115644;color:white'));
  buttons.push(button);
  button.type='button';
  button.onclick=async()=>{
   if(button.disabled)return;
   for(const b of buttons)b.disabled=true;
   status.textContent='正在核验…';
   try{
    const next=await submit(op);
    if(panel.parentNode===root)renderFamilyDrive(root,next,submit,{memberLabel,expiryLabel,purposeLabel});
   }catch{
    status.textContent='操作未确认，请在当前位置核对车辆状态。';
    for(const b of buttons)b.disabled=false;
   }
  };
 }
 root.replaceChildren(panel);
}
