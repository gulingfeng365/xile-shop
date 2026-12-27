import {exercisePanel,orderDetails} from './national-market-view.js';
import {serviceBuildPanel,networkMetric,networkNames} from './national-service-build.js';
import {cityServiceDetails} from './national-service-view.js';
// The text and map coordinates rendered below come from bundled regional and
// game catalogues. No personal data or imported text enters the markup.
import {reportFor} from '../city2d-national-life.js';
export const el=id=>document.getElementById(id);
const formatter=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
export const fmt=n=>typeof n==='number'?formatter.format(n):n;
export const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
export const sum=(a,fn)=>a.reduce((v,r)=>v+fn(r),0);
export const head=(name,extra='')=>'<div class="head"><h2>'+name+'</h2>'+extra+'</div>';
export const chip=t=>'<span class="chip">'+t+'</span>';
export const numbers=items=>'<div class="numbers">'+items.map(([k,v])=>'<div><small>'+k+'</small><b>'+fmt(v)+'</b></div>').join('')+'</div>';
export const cards=items=>'<div class="cards">'+items.map(([k,v,sub])=>
 '<div class="kpi"><span>'+k+'</span><strong>'+fmt(v)+'</strong><small>'+sub+'</small></div>').join('')+'</div>';
export const table=(columns,rows)=>'<div class="scroll" tabindex="0"><table><thead><tr>'+
 columns.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(row=>'<tr>'+row.map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
export const meter=(name,n,total,bad=false)=>'<div class="meter"><div class="head"><span>'+name+'</span><small>'+
 fmt(n)+' / '+fmt(total)+'　'+pct(n,total)+'</small></div><div class="track'+(bad?' bad':'')+'"><i style="width:'+
 (total?Math.min(100,100*n/total):0)+'%"></i></div></div>';
export const linkCity=c=>'<button class="plain" data-city="'+c.city+'">'+c.name+'</button>';
const sign=n=>'<em class="'+(n<0?'negative':'positive')+'">'+fmt(n)+'</em>';
const tags=['小学','初中','高中'];
const metrics=[
 ['餐食缺口率',(m,s)=>m.unmet/m.demand],
 ['候学比例',(m,s)=>s.waitingSchool/s.schoolDemand],
 ['候诊人口比例',(m,s)=>s.waitingMedical/s.population],
 ['住宅缺口率',(m,s,h,c)=>h.shortage/c.homes.summary.households]
];
const palette=['#dfead4','#b8d8bb','#82bc9d','#459c88','#247567','#115248'];
const select=(id,items,current,title)=>'<select id="'+id+'" aria-label="'+title+'">'+items.map((x,i)=>
 '<option value="'+i+'"'+(i===current?' selected':'')+'>'+x+'</option>').join('')+'</select>';
function heatMap(ctx){
 const {data,state,city,network,metric}=ctx;
 const [label,get]=metrics[metric];
 const rows=data.cities.map(c=>{
   const r=reportFor(state,c.city,network);
   return {...c,value:get(r.economy,r.services,state.housing.cities[c.city].totals,c)};
 });
 const order=rows.slice().sort((a,b)=>b.value-a.value||a.city-b.city);
 const range=order[0].value-order.at(-1).value;
 const paths=rows.map(c=>{
   const fraction=range?(c.value-order.at(-1).value)/range:0;
   const color=palette[Math.round(fraction*(palette.length-1))];
   const path=c.outline.map(ring=>'M'+ring.map(p=>p.join(',')).join('L')+'Z').join('');
   const title=c.name+' · '+label+' '+pct(c.value,1);
   return '<path tabindex="0" role="button" aria-label="'+title+'" class="region'+(city===c.city?' active':'')+
     '" data-city="'+c.city+'" fill-rule="evenodd" fill="'+color+'" d="'+path+'"><title>'+title+'</title></path>';
 }).join('');
 const labels=rows.filter(c=>c.city===city||[0,6,12,17,22,27,33,37,42,47,52,58].includes(c.city)).map(c=>{
   const [x,y]=c.center;
   return '<circle cx="'+x+'" cy="'+y+'" r="4.5" fill="#173833"/><text x="'+x+'" y="'+(y-10)+'" text-anchor="middle">'+c.name+'</text>';
 }).join('');
 return '<article>'+head('全国分布',select('metric',metrics.map(m=>m[0]),metric,'地图指标'))+
 '<svg id="map" viewBox="-10 -12 752 713" aria-label="点击城市查看数据">'+paths+labels+'</svg>'+
 '<div class="head"><div class="legend">'+pct(order.at(-1).value,1)+palette.map(x=>'<i style="background:'+x+'"></i>').join('')+pct(order[0].value,1)+'</div><small>选择地图区域查看全市</small></div></article>'+
 '<div class="stack"><article>'+head(label+'较高的城市',chip('按比例排序'))+
 table(['城市',label,'全市人口'],order.slice(0,5).map(c=>[linkCity(c),pct(c.value,1),c.region.population]))+
 '<p class="note">'+['餐食缺口包括预算不足和缺货。','同一城市的各学段分别计算，不能跨学段抵用。','候诊按去重后的排队人数统计。','按城镇和农村的户型缺口计算，已扣除本轮补建，不代表实际入住。'][metric]+'</p></article>'+
 '<article>'+head('今日进展',chip(ctx.label))+meters(ctx)+'</article></div>';
}
function meters({economy:m,service:s}){
 return meter('餐食售出',m.sold,m.demand)+meter('已获学位',s.enrolled,s.schoolDemand)+
   meter('完成接诊',s.treated,s.medicalDemand+s.previousWaitingMedical);
}
function trend(ctx,key,label){
 const series=ctx.history.map(h=>h.values[ctx.city??63][key]);
 const low=Math.min(...series),high=Math.max(...series),width=420;
 const points=series.map((n,i)=>[(i/(series.length-1||1)*width).toFixed(2),
   (high===low?37:69-64*(n-low)/(high-low)).toFixed(2)]);
 return '<div><div class="head"><h3>'+label+'</h3><small>'+fmt(series.at(-1))+'</small></div>'+
 (series.length===1?'<p class="note">推进一天后显示走势</p>':
 '<svg class="chart" viewBox="-5 0 430 76" preserveAspectRatio="none" aria-label="'+label+'">'+
 '<path d="M0 74 L'+points.map(p=>p.join(' ')).join(' L')+' L420 74 Z" fill="#dceee2"/>'+
 '<polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#207b68" stroke-width="2.4" vector-effect="non-scaling-stroke"/></svg>'+
 '<div class="head"><small>第 '+ctx.history[0].day+' 天 · '+fmt(series[0])+'</small><small>第 '+ctx.state.day+' 天 · '+fmt(series.at(-1))+'</small></div>')+'</div>';
}
export function overview(ctx){
 const {data,city,state,network,service:s,economy:m,homes:h}=ctx;
 const rows=city===null?data.cities.map(c=>{
   const r=reportFor(state,c.city,network);
   return [linkCity(c),c.region.population,c.homes.summary.households,r.economy.sold,r.economy.unmet,
     r.services.waitingSchool,r.services.waitingMedical,sign(r.economy.profit)];
 }):state[network].districts.filter(d=>d.city===city).map(d=>{
   const c=data.cities[city],input=c.districts.find(x=>x.district===d.district);
   const groups=state.markets[city].groups.filter(g=>g.district===d.district);
   return [input.name,d.population,sum(groups,g=>g.households),sum(groups,g=>g.sold),sum(groups,g=>g.unmet),
     d.waitingSchool,d.waitingMedical];
 });
 return cards([['常住人口',h.people,fmt(h.households)+' 户'],['餐食售出',m.sold,'满足 '+pct(m.sold,m.demand)+' 的需求'],
 ['已获学位',s.enrolled,'候学 '+fmt(s.waitingSchool)+' 人'],['今日接诊',s.treated,'候诊 '+fmt(s.waitingMedical)+' 人']])+
 '<div class="grid">'+heatMap(ctx)+'</div><article>'+head('近 90 天',chip(ctx.label))+
 '<div class="grid equal">'+trend(ctx,0,'餐食销售量')+trend(ctx,networkMetric[network],'候诊人数')+'</div></article>'+
 '<article>'+head(city===null?'各市日报':'各区日报',chip(ctx.networkName))+
 table([city===null?'城市':'辖区','人口','户数','餐食销量','餐食缺口','候学','候诊',...(city===null?['企业盈亏']:[])],rows)+'</article>';
}
export function market(ctx){
 const {city,state,economy:m,homes:h}=ctx;
 const markets=city===null?state.markets:[state.markets[city]];
 const bands=['低收入','中低收入','中等收入','中高收入','高收入','极高收入'];
 const groups=markets.flatMap(c=>c.groups);
 const firms=markets.map(x=>x.firms);
 const rows=bands.map((b,i)=>{
   const part=groups.filter(g=>g.band===i),get=k=>sum(part,g=>g[k]);
   return [b,get('households'),get('people'),get('income'),get('expenses'),get('rentPaid'),get('spent'),get('arrears'),get('rentArrears'),get('cash'),get('unmet')];
 });
 const chain=firms[0].map((f,i)=>{
   const get=k=>sum(firms,v=>v[i][k]);
   const prices=firms.map(x=>x[i].price),min=Math.min(...prices),max=Math.max(...prices);
   return [f.product,min===max?min:min+'–'+max,get('capacity'),get('stock')+get('sold')-get('produced'),get('sold'),get('inputUnits'),
     get('produced'),get('stock'),get('revenue'),get('costs'),sign(get('profit')),get('arrears')];
 });
 return cards([['家庭日收入',m.income,fmt(h.households)+' 户'],['日常开支',m.expenses,'含租金 '+fmt(m.rentPaid)],
   ['购买餐食',m.spent,fmt(m.sold)+' 份'],['企业净现金收益',m.profit,'营业额减已付成本']])+
 exercisePanel(ctx)+
 '<div class="grid equal"><article>'+head('餐食需求',chip(ctx.label))+
 meter('已购买',m.sold,m.demand)+meter('预算不足',m.unaffordable,m.demand,true)+meter('有预算但缺货',m.stockout,m.demand,true)+
 '<p class="note">试试把产能调到 0%，推进两天观察库存。调回 100% 后，补货会在次日开售。</p></article>'+
 '<article>'+head('面包房货架',chip('单位 · 份'))+numbers([['开门库存',m.stock+m.sold-m.produced],['卖出',m.sold],['补货',m.produced],['剩余库存',m.stock]])+
 trend(ctx,3,'全部企业日盈亏')+'</article></div>'+
 '<article>'+head('供货链',chip('小麦 → 到站麦粮 → 面粉 → 营养餐'))+
 table(['商品','单价','日产能','期初','售出','投入原料','产出','期末','营收','付现成本','盈亏','待付费用'],chain.reverse())+
 '<p class="note">各市按四个行业汇总核算，投入 1 份原料产出 2 份商品。农场从农业产能收获小麦。期初库存和流动资金取模型设定，企业间结算不重复计入居民消费。</p></article>'+
 orderDetails(ctx,markets)+
 '<article>'+head('家庭预算',chip(fmt(groups.length)+' 个城乡收入组'))+
 table(['收入组','户数','人数','收入','日常支出','其中租金','购餐','其他欠费','租金欠费','累计结余','未满足餐食'],rows)+
 '<p class="note">同一辖区、城乡和收入段内合并预算。租金按各收入组的模拟租住量计入支出，先付其他日常费用和租金，再购买餐食。每月 30 个模拟日，零头滚入后续日期。企业付现成本和家庭日常开支流向模型外部，未动用玩家余额。</p></article>';
}
// A large city can have over a thousand sites. Keep only the current
// page of each directory in the DOM. Records stay in the current exercise.
export function mountPages(ctx){
 for(const {key,columns,rows} of ctx.pages??[]){
   const node=el(key);
   if(!node)continue;
   const size=40,count=Math.ceil(rows.length/size);
   let page=0;
   function draw(){
     node.innerHTML=table(columns,rows.slice(page*size,(page+1)*size))+
      '<div class="row"><small>'+fmt(rows.length)+' 条 · 第 '+(page+1)+' / '+count+' 页</small>'+
      '<button class="prev"'+(page?'':' disabled')+'>上一页</button>'+
      '<button class="next"'+(page+1<count?'':' disabled')+'>下一页</button></div>';
     node.querySelector('.prev').onclick=()=>{page--;draw()};
     node.querySelector('.next').onclick=()=>{page++;draw()};
   }
   draw();
 }
}
export function services(ctx){
 const pageTable=(columns,rows)=>{
   if(rows.length<=40)return table(columns,rows);
   const key='directory-'+ctx.pages.length;
   ctx.pages.push({columns,rows,key});
   return '<div id="'+key+'" class="paged"></div>';
 };
 const {data,state,city,network,service:s}=ctx;
 const rows=state[network].districts.filter(d=>city===null||d.city===city);
 const selected=state[network].facilities.filter(f=>city===null||f.city===city);
 const networks=['mapped','expanded','planned'].map(net=>{
   const a=reportFor(state,city,net).services;
   return [networkNames[net],a.schoolCapacity,a.enrolled,a.waitingSchool,a.medicalCapacity,a.medicalDemand,a.treated,a.waitingMedical,a.oldestWaitDays];
 });
 return cards([['6 至 17 岁',s.schoolDemand,'基础教育需求人数'],['在校推演',s.enrolled,'候学 '+fmt(s.waitingSchool)+' 人'],
   ['今日新增就医',s.medicalDemand,'昨日留队 '+fmt(s.previousWaitingMedical)+' 人'],['今日接诊',s.treated,'仍有 '+fmt(s.waitingMedical)+' 人候诊']])+
 serviceBuildPanel(ctx)+
 cityServiceDetails(ctx,rows,selected,{head,chip,table:pageTable,numbers,sum,fmt,tags})+
 '<article>'+head('三种服务情景',chip(ctx.label))+
 table(['情景','学位','入学','候学','日接诊上限','新增就医','接诊','候诊','最长候诊天数'],networks)+
 '<p class="note">原图与补建情景在同一城市内按学段、队列和容量分配名额。区级规划使用各区指标。三种情景各自计算，人数不可相加。</p></article>'+
 '<div class="grid equal"><article>'+head('学位安排',chip(ctx.networkName))+
 table(['学段','需求','学位','入学','候学'],s.stages.map(a=>[tags[a.stage],a.demand,a.capacity,a.enrolled,a.waiting]))+
 '<p class="note">在校学生优先保留本学段席位。名额变少时，超额人数进入队尾。6 至 11 岁、12 至 14 岁、15 至 17 岁分别对应小学、初中和高中。</p></article>'+
 '<article>'+head('门诊队列',chip('先到先服务'))+
 meter('今日处理',s.treated,s.previousWaitingMedical+s.medicalDemand)+trend(ctx,networkMetric[network],'日末候诊人数')+
 '<p class="note">新就医率按年龄分别设定。每日每千人中，0 至 5 岁取 15 人，6 至 17 岁取 6 人，18 至 64 岁取 8 人，65 岁及以上取 22 人。</p></article></div>'+
 '<article>'+head('各区服务结果',chip(fmt(rows.length)+' 区'))+
 pageTable(['城市','区','人口','学龄人数','候学','新增就医','接诊','候诊','最长等待天数'],rows.map(r=>{
   const c=data.cities[r.city],d=c.districts.find(x=>x.district===r.district);
   return [linkCity(c),d.name,r.population,r.schoolDemand,r.waitingSchool,r.medicalDemand,r.treated,r.waitingMedical,r.oldestWaitDays];
 }))+'</article>'+
 '<article>'+head(network==='planned'?'分区服务指标':'地图上的学校与医院',chip(network==='planned'?'含共享网点':'分网点标注来源'))+
 pageTable(['城市','网点','类别','容量来源','容量','已用','余量','位置编号'],selected.map(f=>[linkCity(data.cities[f.city]),f.name,
 f.kind==='school'?(tags[f.stage]??'学位'):'门诊',
 ({verified:'已核验',unverified:'未核验',trial:'单日推演',modeled:'模型估算',planned:'规划','initial-service':'开发补建'})[f.source],f.capacity,f.used,f.capacity-f.used,f.serviceHub??f.id]))+'</article>';
}
