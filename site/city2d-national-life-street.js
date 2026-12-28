// The district panel and standalone street export share the same scene.
import {streetSchedule,streetMotion} from './city2d-national-life-motion.js';
export {streetSchedule,streetMotion};

// Draw in CSS pixels at the device scale. Recompose geometry for narrow screens
// so labels and the distance between doors remain readable.
export function paintStreet(canvas,minute,motion,buses,withStops){
 const markers=[];
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(canvas.ownerDocument?.defaultView?.devicePixelRatio||globalThis.devicePixelRatio||1,2);
 if(!w||!h)return;
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 }
 const c=canvas.getContext('2d');
 if(!c)return markers;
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
 if(withStops)for(const f of [.25,.75]){
  const x=doors[0]+f*(doors[2]-doors[0]);
  rect(x-1,ground+3,3,25,'#435968');
  rect(x-9,ground-6,19,17,'#0b6467');
  c.fillStyle='#fff';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText('站',x,ground+7);
 }
 // Area of an icon does not encode a person. Keep at least one per visible
 // activity and anchor each cluster to its own elapsed fraction of the trip.
 const dinner=motion.some(g=>g.meal);
 const limit=Math.max(dinner?5:0,Math.floor(w/36)),total=motion.reduce((n,r)=>n+r.n,0);
 const colors={market:'#218260',restaurant:'#955596',community:'#b74946'};
 // Reserve one marker for each active dinner group, even alongside a
 // large pack-pickup queue. Preserve the cursor keys for all other trips.
 const priority=g=>!dinner?0:g.meal?2:g.shop?1:0;
 const sorted=[...motion].sort((a,b)=>priority(b)-priority(a)||b.n-a.n);
 const reserved=dinner?Math.min(limit,sorted.length):0;
 const tones=[['#195c9c','#23517a','#2976a6','#236587'],['#ae4327','#ce663d','#a23a21','#bf4b30']];
 let index=0;
 for(const [iGroup,r] of sorted.entries()){
  const room=dinner?limit-index-Math.max(0,reserved-iGroup-1):limit;
  const cycling=r.meal==='courier';
  const count=cycling?1:Math.min(room,r.n,Math.max(1,Math.round(limit*r.n/total)));
  for(let i=0;i<count&&index<limit;i++,index++){
   const spread=r.station ? .035 : Math.min(r.fraction,1-r.fraction,.26);
   const offset=(i-(count-1)/2+Math.sin(index*37)*.27)*2/count;
   const fraction=r.fraction+(cycling?0:offset*spread);
   const x=doors[0]+fraction*(doors[r.shop?1:2]-doors[0]);
   const y=cycling?h*.9:ground+(h*.91-ground)*(.38+.205*(index%3)+Math.sin(index*43)*.052);
   const size=Math.max(.69,Math.min(1.15,h/255))*(.92+Math.cos(index*23)*.09);
   const step=Math.sin(minute*2+index)*2.3;
   markers.push({x,y:y-7,w:cycling?20:14,h:21,group:r.group});
   c.save();c.translate(x,y);c.scale(size*r.direction,size);
   if(cycling){
    for(const a of [-10,10]){dot(a,0,6,'#203644');dot(a,0,4,'#ede6cb')}
    shape([[-10,0],[0,-8],[10,0],[0,-3]],'#0d675c');
    rect(7,-12,2,13,'#203644');rect(4,-12,7,2,'#203644');
    rect(-17,-17,11,10,'#f7ad35');rect(-17,-14,11,2,'#fff7d4');
    rect(-5,-16,9,10,'#14534b');rect(1,-14,7,3,'#14534b');
    rect(-2,-7,3,7+step,'#273246');dot(1,-20,4,'#e3ad7e');
    rect(-4,-24,11,4,'#f7ad35');
    c.restore();continue;
   }
   dot(0,5,5,'#1d243b29');
   rect(-3+step,0,2,6,'#203342');rect(2-step,0,2,6,'#203342');
   rect(-4,-9,8,10,r.shop?(colors[r.meal]??'#c28327'):tones[r.direction===1?0:1][index%4]);
   rect(-6,-8,3,7,'#30455a');
   dot(0,-13,4,index%2?'#303e49':'#513c33');
   if(index%3===0)dot(-3,-11,2.5,'#303e49');
   dot(1,-12,3.3,index%2?'#ffd8a7':'#e6aa7a');
   if(index%4===2)rect(-4,-17,9,3,'#ffba62');
   if(r.shop&&r.meal!=='restaurant')rect(4,-4,6,7,r.meal==='community'?'#fff3da':'#8c551d');
   c.restore();
  }
 }
 // One icon for groups sharing the same departure and arrival thresholds.
 for(const bus of buses.values()){
  const x=doors[0]+bus.fraction*(doors[2]-doors[0]),s=Math.min(1.3,w/410,h/207);
  markers.push({x,y:h*.96-17*s,w:47*s,h:20*s,group:bus.group});
  c.save();c.translate(x,h*.96);c.scale(s*bus.direction,s);
  rect(-47,-34,94,31,'#0a5b64');
  rect(-43,-38,83,4,'#e3efdc');
  rect(-47,-13,94,7,'#fbb44a');
  for(let i=0;i<5;i++){
   const a=-43+14*i;
   rect(a,-30,12,14,'#bde6e8');
   if(i<bus.n){dot(a+6,-24,3,'#d39466');rect(a+2,-22,8,6,'#2b527c')}
  }
  rect(28,-30,15,26,'#a0d2d9');rect(34,-30,2,26,'#123c4b');
  rect(44,-15,4,5,'#fff4bd');
  for(const a of [-30,27]){dot(a,-4,7,'#22333a');dot(a,-4,3,'#abbac0')}
  c.restore();
 }
 return markers;
}

const mounts=new WeakMap();
const format=new Intl.NumberFormat('zh-CN');
const count=n=>Number.isSafeInteger(n)&&n>=0;
const time=m=>[Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':');
const text=x=>typeof x==='string'&&x.length<=160&&x.trim().length>0;

const channels=['workMeals','schoolMeals','homeCooked','restaurantMeals','deliveryMeals','deliveries',
 'communityMeals','mealOrders','mealSales','mealAid','aidHomes','packSales'];
const incomeFields=['pensions','incomeSupport','contributions'];
const income=r=>incomeFields.some(k=>Object.hasOwn(r,k));
function validIncome(r){
 return [...incomeFields,'retired','households','earned'].every(k=>count(r[k]))&&
  r.pensions<=6*r.retired&&r.incomeSupport<=20*r.households&&r.contributions<=20*r.households&&r.contributions<=r.earned;
}
const dining=r=>channels.some(k=>Object.hasOwn(r,k));
function validDining(r){
 return channels.every(k=>count(r[k]))&&[r.spent,r.households,r.bought,r.packSales+r.mealSales].every(count)&&
  r.packSales>=r.bought*15&&r.packSales<=r.bought*24&&r.packSales+r.mealSales===r.spent+r.mealAid&&
  r.workMeals<=r.worked&&r.schoolMeals<=r.population&&
  r.deliveries<=r.mealOrders&&r.deliveries<=r.deliveryMeals&&r.deliveryMeals<=4*r.deliveries&&
  r.aidHomes<=r.households&&r.aidHomes<=r.mealAid&&r.mealAid<=64*r.aidHomes&&r.mealOrders<=r.households&&r.homeCooked%2===0;
}

// The host authenticates the report. Validate the reduced, minute-rounded
// shape before using array offsets. Equal adjacent thresholds are legitimate.
function validPlace(r,day){
 if(!r||r.day!==day||(income(r)&&!validIncome(r))||(dining(r)&&!validDining(r))||![r.id,r.name,r.districtId].every(text)||
  ![r.population,r.worked,r.shoppers,r.busRiders,r.walkOnly,r.shopWalk].every(count)||
  r.shopWalk<1||r.shopWalk>20||r.worked>r.population||r.shoppers>r.population||
  r.walkOnly+r.busRiders!==r.worked||![r.flows,r.rides,r.visits].every(Array.isArray))return false;
 const remaining=[];
 let workers=0,passengers=0,buyers=0;
 for(const f of r.flows){
  if(!Array.isArray(f)||f.length!==5||!f.slice(0,4).every(count)||!text(f[4])||
   f[2]===0||f[0]<f[2]||f[1]<=f[0]||f[1]+f[2]>1440)return false;
  remaining.push(f[3]);workers+=f[3];
 }
 const leg=l=>Array.isArray(l)&&l.length===5&&l.every((m,i)=>count(m)&&m<=1440&&(!i||m>=l[i-1]));
 for(const ride of r.rides){
  if(!Array.isArray(ride)||ride.length!==4)return false;
  const [i,n,out,back]=ride;
  if(!count(i)||i>=remaining.length||!count(n)||!n||remaining[i]<n||!leg(out)||!leg(back)||
   out[4]>r.flows[i][0]||back[0]!==r.flows[i][1])return false;
  remaining[i]-=n;passengers+=n;
 }
 for(const v of r.visits){
  if(!Array.isArray(v)||v.length!==2||!v.every(count)||v[0]>1380||!v[1])return false;
  buyers+=v[1];
 }
 if(r.mealVisits!==undefined){
  if(!Array.isArray(r.mealVisits)||r.mealVisits.length!==2||!dining(r))return false;
  let markets=0,diners=0,pickups=0,orders=0;
  for(const [i,v] of r.mealVisits.entries()){
   if(!Array.isArray(v)||v.length!==6||!v.every(count)||v[0]!==1020+i*60||v[5]>v[4]||v[4]-v[5]>v[5]||v[5]>r.worked||
    v[1]+v[2]+v[3]+v[4]>r.population)return false;
   markets+=v[1];diners+=v[2];pickups+=v[3];orders+=v[4];
  }
  const tables=r.mealOrders-markets-pickups-orders;
  if(markets+diners+pickups+orders>r.population||orders!==r.deliveries||r.homeCooked<markets*2||r.homeCooked>markets*8||
   r.communityMeals<pickups||r.communityMeals>4*pickups||tables<0||r.restaurantMeals<tables||
   r.restaurantMeals>diners||diners>4*tables)return false;
 }
 return workers===r.worked&&buyers===r.shoppers&&passengers===r.busRiders;
}

// Use the middle of each real walking interval. If everyone rides, jump
// to the bus journey instead of a hypothetical walk at that shift.
function jumps(r,schedule){
 const out=[],back=[];
 for(const [start,end,walk,,,walkers] of schedule.flows)if(walkers){
  out.push(start-Math.ceil(walk/2));back.push(end+Math.floor(walk/2));
 }
 for(const [,,a,b] of r.rides){
  if(a[0]<a[4])out.push(a[2]<a[3]?a[2]:a[0]);
  if(b[0]<b[4])back.push(b[2]<b[3]?b[2]:b[0]);
 }
 const times=values=>[...new Set(values)].sort((a,b)=>a-b);
 const meal=[],courier=[];
 for(const [start,market,restaurant,community,orders,first] of r.mealVisits??[]){
  if(market||restaurant||community)meal.push(start);
  if(first)courier.push(start);
  if(orders>first)courier.push(start+30);
 }
 return {out:times(out),back:times(back),shop:times(r.visits.map(v=>v[0])),bus:schedule.stops,meal,courier};
}

export function mountNationalLifeStreet(host,day,places,readHousehold=null,readTraveller=null,initial=null){
 mounts.get(host)?.();
 const doc=host.ownerDocument,view=doc.defaultView;
 const element=(parent,tag,part,label,style)=>{
  const e=doc.createElement(tag);
  if(part)e.dataset.street=part;
  if(label!=null)e.textContent=label;
  if(style)Object.assign(e.style,style);
  parent.append(e);
  return e;
 };
 const root=element(host,'section',null,null,{
  background:'#f4f7f3',color:'#1b3c37',padding:'12px',border:'1px solid #cadbd4',borderRadius:'14px',
  boxSizing:'border-box',minWidth:'0',maxWidth:'100%',overflowWrap:'anywhere',font:'14px/1.5 system-ui,sans-serif',
  fontVariantNumeric:'tabular-nums',textAlign:'left',display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:'9px'
 });
 root.dataset.lifeStreet='';
 root.setAttribute('aria-label','聚居点街面回放');
 let timer,observer,family;
 function stop(){
  if(timer==null)return;
  view.clearInterval(timer);timer=null;
  play.textContent='播放';play.setAttribute('aria-pressed','false');
 }
 function dispose(){
  stop();family?.clear();observer?.disconnect();root.remove();
  if(mounts.get(host)===dispose)mounts.delete(host);
 }
 mounts.set(host,dispose);
 if(!count(day)||!Array.isArray(places)||!places.length||!places.every(r=>validPlace(r,day)&&r.districtId===places[0].districtId)||
  new Set(places.map(r=>r.id)).size!==places.length){
  root.textContent='暂无可回放的完整街面数据';
  return dispose;
 }
 const fmt=n=>count(n)?format.format(n):'—';
 const muted={fontSize:'12px',color:'#465f57'};
 const control={minWidth:'0',minHeight:'38px',padding:'5px 8px',borderRadius:'8px',border:'1px solid #a8c5b9',
  background:'#fff',color:'#17453b',font:'inherit',cursor:'pointer',boxSizing:'border-box',touchAction:'manipulation'};
 const row={display:'flex',alignItems:'center',gap:'8px',flexWrap:'wrap'};
 element(root,'strong',null,'第 '+day+' 天 · 街面分组模拟',{fontSize:'16px'});
 element(root,'span',null,'按居住地汇总，不含个人数据。非实时画面或正式记录，图示不代表实际路网和人数。',muted);
 const select=element(root,'select','place',null,{...control,width:'100%',fontSize:'16px'});
 select.setAttribute('aria-label','选择聚居点');
 for(const r of places)element(select,'option',null,r.name+' · '+r.id).value=r.id;
 const summary=element(root,'div','summary');
 const canvas=element(root,'canvas','scene',null,{display:'block',width:'100%',height:'clamp(173px,25vh,286px)',borderRadius:'10px'});
 canvas.setAttribute('role','img');
 const following=typeof readHousehold==='function'?element(root,'div','following',null,{
  background:'#154e49',color:'#fff',padding:'8px 10px',fontWeight:'600',borderRadius:'8px',display:'none'
 }):null;
 const controls=element(root,'div',null,null,row);
 const clock=element(controls,'output','clock',null,{fontSize:'21px',fontWeight:'700'});
 clock.setAttribute('aria-live','off');
 const play=element(controls,'button','play','播放',{...control,background:'#145b50',color:'#fff',minWidth:'60px'});
 play.type='button';play.setAttribute('aria-pressed','false');
 element(controls,'span',null,'每秒 5 分钟',muted);
 const slider=element(root,'input','minute',null,{width:'100%',minWidth:'0',height:'26px',margin:'0',accentColor:'#145b50'});
 slider.type='range';slider.min='0';slider.max='1439';slider.step='1';
 slider.setAttribute('aria-label','回放时间');
 const shortcuts=element(root,'div',null,null,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(54px,1fr))',gap:'5px'});
 const buttons={};
 for(const [part,label] of [['out','上班'],['back','返程'],['shop','采购'],['bus','公交'],['meal','晚餐'],['courier','配送']]){
  const b=buttons[part]=element(shortcuts,'button',part,label,{...control,padding:'4px'});
  b.type='button';b.title='跳至下一次'+label;
  b.onclick=()=>{stop();const times=targets[part];show(times.find(t=>t>minute)??times[0]);picker?.shortcut(part)};
 }
 const picker=following&&typeof readTraveller==='function'?travellerPicker({root,canvas,element,control,row,muted,stop,
  selectGroup:g=>family.pick(g),cancel:()=>family.cancelTrip()}):null;
 const counts=element(root,'div','counts',null,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(84px,1fr))',gap:'5px'});
 const cells=Object.entries({atWork:'在岗',out:'步行上班',back:'步行返程',shopping:'采购',entering:'进站',waiting:'候车',
  riding:'乘车',leaving:'出站',early:'候岗',market:'买菜途中',restaurant:'堂食途中',community:'取餐途中',courier:'骑行配送'}).map(([key,label])=>{
  const cell=element(counts,'div',null,null,{...muted,padding:'5px 7px',background:'#fff',borderRadius:'6px'});
  const caption=element(cell,'span',null,label);
  const value=element(cell,'strong',null,null,{display:'block',fontSize:'16px'});
  return {key,label,value,caption,cell,extra:['market','restaurant','community','courier'].includes(key)};
 });
 const daily=element(root,'div','daily',null,{...muted,borderTop:'1px solid #cadbd4',paddingTop:'7px'});
 const payments=element(root,'div','income',null,muted);
 const changes=element(root,'div','changes',null,muted);
 const food=element(root,'details','food');
 element(food,'summary',null,'用餐渠道与实付',{cursor:'pointer',lineHeight:'38px'});
 const foodRows=element(food,'div',null,null,{display:'grid',gap:'6px',paddingBottom:'6px'});
 function meals(r){
  food.style.display=dining(r)?'':'none';
  foodRows.replaceChildren();
  if(!dining(r))return;
  element(foodRows,'div',null,'食堂午餐 · 单位 '+fmt(r.workMeals)+' 份，学校 '+fmt(r.schoolMeals)+' 份');
  element(foodRows,'div',null,'晚餐 '+fmt(r.mealOrders)+' 单 · 自炊 '+fmt(r.homeCooked)+' 份，堂食 '+fmt(r.restaurantMeals)+
   ' 份，外卖 '+fmt(r.deliveryMeals)+' 份（'+fmt(r.deliveries)+' 单），社区简餐 '+fmt(r.communityMeals)+' 份');
  element(foodRows,'div',null,'餐包 '+fmt(r.packSales)+'，其他餐食和食材 '+fmt(r.mealSales)+'，'+fmt(r.aidHomes)+
   ' 户合计抵扣 '+fmt(r.mealAid)+'，实付 '+fmt(r.spent)+' 联邦币。');
  if(r.mealVisits)element(foodRows,'small',null,'买菜、堂食和社区取餐只统计途中人数，堂食含陪同。骑行配送计入在岗，等餐顾客留在家中。餐包另计。',muted);
  else element(foodRows,'small',null,'按居住地统计购得份数。街面采购组只显示购买餐包的居民，其他用餐方式可在家庭日程查看。',muted);
 }
 let current,schedule,targets,minute;
 function show(m){
  if(!count(m)||m>=1440)return;
  minute=m;clock.textContent=time(m);slider.value=String(m);
  slider.setAttribute('aria-valuetext',time(m));
  family?.at(m);
  const scene=streetMotion(current,schedule,m);
  for(const {key,value} of cells){
   value.textContent=fmt(scene[key]);
   value.style.color=scene[key]?'#0c6153':'#677771';
  }
  canvas.setAttribute('aria-label',(picker?'选择同行居民 · ':'')+time(m)+' '+cells.filter(c=>!c.extra||current.mealVisits).map(({key,caption})=>caption.textContent+fmt(scene[key])+'人').join('，'));
  const markers=paintStreet(canvas,m,scene.motion,scene.buses,current.busRiders>0);
  picker?.update(markers??[],scene);
 }
 function choose(r){
  stop();
  current=r;schedule=streetSchedule(r);targets=jumps(r,schedule);
  family?.place(r);
  for(const c of cells){
   c.cell.style.display=c.extra&&!r.mealVisits?'none':'';
   if(c.key==='shopping')c.caption.textContent=r.mealVisits?'购买餐包':c.label;
  }
  buttons.meal.style.display=buttons.courier.style.display=r.mealVisits?'':'none';
  for(const [part,b] of Object.entries(buttons)){
   b.disabled=!targets[part].length;
   b.style.opacity=b.disabled?'.48':'1';
   b.style.cursor=b.disabled?'default':'pointer';
  }
  summary.textContent=r.name+' · '+fmt(r.population)+' 人 · '+fmt(r.households)+' 户 · 出勤 '+fmt(r.worked)+' 人';
  daily.textContent='全天 · 任职 '+fmt(r.employedNow)+' 人，求职 '+fmt(r.jobseekers)+' 人，纯步行 '+fmt(r.walkOnly)+
   ' 人，公交 '+fmt(r.busRiders)+' 人。购买餐包 '+fmt(r.shoppers)+' 户，共 '+fmt(r.bought)+' 包，未进餐 '+fmt(r.hungry)+
   ' 人。收入 '+fmt(r.earned)+'，支出 '+fmt(r.spent)+' 联邦币。';
  payments.style.display=income(r)?'':'none';
  payments.textContent=income(r)?'本地家庭 · 养老金 +'+fmt(r.pensions)+'，收入补助 +'+fmt(r.incomeSupport)+
   '，缴费 −'+fmt(r.contributions)+' 联邦币。区内统筹，各聚居点收付可不同。':'';
  buttons.shop.textContent=dining(r)?'购餐包':'采购';
  buttons.shop.title=dining(r)?'跳至下一次购买餐包':'跳至下一次采购';
  meals(r);
  changes.textContent=[r.newHires,r.promotions,r.transfers,r.separations,r.retailSupport,r.unaffordable,r.stockGap].every(count)?
   '入职 '+fmt(r.newHires)+' 人，晋升 '+fmt(r.promotions)+' 人，转岗 '+fmt(r.transfers)+' 人，离职 '+fmt(r.separations)+
   ' 人，零售服务代班 '+fmt(r.retailSupport)+' 人。因余额不足缺餐 '+fmt(r.unaffordable)+' 份，因缺货缺餐 '+fmt(r.stockGap)+' 份。':'';
  changes.style.display=changes.textContent?'':'none';
  show(minute??targets.out[0]??targets.shop[0]??480);
 }
 select.onchange=()=>{const r=places.find(r=>r.id===select.value);if(r)choose(r)};
 slider.oninput=()=>{stop();show(Number(slider.value))};
 const visible=()=>root.isConnected&&!doc.hidden&&canvas.getClientRects().length>0&&
  (!canvas.checkVisibility||canvas.checkVisibility({visibilityProperty:true}));
 play.onclick=()=>{
  if(timer!=null)return stop();
  if(!visible())return;
  play.textContent='暂停';play.setAttribute('aria-pressed','true');
  timer=view.setInterval(()=>{
   if(!root.isConnected)return dispose();
   if(!visible())return stop();
   show((minute+1)%1440);
  },200);
 };
 if(following)family=householdView({root,day,places,element,muted,control,row,fmt,readHousehold,picker,readTraveller,following,
  seek:m=>{stop();show(m)}});
 const start=initial?places.find(p=>p.id===initial.place):places[0];
 if(!start||initial&&(!family||!count(initial.local)||!initial.local||initial.local>start.population)){
  root.textContent='所选家庭暂不可查';return dispose;
 }
 select.value=start.id;choose(start);
 if(initial)void family.locate(initial.local);
 if(view.ResizeObserver){
  observer=new view.ResizeObserver(()=>{
   if(!root.isConnected)return dispose();
   if(!visible())stop();
   else show(minute);
  });
  observer.observe(canvas);
 }
 return dispose;
}

const buildings={house:'独栋','low-rise':'低层住宅','high-rise':'高层住宅'};
const ages={workingAge:'劳动年龄',retired:'退休年龄',minor:'未成年'};
const labour={employed:'在职',temporary:'代班',minor:'未成年',retired:'已退休',student:'在读',inactive:'未求职',seeking:'求职'};
const changes={continuing:'继续任职',hire:'入职',promotion:'晋升',transfer:'调岗',separation:'离职',
 training:'培训',studying:'学习',inactive:'未求职',cover:'临时代班'};
const activities={home:'在家',outbound:'上班途中',working:'在岗',returning:'返程',shopping:'采购',
 delivering:'配送外卖',workLunch:'在岗用餐',schoolLunch:'学校食堂用餐',market:'买菜',eatingOut:'餐厅堂食',collectMeal:'社区取餐',
 accompanying:'陪同家人',takeout:'等候和接收外卖',cooking:'自炊',preparing:'在家备餐',dinner:'在家用餐',homework:'在家温习',helping:'陪伴学习',rest:'轮休',cancelled:'未能出勤',study:'学习',retired:'退休生活',training:'培训',inactive:'未求职',seeking:'求职'};
const modes={home:'',work:'',cycle:'骑行',collect:'领取餐包',walk:'步行',bus:'乘车',waiting:'候车或候岗'};
const known=(map,key)=>typeof key==='string'&&Object.hasOwn(map,key);
const description=([start,,activity,mode])=>{
 if(activity==='delivering')return activities[activity]+' · 骑行'+(start%30===0?'送餐':'回站')+' · 计入带薪班次';
 const label=mode==='collect'&&activity!=='shopping'?'到店':mode==='waiting'&&activity==='takeout'?'等待':modes[mode];
 return activities[activity]+(label?' · '+label:'');
};
const orderNames={cooking:'买菜自炊',restaurant:'餐厅堂食',community:'社区简餐',delivery:'外卖'};
const orderTasks={cooking:'market',restaurant:'eatingOut',delivery:'takeout',community:'collectMeal'};
function validOrder(o,h){
 if(o===null)return true;
 if(!o||!known(orderNames,o.kind)||![o.paid,o.count,o.adult].every(count)||!o.count||
  ![1020,1080].includes(o.start)||o.end!==o.start+60)return false;
 const actor=h.members[o.adult-h.first];
 if(!actor||actor.ageGroup==='minor')return false;
 if(o.kind==='cooking')return text(o.item)&&o.count%2===0&&o.count<=8&&[5,6,7,8].includes(o.paid/o.count);
 return o.item===null&&o.count<=h.members.length&&o.paid===(o.kind==='community'?4:10)*o.count+(o.kind==='delivery'?3:0);
}

// The local number is scoped to one settlement, not an ordinal in a
// population register. Do not infer identity, residence or purchasing power.
function validFamily(h,day,r,local){
 if(h?.modelOnly!==true||h.day!==day||h.place!==r.id||h.district!==r.districtId||h.local!==local||
  !known(buildings,h.homeType)||!Array.isArray(h.members)||h.members.length<1||h.members.length>4||
  !count(h.first)||!h.first||h.first>local||local>=h.first+h.members.length||h.first+h.members.length-1>r.population)return false;
 const b=h.receipt;
 const extended=b&&['packSales','mealSales','mealAid','otherPortions','order'].some(k=>Object.hasOwn(b,k));
 if(extended&&(![b.packSales,b.mealSales,b.mealAid,b.otherPortions,b.packSales+b.mealSales].every(count)||
  b.mealAid>64||b.mealAid&&(b.donated||b.joint||h.closingCash)||b.packSales+b.mealSales!==b.spent+b.mealAid||!validOrder(b.order,h)))return false;
 const pooled=!!b&&(income(b)||Object.hasOwn(b,'periodIncome')||Object.hasOwn(b,'incomeDays'));
 if(pooled!==income(r))return false;
 if(pooled&&(![...incomeFields,'periodIncome','incomeDays'].every(k=>count(b[k]))||
  b.incomeDays<1||b.incomeDays>30||b.contributions>Math.min(20,h.earned)||b.incomeSupport>20||
  b.pensions>6*h.members.filter(p=>p?.ageGroup==='retired').length||incomeFields.some(k=>b[k]>r[k])))return false;
 const cashIncome=h.earned+b?.benefit+(pooled?b.pensions+b.incomeSupport-b.contributions:0);
 if(!count(cashIncome)||pooled&&(cashIncome>b.periodIncome||b.incomeDays===1&&b.periodIncome!==cashIncome))return false;
 const packs=extended?b.packSales:b?.spent;
 if(!b||![h.closingCash,h.pantry,h.earned,h.served,b.openingCash,b.openingPantry,b.spent,b.bought,b.benefit,
  b.incoming,b.donated,b.received].every(count)||!count(b.openingCash+cashIncome)||h.closingCash!==b.openingCash+cashIncome-b.spent||
  h.pantry!==b.openingPantry+b.incoming+(extended?b.otherPortions:0)+b.received-b.donated-h.served)return false;
 const j=b.joint;
 if(j!==null&&(!j||typeof j.lead!=='boolean'||![15,18,24].includes(j.price)||!count(j.paid)||j.paid>packs||
  j.paid!==(j.lead?Math.ceil(j.price/2):Math.floor(j.price/2))))return false;
 const regular=b.bought-Number(!!j?.lead),cost=packs-(j?.paid??0);
 if(regular<0||cost<15*regular||cost>24*regular||b.incoming!==2*regular+Number(!!j)||b.donated&&b.received)return false;
 const wallets=extended||h.members.some(p=>p&&(Object.hasOwn(p,'openingPocket')||Object.hasOwn(p,'pocket')));
 let earned=0,served=0,buyers=0,opening=0,closing=0,plates=0,lunchSales=0;
 const personal=h.members.some(p=>p&&Object.hasOwn(p,'personal'));
 let deductions=0,pensions=0,support=0,returns=0,spent=0;
 for(const [index,p] of h.members.entries()){
  if(p?.local!==h.first+index||!known(ages,p.ageGroup)||!known(labour,p.labourStatus)||
   (p.event!==null&&!known(changes,p.event))||![p.occupation,p.openingOccupation].every(x=>x===null||text(x))||
   ![p.earned,p.paidShifts,p.servings,p.daysWithoutFood].every(count)||p.paidShifts>2||typeof p.buyer!=='boolean'||
   !Array.isArray(p.timeline)||!p.timeline.length||p.timeline.length>32)return false;
  if(wallets){
   if(!count(p.openingPocket)||!count(p.pocket)||p.ageGroup==='minor'&&(p.pocket||p.openingPocket))return false;
   opening+=p.openingPocket;closing+=p.pocket;
  }
  if(personal){
   if(!pooled||p.ageGroup==='minor'&&Object.hasOwn(p,'personal'))return false;
   if(p.ageGroup!=='minor'){
    const a=p.personal;
    if(!a||![a.gross,a.net,a.deduction,a.spent,a.pension,a.support,a.benefit].every(count)||
     a.gross!==p.earned||a.net+a.deduction!==a.gross||a.pension&&p.ageGroup!=='retired'||
     p.openingPocket+a.net+a.pension+a.support+a.benefit!==p.pocket+a.spent)return false;
    deductions+=a.deduction;pensions+=a.pension;support+=a.support;returns+=a.benefit;spent+=a.spent;
   }
  }
  if(extended?![null,'work','school'].includes(p.lunch):p.lunch!=null)return false;
  if(p.lunch&&!p.servings||p.lunch==='school'&&!['minor','student'].includes(p.labourStatus))return false;
  const order=extended?b.order:null;
  const expected=order?.kind==='restaurant'?(p.ageGroup==='minor'&&p.lunch?'accompanying':'eatingOut'):
   order?.adult===p.local?orderTasks[order.kind]:null;
  let end=0,work=0,shop=0,lunch=0,orderedMinutes=0;
  let shiftStart=null,shiftEnd=0,delivered=false;
  for(const segment of p.timeline){
   if(!Array.isArray(segment)||segment.length!==4)return false;
   const [start,to,activity,mode]=segment;
   if(start!==end||!count(to)||to<=start||to>1440||!known(activities,activity)||(mode!==null&&!known(modes,mode)))return false;
   if((activity==='delivering')!==(mode==='cycle'))return false;
   if(activity==='delivering'){
    const job=p.work;
    if(!extended||!r.mealVisits||p.paidShifts!==2||p.ageGroup!=='workingAge'||p.occupation!=='快递员'||
     !['employed','temporary'].includes(p.labourStatus)||job?.sector!==8||job.role!==2||
     !count(job.unitIndex)||job.unitIndex%3!==2||job.destination!==h.place||
     start<1020||to>1140||start%30||to%30)return false;
    // Consecutive half-hour runs may share a single timeline segment.
    for(let t=start;t<to;t+=30){
     const v=r.mealVisits[Math.floor((t-1020)/60)];
     if(!(t%60?v[4]-v[5]:v[5]))return false;
    }
    delivered=true;
   }
   if(activity==='working'||activity==='workLunch'||activity==='delivering'){
    shiftStart??=start;shiftEnd=to;work+=to-start;
   }
   if(activity==='workLunch'||activity==='schoolLunch'){
    if(start!==690||to!==710||p.lunch!==(activity==='workLunch'?'work':'school'))return false;
    plates++;lunch++;lunchSales+=p.lunch==='work'?6:4;
   }
   if(activity==='accompanying'||Object.values(orderTasks).includes(activity)){
    if(activity!==expected||start!==order.start+orderedMinutes||to>order.end)return false;
    orderedMinutes+=to-start;
   }
   if(activity==='shopping')shop+=to-start;
   end=to;
  }
  if(delivered&&(![600,660].includes(shiftStart)||shiftEnd-shiftStart!==480))return false;
  if(orderedMinutes!==(expected?60:0)||lunch!==Number(!!p.lunch)||end!==1440||work!==240*p.paidShifts||shop!==(p.buyer?60:0))return false;
  earned+=p.earned;served+=p.servings;buyers+=Number(p.buyer);
 }
 if(wallets&&(opening!==b.openingCash||closing!==h.closingCash))return false;
 if(personal&&(deductions!==b.contributions||pensions!==b.pensions||support!==b.incomeSupport||
  returns!==b.benefit||spent!==b.spent))return false;
 if(extended&&(b.otherPortions!==plates+(b.order?.count??0)||b.mealSales!==lunchSales+(b.order?.paid??0)))return false;
 return earned===h.earned&&served===h.served&&buyers===Number(b.bought>0||!!j);
}

function householdView({root,day,places,element,muted,control,row,fmt,readHousehold,seek,picker,readTraveller,following}){
 const grid={display:'grid',gap:'8px',gridTemplateColumns:'minmax(0,1fr)'};
 const box=element(root,'section',null,null,{...grid,paddingTop:'10px',borderTop:'1px solid #cadbd4'});
 element(box,'strong',null,'查看模拟家庭',{fontSize:'16px'});
 element(box,'span',null,'序号只在本聚居点的生活模型内有效，与正式人口编号无关。住宅和收支仅供模拟核对。',muted);
 const fields=element(box,'div',null,null,row);
 const input=element(fields,'input','resident',null,{...control,fontSize:'16px',width:'120px',flex:'1 1 100px',cursor:'text'});
 input.type='number';input.min='1';input.step='1';input.inputMode='numeric';input.autocomplete='off';
 const button=(parent,key,label,style={})=>{
  const b=element(parent,'button',key,label,{...control,...style});b.type='button';return b;
 };
 const lookup=button(fields,'lookup','查本户',{background:'#145b50',color:'#fff'});
 const status=element(box,'div','family-status','',muted);
 status.setAttribute('role','status');
 const nav=element(box,'div',null,null,row);
 const prev=button(nav,'prev','上一户'),next=button(nav,'next','下一户'),close=button(nav,'close','关闭本户');
 const result=element(box,'div','family',null,grid);
 let place,request,display,minute,trip,updates=[];
 function cancelTrip(){
  if(!trip&&!request)return;
  clear();input.value='';
 }
 function clear(){
  const stale=request;request=null;stale?.abort();
  trip=null;picker?.reset();
  following.style.display='none';following.textContent='';
  display=null;updates=[];result.replaceChildren();status.textContent='';
  prev.disabled=true;next.disabled=true;nav.style.display='none';
  result.setAttribute('aria-busy','false');
 }
 function at(m){
  // Keep a successful household for the day, but never advance the cursor
  // of a group selected at another minute or accept an in-flight response.
  if(trip&&m!==minute){
   if(request||!display)cancelTrip();
   else {trip=null;picker.reset()}
  }
  minute=m;
  for(const update of updates)update(m);
 }
 function render(h){
  const b=h.receipt,j=b.joint;
  let tracked=h.local;
  prev.disabled=h.first===1;next.disabled=h.first+h.members.length>place.population;
  const members=h.members;
  status.textContent='本户 '+members.length+' 人 · '+buildings[h.homeType]+' · 开局已有工作 '+
   members.filter(p=>p.openingOccupation!==null).length+' 人 · 今日出勤 '+members.filter(p=>p.paidShifts>0).length+' 人';
  const budget=element(result,'div','budget',null,{...grid,background:'#e2eee6',borderRadius:'9px',padding:'10px'});
  element(budget,'strong',null,'日末结余 '+fmt(h.closingCash)+' 联邦币 · 余粮 '+fmt(h.pantry)+' 份');
  element(budget,'div',null,'日初 '+fmt(b.openingCash)+'，工资 +'+fmt(h.earned)+'，'+(income(b)?'原有补助':'补助')+' +'+fmt(b.benefit)+
   (income(b)?'，养老金 +'+fmt(b.pensions)+'，收入补助 +'+fmt(b.incomeSupport)+'，缴费 −'+fmt(b.contributions):'')+
   '，采购实付 −'+fmt(b.spent)+' 联邦币。');
  if(income(b))element(budget,'div','period-income','可支配收入 · 今天 '+fmt(h.earned+b.benefit+b.pensions+b.incomeSupport-b.contributions)+
   '，本月累计 '+fmt(b.periodIncome)+' 联邦币（已结算 '+b.incomeDays+' 天，未扣消费）。');
  const extended=Object.hasOwn(b,'otherPortions');
  if(extended){
   element(budget,'div','receipt','餐包 '+fmt(b.packSales)+'，其他餐食和食材 '+fmt(b.mealSales)+
    '，餐费抵扣 '+fmt(b.mealAid)+'，实付 '+fmt(b.spent)+' 联邦币。');
   if(b.order){
    const o=b.order;
    const jump=button(budget,'order',time(o.start)+'–'+time(o.end)+' · '+orderNames[o.kind]+
     (o.item?' · '+o.item:'')+' · '+o.count+' 份 · '+fmt(o.paid)+' 联邦币（抵扣前） · 经办居民 '+o.adult,
     {textAlign:'left',fontSize:'13px'});
    jump.onclick=()=>{tracked=o.adult;seek(o.start)};
   }
  }
  element(budget,'div',null,'日初 '+fmt(b.openingPantry)+' 份，'+(extended?'餐包实收 ':'自购实收 ')+fmt(b.incoming)+
   ' 份，'+(extended?'其他餐食和食材 '+fmt(b.otherPortions)+' 份，':'')+'获赠 '+fmt(b.received)+
   ' 份，赠出 '+fmt(b.donated)+' 份，全家进餐 '+fmt(h.served)+' 份。');
  if(j)element(budget,'div',null,'合购 · '+(j.lead?'本户主购':'本户分购')+'，整包 '+fmt(j.price)+
   ' 联邦币，本户分摊 '+fmt(j.paid)+'，已计入实付。',muted);
  if(members[0].pocket!=null){
   const note=element(budget,'details','wallet-note');
   element(note,'summary',null,'成员钱包与家庭余额如何核对',{cursor:'pointer',minHeight:'32px',lineHeight:'32px'});
   element(note,'div',null,'成员钱包之和就是家庭余额，未成年成员不另计现金。C38 模型按波兰收入分布目标校准开局钱包（基尼系数 0.249，S80/S20 为 3.63）。当天收支和月度收入分布随模拟变化，不重新分配到开局目标值，不涉及玩家账户。',muted);
  }
  element(result,'span',null,'下方活动跟随街面时钟。展开成员日程，点时段可跳转。',muted);
  const cards=element(result,'div',null,null,{...grid,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,250px),1fr))',alignItems:'start'});
  following.style.display='block';
  for(const p of members){
   let selected=p.local===h.local;
   const card=element(cards,'article','member',null,{...grid,gap:'6px',padding:'10px',borderRadius:'9px',background:'#fff',
    border:selected?'2px solid #137362':'1px solid #cedbd4'});
   card.dataset.local=String(p.local);
   if(selected)card.dataset.selected='true';
   const title='模型居民 '+p.local;
   const caption=()=>title+(selected?' · 已选':'')+' · '+(p.ageGroup==='workingAge'?labour[p.labourStatus]:ages[p.ageGroup]);
   const name=element(card,'strong',null,caption());
   const now=element(card,'div','now',null,{fontWeight:'600',color:'#106255'});
   element(card,'div',null,'开局岗位 '+(p.openingOccupation??'无')+' · 今日岗位 '+(p.occupation??'无')+
    (p.event?'（'+changes[p.event]+'）':''));
   if(p.labourStatus==='temporary'&&place.retailSupport>0)
    element(card,'div',null,'轮休代班 · 门店服务一班，原员工保留岗位',muted);
   if(p.work){
    const worksite=places.find(x=>x.id===p.work.destination);
    if(!worksite||!p.occupation||![p.work.name,p.work.industry,p.work.duty].every(text)||
     ![12,14,16,18,20].includes(p.work.pay)||p.work.pay*p.paidShifts!==p.earned)throw Error('invalid model job');
    const box=element(card,'div','work',null,{...grid,gap:'2px',background:'#f2f6f4',borderRadius:'7px',padding:'8px'});
    element(box,'strong',null,p.work.name);
    element(box,'div',null,p.work.industry+' · '+p.work.duty+' · 每班 '+fmt(p.work.pay)+' 联邦币',muted);
    element(box,'div',null,'工作地 '+worksite.name+(worksite.id===h.place?' · 本地':' · 跨聚居点'),muted);
   }
   if(p.openingWork&&p.openingWork.name!==p.work?.name&&text(p.openingWork.name))
    element(card,'div',null,'开局单位 '+p.openingWork.name,muted);
   if(p.pocket!=null)element(card,'div','pocket',p.ageGroup==='minor'?'未成年 · 钱包 0，开支由家庭承担':
    '钱包 · 日初 '+fmt(p.openingPocket)+' → 日末 '+fmt(p.pocket)+' 联邦币',muted);
   if(p.personal){
    const a=p.personal;
    element(card,'div','personal-pay','应发 '+fmt(a.gross)+' · 缴费 '+fmt(a.deduction)+' · 到账 '+fmt(a.net)+' 联邦币');
    element(card,'div','personal-expenses','养老金 '+fmt(a.pension)+' · 补助 '+fmt(a.support)+' · 返还 '+fmt(a.benefit)+
     ' · 分担餐费 '+fmt(a.spent),muted);
   }
   if(p.lunch)element(card,'div','lunch','11:30–11:50 · '+(p.lunch==='work'?'单位食堂 · 计入带薪班次':'学校食堂'),muted);
   element(card,'div',null,'出勤 '+p.paidShifts+' 班 · 工资 '+fmt(p.earned)+' 联邦币 · 进餐 '+p.servings+' 份'+
    (p.buyer?' · 负责采购餐包':'')+(p.daysWithoutFood?' · 连续 '+p.daysWithoutFood+' 天未进餐':''),muted);
   const details=element(card,'details');details.open=selected;
   element(details,'summary',null,'查看全天日程',{cursor:'pointer',minHeight:'36px',lineHeight:'36px'});
   const list=element(details,'div',null,null,{...grid,gap:'4px'});
   // A run can span consecutive orders. Expand only the confirmed riding
   // intervals for the clock. Never turn the rest of the shift into trips.
   const timeline=p.timeline.flatMap(s=>s[2]!=='delivering'?[s]:
    Array.from({length:(s[1]-s[0])/15},(_,i)=>[s[0]+i*15,s[0]+(i+1)*15,s[2],s[3]]));
   const segments=timeline.map(s=>{
    const label=time(s[0])+'–'+time(s[1])+'  '+description(s);
    const jump=button(list,'segment',label,{fontSize:'13px',textAlign:'left',padding:'5px'});
    jump.dataset.minute=String(s[0]);jump.setAttribute('aria-label',title+' '+label);
    jump.onclick=()=>{tracked=p.local;seek(s[0])};
    return jump;
   });
   let previous=-1;
   updates.push(m=>{
    const i=timeline.findIndex(s=>s[1]>m);
    if(selected!==(tracked===p.local)){
     selected=tracked===p.local;
     card.style.border=selected?'2px solid #137362':'1px solid #cedbd4';
     if(selected)card.dataset.selected='true';else delete card.dataset.selected;
     name.textContent=caption();
    }
    now.textContent=time(m)+' · '+description(timeline[i]);
    if(selected)following.textContent='跟随 '+title+' · '+now.textContent;
    if(i===previous)return;
    if(previous>=0){
     segments[previous].style.background='#fff';
     segments[previous].removeAttribute('aria-current');
    }
    segments[i].style.background='#dff1e6';segments[i].setAttribute('aria-current','time');previous=i;
   });
  }
  at(minute);
 }
 async function load(local,group=null,after=0){
  const previous=after?display:null;
  clear();
  if(!group&&(!count(local)||local<1||local>place.population)){
   status.textContent='请输入 1 至 '+place.population+' 之间的整数。';
   return;
  }
  input.value=group?'':String(local);
  const pending=request=new AbortController(),target=place,atMinute=minute;
  if(group){
   trip=group;
   picker.message('正在查找 '+time(minute)+' 的同行居民…');
  }
  nav.style.display='flex';status.textContent='正在读取本户日程…';result.setAttribute('aria-busy','true');
  try{
   const h=group?await readTraveller({place:target.id,minute:atMinute,group:group.key,after,signal:pending.signal}):
    await readHousehold(target.id,local,pending.signal);
   if(request!==pending||!root.isConnected)return;
   if(group&&h===null){
    if(previous){
     display=previous;input.value=String(previous.local);render(previous);
     picker.message('同组已到末尾，仍显示模型居民 '+previous.local+'。');
    }else{
     clear();trip=group;picker.message('此时未找到可核对的同行居民。');
    }
    return;
   }
   if(group)local=h?.local;
   if(!count(local)||local<=after||!validFamily(h,day,target,local)||
    (group&&!matchesTrip(h.members[local-h.first],group,minute)))throw Error('invalid household');
   display=h;input.value=String(local);render(h);
   if(group)picker.message(time(minute)+' · '+group.label+' · 模型居民 '+local+'，本户日程见下方。',
    local<place.population?()=>load(null,group,local):null);
  }catch{
   if(request!==pending||!root.isConnected)return;
   clear();status.textContent='未能核对本户数据，请重新查询。';
   if(group){trip=group;picker.message('未能核对该组的出行记录，请重新选择。')}
  }finally{
   if(request===pending){request=null;result.setAttribute('aria-busy','false')}
  }
 }
 input.oninput=clear;
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookup.onclick()}};
 lookup.onclick=()=>load(Number(input.value));
 prev.onclick=()=>display&&load(display.first-1);
 next.onclick=()=>display&&load(display.first+display.members.length);
 close.onclick=()=>{clear();input.value='';input.focus({preventScroll:true})};
 return {clear,at,cancelTrip,locate:load,pick:group=>load(null,group),place(r){
  clear();place=r;input.value='';input.max=String(r.population);
  input.placeholder='序号 1–'+r.population;
  input.setAttribute('aria-label','模型居民序号，1 至 '+r.population);
  lookup.disabled=input.disabled=!r.population;
 }};
}

// Only the model owner can resolve a group to a resident. The timeline is
// a second check of the returned activity, never a lookup by icon position.
function matchesTrip(member,group,m){
 const [from,to,activity,mode]=member.timeline.find(s=>s[1]>m);
 const [kind,a,b,c]=group.key.split(':');
 if(kind==='meal'){
  if(a==='courier')return activity==='delivering'&&mode==='cycle'&&from<=+b&&to>=+b+30&&m>=+b&&m<+b+30;
  return mode==='walk'&&(activity===group.activity||a==='restaurant'&&activity==='accompanying')&&
   (from===+b||to===+b+60);
 }
 if(activity!==group.activity||mode!==group.mode)return false;
 if(kind==='shop')return member.timeline.find(s=>s[2]==='shopping')?.[0]===Number(a);
 if(kind==='walk')return group.activity==='outbound'?
  from===Number(a)-Number(c)&&to===Number(a):from===Number(b)&&to===Number(b)+Number(c);
 const board=Number(b),alight=Number(c);
 if(board<alight&&!member.timeline.some(s=>s[0]===board&&s[1]===alight&&s[2]===activity&&s[3]==='bus'))return false;
 if(a==='enter'||a==='waiting')return m<board;
 return a==='exit'?m>=alight:from===board&&to===alight;
}

function travellerPicker({root,canvas,element,control,row,muted,stop,selectGroup,cancel}){
 const box=element(root,'div',null,null,{...row,alignItems:'stretch'});
 const select=element(box,'select','group',null,{...control,fontSize:'16px',width:'100%',flex:'1 1 180px'});
 select.setAttribute('aria-label','当前街面出行组');
 const inspect=element(box,'button','traveller','查看同行者',control);
 const next=element(box,'button','next-traveller','同组下一人',control);
 inspect.type=next.type='button';
 const status=element(box,'span','trip-status','',{...muted,flex:'1 1 100%'});
 status.setAttribute('role','status');
 const help='点街上图标或选组查看一名同行的模拟居民。图标代表出行组，不对应个人坐标。';
 let markers=[],groups=new Map(),signature;
 function message(label,more=null){
  status.textContent=label;
  next.disabled=!more;next.style.display=more?'':'none';next.onclick=more;
 }
 function reset(){message(help)}
 function pick(key){
  const chosen=groups.get(key);
  if(!chosen)return;
  stop();select.value=key;
  return selectGroup(chosen);
 }
 reset();
 select.onfocus=select.onpointerdown=stop;
 select.onchange=()=>{stop();cancel();reset()};
 inspect.onclick=()=>pick(select.value);
 canvas.tabIndex=0;canvas.setAttribute('role','button');
 canvas.title='点街上图标，或按回车选择当前出行组';
 canvas.onpointerdown=stop;
 canvas.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();return pick(select.value)}
 };
 canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const x=(e.clientX-rect.left)*canvas.clientWidth/rect.width,y=(e.clientY-rect.top)*canvas.clientHeight/rect.height;
  const distance=p=>((p.x-x)/p.w)**2+((p.y-y)/p.h)**2;
  const hit=markers.filter(p=>Math.abs(p.x-x)<=p.w&&Math.abs(p.y-y)<=p.h).sort((a,b)=>distance(a)-distance(b))[0];
  if(hit)return pick(hit.group);
 };
 function update(items,scene){
  markers=items;
  const active=new Map();
  for(const g of [...scene.motion,...scene.buses.values()])active.set(g.group,g);
  const keys=[...new Set(items.map(item=>item.group))].filter(key=>active.has(key));
  const id=JSON.stringify(keys.map(k=>[k,active.get(k).direction]));
  if(id===signature)return;
  signature=id;
  const previous=select.value;
  select.replaceChildren();groups=new Map();
  for(const key of keys){
   const g=active.get(key),[kind,a,b,c]=key.split(':');
   if(kind==='meal'){
    const rider=a==='courier';
    const title=({market:'买菜',restaurant:'堂食（含陪同）',community:'社区取餐',courier:'骑行配送'})[a];
    const route=rider?(g.direction===-1?'送餐':'回程'):(g.direction===1?'去程':'返家');
    const label=title+' · '+route+' · '+time(+b)+' 出发';
    const activity=({market:'market',restaurant:'eatingOut',community:'collectMeal',courier:'delivering'})[a];
    groups.set(key,{key,label,activity,mode:rider?'cycle':'walk'});
    element(select,'option',null,groups.size+' · '+label).value=key;
    continue;
   }
   const activity=g.shop?'shopping':g.direction===1?'outbound':'returning';
   const mode=kind==='ride'&&['bus','waiting'].includes(a)?a:'walk';
   const route=g.shop?(g.direction===1?'前往采购':'采购返家'):g.direction===1?'上班':'下班';
   const travel=kind==='ride'?({enter:'进站',waiting:'候车',bus:'乘车',exit:'出站'})[a]:'步行';
   const detail=g.shop?time(+a)+' 出发':kind==='ride'?time(+b)+'–'+time(+c):time(+a)+' 班 · '+c+' 分钟';
   const label=route+' · '+travel+' · '+detail;
   groups.set(key,{key,label,activity,mode});
   element(select,'option',null,groups.size+' · '+label).value=key;
  }
  if(!keys.length)element(select,'option',null,'此刻无可选出行组').value='';
  select.value=groups.has(previous)?previous:keys[0]??'';
  select.disabled=inspect.disabled=!keys.length;
  canvas.style.cursor=keys.length?'pointer':'default';
  canvas.setAttribute('aria-disabled',String(!keys.length));
 }
 function shortcut(part){
  if(part!=='meal'&&part!=='courier'&&part!=='shop')return;
  for(const key of groups.keys()){
   const [kind,a]=key.split(':');
   if(part==='shop'?kind==='shop':kind==='meal'&&(a==='courier')===(part==='courier')){
    if(select.value!==key){select.value=key;select.onchange()}
    break;
   }
  }
 }
 return {update,message,reset,shortcut};
}
