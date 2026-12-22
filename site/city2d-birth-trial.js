import {wards} from './city2d-atlas.js';
import {seats} from './city2d-nation-data.js';
import {cityNames} from './city2d-cities.js';
const section=document.querySelector('section'),status=document.querySelector('[role=status]');
const add=(parent,tag,text)=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node};
const states=[...new Set(seats.map(s=>s.state))];
async function directory(home){
 const [{region,simulate},{expand},{streetStops},{residentialUnits}]=await Promise.all([
  import('./city2d-region.js'),import('./city2d-roam.js'),
  import('./city2d-geometry.js'),import('./city2d-residential-units.js')
 ]);
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const lot=world.at(home.x,home.y)?.lots?.find(l=>l.plotId===home.door);
 if(!lot)throw Error();
 const units=[...residentialUnits(lot)],floors=new Map();
 if(!units.some(u=>u.home===home.home&&u.floor===home.floor&&u.room===home.room))throw Error();
 for(const u of units){
  if(!floors.has(u.floor))floors.set(u.floor,[]);
  floors.get(u.floor).push(u.room)
 }
 return {name:lot.name,capacity:units.length,floors}
}
function showDirectory(home,address){
 const panel=add(section,'details',''),toggle=add(panel,'summary','查看本楼住宅分布');
 toggle.style.cssText='cursor:pointer;padding:10px 0;color:#ffda89';
 const body=add(panel,'div','');
 let loading=false;
 panel.ontoggle=async()=>{
  if(!panel.open||loading)return;
  loading=true;body.textContent='正在核对楼层和房号…';
  try{
   const {name,capacity,floors}=await directory(home);
   address.textContent=name+' · '+home.floor+'楼 '+home.room+'室';
   toggle.textContent='本楼住宅分布 · '+floors.size+' 个住宅层 · 共 '+capacity+' 户';
   body.replaceChildren();
   add(body,'small','高亮为本人出生住宅。门牌不代表空置或产权。');
   for(const [floor,rooms] of floors){
    const row=add(body,'div','');
    row.style.cssText='display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:6px 0;font-size:14px;text-align:center';
    add(row,'strong',floor+'楼');
    for(const room of rooms){
     const cell=add(row,'span',room);
     cell.style.cssText='padding:5px 0;border-radius:6px;background:#255055';
     if(room===home.room){
      cell.setAttribute('aria-current','true');
      cell.setAttribute('aria-label',room+'室，本人出生住宅');
      cell.style.background='#ffda89';cell.style.color='#153839'
     }
    }
   }
  }catch{
   body.textContent='暂时无法核对楼层，请收起后重试。原登记保持不变。';loading=false
  }
 }
}
function show(home){
 section.replaceChildren();
 add(section,'h2',cityNames[home.city]+' · '+wards[home.ward].name);
 const address=add(section,'p',home.door+' · '+home.floor+'楼 '+home.room+'室');
 showDirectory(home,address);
 add(section,'a','进入开放世界').href='/open-world';
 status.textContent='已登记 · 消耗 '+home.cost+' 点，剩余 '+home.remaining+' 点'
}
async function load(){
 const res=await fetch(location.pathname+'?status',{cache:'no-store'});
 if(!res.ok)throw Error();
 const {home,fresh}=await res.json();
 if(home)return show(home);
 if(!fresh)throw Error();
 const field=label=>add(add(section,'label',label),'select','');
 const state=field('出生州'),city=field('出生城市'),ward=field('出生片区');
 const reset=(node,title)=>{node.replaceChildren();add(node,'option',title).value=''};
 const confirm=add(section,'button','确认出生地');
 reset(state,'全国随机 · 0 点');
 states.forEach((name,i)=>add(state,'option',name+' · 1 点').value=i);
 state.onchange=()=>{
  reset(city,'州内随机');city.disabled=!state.value;
  seats.forEach((s,i)=>{if(s.state===states[state.value])add(city,'option',cityNames[i]+' · 共 2 点').value=i});
  city.onchange()
 };
 city.onchange=()=>{
  reset(ward,'市内随机');ward.disabled=!city.value;
  wards.forEach((w,i)=>{if(String(w.city)===city.value)add(ward,'option',w.name+' · 共 3 点').value=i});
  ward.onchange()
 };
 ward.onchange=()=>{status.textContent='剩余 '+(ward.value?0:city.value?1:state.value?2:3)+' 点'};
 state.onchange();
 confirm.onclick=async()=>{
  confirm.disabled=true;
  const choice={};
  for(const [key,node] of Object.entries({state,city,ward}))if(node.value!=='')choice[key]=Number(node.value);
  try{
   const r=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(choice)});
   if(r.status===409){
    status.textContent='未能分配空户或安全落点，或已过首次登记阶段。请刷新核对，未成功不会扣点。';
    confirm.disabled=false;return
   }
   if(!r.ok)throw Error();
   show((await r.json()).home)
  }catch{status.textContent='未能确认登记，请刷新核对或重选片区。';confirm.disabled=false}
 }
}
load().catch(()=>{status.textContent='当前角色不符合首次登记条件，或连接已中断。'})
