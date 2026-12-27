import {industries} from '../../../../site/city2d-jobs.js';
import {exerciseSectors,observationDays} from '../market-exercise.js';
import {head,chip,table,numbers,fmt,sum,el,linkCity} from './national-views.js';

const metrics=[['sold','餐食销量'],['stock','打烊库存'],['stockout','有预算但缺货'],['profit','全链净现金收益']];
const signed=n=>(n>0?'+':'')+fmt(n);
const company=i=>industries[i].place+' · '+industries[i].product;
function exerciseResult(ctx){
 const study=ctx.state.study;
 if(!study)return '';
 const {limit:{city,sector,availablePct},from,until,history}=study;
 if(ctx.city!==null&&ctx.city!==city)return '';
 const delta=k=>sum(history,d=>d.actual[k]-d.baseline[k]);
 const last=history.at(-1);
 const foot=study.baseline?'继续推进可跟踪至第 '+(until+observationDays)+' 天。':'已跟踪复产后 '+observationDays+' 天。';
 return '<div id="productionReport">'+
   '<div class="head"><h3>'+ctx.data.cities[city].name+' · '+industries[sector].place+'可用产能 '+availablePct+'%</h3>'+
   chip('第 '+from+' 至 '+until+' 天限产')+'</div>'+
   '<p class="note">以下差额均为试验减去对照，从第 '+from+' 天累计到第 '+last.day+' 天。'+foot+'</p>'+
   numbers([['累计销量差额',signed(delta('sold'))],['累计家庭购餐款差额',signed(delta('foodSpending'))],
     ['行业收益差额',signed(delta('siteProfit'))],['全链收益差额',signed(delta('profit'))]])+
   '<div class="head"><label>比较 <select id="compareMetric">'+metrics.map(([key,n])=>'<option value="'+key+'">'+n+'</option>').join('')+'</select></label>'+
   '<div class="row"><small class="actualKey">● 试验</small><small class="normalKey">● 对照</small><small>浅黄底为限产期</small></div></div>'+
   '<div id="outputChart"></div>'+
   '<details><summary>每日订单、销量与收益对照</summary>'+
   table(['日期','阶段','行业产出','行业欠交','餐食销量','对照销量','打烊库存','对照库存','有预算但缺货','对照缺货','全链收益','对照收益'],
     history.map(({day,limited,actual:a,baseline:b})=>[day,limited?'限产':'复产',a.siteOutput,a.siteUnfilled,
       a.sold,b.sold,a.stock,b.stock,a.stockout,b.stockout,a.profit,b.profit]))+'</details></div>';
}

export function exercisePanel(ctx){
 const {city,state,data}=ctx;
 const target=city??state.study?.limit.city??0;
 const choose=city===null?'<label>试验城市<select id="testCity">'+data.cities.map(c=>'<option value="'+c.city+'"'+
   (c.city===target?' selected':'')+'>'+c.name+'</option>').join('')+'</select></label>':'';
 return '<article id="supplyExercise">'+head('单城限产与复产',chip(city===null?'每次选择一个城市':ctx.label))+
   '<form class="quote-controls" id="productionTest">'+choose+
   '<label>行业<select id="limitSector">'+exerciseSectors.map(i=>'<option value="'+i+'">'+company(i)+'</option>').join('')+'</select></label>'+
   '<label>可用产能（%）<input id="availablePct" type="number" value="0" min="0" max="100" step="1" required></label>'+
   '<label>持续天数<input type="number" id="limitDays" min="1" max="30" value="3" step="1" required></label>'+
   '<button class="primary" type="submit" id="runProduction">按设定推进</button></form>'+
   '<p id="limitHint" class="note">可用产能按全国设置折算，0% 表示停产。现货仍可出售，费用继续发生，面包房当天补货次日开卖。结束后自动恢复产能。</p>'+
   '<p class="note">对照组从本次调整前一天的同一份家庭预算、租金和企业库存开始，保持正常生产。新试验会替换当前对照图，保留已经发生的变化。</p>'+
   exerciseResult(ctx)+'</article>';
}
function chart(history,key){
 const values=history.flatMap(row=>[row.actual[key],row.baseline[key]]);
 const high=Math.max(...values,0),low=Math.min(...values,0),range=high-low||1;
 const y=n=>12+130*(high-n)/range;
 const w=600/history.length;
 const bar=(i,n,shift,color)=>'<rect x="'+(i*w+shift*w)+'" y="'+Math.min(y(n),y(0))+'" width="'+w*.33+
  '" height="'+Math.abs(y(n)-y(0))+'" fill="'+color+'"><title>第 '+history[i].day+' 天 · '+fmt(n)+'</title></rect>';
 const a=history.at(-1),description='第 '+a.day+' 天，试验 '+fmt(a.actual[key])+'，对照 '+fmt(a.baseline[key])+
  '，当天差额 '+signed(a.actual[key]-a.baseline[key])+'。';
 return '<svg viewBox="0 0 600 150" width="100%" role="img" aria-label="'+description+'">'+
  '<rect x="0" y="0" width="'+history.filter(h=>h.limited).length*w+'" height="150" fill="#fcf1d7"/>'+
  history.map((r,i)=>bar(i,r.actual[key],.13,'#176357')+bar(i,r.baseline[key],.54,'#9b643b')).join('')+
  '<path d="M0 '+y(0)+' H600" stroke="#57746b" stroke-width="1"/></svg>'+
  '<div class="head"><small>第 '+history[0].day+' 天</small><small>第 '+a.day+' 天</small></div>'+
  '<p role="status">'+description+'</p>';
}
export function mountProduction(ctx,run,maxDays){
 const form=el('productionTest'),metric=el('compareMetric');
 if(!form)return;
 if(metric){
   metric.value=ctx.compareKey??'sold';
   metric.onchange=()=>{
     ctx.compareKey=metric.value;
     el('outputChart').innerHTML=chart(ctx.state.study.history,metric.value);
   };
   metric.onchange();
 }
 const sector=el('limitSector'),days=el('limitDays'),pct=el('availablePct');
 const remaining=maxDays-ctx.state.day;
 if(ctx.lastExercise){
   sector.value=ctx.lastExercise.sector;
   days.value=ctx.lastExercise.days;
   pct.value=ctx.lastExercise.availablePct;
 }
 days.max=Math.min(30,remaining);
 if(remaining>0)days.value=Math.min(days.value,remaining);
 else {el('runProduction').disabled=true;el('limitHint').textContent='已到本轮最后一天。'}
 form.onsubmit=event=>{
   event.preventDefault();
   if(!form.reportValidity())return;
   const exercise={city:ctx.city??Number(el('testCity').value),sector:Number(sector.value),availablePct:pct.valueAsNumber};
   ctx.lastExercise={...exercise,days:days.valueAsNumber};
   run(exercise,days.valueAsNumber);
 };
}

export function orderDetails(ctx,markets){
 const orders=markets[0].firms.map((f,i)=>{
   const get=k=>sum(markets,m=>m.firms[i][k]);
   return [f.product,get('orders'),get('sold'),get('unfilledOrders'),get('requestedOutput'),get('produced'),
     get('capacityLoss'),get('inputLoss'),get('cashLoss'),get('marginLoss'),get('cash')];
 });
 const districts=markets.flatMap(m=>{
   const c=ctx.data.cities[m.city];
   return c.districts.map(d=>{
     const groups=m.groups.filter(g=>g.district===d.district),get=k=>sum(groups,g=>g[k]);
     return [linkCity(c),d.name,get('people'),get('income'),get('rentDue'),get('rentPaid'),get('rentArrears'),
       get('demand'),get('sold'),get('unaffordable'),get('stockout'),get('cash')];
   });
 });
 return '<article id="supplyOrders">'+head('订单与补货缺口',chip('单位为各环节商品数量'))+
   table(['商品','收到订单','交付','未交付','计划产量','实际产量','产能不足','缺原料','周转金不足','售价过低','期末现金'],orders.reverse())+
   '<p class="note">餐食订单按有预算的需求计算，上游订单来自下游采购。补货计划扣除剩余库存，再按整批两份取整。每批未产出的商品只归入一个原因，未交付订单不重复计作损失。</p></article>'+
   '<article id="localBudgets">'+head('各区家庭开支与缺口',chip(ctx.label))+
   table(['城市','辖区','人口','收入','应付租金','实付租金','累计欠租','餐食需求','购得','预算不足','有预算但缺货','现金结余'],districts)+
   '<p class="note">实付租金包含补付的旧欠款。收入、餐食和现金仅统计本区的匿名家庭分组。</p></article>';
}
