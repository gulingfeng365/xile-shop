// Self-contained offline observer. The browser receives only aggregate rows.
import territories from '../../../design/world/territories.json' with {type:'json'};
import settlements from '../../../design/world/settlements.json' with {type:'json'};
const territory=new Map(territories.map(t=>[t.id,t.name]));
const jobs=new Map(settlements.map(p=>[p.id,p.jobs]));
const natural=n=>Number.isSafeInteger(n)&&n>=0;

function publicRow(row,ids){
 const {id,name,districtId,cityId,center,population,worked,bought,unmet,commuteLegs,shifts,flows}=row;
 if(![id,name,districtId,cityId].every(x=>typeof x==='string'&&x.trim())||ids.has(id)||
    !Array.isArray(center)||center.length!==2||!center.every(Number.isFinite)||
    ![population,worked,bought,unmet,commuteLegs].every(natural)||worked>population)
  throw new TypeError('invalid or duplicate settlement');
 ids.add(id);
 const r={id,name,districtId,cityId,center,population,worked,bought,unmet,commuteLegs,
  city:territory.get(cityId)??cityId,district:territory.get(districtId)??districtId};
 for(const key of ['day','employed','employedNow','newHires','students','jobseekers','retired','minor',
  'households','earned','spent','fedPeople','shoppers','jobs','resting','underfunded','unreachable',
  'crossSettlement','paidShifts','promotions','transfers','separations','trained','inactive',
  'portions','hungry','pantry','unaffordable','soldOut','stockGap','sharedPortions','donorHomes','giftPacks','productionTax','residentReturn','relievedHomes']){
  if(row[key]==null)continue;
  if(!natural(row[key]))throw TypeError('invalid '+key);
  r[key]=row[key];
 }
 if(r.jobs==null)r.planned=jobs.get(id);
 if(flows!=null){
  if(!Array.isArray(flows)||!flows.every(f=>Array.isArray(f)&&f.length===5&&f.slice(0,4).every(natural)&&
   [240,480].includes(f[1]-f[0])&&f[2]>0&&f[0]>=f[2]&&f[1]+f[2]<=1440&&typeof f[4]==='string'&&f[4])||
   flows.reduce((s,f)=>s+f[3],0)!==worked)throw TypeError('invalid commute flows');
  r.flows=flows;
 }else{
  const groups=shifts??[0,1,2,3].map(i=>Math.floor((worked+3-i)/4));
  if(!Array.isArray(groups)||groups.length!==4||!groups.every(natural)||
    groups.reduce((n,v)=>n+v,0)!==worked)throw new TypeError('invalid shift totals');
  r.flows=groups.map((n,i)=>[480+60*i,720+60*i,30,n,id]);
  r.legacy=true;
 }
 return r;
}

// Draw in CSS pixels at the device scale. Recompose geometry for narrow screens
// so labels and the distance between doors remain readable.
function paint(canvas,minute,motion){
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(window.devicePixelRatio||1,2);
 if(!w||!h)return;
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 }
 const c=canvas.getContext('2d');
 c.setTransform(ratio,0,0,ratio,0,0);
 const night=minute<355||minute>=1120,dusk=minute>=1030&&minute<1120;
 const ground=Math.round(h*.66),unit=Math.min(1.35,h/235,w/470);
 const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
 function dot(x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
 }
 function shape(points,color){
  c.beginPath();for(const p of points)c.lineTo(...p);
  c.closePath();c.fillStyle=color;c.fill();
 }
 const sky=c.createLinearGradient(0,0,0,ground);
 sky.addColorStop(0,night?'#182744':dusk?'#b68688':'#86c7d9');
 sky.addColorStop(1,night?'#425c78':dusk?'#ffe19a':'#f8ecc5');
 rect(0,0,w,h,sky);
 dot(w*.67,ground*.25,16*unit,night?'#fff4cd':'#ffea9b');
 if(night)for(let i=1;i<=36;i++)dot(w*((i*.734)%1),((i*.47)%1)*ground*.55,.9,'#fffd');
 else for(const x of [w*.1,w*.54,w*.81]){
  const y=ground*.18+Math.sin(x)*6;
  for(let i=0;i<4;i++)dot(x+11*i*unit,y,(i===1?12:7)*unit,'#ffffff94');
 }
 for(let layer=0;layer<2;layer++)for(let i=0;i<50;i++){
  const x=i*w/45-10+layer*11,y=ground*(.34+.14*layer+.21*(1+Math.cos(i*34.623+i*i*1.346+layer)));
  rect(x,y,w/40,ground-y,night?['#344963','#243e57'][layer]:['#aac2be','#86aaa6'][layer]);
  for(let j=0;j<4;j++)rect(x+4,y+7+j*8,3,4,night?'#ffdd9444':'#fcf6da50');
 }
 const pavement=night?'#63737a':'#ebdfc6';
 rect(0,ground,w,h-ground,pavement);
 rect(0,ground,w,4,'#20384116');
 rect(0,h*.91,w,h*.09,night?'#263445':'#536674');
 rect(0,h*.91,w,3,night?'#85939e':'#fff5dd');
 for(let i=0;i<w;i+=48)rect(i,h*.972,24,2,'#f7eeca');
 for(let i=0;i<8;i++)rect(w*.47+i*7,h*.92,4,h*.08,'#fcf7e6');
 const doors=[w*.155,w*.5,w*.845];
 function building(i,width,levels,front,side,label){
  const x=doors[i],s=unit,l=x-width/2,r=x+width/2,t=ground-s*(40+levels*27);
  const glass=night?'#ffe09b':'#d6e7dc';
  shape([[l,ground],[r,ground],[r+24*s,ground+8*s],[l+14*s,ground+8*s]],'#19352d29');
  rect(r,t,12*s,ground-t,side);
  rect(l,t,width,ground-t,front);
  rect(l-3,t-5*s,width+6,6*s,side);
  for(let j=0;j<levels;j++)for(let k=0;k<4;k++){
   const a=l+width*(k+.22)/4,b=t+(6+j*25)*s;
   rect(a,b,width*.15,14*s,side);
   rect(a+2,b+2,width*.15-4,11*s,glass);
   rect(a-1,b+14*s,width*.15+2,2,'#f7e8c9');
  }
  rect(x-10*s,ground-26*s,20*s,26*s,'#203f4c');
  rect(x-7*s,ground-23*s,14*s,14*s,glass);
  if(i===1){
   for(let j=0;j<10;j++)rect(l+j*width/10,ground-29*s,width/10+1,9*s,j%2?'#ffdead':'#d87743');
   for(const d of [-.34,.2])rect(x+width*d,ground-18*s,width*.14,12*s,glass);
  }
  const size=Math.max(12,Math.min(16,14*s)),y=ground-36*s;
  rect(x-width*.46,y-size*.74,width*.92,size*1.48,side);
  c.textAlign='center';c.font='bold '+size+'px sans-serif';c.fillStyle='#fffaf0';
  c.fillText(label,x,y+size*.36,width*.85);
 }
 const width=Math.min(165*unit,w*.24);
 building(0,width,2,'#df906a','#934e3b','住宅');
 building(1,width,1,'#70ab90','#246955','食品店');
 building(2,width,3,'#799bb0','#374f66','工作地');
 for(const x of [.012,.32,.69,.97]){
  const a=x*w;
  rect(a-2,ground-38*unit,5,39*unit,'#735640');
  dot(a,ground-39*unit,15*unit,night?'#28565a':'#438777');
  dot(a-4*unit,ground-48*unit,12*unit,night?'#38756b':'#70a967');
 }
 if(night)rect(0,0,w,h,'#122a4826');
 // Area of an icon does not encode a person. Keep at least one per visible
 // activity and anchor each cluster to its own elapsed fraction of the trip.
 const limit=Math.floor(w/36),total=motion.reduce((n,r)=>n+r.n,0);
 const tones=[['#195c9c','#23517a','#2976a6','#236587'],['#ae4327','#ce663d','#a23a21','#bf4b30']];
 let index=0;
 for(const r of motion.sort((a,b)=>b.n-a.n)){
  const count=Math.min(r.n,Math.max(1,Math.round(limit*r.n/total)));
  for(let i=0;i<count&&index<limit;i++,index++){
   const spread=Math.min(r.fraction,1-r.fraction,.26);
   const offset=(i-(count-1)/2+Math.sin(index*37)*.27)*2/count;
   const fraction=r.fraction+offset*spread;
   const x=doors[0]+fraction*(doors[r.shop?1:2]-doors[0]);
   const y=ground+(h*.91-ground)*(.38+.205*(index%3)+Math.sin(index*43)*.052);
   const size=Math.max(.69,Math.min(1.15,h/255))*(.92+Math.cos(index*23)*.09);
   const step=Math.sin(minute*2+index)*2.3;
   c.save();c.translate(x,y);c.scale(size*r.direction,size);
   dot(0,5,5,'#1d243b29');
   rect(-3+step,0,2,6,'#203342');rect(2-step,0,2,6,'#203342');
   rect(-4,-9,8,10,r.shop?'#c28327':tones[r.direction===1?0:1][index%4]);
   rect(-6,-8,3,7,'#30455a');
   dot(0,-13,4,index%2?'#303e49':'#513c33');
   if(index%3===0)dot(-3,-11,2.5,'#303e49');
   dot(1,-12,3.3,index%2?'#ffd8a7':'#e6aa7a');
   if(index%4===2)rect(-4,-17,9,3,'#ffba62');
   if(r.shop)rect(4,-4,6,7,'#8c551d');
   c.restore();
  }
 }
}

function runStreet(paint){
 const $=id=>document.getElementById(id);
 const rows=JSON.parse($('data').textContent);
 const format=new Intl.NumberFormat('zh-CN');
 const fmt=n=>n==null?'—':format.format(n);
 const time=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');
 const index=new Map(rows.map(r=>[r.id,r]));
 const words=rows.map(r=>[r.name,r.city,r.district,r.id,r.cityId,r.districtId].join(' ').toLowerCase());
 const clock=$('clock'),input=$('search'),size=6;
 let page=0,tripPage=0,hits=rows,local,timer=null,tab='jobs',flows=[],quick=[];
 function node(tag,text){
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
 }
 function stats(target,values){
  $(target).replaceChildren(...values.map(([label,n])=>{
   const box=node('div',label);
   box.append(node('strong',fmt(n)));
   return box;
  }));
 }
 function draw(){
  const m=Number(clock.value),motion=[];
  $('time').textContent=time(m);
  let atWork=0,out=0,back=0;
  for(const [start,end,walk,n] of flows){
   if(m>=start&&m<end)atWork+=n;
   if(m>=start-walk&&m<start){
    out+=n;
    motion.push({n,direction:1,fraction:(m-start+walk)/walk});
   }
   if(m>=end&&m<end+walk){
    back+=n;
    motion.push({n,direction:-1,fraction:(end+walk-m)/walk});
   }
  }
  const shopping=m>=quick[2]&&m<quick[2]+60;
  if(shopping&&(local.shoppers??local.bought)){
   const phase=(m-quick[2])/60;
   motion.push({shop:true,n:local.shoppers??local.bought,direction:phase<.5?1:-1,fraction:1-Math.abs(phase*2-1)});
  }
  $('activity').textContent='在岗 '+fmt(atWork)+' 人';
  $('out').textContent='上班途中 '+fmt(out);
  $('back').textContent='返程 '+fmt(back);
  $('shopping').textContent=shopping?'采购时段':'采购 '+time(quick[2]);
  $('shopping').className=shopping?'active':'';
  paint($('stage'),m,motion);
 }
 function setMinute(m){clock.value=m;draw()}
 function details(){
  const r=local;
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(tab===b.dataset.tab));
  $('local').hidden=tab==='routes';
  $('trips').hidden=tab!=='routes';
  if(tab==='jobs')stats('local',[
   ['常住人口',r.population],['家庭户数',r.households],[r.jobs==null?'规划岗位':'岗位数',r.jobs??r.planned],
   ['开局就业',r.employed],['当前就业',r.employedNow],['今日出勤',r.worked],
   ['今日新聘',r.newHires],['求职人数',r.jobseekers],['学生',r.students],['退休',r.retired],
   ['未成年',r.minor],['今日收入',r.earned]]);
  if(tab==='career')stats('local',[
   ['实际出勤',r.worked],['今日轮休',r.resting],['资金不足',r.underfunded],['通勤不可达',r.unreachable],
   ['跨点出勤',r.crossSettlement],['计薪班次',r.paidShifts],['入职',r.newHires],
   ['晋升',r.promotions],['调岗',r.transfers],['离职',r.separations],['培训',r.trained],['未求职',r.inactive]]);
  if(tab==='meals')stats('local',[
   ['采购户数',r.shoppers],['营养餐包',r.bought],['进餐人数',r.fedPeople],['缺口（份）',r.unmet],
   ['采购支出',r.spent],['今日收入',r.earned],['实供（份）',r.portions],['未进餐人数',r.hungry],
   ['余粮（份）',r.pantry],['钱不足（份）',r.unaffordable],['售罄（包）',r.soldOut],['缺货（份）',r.stockGap],
   ['互助餐（份）',r.sharedPortions],['赠餐家庭',r.donorHomes],['加购赠餐（包）',r.giftPacks],
   ['生产税',r.productionTax],['居民返还',r.residentReturn],['获返还家庭',r.relievedHomes]]);
  if(tab==='routes'){
   $('tripList').replaceChildren(...flows.slice(tripPage*3,tripPage*3+3).map(([start,end,walk,n,id])=>{
    const line=node('div',''),dest=index.get(id);
    const btn=node('button',time(start)+'–'+time(end)+' · '+walk+' 分 · '+fmt(n)+' 人');
    btn.onclick=()=>setMinute(start-Math.ceil(walk/2));
    const link=node('button',(dest?.name??id)+(dest&&dest!==local?' ↗':''));
    link.disabled=!dest||dest===local;
   link.title=dest?dest.city+' / '+dest.district+' / '+dest.name:id;
    link.onclick=()=>jump(dest);
    line.append(btn,link);
    return line;
   }));
   if(!flows.length)$('tripList').textContent='今日无人出勤';
   $('tripPage').textContent=(tripPage+1)+' / '+Math.max(1,Math.ceil(flows.length/3));
   $('tripPrev').disabled=!tripPage;
   $('tripNext').disabled=(tripPage+1)*3>=flows.length;
  }
 }
 function select(r,reset=false){
  local=r;tripPage=0;
  $('place').textContent=r.name;
  $('detail').textContent=r.city+' / '+r.district+' · '+r.center.map(n=>n.toFixed(2)).join(', ');
  $('day').textContent=(r.day?'第 '+r.day+' 天 · ':'')+'离线模拟';
  flows=r.flows.filter(f=>f[3]>0).sort((a,b)=>a[0]-b[0]||b[3]-a[3]);
  let last=1080,min=Infinity,max=0;
  for(const [,end,walk] of flows){
   min=Math.min(min,walk);max=Math.max(max,walk);
   last=Math.max(last,end+walk);
  }
  const [start,end,walk]=flows[0]??[480,720,30];
  quick=[start-Math.ceil(walk/2),end+Math.floor(walk/2),last];
  $('duration').textContent=(r.legacy?'估算单程 ':'步行单程 ')+(max?(min===max?max:min+'–'+max)+' 分钟':'—');
  $('scale').textContent='按居住地统计 · 图标仅示意，不代表真人或实际路网。'+(r.legacy?'旧版按半小时估算。':'采购按最迟返家时间估算。');
  details();
  if(reset)setMinute(quick[0]);else draw();
 }
 function list(){
  $('list').replaceChildren(...hits.slice(page*size,(page+1)*size).map(r=>{
   const b=node('button',r.name);
   b.append(node('small',r.city+' · '+r.district));
   b.setAttribute('aria-pressed',String(local===r));
   b.onclick=()=>{select(r);list();close()};
   return b;
  }));
  $('page').textContent=hits.length?(page+1)+' / '+Math.ceil(hits.length/size):'0 / 0';
  $('prev').disabled=!page;
  $('next').disabled=(page+1)*size>=hits.length;
 }
 function jump(r){
  if(!hits.includes(r)){input.value='';search()}
  page=Math.floor(hits.indexOf(r)/size);
  select(r);list();close();
 }
 function search(){
  const terms=input.value.trim().toLowerCase().split(/\s+/);
  hits=input.value.trim()?rows.filter((_,i)=>terms.every(t=>words[i].includes(t))):rows;
  page=0;
  $('count').textContent=fmt(hits.length)+' 个聚居点';
  const sum=k=>hits.reduce((n,r)=>n+r[k],0);
  stats('summary',[['人口',sum('population')],['出勤',sum('worked')],['营养餐包',sum('bought')],['缺口（份）',sum('unmet')]]);
  $('empty').hidden=!!hits.length;
  $('scene').hidden=!hits.length;
  if(hits.length)select(hits[0],true);
  list();
 }
 function close(){
  if(!hits.length){input.value='';search()}
  $('directory').classList.remove('open');
 }
 $('open').onclick=()=>{$('directory').classList.add('open');input.focus()};
 $('close').onclick=close;
 input.oninput=search;
 input.onkeydown=e=>{if(e.key==='Enter'&&hits.length)close();if(e.key==='Escape')close()};
 $('reset').onclick=()=>{input.value='';search()};
 $('prev').onclick=()=>{page--;list()};
 $('next').onclick=()=>{page++;list()};
 $('tripPrev').onclick=()=>{tripPage--;details()};
 $('tripNext').onclick=()=>{tripPage++;details()};
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;details()};
 for(const b of document.querySelectorAll('[data-quick]'))b.onclick=()=>setMinute(Math.min(1439,quick[+b.dataset.quick]+(b.dataset.quick==='2'?15:0)));
 clock.oninput=draw;
 $('play').onclick=()=>{
  if(timer!==null){clearInterval(timer);timer=null}
  else timer=setInterval(()=>setMinute((Number(clock.value)+1)%1440),300);
  $('play').textContent=timer===null?'播放':'暂停';
 };
 search();
 window.addEventListener('resize',draw);
}

export function streetHtml(rows){
 if(!Array.isArray(rows)||!rows.length)throw new TypeError('missing settlement rows');
 const ids=new Set();
 const payload=JSON.stringify(rows.map(row=>publicRow(row,ids))).replaceAll('<','\\u003c');
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>全国居民工作日 · 街面模拟</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#193834;background:#eef1ec;font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
h1,h2,p{margin:0}h1{font-size:19px}h2{font-size:21px}small,#detail,#scale,#count{color:#5d706c;font-size:12px}
input,button{min-width:0;font:inherit;color:inherit;border:0;border-radius:8px;background:#eff3f0;padding:7px 12px}
button{cursor:pointer;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-weight:600}
button:disabled{opacity:.45;cursor:default}button:not(:disabled):hover{background:#cee9dc;color:#143c35}
button[aria-pressed=true],#play,#open{background:#136352;color:white}
[hidden]{display:none!important}
main{height:100dvh;min-height:680px;max-width:1580px;margin:auto;padding:14px 20px 18px;display:flex;flex-direction:column;gap:12px}
header,nav,.line{display:flex;align-items:center;gap:8px}header{height:34px}
header svg{flex:none}#day{margin-left:auto;color:#44625b;font-size:13px}
#open,#close{display:none}
.layout{flex:1;min-height:0;display:grid;grid-template-columns:clamp(250px,22vw,318px) minmax(0,1fr);gap:16px}
aside,article{border-radius:16px;background:white;box-shadow:0 1px 4px #123d330c}
aside,#scene,article{min-height:0;display:flex;flex-direction:column;gap:10px}
aside{padding:16px}#search{width:100%;background:#f5f7f5;border:1px solid #ccd7d3;padding:10px;font-size:15px}
.line{justify-content:space-between}#reset{padding:4px 8px;font-size:12px}
.metrics{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px 12px;font-size:12px;color:#60716b}
strong{font-size:clamp(15px,1.3vw,21px);font-weight:680;display:block;color:#193834}
#summary{background:#133e37;color:#c3dfd4;grid-template-columns:1fr 1fr;border-radius:11px;padding:12px}
#summary strong{color:#fff;font-size:17px}
#list{display:grid;grid-template-rows:repeat(6,1fr);gap:3px;flex:1;min-height:0}
#list button{display:block;text-align:left;padding:2px 10px;background:white;font-size:15px}
#list small{display:block;font-weight:400;overflow:hidden;text-overflow:ellipsis}
#list button[aria-pressed=true]{color:#105749;background:#e1f0e7;box-shadow:inset 3px 0 #136352}
#list button:hover{background:#f4f6f2}
#empty{align-self:center;text-align:center;padding:32px}
#scene{gap:12px}article{padding:14px 18px}
#view{flex:1}#place,#detail{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#detail{flex:1}
#duration{font-size:13px;color:#136352;font-weight:bold}
canvas{display:block;width:100%;height:0;flex:1;min-height:165px;border-radius:10px}
#legend{display:flex;align-items:center;gap:20px;font-weight:600}
#legend span:before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;background:#136352}
#legend #out:before{background:#135ca3}#legend #back:before{background:#b94426}
#legend #shopping:before{background:#c28327}#shopping.active{color:#a66718}
#time{font-weight:700;font-size:25px;letter-spacing:-.6px}
#clock{width:100%;margin:0;accent-color:#136352;padding:0;cursor:ew-resize}
#play{margin-right:auto}#scale{text-align:center}
#facts{height:204px;gap:13px}
#facts nav{border-bottom:1px solid #e5ebe6;padding-bottom:9px}
#tripList>div{display:flex;justify-content:space-between;gap:5px}
#tripList button{padding:4px 8px;background:white;text-align:left;color:#136352}
#tripList button:disabled{opacity:1;color:#60716b}
#trips .line{font-size:12px}#trips .line button{padding:2px 8px}
@media(max-height:780px){main{padding:8px 14px 12px;gap:8px}aside,article{padding:10px 14px;gap:7px}#scene{gap:9px}#facts{height:185px;gap:8px}#summary{gap:5px;padding:9px}#tripList button{padding:2px 6px}}
@media(max-width:1000px){.metrics{grid-template-columns:repeat(4,minmax(0,1fr))}#facts{height:230px}#legend{gap:10px;font-size:12px}#detail{display:none}}
@media(max-width:840px){
 main{padding:10px;min-height:690px;gap:9px}
 .layout{display:flex}#scene{width:100%;min-width:0}
 #directory{display:none}#directory.open{display:flex;position:fixed;inset:6px;z-index:3;box-shadow:0 0 0 40px #10292388;overflow:auto}
 #directory.open #list{min-height:260px}
 #close,#open{display:block}#open{font-size:13px;padding:7px 10px}
 #search{font-size:16px}#detail{display:block}#view{padding:10px;gap:8px}
 h1{font-size:16px}h2{font-size:17px}#day{font-size:11px}
 #legend{display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:13px}
 #scale{font-size:11px;text-align:left}
 #facts{padding:11px;gap:8px;height:228px}#facts nav{gap:6px;padding-bottom:7px}
 .metrics{gap:6px}
 button{padding:7px 10px}nav{gap:5px}#time{font-size:22px}
 #tripList button{font-size:13px;padding:5px 3px}
}
@media(max-width:600px){
 #detail{display:none}#duration{font-size:12px}main{padding:8px}
 #facts{height:248px}.metrics{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
 strong{font-size:15px}#facts nav button{flex:1;padding:7px 1px;font-size:13px}
}
@media(max-width:360px){main{padding:5px}h1{font-size:14px}button{padding:6px}#day{font-size:10px}#scale{font-size:10px}}
</style><body><main>
<header><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="8" fill="#136352"/><path fill="#f8e4aa" d="M6 23V12l5-4 5 4v11zm12 0V6h6v17z"/><path fill="#136352" d="M10 23v-6h3v6zm10-11V9h2v3zm0 5v-3h2v3z"/></svg>
<h1>全国居民工作日</h1><span id="day"></span><button id="open">选地点</button></header>
<div class="layout">
<aside id="directory">
<div class="line"><b>地点检索</b><button id="close">返回街面</button></div>
<input type="search" id="search" aria-label="检索地点" placeholder="城市、区、聚居点或编号">
<div class="line"><span id="count"></span><button id="reset">查看全国</button></div>
<div id="summary" class="metrics"></div>
<div id="list"></div>
<div class="line"><button id="prev">上一页</button><span id="page"></span><button id="next">下一页</button></div>
</aside>
<p id="empty" hidden>没有匹配的聚居点，请调整检索条件。</p>
<section id="scene"><article id="view">
<div class="line"><h2 id="place"></h2><span id="detail"></span><span id="duration"></span></div>
<canvas id="stage" aria-label="居住地、食品店和工作地的模拟街景"></canvas>
<div id="legend"><span id="activity"></span><span id="out"></span><span id="back"></span><span id="shopping"></span></div>
<nav><output id="time" for="clock"></output><button id="play">播放</button>
<button data-quick="0">上班</button><button data-quick="1">返程</button><button data-quick="2">采购</button></nav>
<input id="clock" type="range" min="0" max="1439" step="1" value="465" aria-label="一天中的分钟">
<p id="scale"></p></article>
<article id="facts">
<nav><button data-tab="jobs">人口就业</button><button data-tab="career">职工动态</button><button data-tab="routes">班次去向</button><button data-tab="meals">家庭就餐</button></nav>
<div id="local" class="metrics"></div>
<div id="trips" hidden><div class="line"><span>班次 · 单程 · 人数</span><button id="tripPrev">上一页</button><span id="tripPage"></span><button id="tripNext">下一页</button></div>
<div id="tripList"></div><small>点班次查看途中，点异地工作地跳转。按居住点统计。</small></div>
</article></section></div></main>
<script type="application/json" id="data">${payload}</script><script>(${runStreet.toString()})(${paint.toString()});</script></body></html>`;
}
