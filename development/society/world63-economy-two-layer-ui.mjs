// Mount only in the authenticated existing owner economy view. No network,
// remote chart source or HTML interpolation. No transaction controls.
const number=n=>Number.isFinite(n)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(n):'未核验';
const value=(n,suffix='')=>number(n)+(Number.isFinite(n)?suffix:'');
const labels={'business-closed-shift':'已闭合经营班次','business-open-book':'未闭合经营账簿','farm-buyback':'农场真实收购','farm-seed-purchase':'正式农场种苗采购',
 'npc-wage':'正式NPC工资回执','npc-rent':'正式NPC租金回执','player-housing-rent':'玩家房租回执','manufacturing-production':'制造产出记录','manufacturing-shipment':'制造发货记录'};
function node(doc,tag,text,className){
 const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;
}
function item(doc,list,name,v){
 const row=node(doc,'div');row.append(node(doc,'dt',name),node(doc,'dd',v));list.append(row);
}
export function mountTwoLayerEconomy(container,view,territories){
 if(!container?.ownerDocument||view?.schema!=='xl5-two-layer-economy-v1'||view.readOnly!==true||view.visibility!=='owner'||
 !Array.isArray(territories)||territories.length!==372)return null;
 const doc=container.ownerDocument,panel=node(doc,'section',undefined,'xl5-two-layer-economy');
 panel.append(node(doc,'h2','全国经济：模型经营与正式回执'));
 panel.append(node(doc,'p','两套账严格分开。模型金额代表匿名模型活动，不是正式玩家或NPC的银行余额。'));
 const select=node(doc,'select');select.setAttribute('aria-label','地区');
 for(const t of territories){const o=node(doc,'option',(t.tier==='federal'?'联邦 · ':t.tier==='state'?'州 · ':t.tier==='city'?'市 · ':'区 · ')+t.name);o.value=t.id;select.append(o)}
 select.value=view.area;panel.append(select);const body=node(doc,'div');panel.append(body);
 const render=()=>{
  const area=select.value;body.replaceChildren();
  const model=view.model.regions?.find(r=>r.id===area),actual=view.formal.regions?.find(r=>r.id===area);
  const modelBox=node(doc,'section'),realBox=node(doc,'section');
  modelBox.append(node(doc,'h3','模型统计 · 已闭合日'));
  if(!model)modelBox.append(node(doc,'p','未有该地区通过封存核验的模型统计。'));
  else{
   modelBox.append(node(doc,'p','第 '+number(view.model.day)+' 个封存模型日；模型旧币计量，不代表正式工资发放。'));
   const d=node(doc,'dl');
   for(const [title,v,suffix] of [['人口',model.population,' 人'],['家庭',model.households,' 户'],['在职',model.employedNow,' 人'],['出勤',model.worked,' 人'],['模型工资总额',model.earned,' 旧币'],['扣缴后工资',model.netWages,' 旧币'],['家庭净消费',model.spent,' 旧币'],['餐食和采购',model.portions,' 份'],['模型实际租金支付',null,'']])item(doc,d,title,value(v,suffix));
   if(area==='YD'){
    const close=view.model.nationalClose;
    if(close){item(doc,d,'单位期末模型余额',value(close.businessCash,' 旧币'));item(doc,d,'家庭期末模型余额',value(close.cash,' 旧币'));item(doc,d,'模型生产税及返还',value(close.productionTax,' 旧币'))}
    const month=view.model.lastCompletedIncomeMonth;
    if(month){item(doc,d,'最近闭合30日模型家庭收入',value(month.periodIncome,' 旧币'));item(doc,d,'模型基尼系数',value(month.gini));item(doc,d,'月度覆盖人口',value(month.people,' 人'))}
   }
   modelBox.append(d);
  }
  realBox.append(node(doc,'h3','正式真实回执 · 已核验样本'));
  realBox.append(node(doc,'p',view.formal.periodBasis==='recorded-world-ms-30-day-window'?'按原账簿时间字段分组，尚未核独立累计经过时钟。':'时间窗来源未核，不推断实际经过时长。'));
  if(!actual||!actual.observations.length)realBox.append(node(doc,'p','无可核验地区样本；未知不表示零。'));
  else{
   const summary=new Map();
   for(const r of actual.observations){const k=r.window+'/'+r.metric,s=summary.get(k)??{window:r.window,metric:r.metric,entries:0,amountCents:0,revenueCents:0,output:0,hasAmount:false,hasRevenue:false,hasOutput:false};s.entries+=r.entries;
    for(const [f,h] of [['amountCents','hasAmount'],['revenueCents','hasRevenue'],['output','hasOutput']])if(Number.isFinite(r[f])){s[f]+=r[f];s[h]=true}
    summary.set(k,s);
   }
   const d=node(doc,'dl');
   for(const r of summary.values()){let v=value(r.entries,' 条');if(r.hasAmount)v+='；金额 '+value(r.amountCents/100,' 联邦币');if(r.hasRevenue)v+='；营收 '+value(r.revenueCents/100,' 联邦币');if(r.hasOutput)v+='；产量 '+value(r.output,' 单位');
    item(doc,d,(r.window==='closed'?'上一原账簿时间窗口 · ':r.window==='current'?'当前原账簿时间窗口 · ':'时间未知 · ')+(labels[r.metric]??'其他正式记录'),v)}
   realBox.append(d);
  }
  realBox.append(node(doc,'p','正式全国GDP、完整月结及区级未观测值仍不推定。'));
  body.append(modelBox,realBox);
  if(area===view.area&&view.rentReference){const r=view.rentReference;body.append(node(doc,'p','XL5 付租居民情景参考：'+value(r.paid,' 人')+'；非实际租住登记或付租人数。'))}
  if(area===view.area&&view.forecast?.rows?.length)body.append(node(doc,'p','另有 XL5 宏观模型预测序列（'+value(view.forecast.rows.length,' 期')+'），不加入上述模型日账或正式回执。'));
 };
 select.addEventListener('change',render);render();container.append(panel);return panel;
}
