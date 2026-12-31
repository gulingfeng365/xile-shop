// This finder shows indicative prices and aggregates the offers already
// visible to this session. All budget input is local to this open panel.
import {areaPrices} from './city2d-area-prices.js?v=lifeCosts1';

const grades=['经济型','标准型','高端型'];
const metres=[30,60,72,83.8];
const valid=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const money=n=>n.toLocaleString('zh-CN');
export function estimateLivingCosts(district,{locality='urban',beds=2,people=beds,quality=1,income=null}={}){
 const r=areaPrices.get(district);
 if(!r||!['urban','rural'].includes(locality)||!valid(beds,1,4)||!valid(people,1,beds)||
    !valid(quality,0,2)||income!==null&&!valid(income,0,100000000))return null;
 const [city,name,mealPrice,rate,urban,rural]=r;
 const prices=locality==='urban'?urban:rural;
 const k=1+2*((beds-1)*3+quality);
 const rent=prices[k],price=prices[k+1];
 // Same 30-day budget basis and regional daily demand as the national model.
 const meals=Math.round(30*people*rate/10000),food=meals*mealPrice;
 const essentials=30*(2+people),total=rent+food+essentials;
 return {city,name,areaM2:metres[beds-1],premiumArea:prices[0]===1,rent,price,
   perM2:Math.round(price/metres[beds-1]),meals,mealPrice,food,essentials,total,
   rentBudget:income===null?null:Math.floor(income*3/10),balance:income===null?null:income-total};
}

// Use the nearest actual mapped school of the requested stage, never a
// planning quota. Selection goes back through the ordinary search and route UI.
export function publicDestinations(city,point,{schools,address,originY}){
 if(!valid(city,0,62)||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return [];
 const choices=[['面包房',address(city,6)?.name],['中心医院',address(city,4)?.name]];
 const distance=s=>Math.hypot(s.i*840+420-point[0],originY(s.j)+220-point[1]);
 for(const [stage,name] of ['小学','初中','高中'].entries()){
   const nearest=schools.filter(s=>s.city===city&&s.stage===stage)
     .sort((a,b)=>distance(a)-distance(b)||a.index-b.index)[0];
   if(nearest)choices.push([name,nearest.name]);
 }
 return choices.filter(([,name])=>typeof name==='string'&&name);
}

// Reject the entire housing series on inconsistent terms, repeated units
// or broken rows. Never use a buyback offer as a public listing.
export function cityOffers(city,wards,market,bakery,withBands=false){
 if(!valid(city,0,62))return null;
 const meal=bakery?.city===city&&bakery.sector===6&&bakery.open===true&&!bakery.sealed&&
  valid(bakery.stock,0,Number.MAX_SAFE_INTEGER)&&valid(bakery.price,1,Number.MAX_SAFE_INTEGER)
  ?{price:bakery.price,stock:bakery.stock}:null;
 const rows=market?.quotes,seen=new Set();
 if(market?.term!==42||!Array.isArray(wards)||!Array.isArray(rows)||rows.length>wards.length||
    (market.sale!=null&&rows.length>0)||
    (market.revision!==undefined&&!valid(market.revision,0,Number.MAX_SAFE_INTEGER)))return {meal,homes:null};
 const bands=new Map();
 let count=0,minRent=Infinity,maxRent=0,minPrice=Infinity,maxPrice=0;
 for(const row of rows){
   if(!Array.isArray(row)||row.length!==3)return {meal,homes:null};
   const [unit,rent,price]=row;
   if(!valid(unit,0,wards.length-1)||seen.has(unit)||!valid(wards[unit]?.city,0,62)||
      !valid(rent,1,Number.MAX_SAFE_INTEGER)||!valid(price,1,Number.MAX_SAFE_INTEGER))return {meal,homes:null};
   seen.add(unit);
   if(wards[unit].city!==city)continue;
   count++;
   if(withBands)bands.set(rent,(bands.get(rent)??0)+1);
   minRent=Math.min(minRent,rent);maxRent=Math.max(maxRent,rent);
   minPrice=Math.min(minPrice,price);maxPrice=Math.max(maxPrice,price);
 }
 const homes=count?{count,minRent,maxRent,minPrice,maxPrice}:{count:0};
 if(withBands)homes.bands=[...bands].sort(([a],[b])=>a-b);
 return {meal,homes};
}

// A week of the player's visible offers. The income threshold is local
// input. Do not assume a listing has a particular bed count, quality or
// location, or that a week of food can be bought from today's inventory.
export function weekEstimate(district,{people,income=null},{homes,meal}={}){
 const area=areaPrices.get(district);
 if(!area||!valid(people,1,4)||income!==null&&!valid(income,0,100000000))return null;
 const meals=Math.round(7*people*area[3]/10000),essentials=7*(2+people);
 const weeklyIncome=income===null?null:Math.floor(income*7/30);
 // Prorate the monthly rent allowance directly. Rounding weekly income
 // first would cut the budget by one coin for some exact thresholds.
 const rentLimit=income===null?null:Math.floor(income*7/100);
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const result={meals,essentials,weeklyIncome,rentLimit,food:null,short:null,range:null,underRent:null,withinBudget:null};
 if(safe(meal?.price)&&meal.price>0&&safe(meal.stock)&&safe(meals*meal.price+essentials)){
   result.food=meals*meal.price;
   result.short=Math.max(0,meals-meal.stock);
 }
 if(!safe(homes?.count)||!Array.isArray(homes.bands))return result;
 let last=0,total=0;
 for(const b of homes.bands){
   if(!Array.isArray(b)||b.length!==2||!safe(b[0])||!safe(b[1])||b[0]<=last||b[1]===0)return result;
   last=b[0];total+=b[1];
 }
 if(total!==homes.count||!total||homes.minRent!==homes.bands[0][0]||homes.maxRent!==last)return result;
 const count=limit=>homes.bands.reduce((n,[rent,qty])=>n+(rent<=limit?qty:0),0);
 if(rentLimit!==null)result.underRent=count(rentLimit);
 if(result.food===null)return result;
 const other=essentials+result.food;
 if(!safe(last+other))return result;
 result.range=[homes.minRent+other,last+other];
 if(weeklyIncome!==null)result.withinBudget=count(Math.min(rentLimit,weeklyIncome-other));
 return result;
}

export function mountAreaBudget(container,{locate,cityNames,services,search,active}){
 const doc=container.ownerDocument;
 const make=(tag,text,style)=>{
   const e=doc.createElement(tag);
   if(text!=null)e.textContent=text;
   if(style)e.style.cssText=style;
   return e;
 };
 container.replaceChildren();
 const start=locate(),row=areaPrices.get(start?.district);
 if(!row){
   container.append(make('p','当前位置未能核对到片区。回到陆地街区后再试。'));
   return;
 }
 const [city,name]=row;
 const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,126px),1fr));gap:8px;margin:10px 0';
 const control='display:block;box-sizing:border-box;width:100%;min-width:0;max-width:100%;margin:4px 0 0;min-height:40px;padding:6px 8px;border:1px solid #bdcfc5;border-radius:7px;background:#fff;color:#153c34;font-size:16px';
 const form=make('div',null,grid);
 const field=(label,key,element)=>{
   const l=make('label',label,'display:block;min-width:0;font-size:13px;color:#39594d');
   element.id='area-'+key;l.htmlFor=element.id;l.append(element);form.append(l);return element;
 };
 const select=(label,key,items,value)=>{
   const e=make('select',null,control);
   items.forEach(([v,text])=>{const option=make('option',text);option.value=v;e.append(option)});
   e.value=value;
   return field(label,key,e);
 };
 const locality=select('区域','locality',[['urban','城镇'],['rural','农村']],start.rural?'rural':'urban');
 const people=select('家庭人数','people',metres.map((_,i)=>[i+1,(i+1)+' 人']),2);
 const beds=select('户型参考','beds',metres.map((area,i)=>[i+1,(i+1)+' 床 · '+area+' m²']),2);
 const quality=select('品质','quality',grades.map((t,i)=>[i,t]),1);
 const income=field('家庭月收入（选填）','income',make('input',null,control));
 income.type='number';income.inputMode='numeric';income.min='0';income.max='100000000';
 income.placeholder='联邦币';income.autocomplete='off';
 const box=make('section',null,'padding:12px;border:1px solid #c8d9ce;border-radius:12px;background:#f3f7f2;color:#123e35;margin:8px 0;overflow-wrap:anywhere');
 const timing=make('small','按每月 30 天估算。报价仅供参考，实际租售和商店价格以办理时为准。');
 const title=make('strong',cityNames[city]+' · '+name);
 const flag=make('span',null,'font-size:12px;margin-left:8px;color:#80420e');
 const results=make('div',null,grid);results.id='area-results';
 const message=make('div',null,'padding:8px;border-radius:6px;color:#164f43;background:#e2eee6;line-height:1.5');
 message.setAttribute('role','status');message.id='area-balance';
 const buttonRow=make('div',null,'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px');
 const offers=make('div',null,'padding:9px 0 10px;color:#1a5344;border-bottom:1px solid #c8d9ce;line-height:1.6;font-size:14px');
 offers.id='area-offers';
 const range=(min,max)=>money(min)+(min===max?'':'–'+money(max));
 const week=make('div',null,'margin:10px 0;padding:10px;background:#fff9eb;border:1px solid #e6d7b8;border-radius:8px;font-size:14px;line-height:1.6');
 week.id='area-week';
 let currentOffers={};
 const showWeek=()=>{
   const q=weekEstimate(start.district,{people:+people.value,income:income.validity.badInput?NaN:
     income.value===''?null:income.valueAsNumber},currentOffers);
   week.replaceChildren();
   if(!q||!currentOffers.homes?.count&&!currentOffers.meal){week.hidden=true;return}
   week.hidden=false;
   week.append(make('strong','本市 7 天开支 · 按可见报价'));
   const line=t=>week.append(make('div',t));
   if(q.range)line('房租、餐食与日常开支合计约 '+range(...q.range)+' 联邦币。');
   if(q.food!==null)line('餐食约 '+q.meals+' 份，共 '+money(q.food)+' 元。'+
     (q.short?'当前现货还差 '+q.short+' 份。':'')+'其他日常开支约 '+money(q.essentials)+' 元。');
   else line('暂缺餐食报价，无法合计本周开支。');
   if(q.underRent!==null){
     line('7 天折算收入 '+money(q.weeklyIncome)+' 元，按月收入的 30% 折算 7 天租金预算为 '+money(q.rentLimit)+
       ' 元，挂牌中有 '+q.underRent+' 套在租金预算内。');
     if(q.withinBudget!==null)line('再计入餐食和日常开支，仍可负担 '+q.withinBudget+' 套。');
   }else if(q.weeklyIncome===null&&currentOffers.homes?.count)line('填写月收入可估算有多少挂牌在预算内。');
   week.append(make('small','仅按本市可见挂牌金额比较，不筛选户型或床位。餐价与库存可能变动。'));
 };
 const refresh=({homes,meal}={})=>{
   currentOffers={homes,meal};
   showWeek();
   const listing=homes?.count?'本市可见挂牌 '+homes.count+' 套 · 7 天租金 '+range(homes.minRent,homes.maxRent)+
    ' 元，售价 '+range(homes.minPrice,homes.maxPrice)+' 元。':homes?'本市暂无向你展示的公寓挂牌。':'暂未收到本市公寓报价。';
   const food=meal?'面包房营养餐 '+money(meal.price)+' 元一份，'+(meal.stock?'现有 '+money(meal.stock)+' 份。':'暂时售罄。'):'面包房暂无公开报价。';
   offers.replaceChildren(make('div',listing),make('div',food));
 };
 const update=()=>{
   if(!active())return;
   showWeek();
   const n=+people.value;
   for(const opt of beds.options)opt.disabled=+opt.value<n;
   if(+beds.value<n)beds.value=n;
   const q=estimateLivingCosts(start.district,{locality:locality.value,people:n,beds:+beds.value,quality:+quality.value,
     income:income.validity.badInput?NaN:income.value===''?null:income.valueAsNumber});
   results.replaceChildren();
   if(!q){
     flag.textContent='';message.textContent='月收入请填写 0 到 100,000,000 之间的整数。';
     message.style.color='#893c19';return;
   }
   flag.textContent=q.premiumArea?'高端房源较多':'';
   for(const [label,value] of [['参考月租',q.rent],['参考售价',q.price],['每平方米',q.perM2],
       ['餐食约 '+q.meals+' 份',q.food],['其他日常开支',q.essentials],['租住月开支合计',q.total]]){
     const item=make('div',null,'min-width:0;padding:6px 0;border-top:1px solid #d5e1d8');
     item.append(make('small',label),make('strong',money(value),'display:block;font-size:17px;font-variant-numeric:tabular-nums'));
     results.append(item);
   }
   const tight=q.balance!==null&&(q.balance<0||q.rent>q.rentBudget);
   message.style.color=tight?'#883414':'#164f43';
   message.style.background=tight?'#fceadd':'#e2eee6';
   message.textContent=q.balance===null?'填入月收入，可核算房租负担与每月结余。关闭面板后输入会清空。':
     '按收入 30% 计算，月租预算 '+money(q.rentBudget)+'，'+(q.rent>q.rentBudget?'超出 '+money(q.rent-q.rentBudget):'租金在预算内')+
     '。扣除租金、餐食和其他日常开支，每月'+(q.balance<0?'还差 ':'可余 ')+money(Math.abs(q.balance))+' 联邦币。';
 };
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 for(const [label,term] of publicDestinations(city,start.point,services)){
   const btn=make('input',null,'min-height:38px;padding:7px 10px;background:#195348;color:white;border:0;border-radius:8px;font-size:14px;cursor:pointer');
   btn.type='button';btn.value=label;btn.title=term;
   btn.addEventListener('click',()=>{
     if(active())search(term);
   });
   buttonRow.append(btn);
 }
 box.append(title,flag,offers,make('h4','片区月度估算 · 联邦币','margin:12px 0 4px'),form,results,message,timing,week,
  make('h4','在本市找地点','margin:12px 0 4px'),buttonRow);
 container.append(box);update();refresh();
 const dispose=()=>{
   income.value='';currentOffers={};message.textContent='';
   offers.replaceChildren();week.replaceChildren();
 };
 return {city,refresh,dispose};
}
