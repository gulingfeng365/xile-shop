import {census} from './city2d-employment-data.js';
import {seats} from './city2d-nation-data.js';
import {national} from './city2d-grid.js';
import {jobAt,industries,towns} from './city2d-jobs.js';

// Candidate workplace sizes, not a register of real organisations. The
// district's occupied posts and vacancies are conserved independently.
const meanSize=[68,79,38,31,43,53,9,47,23,21,6,14];
const special={金融:3,科研:5,旅游:6,港口:8,工业:7,物流:8,制造:7,农业:10,粮食:10,渔业:10,贸易:6,林业:10,船舶:7,能源:7};
function allocate(count,weights){
 const total=weights.reduce((a,b)=>a+b,0);
 let prior=0,sum=0;
 return weights.map(w=>{
  sum+=w;const next=Math.round(count*sum/total),n=next-prior;
  prior=next;return n
 })
}
export const markets=[],byCity=towns.map(()=>[]);
if(national)for(const [city,id,name,population,jobs,employed,farm] of census){
 const weights=[4,2,1,6,9,10,19,22,9,10,0,5];
 const sector=special[seats[city].industry];
 if(sector!==undefined)weights[sector]*=1.55;
 const capacity=allocate(jobs-farm,weights);
 capacity[10]=farm;
 const filled=allocate(employed,capacity);
 for(const [sector,slots] of capacity.entries()){
  const units=Math.max(1,Math.round(slots/meanSize[sector]));
  const row={key:markets.length,city,id,name,population,sector,slots,workers:filled[sector],units};
  markets.push(row);byCity[city].push(row)
 }
}

// A deterministic sequence of small, medium and anchor workplaces.
// The weighted prefix allocates even a partial last group without rounding loss.
const prefix=[0,7,8,9,10,11,13,15,19,20,36];
const weight=n=>Math.floor(n/10)*36+prefix[n%10];
export function scaleOf(row,changes){
 const [extra=0,delta=0]=changes?.[row.key]||[];
 return {units:row.units+extra,slots:row.slots+extra*meanSize[row.sector],workers:row.workers+delta}
}
// Invert exactly the same rounded staff prefix as establishment().
// A model position does not grant an appointment or salary.
export function establishmentForWorker(key,rank,changes){
 const row=markets[key];
 if(!Number.isInteger(key)||!row||!Number.isSafeInteger(rank)||rank<0)return null;
 const {units,slots,workers}=scaleOf(row,changes);
 if(![units,slots,workers].every(n=>Number.isSafeInteger(n)&&n>0)||workers>slots||rank>=workers||
    !Number.isSafeInteger(weight(units)*slots)||!Number.isSafeInteger(slots*workers))return null;
 const prefix=n=>Math.floor(Math.floor(weight(n)*slots/weight(units))*workers/slots);
 let lo=0,hi=units;
 while(lo<hi){
  const mid=Math.floor((lo+hi)/2);
  if(prefix(mid+1)<=rank)lo=mid+1;
  else hi=mid;
 }
 const firm=establishment(key,lo,changes),seat=rank-prefix(lo);
 return firm&&seat>=0&&seat<firm.staff?{firm,seat}:null;
}
export function establishment(key,n,changes){
 const row=markets[key];
 if(!Number.isInteger(key)||!row||!Number.isInteger(n)||n<0)return;
 const {units,slots,workers}=scaleOf(row,changes);
 if(n>=units)return;
 const before=Math.floor(weight(n)*slots/weight(units));
 const end=Math.floor(weight(n+1)*slots/weight(units));
 const staff=Math.floor(end*workers/slots)-Math.floor(before*workers/slots);
 const forms=[
  ['政务站','民政窗口','税务分局'],['派出所','交警中队','应急站'],['司法所','公证处','律所'],
  ['信用社','保险社','银行'],['医院','卫生站','门诊部'],['职业学院','学校','培训中心'],
  ['面包房','餐馆','便利店','生鲜行','超市'],['加工厂','制衣厂','食品厂'],
  ['货运站','客运站','配送点'],['营造社','物业公司','工程队'],
  ['农场','果园','合作社'],['日报社','文化馆','书店']
 ];
 const prefixName=['晨曦','青屿','万和','锦程','七里','麦香','银杉','华新','春江','恒远'][(n+key)%10];
 const form=forms[row.sector][n%forms[row.sector].length],size=end-before;
 const ownership=row.sector<3?'机关':
  (row.sector===4||row.sector===5)&&n%3!==2?'事业单位':
  form==='合作社'?'合作社':row.sector===6&&n%4===1?'连锁分店':
  size<10?'个体工商户':row.sector!==6&&n%3===0?'国有企业':'私营企业';
 return {ownership,form,id:row.id+'-'+row.sector+'-'+n,city:row.city,sector:row.sector,slots:end-before,staff,
  name:row.name+prefixName+forms[row.sector][n%forms[row.sector].length]+' '+(n+1)+' 号'}
}
export function totals(city,changes){
 const out={units:0,slots:0,workers:0};
 for(const row of byCity[city]){
  const v=scaleOf(row,changes);
  for(const k of Object.keys(out))out[k]+=v[k]
 }
 return out
}

// Settle one industry in each district per four-hour shift. Contraction
// releases employees into the local pool before any other sector hires them.
export function employmentTick(s){
 if(!national)return;
 const changes=s.labour??={},pools=s.seeking??={};
 const demand=new Map();
 for(const f of s.firms){
  const k=f.city*12+f.sector;
  const pulse=!f.open||f.sealed||f.cash<100?-3:!f.hiring?-1:f.stock===0?-1:f.lastCustomer===s.tick-1||f.orders>(f.lastOrders||0)?2:f.stock>=18?-1:1;
  demand.set(k,(demand.get(k)||0)+pulse);f.lastOrders=f.orders
 }
 for(const row of markets){
  const {city,id,sector,key}=row;
  if((s.tick+Math.floor(key/12))%12!==sector)continue;
  const {units,workers,slots}=scaleOf(row,changes);
  const pressure=demand.get(city*12+sector)+(s.districts[city].support>=70?1:0);
  if(!pressure)continue;
  const [extra=0,delta=0]=changes[key]||[];
  let gain=0,open=0;
  const count=Math.ceil(workers*.001);
  if(pressure<0){
   gain=-Math.min(count,Math.max(0,workers-1));
   if(sector>=3&&units>1&&workers<slots*.84&&slots-meanSize[sector]>=workers+gain)open=-1
  }else{
   if(sector>=3&&pressure>1&&workers>slots*.96&&(pools[id]||0)>0)open=1;
   gain=Math.min(count,pools[id]||0,slots+open*meanSize[sector]-workers)
  }
  if(gain||open){changes[key]=[extra+open,delta+gain];pools[id]=(pools[id]||0)-gain}
 }
}

const filters=new Map();
export function registryPanel(parent,city,data,join,selectFirm){
 const active=filters.get(city)||{district:byCity[city][0].id,sector:6,start:0};
 filters.set(city,active);
 function add(host,tag,label=''){
  const el=document.createElement(tag);el.textContent=label;host.append(el);return el
 }
 const group=add(parent,'details'),summary=add(group,'summary','按区查单位 · '+towns[city]);
 const region=add(group,'select'),sector=add(group,'select'),results=add(group,'div');
 region.ariaLabel='单位辖区';sector.ariaLabel='单位行业';
 for(const q of byCity[city])if(!q.sector)region.add(new Option(q.name,q.id));
 industries.forEach((s,i)=>sector.add(new Option(s.name,String(i))));
 region.value=active.district;sector.value=String(active.sector);
 function render(){
  results.replaceChildren();
  const row=byCity[city].find(r=>r.id===active.district&&r.sector===active.sector);
  const {units,slots,workers}=scaleOf(row,data.labour);
  const mask=active.sector===1||active.sector===2;
  add(results,'p',units+' 家模型单位 · '+workers+' 人模型就业 · '+(slots-workers)+' 个模型空缺'+(mask?' · 公职请在下方对应部门报名':''));
  if(active.start>=units)active.start=0;
  const page=add(results,'input');page.type='number';page.min='1';page.max=String(Math.ceil(units/6));
  page.value=String(active.start/6+1);page.ariaLabel='招聘页码';
  page.onchange=()=>{active.start=6*(Math.max(1,Math.trunc(+page.value)||1)-1);render()};
  for(const n of [-1,1]){
   const b=add(results,'button',n<0?'上一页':'下一页');
   b.disabled=active.start+6*n<0||active.start+6*n>=units;
   b.onclick=()=>{active.start+=6*n;render()}
  }
  for(let n=active.start;n<Math.min(units,active.start+6);n++){
   const unit=establishment(row.key,n,data.labour);
   const line=add(results,'article'),i=data.firms.findIndex(f=>f.registry===unit.id);
   add(line,'strong',unit.name);add(line,'p',unit.ownership+' · '+unit.form+' · '+unit.staff+' 人模型就业 · 模型岗位 '+unit.slots+' 个');
   if(i>=0)add(line,'button','查看单位').onclick=()=>selectFirm(i);
   else if(!mask&&unit.staff<unit.slots&&unit.slots>=5){
    const role=jobAt(unit,0);
    const b=add(line,'button',(unit.sector===0?'公务员招考 · ':'应聘')+role.title+' · '+role.pay+' 元 / 班');
    b.onclick=async()=>{b.disabled=true;try{await join(row.key,n)}finally{b.disabled=false}}
   }else if(!mask)add(line,'small',unit.slots<5?'小微单位，暂未设完整班组':'模型显示满额')
  }
 }
 region.onchange=sector.onchange=()=>{Object.assign(active,{district:region.value,sector:+sector.value,start:0});render()};
 group.ontoggle=()=>{active.open=group.open};
 group.open=!!active.open;render()
}
