import {wards} from './city2d-atlas.js';
import {seats} from './city2d-nation-data.js';
import {cityNames} from './city2d-cities.js';
const section=document.querySelector('section'),status=document.querySelector('[role=status]');
const add=(parent,tag,text)=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node};
const states=[...new Set(seats.map(s=>s.state))];
function show(home){
 section.replaceChildren();
 add(section,'h2',cityNames[home.city]+' · '+wards[home.ward].name);
 add(section,'p',home.door+' · '+home.floor+'楼 '+home.room+'室');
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
   if(!r.ok)throw Error();
   show((await r.json()).home)
  }catch{status.textContent='未能确认登记，请刷新核对或重选片区。';confirm.disabled=false}
 }
}
load().catch(()=>{status.textContent='当前角色不符合首次登记条件，或连接已中断。'})
