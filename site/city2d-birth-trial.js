import {wards} from './city2d-atlas.js?v=w63owner2-r149-pr71';
import {seats} from './city2d-nation-data.js?v=w63owner2-r149-pr71';
import {cityNames} from './city2d-cities.js?v=w63owner2-r149-pr71';
const section=document.querySelector('section'),status=document.querySelector('[role=status]');
const add=(parent,tag,text)=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node};
const states=[...new Set(seats.map(s=>s.state))];
async function directory(home){
 const [{region,simulate},{expand},{streetStops},{residentialUnits}]=await Promise.all([
  import('./city2d-region.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8'),import('./city2d-roam.js?v=w63owner2-r329-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1'),
  import('./city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8'),import('./city2d-residential-units.js')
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
 if(home.cohortSize)add(section,'p',home.cohortSize+' 人同胎登记 · 同一家庭');
 showDirectory(home,address);
 add(section,'a','进入开放世界').href='/open-world';
 status.textContent='已登记 · 消耗 '+home.cost+' 点，剩余 '+home.remaining+' 点'
}
async function load(){
 const res=await fetch(location.pathname+'?status',{cache:'no-store'});
 if(!res.ok)throw Error();
 const {home,fresh,enrollment,invitation,stats,scope}=await res.json();
 if(home)return show(home);
 if(!fresh)throw Error();
 const inputs={};
 const post=body=>fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json',...(scope?{'X-Birth-Scope':scope}:{})},body:JSON.stringify(body)});
 let codes,total;
 if(enrollment){
  const box=add(section,'fieldset','');
  add(box,'legend',stats?'已有属性 · 保持不变':'初始属性 · 每项 2 至 10 点');
  const grid=add(box,'div','');grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:10px';
  const sum=()=>{
   const n=Object.values(inputs).reduce((a,f)=>a+f.valueAsNumber,0);
   total.textContent='已分配 '+(Number.isFinite(n)?n:'—')+' / 36 点'
  };
  for(const [key,label] of Object.entries({fitness:'体魄',agility:'敏捷',learning:'学习',craft:'实务',social:'社交',presence:'仪表'})){
   const f=inputs[key]=add(add(grid,'label',label),'input','');
   Object.assign(f,{type:'number',min:2,max:10,step:1,value:stats?.[key]??invitation?.stats?.[key]??6,disabled:!!stats,required:true});
   f.style.cssText='font:inherit;width:100%;display:block;padding:6px;border-radius:8px';f.oninput=sum
  }
  total=add(box,'output','');sum();
  const panel=add(section,'div','');
  add(panel,'h2',invitation?'同胎登记':'出生家庭');
  const request=(label,op)=>{
   const b=add(panel,'button',label);
   b.onclick=async()=>{
    b.disabled=true;
    try{const res=await post({op});if(!res.ok)throw Error();location.reload()}
    catch{status.textContent='请刷新核对当前角色和登记状态。';b.disabled=false}
   }
  };
  if(!invitation){
   add(panel,'p','默认单独分户。双胞胎或多胞胎可各自领取配对码，共同确认后住进同一户。');
   request('申请同胎配对码','issue')
  }else{
   const display=add(add(panel,'label','我的配对码'),'input','');
   display.readOnly=true;display.value=invitation.code;display.onclick=()=>display.select();
   display.style.cssText='width:100%;padding:10px 4px;font:14px monospace';
   add(panel,'p','配对码有效至 '+new Date(invitation.until).toLocaleTimeString()+'。仅与本组成员交换，无需提供账号或密码。');
   if(invitation.size){
    add(panel,'p','已提交 '+invitation.size+' 人同胎申请 · '+wards[invitation.ward].name+'。全部确认前不扣点、不占房。');
    add(panel,'button','刷新登记结果').onclick=()=>location.reload()
   }
   request('撤回并退出同胎登记','cancel');
   add(panel,'p','每位成员须选择相同片区，并填入其余所有成员的配对码。每人消耗 3 点，全部同意后立即登记。只共享出生住宅，不共享财产。');
   codes=add(add(panel,'label','其他成员配对码（1 至 3 个，每行一个）'),'textarea','');
   codes.rows=3;codes.style.cssText='display:block;width:100%;font:14px monospace;padding:8px'
  }
 }
 const field=label=>add(add(section,'label',label),'select','');
 const state=field('出生州'),city=field('出生城市'),ward=field('出生片区');
 const reset=(node,title)=>{node.replaceChildren();add(node,'option',title).value=''};
 const confirm=add(section,'button',invitation?'确认同胎成员和出生地':'确认出生地');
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
  const reject=message=>{status.textContent=message;confirm.disabled=false};
  const values=Object.fromEntries(Object.entries(inputs).map(([k,f])=>[k,f.valueAsNumber]));
  if(enrollment&&(Object.values(inputs).some(f=>!f.checkValidity())||Object.values(values).reduce((a,b)=>a+b,0)!==36))return reject('请将六项属性分别设为 2 到 10 的整数，合计 36 点。');
  const members=invitation?[invitation.code,...codes.value.trim().split(/\s+/).filter(Boolean)]:[];
  if(invitation&&(members.length<2||members.length>4||new Set(members).size!==members.length||choice.ward==null))
   return reject('请选定片区，填入每位其他成员的配对码，不要重复。');
  try{
   const r=await post(enrollment?{op:'confirm',choice,stats:values,members}:choice);
   if(r.status===202){location.reload();return}
   if(r.status===400)return reject('请检查属性、片区和配对码。');
   if(r.status===409&&invitation){
    const result=await r.json();
    if(result.locked)return reject('成员、片区或属性有变，请先撤回，再用新配对码重新确认。');
    if(result.pending)return reject('申请仍有效，暂时没有足够的安全落点或空户。可重试或撤回。')
    return reject('登记未完成，请刷新核对角色、配对码有效期与住宅容量。')
   }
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
