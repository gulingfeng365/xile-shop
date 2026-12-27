import {quoteHome} from '../housing-market.js';
import {head,chip,numbers,cards,table,fmt,pct,el,sum,linkCity} from './national-views.js';
const locality=k=>k==='urban'?'城镇':'农村';
const level=t=>({basic:'经济型',standard:'标准型',premium:'高端型'}[t]);
const average=(rows,k)=>sum(rows,r=>r[k]*r.households)/sum(rows,r=>r.households);
const sign=v=>(v>0?'+':'')+fmt(v)+'%';
const tag=row=>row.affluent?'<b class="gold">高收入片区</b>':'一般片区';
function areas(ctx){
 const {state,data,city}=ctx;
 const cities=city===null?state.housing.cities:[state.housing.cities[city]];
 return cities.flatMap(m=>{
   const c=data.cities[m.city];
   return m.rows.filter(r=>r.households).map(r=>{
     const d=c.districts.find(x=>x.district===r.district);
     return {...r,city:m.city,name:d.name,label:c.name+' · '+d.name+' · '+locality(r.locality)};
   });
 });
}
function defaultArea(ctx,rows){
 const id=rows.findIndex(r=>r.label===ctx.propertyArea);
 return id>=0?id:Math.max(0,rows.findIndex(r=>r.affluent));
}
export function property(ctx){
 const rows=areas(ctx);
 const rich=rows.filter(r=>r.affluent),plain=rows.filter(r=>!r.affluent);
 const count=k=>sum(rows,r=>r[k]);
 const summary=[['高收入片区',rich],['一般片区',plain]].map(([name,a])=>
   [name,a.length,...(a.length?[average(a,'meanIncome'),average(a,'rent'),average(a,'price'),sum(a,r=>r.listings),sum(a,r=>r.vacant)]:['—','—','—',0,0])]);
 const loc=defaultArea(ctx,rows);
 return cards([['租住需求',count('rentalDemand'),'含减免租金的住房目标'],['模拟租出',count('leased'),'其中新租 '+fmt(count('newLeases'))+' 套'],
   ['待租房源',count('vacant'),'租赁供给 '+fmt(count('listings'))+' 套'],['未满足租住',count('unmet'),'预算不足 '+fmt(count('unaffordable'))+' 户']])+
 '<article>'+head('分区房价与租金',chip('第 '+ctx.state.housing.month+' 月 · 联邦币'))+
 '<div class="quote-controls"><label>所在片区<select id="zone">'+rows.map((r,i)=>'<option value="'+i+'"'+(i===loc?' selected':'')+'>'+r.label+(r.affluent?'　★':'')+'</option>').join('')+'</select></label>'+
 '<label>户型<select id="rooms">'+[1,2,3,4].map((b,i)=>'<option value="'+b+'"'+(b===2?' selected':'')+'>'+b+' 床 · '+[30,60,72,83.8][i]+' m²</option>').join('')+'</select></label>'+
 '<label>品质<select id="grade">'+['basic','standard','premium'].map(t=>'<option value="'+t+'"'+(t==='standard'?' selected':'')+'>'+level(t)+'</option>').join('')+'</select></label>'+
 '<label>楼层<input type="number" min="1" max="25" value="3" id="storey"></label><label>总层数<input type="number" min="1" max="25" value="5" id="height"></label>'+
 '<label>家庭月收入<input id="earnings" type="number" min="0" max="100000000" value="'+Math.round(rows[loc].meanIncome)+'"></label></div>'+
 '<div id="quotation" aria-live="polite"></div>'+
 '<p class="note">按收入、地价、当地租金、供需、面积、品质和楼层估价。月租预算取家庭月收入的 30%。月末根据有效需求与空置量调整下月租金。报价仅供开发测算。</p></article>'+
 '<div class="grid equal"><article>'+head('租房市场',chip(ctx.label))+
 numbers([['新租',count('newLeases')],['续租',count('renewals')],['空置率',pct(count('vacant'),count('listings'))],['月租合计',count('monthlyRent')]])+
 '<p class="note">每月重新估算租出和空置，续租优先记入存量。租金按 30 天计入家庭支出，后续购餐使用剩余预算。</p></article>'+
 '<article>'+head('自有住房供需')+
 numbers([['自有目标',count('saleDemand')],['自有供给',count('saleSupply')],['剩余缺口',count('saleDemand')-count('saleSupply')]])+
 '<p class="note">供给和需求分开计算，售房采用模型报价。这里没有生成购房交易、房贷、产权或真实的出租合同。</p></article></div>'+
 '<article>'+head('不同收入片区对比',chip('标准两床 · 60 m²'))+
 table(['片区','数量','户均月收入','参考月租','参考售价','租住供给','空置'],summary)+
 '<p class="note">租金和售价按户数加权。高收入家庭占比达到 17% 且地价指标至少 645，或高收入家庭占比达到 19.5% 的片区计入高收入组。各片区保留经济型房源。</p></article>'+
 '<article>'+head('各区行情','<button id="exportProperty">导出片区行情</button>')+
 '<p class="note">标准两床住宅，面积 60 m²，按参考售价从高到低排列。导出包含当前范围内各片区的全部户型和品质。</p>'+
 table(['城市','片区','城乡','收入类型','高收入户占比','参考售价','月租','月租变化','租出','空置','未满足'],
 rows.slice().sort((a,b)=>b.price-a.price).map(r=>[linkCity(ctx.data.cities[r.city]),r.name,locality(r.locality),tag(r),
 pct(r.highIncomeShare,1),r.price,r.rent,sign(r.rentChangePct),r.leased,r.vacant,r.unmet]))+'</article>';
}
export function propertyRows(ctx){
 const result=[['模拟日','模拟月','城市','区','城乡','片区类型','户数','高收入户占比','户均月收入','床位','参考面积（平方米）',
   '品质','参考售价','参考月租','租住供给','模拟租出','新租','续租','空置','月租合计']];
 for(const r of areas(ctx))for(const b of r.bySize)for(const quality of ['basic','standard','premium']){
   const t=b.tiers[quality];
   result.push([ctx.state.day,ctx.state.housing.month,ctx.data.cities[r.city].name,r.name,locality(r.locality),
     r.affluent?'高收入片区':'一般片区',r.households,pct(r.highIncomeShare,1),Math.round(r.meanIncome),
     b.beds,b.areaM2,level(quality),t.price,t.rent,t.listings,t.leased,t.newLeases,t.renewals,t.vacant,t.monthlyRent]);
 }
 return result;
}
export function mountProperty(ctx){
 const rows=areas(ctx);
 const fields=['storey','height','grade','rooms','earnings'];
 if(ctx.estimate?.area===rows[+el('zone').value].label){
   for(const key of fields)el(key).value=ctx.estimate[key];
 }
 function refresh(e){
   const row=rows[+el('zone').value];
   ctx.propertyArea=row.label;
   if(e?.target===el('zone'))el('earnings').value=Math.round(row.meanIncome);
   const floor=+el('storey').value,levels=+el('height').value,beds=+el('rooms').value;
   const monthlyIncome=+el('earnings').value,quality=el('grade').value;
   if(![floor,levels,monthlyIncome].every(Number.isSafeInteger)||floor<1||floor>levels||levels>25||
     !el('earnings').value||monthlyIncome<0||monthlyIncome>100000000){
     el('quotation').textContent='请填写有效月收入和楼层，所在楼层应在 1 层至本楼总层数之间。';return;
   }
   const q=quoteHome(row,{beds,floor,levels,quality,monthlyIncome});
   ctx.estimate={area:row.label,...Object.fromEntries(fields.map(key=>[key,el(key).value]))};
   const pool=row.bySize[beds-1];
   el('quotation').innerHTML='<div class="head"><h3>'+row.label+'　'+tag(row)+'</h3><span class="'+(q.affordable?'positive':'negative')+'">'+
     (q.affordable?'租金在预算内':'每月超出预算 '+fmt(q.rent-q.rentBudget))+'</span></div>'+
     numbers([['参考售价',q.price],['每平方米',q.pricePerM2],['参考月租',q.rent],['月租预算',q.rentBudget]])+
     table(['同户型基准','参考售价','月租','可供出租','模拟租出','空置'],['basic','standard','premium'].map(t=>{
       const v=pool.tiers[t];return [level(t),v.price,v.rent,v.listings,v.leased,v.vacant];
     }));
 }
 for(const key of ['zone',...fields])el(key).oninput=refresh;
 refresh();
}
