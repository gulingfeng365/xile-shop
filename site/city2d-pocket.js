import {fetchOfficialBackpack,mapBackpackRows,readOfficialNutrition,createOfficialBackpackUse,createOfficialNotebook,bindOfficialBackpackView,bindOwnerDisplayCollection,createOwnerFootlightMount} from './city2d-official-backpack.js?v=w63owner2-r149-pr71-xl32pack533-b6d4bc03fb4c-g07-5286a0b396dc';
import {bindWornProtection} from './city2d-scene-condition.js?v=w63owner2-r149-pr71';
import {parcel} from './city2d-everyday.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r834-user-ui-7653210ebaa8-currency-label-r1058';
import {cityNames} from './city2d-cities.js?v=w63owner2-r149-pr71';
import {counters,towns,industries,cabinetVisit,cabinetTools,cabinetTool,loanItemName} from './city2d-jobs.js?v=w63owner2-r149-pr71';
import {counters as marketBasketStands} from './city2d-market.js?v=w63owner2-r149-pr71';
const marketBasketGoods=Object.freeze(marketBasketStands.flatMap(stand=>stand.goods));
// Street toys live in the map, with no damage model. Carnival records are
// local souvenirs and never authorize payments or modify other characters.
export const items=[
 ['bubble','泡泡枪','按住 J 自动追逐彩球，或拖动右摇杆控制泡泡。移动中也可以玩。'],
 ['umbrella','银杏伞','撑伞散步，再按一次收起。'],
 ['flute','陶笛','按住吹一首小曲，附近街坊会跟着跳舞。'],
 ['camera','拍立得','给这一刻留影，照片可以存到设备。'],
 ['kite','燕子风筝','放线后试着跑起来，停步时风筝慢慢落下。'],
 ['rod','钓竿','走到湖心桥、风铃亭或池塘钓点，按操作键抛竿。'],
 ['bouquet','花束','走近想送花的街坊，按操作键送花。'],
 ['tableKnife','餐刀','用一份营养餐分出两份餐点，分别恢复 17 和 18 点体力。'],
 ['lantern','纸灯笼','入夜后提灯照亮脚下，按住放出萤火。']
];
const palette=['#ff8063','#ffcd57','#68d9d0','#db91cb','#99d97e'];
const byId=id=>document.getElementById(id);
function oval(c,x,y,r,h,color){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
}
function segment(c,x,y,a,b,color,width=2){
 c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function paper(c,x,y,w,h,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,4);c.fill()
}
function canopy(c){
 segment(c,9,-16,1,-61,'#633d28',3);
 c.fillStyle='#c35a3f';c.beginPath();c.moveTo(-29,-46);c.quadraticCurveTo(-5,-82,29,-46);c.closePath();c.fill();
 for(let i=0;i<5;i++){
  const a=i*12-30,b=a+12;
  c.fillStyle=i%2?'#fef2c3':'#ed7452';
  c.beginPath();c.moveTo(0,-65);c.quadraticCurveTo(a*.9,-58,a,-46);
  c.quadraticCurveTo(a+6,-40,b,-46);c.quadraticCurveTo(b*.9,-58,0,-65);c.fill()
 }
 oval(c,0,-65,3,3,'#7e452c')
}
function bubble(c,x,y,r,color){
 oval(c,x,y,r,r,color+'68');c.strokeStyle=color;c.lineWidth=2;c.stroke();
 oval(c,x-r*.32,y-r*.4,r*.29,r*.19,'#fffdec')
}
function lantern(c,t){
 c.save();c.translate(17,-16);c.rotate(.15*Math.sin(t/210));
 const g=c.createRadialGradient(0,0,3,0,0,105);g.addColorStop(0,'#fff795ed');g.addColorStop(1,'#ffc14e00');
 oval(c,0,0,105,105,g);segment(c,-6,-4,0,-9,'#5a382e');oval(c,0,0,9,10,'#df6240');oval(c,0,0,5,10,'#ffcc5a');
 paper(c,-5,-11,10,3,'#804432');paper(c,-5,8,10,3,'#804432');segment(c,0,11,0,18,'#dd6639',3);c.restore()
}
function tone(audio,index){
 if(!audio)return;
 const note=audio.createOscillator(),level=audio.createGain(),t=audio.currentTime;
 note.frequency.value=[392,440,523,587,659,587,523,440][index%8];
 level.gain.setValueAtTime(.001,t);level.gain.exponentialRampToValueAtTime(.055,t+.035);
 level.gain.exponentialRampToValueAtTime(.001,t+.33);note.connect(level);level.connect(audio.destination);note.start();note.stop(t+.36)
}
function rod(c){
 segment(c,8,-11,32,-47,'#623e24',3);
 segment(c,12,-18,32,-47,'#deb86d',1.5);
 segment(c,32,-47,35,-17,'#e3cb8c',1);
 oval(c,13,-16,4,4,'#2c574e');oval(c,13,-16,2,2,'#eabe76');
 oval(c,35,-17,2,4,'#cf5738');oval(c,35,-15,2,2,'#fff2ca')
}
function bouquet(c){
 for(const d of [-1,0,1]){
  const x=14+d*7,y=-23+Math.abs(d)*5;
  segment(c,14,-5,x,y,'#368053',2);
  for(let i=0;i<6;i++)oval(c,x+Math.cos(i*Math.PI/3)*3.3,y+Math.sin(i*Math.PI/3)*3.3,2.6,2.6,d?'#dd6746':'#ffc445');
  oval(c,x,y,2,2,'#fff3bb')
 }
 paper(c,10,-12,9,4,'#faac57')
}
function tableSetting(c,t){
 c.save();c.translate(14,-14);
 oval(c,0,2,14,5,'#46675b');oval(c,0,0,14,5,'#fff3cb');
 const gap=t?3+Math.cos(t/160):1;
 for(const d of [-1,1]){
  oval(c,d*(gap+2),-2,5,3,'#b2652e');oval(c,d*(gap+2),-3,4,2.5,'#ffcc6b')
 }
 c.rotate(-.45);
 const h=t?Math.sin(t/100)*2:0;
 paper(c,-2,-14+h,4,12,'#7e9696');paper(c,-1,-14+h,2.5,11,'#eef5ec');
 paper(c,-2, -4+h,4,9,'#84472e');c.restore()
}
export function pocket(canvas,allowed,tell,clear,{state,post,free,atCounter,visitCounter,fish,flowers,give,homeCity,travel,official=false,officialIdentity=()=>null,officialCanConsume=()=>false,openOwnedJournal=()=>false,notebookAllowed=()=>false,ownerSuperWalkAllowed=()=>false,ownerSuperWalkIntended=()=>false,ownerSuperWalkScope=()=>null,setOwnerSuperWalkIntent=()=>false,ownerSuperWalkEquipped=()=>false,refreshOwnerEquipment=async()=>null,confirmOwnerSuperWalk=async()=>false,
 ownerAk47Ground=()=>false,ownerAk47Presence=async()=>{},ownerAk47Effect=()=>{}}){
 const sheet=byId('armory'),grid=byId('kitGrid'),loans=byId('kitLoans').querySelector('div');
 let saving=false,cutUntil=0,localEnabled=false;
 function notice(message){
  if(sheet.open){
   byId('kitNow').textContent=message;
   sheet.scrollTop=0
  }else if(dialog.open)dialog.querySelector('p').textContent=message;
  else tell(message)
 }
 async function save(command){
  if(saving)return;
  saving=true;
  try{
   const result=await post(command);
   if(result?.me){tell(result.me.history[0]);return result.me}
   const message=result?.error||'正在同步，请稍后再试';
   notice(message);
  }finally{saving=false}
 }
 function selectOfficial(item){
  const data=state(),q=data?.me?.carried;
  const status=byId('kitNow');
  const inform=message=>{
   notice(message);
   status.scrollIntoView?.({block:'nearest'});
  };
  if(!item&&key===notebookKey){clearNotebook();refreshKit();return}
  if(!item&&(!q||q.packed))return inform(free()?'当前已是空手。':'请在装备栏收起手持装备。');
  const tool=cabinetTools.find(t=>t.id===item);
  if(item&&!tool)return inform(items.find(([id])=>id===item)[1]+'暂未开放正式领用，不能直接装备。');
  if(!localEnabled||!data?.me||data.paused!==false)return inform('当前只能查看背包，请在世界恢复后重试。');
  if(q&&(!item||item===q.tool&&cabinetTool(item,q.firm%12))){
   if(item&&!q.packed)return inform('已手持'+loanItemName(q)+'。关闭背包后可使用。');
   if(item&&!free())return inform('请先收起当前手持装备。');
   // Rebuild from the latest snapshot and reuse the ticket-checked action.
   renderMapBag();
   const toggle=equipment.querySelector('[data-pack-toggle]');
   if(!toggle||toggle.disabled)return inform('领用状态已变化，请重新打开背包。');
   return toggle.onclick();
  }
  if(q)return inform('请先归还'+loanItemName(q)+'，再借用'+tool.name+'。');
  const sector=tool.sector;
  const cityPicker=publicKit.querySelector('select');
  const city=Number(cityPicker?.value??homeCity());
  const firm=city*12+sector;
  const f=data.firms?.[firm];
  if(!Number.isInteger(city)||!towns[city]||!f)return inform('该城市暂未登记此物品柜，请在公共器材中切换城市。');
  if(!f.open||f.sealed)return inform(f.name+'暂时停业，请在公共器材中切换城市。');
  const here=atCounter(firm);
  const scope=officialIdentity();
  inform(tool.name+' · '+towns[city]+' · '+industries[sector].place+'一楼'+counters[sector][0]+' ');
  const go=make(status,'button',here?'打开物品柜':'规划到物品柜');
  go.type='button';
  go.onclick=()=>{
   const latest=state(),target=latest?.firms?.[firm];
   if(!localEnabled||scope!==officialIdentity()||!latest?.me||latest.paused!==false||latest.me.carried||
      !target?.open||target.sealed||here!==atCounter(firm)||cityPicker&&Number(cityPicker.value)!==city){
    inform('状态已变化，请重新选择物品。');return
   }
   sheet.close();
   if(here)visitCounter();else travel(city,sector)
  };
 }
 async function select(item){
  if(saving)return;
  if(official)return selectOfficial(item);
  const q=state()?.me.carried;
  if(item==='bouquet'&&!flowers()){
   const message='还没有鲜花，可到花店购买或照料屋顶花园。';
   notice(message);
   return
  }
  if(item&&!free()){
   const message='请先收起当前手持装备。';
   notice(message);
   return
  }
  if(q&&!q.packed&&!await save({type:'packObject',packed:true,firm:q.firm,ticket:q.ticket}))return;
  if(sheet.open)sheet.close();
  set(item)
 }
 function loanArt(index){
  const art=document.createElement('canvas');
  art.className='cabinetThumbnail';art.width=112;art.height=96;art.setAttribute('aria-hidden','true');
  const c=art.getContext('2d');c.translate(5,101);c.scale(3.8,3.8);
  parcel(c,index);return art
 }
 function catalogue(data,close=()=>sheet.close(),variant='kit'){
  const details=document.createElement('details'),summary=document.createElement('summary');
  const city=document.createElement('select'),shelf=document.createElement('section');
  details.id=variant==='map'?'mapKitCatalogue':'kitCatalogue';
  details.className='kitCatalogue';
  summary.textContent='查看各地物品柜 · 12 类物品';
  city.setAttribute('aria-label','领用城市');
  towns.forEach((name,i)=>city.add(new Option(name,String(i))));
  city.value=String(data.me.carried?Math.floor(data.me.carried.firm/12):homeCity());
  const note=document.createElement('small');
  note.textContent=official?'选物品可规划到对应单位，到柜台后再领用或归还。':'选择物品直达单位门口，进楼后到柜台领用或归还。';
  details.append(summary,city,note,shelf);
  function populate(){
   shelf.replaceChildren();
   const index=Number(city.value);
   if(city.selectedIndex<0){const empty=document.createElement('p');empty.textContent='暂无可查看的物品柜。';shelf.append(empty);return}
   counters.forEach(([,name],i)=>{
    const f=data.firms?.[index*12+i],b=document.createElement('button');
    const title=document.createElement('span'),stock=document.createElement('small');
    b.type='button';title.textContent=name;
    stock.textContent=industries[i].place+' · '+(!f?'暂未登记':!f.open||f.sealed?'停业':'余 '+(f.onShelf??4));
    b.disabled=!f;
    title.append(stock);b.append(loanArt(i),title);
    b.onclick=()=>{if(!f)return;close();travel(index,i)};
    shelf.append(b)
   })
  }
  city.onchange=populate;
  details.ontoggle=()=>{if(details.open)populate()};
  return details
 }
 // One live source for ordinary inventory, including during a journey.
 function supplies(host){
  let row=host.querySelector('.supplies');
  if(!row){row=document.createElement('div');row.className='supplies';host===dialog?host.querySelector('p').after(row):host.append(row)}
  row.replaceChildren();
  const data=state(),me=data?.me;
  if(!me||!(me.tobacco||me.lighter||me.matches))return;
  const text=document.createElement('small');
  text.textContent=['烟草 '+(me.tobacco||0)+' 份',me.lighter?'打火机 '+me.lighter+' 次':'',
   me.matches?'火柴 '+me.matches+' 根':'',me.tobacco&&!me.lighter&&!me.matches?'需要打火机或火柴':''].filter(Boolean).join(' · ');
  row.append(text);
  if(!me.tobacco||!me.lighter&&!me.matches)return;
  const journey=me.railJourney,aboard=journey?.until>data.now;
  const prohibited=aboard&&data.law.statutes.some(t=>t.id==='railSmoke'&&t.enabled);
  const b=document.createElement('button');
  b.type='button';b.textContent=prohibited?'车内吸烟 · 违法，乘务员会制止':'吸烟';
  b.onclick=async()=>{
   b.disabled=true;
   const result=await save({type:'railLife',op:'smoke',...(aboard?{line:journey.line}:{})});
   if(result){supplies(host);notice(result.history[0])}
   b.disabled=false
  };
  row.append(b)
 }
 function syncRegisteredHand(q,item){
  const loan=q&&!q.packed?q:null;
  const selected=loan?cabinetTool(loan.tool,loan.firm%12)?.id??null:item;
  const available=free();
  for(const b of grid.children){
   const pressed=String(available&&b.dataset.item===selected);
   if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
  }
  const slot=byId('equippedSlots')?.querySelector('[data-slot="weapon"]');
  const label=slot?.querySelector('span');
  if(!available||!label||slot.querySelector('button'))return;
  const name=loan?loanItemName(loan):item===notebookKey?'笔记本':'空手';
  if(label.textContent!==name)label.textContent=name;
 }
 function refreshKit(){
  supplies(byId('kitTools'));
  const data=state(),me=data?.me;
  if(!me)return;
  const q=me.carried,name=q&&loanItemName(q);
  const active=q&&!q.packed?name:items.find(([id])=>id===key)?.[1];
  byId('kitNow').textContent='手中 · '+(active||(!free()?'其他装备':'空手'))+'　营养餐 '+(me.bag?.[6]||0)+'　分餐 '+(me.servings||0);
  grid.querySelector('[data-item=bouquet] small').textContent='送花 · '+flowers()+' 束';
  if(official)syncRegisteredHand(q,key);
  else for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.item===key&&(!q||q.packed)&&free()));
  const line=document.createElement('p');
  line.textContent=q?name+' · '+data.firms[q.firm].name+' · '+(q.missing?'未登记':q.found?'拾获':'已登记')+(q.packed?' · 已收纳':' · 手持'):
    '当前没有领用或拾获的物品。到单位一楼的物品柜可领用。';
  if(q)line.prepend(loanArt(q.firm%12));
  loans.replaceChildren(line);
  function action(label,run){
   const b=document.createElement('button');
   b.type='button';b.textContent=label;b.onclick=run;loans.append(b)
  }
  if(q)action((q.packed?'取出':'收纳')+name,async()=>{
   if(q.packed&&!free()){notice('请先收起当前手持装备。');return}
   const next=await save({type:'packObject',packed:!q.packed,firm:q.firm,ticket:q.ticket});
   if(!next)return;
   if(q.packed&&key)set('');
   sheet.close();tell(next.history[0])
  });
  if(q&&!q.tool&&!q.missing&&!q.found){
   const task=cabinetVisit(q,data.tick);
   const line=document.createElement('p'),dest=data.firms[task.firm];
   const done=me.visitTick===data.tick||dest.visitTick===data.tick;
   line.textContent='协作单 · '+task.title+' · '+dest.name+'\n'+(done?'本班已完成协作':
    q.packed?'取出后可协作':!dest.open||dest.sealed?'暂时停业':'到一楼物品柜帮忙，体力 −4');
   line.className='kitTask';loans.append(line);
   if(!done&&!q.packed&&dest.open&&!dest.sealed&&!atCounter(task.firm))
    action('前往协作 · '+industries[task.to].place,()=>{sheet.close();travel(task.city,task.to)})
  }
  if(q&&!atCounter(q.firm))action('前往原单位归还'+name,()=>{
   sheet.close();travel(Math.floor(q.firm/12),q.firm%12)
  });
  if(atCounter())action('打开身边的物品柜',()=>{sheet.close();visitCounter()});
  if(me.servings)action('吃一份餐点 · +'+(me.servings%2?18:17)+' 体力',async()=>{
   if(await save({type:'eatServing'}))refreshKit()
  });
  if(me.bag?.[6])action('吃一整份营养餐',async()=>{
   if(await save({type:'eat'}))refreshKit()
  });
  loans.append(catalogue(data));
 }
 byId('armoryOpen').addEventListener('click',()=>{refreshKit();sheet.scrollTop=0});
 for(const b of byId('kitNav').querySelectorAll('[data-jump]'))b.onclick=()=>byId(b.dataset.jump).scrollIntoView({block:'start'});

 const dialog=byId('inventory'),pad=byId('useItem'),score=byId('carnival'),open=byId('pocket');
 const bag=official?sheet:dialog;
 let bagView;
 const closeBag=()=>bag.close();
 const closeForm=dialog.querySelector(':scope > form'),heading=dialog.querySelector(':scope > h2');
 if(closeForm&&heading){
  const header=document.createElement('header');header.className='inventoryHeading';
  closeForm.before(header);header.append(heading,closeForm);
 }
 const list=dialog.querySelector('section'),snap=byId('photo');
 const notebookKey='owned-notebook';
 const notebookEligible=()=>{
  const person=state()?.me;
  return !!person&&!document.hidden&&notebookAllowed()&&free()&&(!person.carried||person.carried.packed===true);
 };
 const notebook=official?createOfficialNotebook({identity:officialIdentity,eligible:notebookEligible}):null;
 let key='',held=false,pointer=null,aim,last=0,elapsed=0,emitted=0,celebrate=0;
 let origin,sequence=0,points=0,high=0,stage=1,audio,shown=false,wind=0,lastX,lastY;
 const balls=[],ribbons=[],sparks=[];
 try{high=Number(localStorage.getItem('ginkgo:fair'))||0}catch{}
 const reset=()=>{
  balls.length=ribbons.length=sparks.length=0;
  held=false;aim=null;pointer=null;points=0;origin=null;elapsed=0;stage=1;celebrate=0;
  pad.firstElementChild.style.transform=''
 };
 function clearNotebook(){
  notebook?.reset();
  if(key===notebookKey){
   reset();key='';shown=false;pad.hidden=true;delete canvas.dataset.item
  }
 }
 function set(item){
  if(key===notebookKey&&item!==notebookKey)notebook?.reset();
  reset();key=item;cutUntil=0;closeBag();canvas.dataset.item=key;
  pad.hidden=!key;score.hidden=key!=='bubble';
  open.textContent=official?'背包':key?'换物':'背包';
  if(!key){tell('已收起物品。');return}
  if(key===notebookKey){
   pad.firstElementChild.textContent='翻看';
   tell('已拿出自己的笔记本。点「翻看」，可打开正式个人记录。');
   canvas.focus({preventScroll:true});return
  }
  pad.firstElementChild.textContent=({bubble:'发射',umbrella:'收伞',flute:'吹奏',camera:'拍照',rod:'抛竿',bouquet:'送花',tableKnife:'分餐',kite:'收线',lantern:'萤火'})[key];
  tell(items.find(([id])=>id===key)[2]);
  canvas.focus({preventScroll:true})
 }
 const intro=dialog.querySelector(':scope > p');
 let load=null,shelf=null,mapItems=null,ownerGear=null,toolsTitle=null,publicKit=null,equipment=null;
 let ownerGearBusy=false,wornProtection,ownerCollection;
 const make=(parent,tag,label)=>{
  const e=document.createElement(tag);e.textContent=label;parent.append(e);return e
 };
 const counts=(host,rows,fallback)=>{
  host.replaceChildren();
  if(!rows.length){const empty=make(host,'li',fallback);empty.className='backpackEmpty';return}
  for(const row of rows)make(host,'li',row.name+' × '+row.quantity)
 };
 function syncOwnerEquipment(){
  if(key===notebookKey){
   void notebook.refreshIfDue();
   if(!notebook.current())clearNotebook();
  }
  bagView?.reconcile();
  if(!official||!ownerGear||!bagView?.current(bagView.token()))return;
  ownerCollection?.reconcile();
  wornProtection.update(state(),document.hidden?null:officialIdentity());
  const superWalkOn=ownerSuperWalkIntended();
  const allowed=ownerSuperWalkAllowed();
  if(!allowed){
   // Only a previously confirmed private owner gets the renewal notice.
   // Unknown accounts and authoritative revocations still see no row.
   const checking=!!ownerSuperWalkScope()&&!document.hidden;
   if(checking){
    if(ownerGear.dataset.renewal!=='true'){
     ownerGear.replaceChildren();
     make(ownerGear,'li','正在核对「超级跑」权限；核验前不可用。');
     ownerGear.dataset.renewal='true';
    }
    ownerGear.hidden=false;
   }else if(!ownerGear.hidden||ownerGear.dataset.renewal){
    ownerGear.replaceChildren();ownerGear.hidden=true;delete ownerGear.dataset.renewal;
   }
   return
  }
  if(ownerGear.dataset.renewal){ownerGear.replaceChildren();delete ownerGear.dataset.renewal}
  if(ownerGear.hidden)ownerGear.hidden=false;
  const prior=ownerGear.querySelector('button');
  if(prior){
   const value=superWalkOn?'卸下':'装备';
   if(prior.textContent!==value)prior.textContent=value;
   if(prior.getAttribute('aria-label')!==value+'超级跑')prior.setAttribute('aria-label',value+'超级跑');
   if(prior.getAttribute('aria-pressed')!==String(superWalkOn))prior.setAttribute('aria-pressed',String(superWalkOn));
   if(prior.disabled!==ownerGearBusy)prior.disabled=ownerGearBusy;
   return;
  }
  const row=make(ownerGear,'li','超级跑 × 1');
  row.setAttribute('data-backpack-equipment','super-walk');
  const description=make(row,'small','户外陆地步行与自动步行 ×101；冲刺、水中和车辆速度不变。');
  description.className='ownerGearHelp';
  const action=useButton(row,superWalkOn?'卸下':'装备',async()=>{
   if(!ownerSuperWalkAllowed()||ownerGearBusy)return;
   if(ownerSuperWalkIntended()){setOwnerSuperWalkIntent(false);notice('已卸下「超级跑」，恢复普通步速。');syncOwnerEquipment();return}
   const gearScope=ownerSuperWalkScope();
   ownerGearBusy=true;syncOwnerEquipment();
   try{
    const confirmed=await confirmOwnerSuperWalk();
    if(!(dialog.open||sheet.open)||!action.isConnected)return;
    if(!confirmed||!setOwnerSuperWalkIntent(true,gearScope)){
     notice('未能确认超级管理员资格，未装备。');return
    }
    notice('已装备「超级跑」。关闭背包后，户外陆地步行提速。');
   }catch{
    if((dialog.open||sheet.open)&&action.isConnected)notice('未能确认超级管理员资格，未装备。');
   }finally{ownerGearBusy=false;syncOwnerEquipment()}
  },ownerGearBusy);
  action.setAttribute('aria-label',(superWalkOn?'卸下':'装备')+'超级跑');
  action.setAttribute('aria-pressed',String(superWalkOn))
 }
 function renderMapBag(){
  if(!bagView?.current(bagView.token()))return;
  syncOwnerEquipment();
  const data=state();
  counts(mapItems,mapBackpackRows(data,industries,marketBasketGoods),data?.me?'地图背包暂无物品。':'本次尚无可读取的角色物品，官网商品仍可查看。');
  toolsTitle.textContent='公共器材';
  list.hidden=true;
  equipment.replaceChildren();
  const canManage=localEnabled&&data?.paused===false;
  const q=data?.me?.carried;
  const mapAction=(host,label,action)=>useButton(host,label,action,!canManage);
  const runMapAction=async command=>{
   if(!localEnabled||state()?.paused!==false)return;
   const token=bagView.token();
   if(await save(command)&&bagView.current(token))renderMapBag()
  };
  const me=data?.me;
  if(me?.servings>0){
   const row=make(mapItems,'li','分餐 × '+me.servings+' ');
   mapAction(row,'吃一份',()=>runMapAction({type:'eatServing'}));
  }
  if(me?.bag?.[6]>0){
   const text=industries[6].product+' × '+me.bag[6],row=Array.from(mapItems.children).find(li=>li.textContent===text);
   if(row)mapAction(row,'吃一整份',()=>runMapAction({type:'eat'}));
  }
  if(q&&Number.isSafeInteger(q.firm)&&q.firm>=0&&counters[q.firm%12]){
   const row=make(equipment,'p',loanItemName(q)+' · '+(q.packed?'已收纳':'手持'));
   if(!q.tool)row.prepend(loanArt(q.firm%12));
   const action=make(equipment,'button',q.packed?'拿到手里':'收进背包');
   action.type='button';action.disabled=!canManage;action.setAttribute('data-pack-toggle','');
   action.onclick=async()=>{
    const latest=state()?.me?.carried;
    if(!localEnabled||state()?.paused!==false||latest?.firm!==q.firm||latest.ticket!==q.ticket||Boolean(latest.packed)!==Boolean(q.packed)){
     renderMapBag();notice('领用状态已变化，请重新选择。');return
    }
    if(q.packed&&!free()){notice('请先收起当前手持物品。');return}
    action.disabled=true;
    try{
     if(await save({type:'packObject',firm:q.firm,ticket:q.ticket,packed:!q.packed})){
      if(q.packed&&key===notebookKey)clearNotebook();renderMapBag();if(sheet.open)refreshKit()
     }
    }finally{if(action.isConnected) action.disabled=!localEnabled||state()?.paused!==false}
   };
   if(canManage&&!q.tool&&!q.missing&&!q.found){
    const task=cabinetVisit(q,data.tick),dest=data.firms[task.firm];
    const done=me.visitTick===data.tick||dest.visitTick===data.tick;
    const step=make(equipment,'p','协作单 · '+task.title+' · '+dest.name+' · '+
     (done?'本班已完成协作':q.packed?'取出后可协作':!dest.open||dest.sealed?'暂时停业':'到一楼物品柜帮忙，体力 −4'));
    if(!done&&!q.packed&&dest.open&&!dest.sealed&&!atCounter(task.firm))
     mapAction(step,'前往协作',()=>{closeBag();travel(task.city,task.to)});
   }
   if(canManage&&!atCounter(q.firm))
    mapAction(equipment,'前往原单位归还'+loanItemName(q),()=>{closeBag();travel(Math.floor(q.firm/12),q.firm%12)});
  }else make(equipment,'p',data?.me?'当前没有正式领用或拾获的装备。':'当前账号没有可读取的地图角色装备。');
  make(equipment,'small',canManage?'可以前往单位一楼的物品柜查看可领用物品。':data?.me?'世界暂停，可查看原有装备，暂不能领用、取出或收纳。':'请在官网账户完成角色建档；此处不会为你创建另一个角色。');
  if(canManage&&atCounter())mapAction(equipment,'打开身边的物品柜',()=>{closeBag();visitCounter()});
  if(canManage){
   if(!publicKit.childElementCount)publicKit.append(catalogue(data,closeBag,'map'))
  }else publicKit.replaceChildren();
  dialog.querySelector('.supplies')?.remove();
  if(localEnabled)supplies(dialog)
 }
 const officialUse=createOfficialBackpackUse();
 let completedUse='',feedbackScope=null,nutrition=null,officialRows=[];
 const activeScope=()=>officialIdentity();
 const canConsume=()=>officialCanConsume()&&!!activeScope();
 function useButton(host,text,fn,disabled=false){
  const button=make(host,'button',text);
  button.type='button';button.disabled=disabled;button.onclick=fn;return button
 }
 function renderOfficialRows(){
  const list=shelf.querySelector('ul');
  list.replaceChildren();
  const pending=officialUse.pending(activeScope()),busy=officialUse.busy(activeScope());
  for(const row of officialRows){
   const item=make(list,'li',row.name+' × '+row.quantity);
   const kind=nutrition?.kinds[row.id];
   if(kind)useButton(item,kind==='drink'?'喝一份':'吃一份',()=>useOfficial(row.id,kind),!!pending||busy||!canConsume());
   else if(row.id==='notes'&&notebook){
    const equipped=key===notebookKey&&notebook.current();
    useButton(item,equipped?'收起旅行笔记本':'拿出旅行笔记本',async event=>{
     if(equipped){clearNotebook();renderOfficialRows();return}
     const button=event.currentTarget,token=bagView.token();button.disabled=true;
     try{
      const ok=await notebook.hold();
      if(!bagView.current(token)||!button.isConnected)return;
      if(ok&&notebook.current())set(notebookKey);
      else{clearNotebook();notice('当前无法确认笔记本归属，或手里已有物品。')}
     }finally{if(button.isConnected)button.disabled=false}
    },!equipped&&!notebookEligible());
   }else if(nutrition)make(item,'small',' · 仅查看');
  }
  if(!officialRows.length)make(list,'li','当前没有未使用的官网商品。').className='backpackEmpty';
  const actions=shelf.querySelector('[data-official-actions]');
  actions.replaceChildren();
  if(pending)useButton(actions,busy?'正在确认…':'确认上一次使用（不重复扣除）',
   ()=>useOfficial(undefined,undefined,true),busy||!canConsume());
  const status=shelf.querySelector('[data-nutrition-status]');
  const body=nutrition?.status;
  status.textContent=body?'官网饮食状态 · 饱腹 '+body.satiation+'/100 · 口渴 '+body.thirst+'/100':
   '当前无法确认官网饮食状态；不会变更地图体力。';
 }
 async function useOfficial(productId,kind,retry=false){
  const scope=activeScope(),token=bagView.token(),message=shelf.querySelector('[role=status]');
  if(!bagView.current(token))return;
  if(!canConsume()){message.textContent='当前只可查看商品；正式世界暂停或账号尚未同步。';return}
  const pending=officialUse.pending(scope);
  const name=officialRows.find(q=>q.id===(retry?pending?.productId:productId))?.name;
  const request=officialUse.use({scope,productId,kind,retry,allowed:true});
  renderOfficialRows();
  const result=await request;
  if(!bagView.current(token)){
   if(activeScope()===scope&&bagView.current(bagView.token()))void refreshShelf();
   return
  }
  if(result.state==='used'){
   feedbackScope=scope;completedUse=(result.kind==='drink'?'已喝':'已吃')+'一份'+(name?'「'+name+'」':'官网商品')+'，从官网购买库存扣除。';
   if(nutrition)nutrition={...nutrition,status:result.status};
   await refreshShelf();return
  }
  if(result.state==='rejected'){
   feedbackScope=scope;completedUse=result.code==='insufficient_inventory'?'该商品已无可用库存。':
    result.code==='not_authenticated'?'登录已失效，请重新登录。':'本次未使用物品，请刷新后再试。';
   await refreshShelf();return
  }
  if(result.state==='ambiguous')message.textContent='上一次使用结果未确认。请点击「确认上一次使用」，不会多扣。';
  renderOfficialRows()
 }
 async function refreshShelf(){
  const token=bagView.token();
  if(!bagView.current(token))return;
  load?.abort();const pending=new AbortController();load=pending;
  const items=shelf.querySelector('ul'),message=shelf.querySelector('[role=status]'),retry=shelf.querySelector('[data-shelf-refresh]');
  const scope=activeScope();
  ownerCollection.clear();
  items.replaceChildren();message.textContent='正在读取官网商品…';retry.disabled=true;
  shelf.querySelector('[data-official-actions]').replaceChildren();
  const signal=AbortSignal.any([pending.signal,AbortSignal.timeout(4500)]);
  try{
   const [itemsReply,nutritionReply]=await Promise.allSettled([fetchOfficialBackpack({signal}),readOfficialNutrition({signal})]);
   if(load!==pending||!bagView.current(token))return;
   if(activeScope()!==scope){
    items.replaceChildren();
    message.textContent='角色状态已更新，请刷新官网商品。';
    return
   }
   nutrition=nutritionReply.status==='fulfilled'?nutritionReply.value:null;
   if(itemsReply.status!=='fulfilled')throw itemsReply.reason;
   officialRows=itemsReply.value.items;
   ownerCollection.set(itemsReply.value.ownerCollection);
   renderOfficialRows();
   message.textContent=[scope===feedbackScope?completedUse:'',officialUse.pending(scope)?'上一次使用待确认。':'',
    itemsReply.value.truncated?'仅显示前 100 种商品。':'',
    !canConsume()?'正式世界暂停或账号尚未同步，当前只可查看。':''].filter(Boolean).join(' ');
  }catch(e){
   if(load===pending&&bagView.current(token)){
    officialRows=[];renderOfficialRows();
    items.replaceChildren();
    message.textContent=[scope===feedbackScope?completedUse:'',e?.status===401?'请先登录官网账号。':'暂时无法读取官网商品，请重试。'].filter(Boolean).join(' ');
   }
  }finally{if(load===pending){load=null;retry.disabled=false}}
 }
 if(official){
  open.hidden=false;open.textContent='背包';open.setAttribute('aria-label','打开人物背包');
  intro.textContent='官网商品和地图物品分别列出；打开背包不会领取、移动或扣除物品。';
  shelf=document.createElement('div');shelf.id='officialMapBackpack';
  make(shelf,'h3','官网商品');
  const message=make(shelf,'p','');message.setAttribute('role','status');
  const nutritionStatus=make(shelf,'p','');nutritionStatus.setAttribute('data-nutrition-status','');
  make(shelf,'ul','');
  make(shelf,'div','').setAttribute('data-official-actions','');
  const retry=make(shelf,'button','刷新官网商品');retry.type='button';
  retry.setAttribute('data-shelf-refresh','');retry.onclick=refreshShelf;
  const profile=document.createElement('div');profile.id='personalMapBackpack';
  make(profile,'h3','人物随身物品');mapItems=make(profile,'ul','');
  ownerGear=make(profile,'ul','');ownerGear.hidden=true;
  const collection=make(profile,'div','');collection.hidden=true;
  const collectionVisible=()=>(dialog.open||sheet.open)&&!document.hidden;
  const install=createOwnerFootlightMount({identity:activeScope,visible:collectionVisible,onGround:ownerAk47Ground,
   sample:ownerAk47Presence,show:role=>{if(ownerAk47Effect(role)){closeBag();tell('AK-47：已显示脚下光效。')}},
   notice});
  ownerCollection=bindOwnerDisplayCollection(collection,{identity:activeScope,visible:collectionVisible,install});
  const protection=make(profile,'p','');protection.hidden=true;
  protection.setAttribute('data-worn-protection','');
  const details=make(profile,'p','');details.hidden=true;
  details.setAttribute('data-shield-details','');
  wornProtection=bindWornProtection(protection,details);
  make(profile,'h3','已领用／拾获装备');equipment=make(profile,'div','');
  toolsTitle=make(profile,'h3','公共器材');publicKit=make(profile,'div','');
  make(profile,'p','拍立得可到报社器材室借用，陶笛可到大学图书角借用，纸灯笼可到市政厅便民柜借用。使用后请归还原柜台。');
  intro.after(profile,shelf);
  const kit=byId('kitTools');
  if(kit&&!kit.contains(profile))kit.append(profile,shelf);
  list.hidden=true;
  function clearOfficial(){
   if(key!==notebookKey)notebook.reset();
   load?.abort();load=null;nutrition=null;officialRows=[];feedbackScope=null;completedUse='';
   shelf.querySelector('ul').replaceChildren();shelf.querySelector('[data-official-actions]').replaceChildren();
   shelf.querySelector('[data-nutrition-status]').textContent='';
   shelf.querySelector('[role=status]').textContent='';shelf.querySelector('[data-shelf-refresh]').disabled=false;
   mapItems.replaceChildren();equipment.replaceChildren();publicKit.replaceChildren();ownerGear.replaceChildren();ownerGear.hidden=true;delete ownerGear.dataset.renewal;
   ownerCollection.clear();wornProtection.clear();
  }
  bagView=bindOfficialBackpackView({sheet:bag,identity:activeScope,clear:clearOfficial,
   suspend:()=>{clearNotebook();wornProtection.suspend(state())},
   renew:()=>refreshOwnerEquipment(true),
   refresh:()=>{refreshKit();renderMapBag();void refreshShelf()}
  });
 }
 // Both direct shortcuts read the same existing scoped private backpack.
 // The owned-items tab is restored before selecting its category, including
 // after a user previously viewed the catalog; neither shortcut equips items.
 const equipmentShortcut=byId('equipmentShortcut');
 function openOfficialBag(category='pocket'){
  clear();
  byId('armoryTabs')?.querySelector('[data-armory-tab="owned"]')?.click();
  byId('kitCategoryTabs')?.querySelector('[data-kit-tab="'+category+'"]')?.click();
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;bagView.open();void refreshOwnerEquipment();
 }
 if(official&&equipmentShortcut&&!document.body.hasAttribute('data-world63-auth-readonly')){
  equipmentShortcut.hidden=false;
  equipmentShortcut.onclick=()=>openOfficialBag('armor');
 }
 open.onclick=()=>{
  if(official){openOfficialBag();return}
  clear();supplies(dialog);intro.textContent='装备后按 J，或用屏幕右侧的操作盘。';dialog.showModal()
 };
 for(const [item,name,hint] of [...items,['','空手','把物品收回背包。']]){
  const b=document.createElement('button'),small=document.createElement('small');
  b.textContent=name;small.textContent=hint;b.append(small);list.append(b);
  b.onclick=()=>select(item);
  const card=document.createElement('button'),title=document.createElement('span');
  card.type='button';card.dataset.item=item;card.setAttribute('aria-label',name);
  const art=document.createElement('canvas');art.width=100;art.height=112;
  const c=art.getContext('2d');
  c.scale(2,2);
  const icon={umbrella:[24,54,.91],flute:[14,54,1.38],kite:[10,88,.63],lantern:[11,49,1.1],
   camera:[1,50,1.45],bubble:[0,52,1.56],rod:[3,51,1.18],bouquet:[3,49,1.65],tableKnife:[2,50,1.55]}[item];
  if(icon){
   c.translate(icon[0],icon[1]);c.scale(icon[2],icon[2]);
   renderItem(c,{y:0,item},0,0)
  }else{
   paper(c,10,22,30,23,'#407463');paper(c,13,17,24,10,'#b67543');paper(c,20,25,10,8,'#ffca65')
  }
  const detail=document.createElement('small');
  detail.textContent=({umbrella:'雨天出行',flute:'演奏',camera:'拍照',kite:'放风筝',lantern:'照明',bubble:'追彩球',rod:'湖畔垂钓',bouquet:'送花',tableKnife:'切分营养餐'})[item]||'收回背包';
  title.textContent=name;title.append(detail);card.append(art,title);card.onclick=()=>select(item);grid.append(card)
 }
 function use(){
  if(!key||!allowed())return;
  if(key===notebookKey){
   if(!notebook.current()){clearNotebook();tell('请在背包重新确认笔记本。');return}
   notebook.use().then(ok=>{
    if(key!==notebookKey)return;
    if(ok&&notebook.current())openOwnedJournal();
    else if(!notebook.current()){clearNotebook();tell('笔记本状态已变化，请重新打开背包。')}
   });return
  }
  if(key==='rod'){fish();return}
  if(key==='bouquet'){
   const message=give();
   if(!flowers())set('');
   tell(message);return
  }
  if(key==='tableKnife'){
   if(!saving&&performance.now()>cutUntil)save({type:'divideMeal'}).then(me=>{
    if(me&&key==='tableKnife')cutUntil=performance.now()+1000
   });
   return
  }
  if(key==='camera'){
   const image=canvas.toDataURL('image/png');
   snap.querySelector('img').src=image;snap.querySelector('a').href=image;
   clear();snap.showModal();return
  }
  if(key==='umbrella'||key==='kite'){set('');return}
  if(key==='flute'&&window.AudioContext){audio??=new AudioContext();audio.resume().catch(()=>{})}
  held=true;emitted=-1000
 }
 function release(){
  held=false;pointer=null;aim=null;pad.firstElementChild.style.transform=''
 }
 function drag(e){
  if(e.pointerId!==pointer||key!=='bubble')return;
  const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,len=Math.hypot(dx,dy);
  aim=len>10?[dx/len,dy/len]:null;
  pad.firstElementChild.style.transform=aim?'translate('+aim[0]*18+'px,'+aim[1]*18+'px)':''
 }
 pad.onpointerdown=e=>{
  if(pointer!=null)return;
  pad.setPointerCapture(e.pointerId);pointer=e.pointerId;drag(e);use()
 };
 pad.onpointermove=drag;
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{if(e.pointerId===pointer)release()};
 pad.onclick=e=>{if(e.detail===0){use();setTimeout(release,220)}};
 addEventListener('keydown',e=>{
  if(!e.repeat&&e.code==='KeyJ'&&allowed()&&!e.ctrlKey&&!e.metaKey)use()
 });
 addEventListener('keyup',e=>{if(e.code==='KeyJ')release()});
 addEventListener('blur',release);
 function scatter(x,y,n){
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n;
   sparks.push({x,y,vx:Math.cos(a)*82,vy:Math.sin(a)*76,life:.48,color:palette[i%5]})
  }
 }
 function wave(x,y){
  balls.length=0;origin={x,y};
  for(let i=0;i<5;i++){
   const a=(i*2/5+stage*.12)*Math.PI;
   balls.push({x:x+Math.cos(a)*124,y:y-30+Math.sin(a)*96,index:i})
  }
 }
 function play(c,x,y,dt,t){
  if(!origin||Math.hypot(origin.x-x,origin.y-y)>380){
   wave(x,y);ribbons.length=0
  }
  for(const ball of balls){
   const bob=Math.sin(t/400+ball.index)*8;
   ball.u=ball.x+Math.sin(t/610+ball.index*2)*18;ball.v=ball.y+bob;
   const {u,v,index}=ball;
   segment(c,u,v+13,u+3,v+26,'#ffe8b7',1.5);
   oval(c,u,v,14,16,'#784538');oval(c,u,v,12.5,14.5,palette[index]);oval(c,u-4,v-6,4,3,'#fff9d7');
   c.fillStyle='#754c32';c.beginPath();c.moveTo(u,v+14);c.lineTo(u-4,v+19);c.lineTo(u+4,v+19);c.fill()
  }
  const target=balls.reduce((best,b)=>!best||Math.hypot(b.u-x,b.v-y+18)<Math.hypot(best.u-x,best.v-y+18)?b:best,null);
  const angle=aim?Math.atan2(aim[1],aim[0]):target?Math.atan2(target.v-y+18,target.u-x):0;
  if(held&&elapsed-emitted>=.17){
   emitted=elapsed;
   ribbons.push({x,y:y-18,vx:Math.cos(angle)*345,vy:Math.sin(angle)*345,life:1.14,index:sequence++%5})
  }
  c.save();c.translate(x,y-18);c.rotate(angle);
  paper(c,7,-6,20,12,'#284e55');paper(c,7,-5,19,9,'#53b5b3');
  oval(c,17,-5,6,6,'#ffcc54');oval(c,27,0,5,8,'#fa8661');oval(c,27,0,2,5,'#f8ffd7');
  if(aim)for(let i=42;i<126;i+=14)oval(c,i,0,2,2,'#fff7ce');
  c.restore();
  for(let i=ribbons.length-1;i>=0;i--){
   const b=ribbons[i];b.x+=dt*b.vx;b.y+=dt*b.vy;b.life-=dt;
   bubble(c,b.x,b.y,7+Math.sin(t/100)*1.4,palette[b.index]);
   const hit=balls.findIndex(a=>Math.hypot(a.u-b.x,a.v-b.y)<21);
   if(hit>=0){
    scatter(b.x,b.y,12);balls.splice(hit,1);b.life=0;points++;
    if(!balls.length){stage++;wave(x,y)}
    if(points>high){high=points;try{localStorage.setItem('ginkgo:fair',String(high))}catch{}}
   }
   if(b.life<=0)ribbons.splice(i,1)
  }
  const line='彩球 '+points+'　·　第 '+stage+' 轮　·　最佳 '+high;
  if(score.textContent!==line)score.textContent=line
 }
 function paint(c,t,x,y,active){
  const current=official?state()?.me?.carried:null;
  if(key===notebookKey&&!notebook.current())clearNotebook();
  const ok=!!key&&active&&free()&&(!official||key===notebookKey||current?.tool===key&&!current.packed);
  if(ok!==shown){pad.hidden=!ok;score.hidden=!ok||key!=='bubble';shown=ok}
  if(!ok){release();last=t;return}
  const dt=Math.min(.06,(t-last)/1000);last=t;elapsed+=dt;
  c.save();c.lineCap='round';
  if(key==='rod'||key==='bouquet'){
   c.save();c.translate(x,y);c.scale(.76,.76);
   if(key==='rod')rod(c);else bouquet(c);
   c.restore()
  }
  if(key==='tableKnife'){c.save();c.translate(x,y);c.scale(.76,.76);tableSetting(c,t<cutUntil?t:0);c.restore()}
  if(key==='camera'){c.save();c.translate(x,y);c.scale(.76,.76);paper(c,6,-21,18,13,'#293934');oval(c,15,-15,5,5,'#7accc1');c.restore()}
  if(key===notebookKey){c.save();c.translate(x,y);c.rotate(-.23);paper(c,6,-25,15,21,'#4c7262');paper(c,9,-23,11,18,'#f9ecc8');paper(c,11,-21,7,2,'#ca8e49');c.restore()}
  if(key==='bubble')play(c,x,y,dt,t);
  if(key==='umbrella'){c.save();c.translate(x,y);c.scale(.76,.76);canopy(c);c.restore()}
  if(key==='lantern'){
   c.save();c.translate(x,y);c.scale(.76,.76);lantern(c,t);c.restore();
   if(held&&elapsed-emitted>.17){
    emitted=elapsed;sparks.push({x:x+17,y:y-18,vx:45*Math.sin(sequence++),vy:-72,life:1.6,color:'#ffed82'})
   }
  }
  if(key==='kite'){
   const moving=Math.hypot(x-lastX,y-lastY)>1;
   wind=Math.min(1,Math.max(0,wind+(moving?1.3:-.48)*dt));lastX=x;lastY=y;
   const u=x+49+wind*28+Math.cos(t/740)*14,v=y-58-wind*95+Math.sin(t/430)*9;
   c.strokeStyle='#fff6ce';c.lineWidth=1.5;c.beginPath();c.moveTo(x+9,y-13);c.quadraticCurveTo(x+67,y-13,u,v);c.stroke();
   c.save();c.translate(u,v);c.rotate(Math.sin(t/520)*.33);
   for(const sign of [-1,1]){
    c.fillStyle=sign===1?'#ed6e44':'#fdbf4c';c.beginPath();c.moveTo(0,-22);c.lineTo(sign*23,0);c.lineTo(0,28);c.fill();
    segment(c,0,23,sign*11,44,'#dd6a49',3)
   }
   oval(c,0,0,5,6,'#ffefb9');c.restore()
  }
  if(key==='flute'){
   segment(c,x,y-20,x+15,y-12,'#8e542e',6);
   if(held&&elapsed-emitted>.29){emitted=elapsed;tone(audio,sequence++);celebrate=elapsed+.65}
   if(celebrate>elapsed){
    c.font='bold 24px serif';c.fillStyle='#fff1a0';c.fillText('♪',x+18,y-53+7*Math.sin(t/160))
   }
  }
  for(let i=sparks.length-1;i>=0;i--){
   const p=sparks[i];p.x+=dt*p.vx;p.y+=dt*p.vy;p.life-=dt;
   oval(c,p.x,p.y,3,3,p.color);if(p.life<=0)sparks.splice(i,1)
  }
  c.restore()
 }
 return {paint,release,syncOwnerEquipment,superWalkEquipped:ownerSuperWalkEquipped,reconcile:q=>{
  if(official){
   if(sheet.open)syncRegisteredHand(q,key===notebookKey?key:'');
   const next=localEnabled&&!q?.packed&&cabinetTool(q?.tool,q?.firm%12)?.id||'';
   if(key===notebookKey){
    if(!next&&notebook.current())return;
    clearNotebook()
   }
   if(key!==next){
    // An authoritative update may occur while viewing the equipment panel.
    // Update the hands without dismissing the dialog or moving focus.
    reset();key=next;canvas.dataset.item=key;pad.hidden=!key;
    if(key)pad.firstElementChild.textContent=({camera:'拍照',flute:'吹奏',lantern:'萤火'})[key];
   }
   return
  }
  if(key&&(q&&!q.packed||key==='bouquet'&&!flowers()))set('')
 },pose:()=>({item:key===notebookKey?'':key,playing:held||key==='tableKnife'&&performance.now()<cutUntil}),enable:on=>{localEnabled=!!on;open.hidden=!on&&!official;if(!on&&key&&!official)set('');if(official&&(dialog.open||sheet.open))renderMapBag()},dancing:()=>key==='flute'&&celebrate>elapsed}
}

export function renderItem(c,p,x,t){
 c.save();c.translate(x,p.y);c.scale(.76,.76);
 if(p.item==='rod')rod(c);
 if(p.item==='bouquet')bouquet(c);
 if(p.item==='tableKnife')tableSetting(c,p.playing?t:0);
 if(p.item==='umbrella')canopy(c);
 if(p.item==='lantern')lantern(c,t);
 if(p.item==='kite'){
  segment(c,7,-13,49,-92,'#fff1c5',1.3);
  c.translate(49,-92);c.rotate(.15*Math.cos(t/520));
  c.beginPath();c.moveTo(0,-20);c.lineTo(19,0);c.lineTo(0,23);c.lineTo(-19,0);
  c.fillStyle='#f07340';c.fill();oval(c,0,1,5,6,'#fbe47c')
 }
 if(p.item==='flute'){
  segment(c,0,-26,19,-16,'#8e542e',6);
  if(p.playing){c.font='bold 24px serif';c.fillStyle='#ffeb8c';c.fillText('♪',24,-38)}
 }
 if(p.item==='camera'){
  paper(c,6,-21,18,13,'#293934');oval(c,15,-15,5,5,'#7accc1')
 }
 if(p.item==='bubble'){
  paper(c,9,-22,16,11,'#408b8c');oval(c,25,-18,4,6,'#ff7850');
  if(p.playing)for(let i=0;i<4;i++){
   const f=(t/860+i*.25)%1;
   bubble(c,26+80*f,-20-f*39,5+3*f,palette[i])
  }
 }
 c.restore()
}

// Unlike the legacy /life iframe, this uses the same scoped world and actor
// as the map. No phone number, target or asserted coordinates are submitted.
export const mapPoliceReasons=Object.freeze({hazard:'现场险情',property:'财物纠纷',help:'请求协助'});
const policeTime=t=>Number.isSafeInteger(t)&&t>=0;
const policeAfter=(t,previous)=>policeTime(t)&&t>=previous;
const policeReason=r=>Object.values(mapPoliceReasons).includes(r);
const dispatchCallLabels=Object.freeze({
 'awaiting-review':'已记录，待核实',
 'review-assigned':'已分派核实，未派警',
 'review-completed':'已完成来电初核，未派警',
 'dispatch-assigned':'已派警，尚未确认出发',
 'dispatch-departed':'已确认出发，尚未到达现场',
 'dispatch-arrived':'已确认到场，待现场处置',
 'dispatch-completed':'现场处置记录已完成，不等于认定违法、立案或罚款',
 'dispatch-interrupted':'此次出警记录已中断'
});
function dispatchTimeline(call){
 if(call.locationAttached!==true||!policeAfter(call.dispatchAt,call.at))return false;
 let previous=call.dispatchAt;
 const interrupted=call.status==='dispatch-interrupted';
 const departed=['dispatch-departed','dispatch-arrived','dispatch-completed'].includes(call.status);
 const arrived=['dispatch-arrived','dispatch-completed'].includes(call.status);
 if(departed||interrupted&&call.departedAt!=null){
  if(!policeAfter(call.departedAt,previous))return false;previous=call.departedAt;
 }else if(call.departedAt!=null)return false;
 if(arrived||interrupted&&call.arrivedAt!=null){
  if(!policeTime(call.departedAt)||!policeAfter(call.arrivedAt,previous))return false;previous=call.arrivedAt;
 }else if(call.arrivedAt!=null)return false;
 if(interrupted)return call.resolvedAt==null&&policeAfter(call.interruptedAt,previous);
 if(call.interruptedAt!=null)return false;
 return call.status==='dispatch-completed'?policeAfter(call.resolvedAt,previous):call.resolvedAt==null
}
// Never project prior officer/position/route fields. Validate old terminal
// milestones against the same call before making them visible to its caller.
function normalizePreviousDispatches(items,call){
 if(!Array.isArray(items)||items.length>5||!call?.locationAttached||Object.hasOwn(call,'intakeRoute'))return [];
 return items.flatMap(d=>{
  if(!d||!['dispatch-interrupted','dispatch-completed'].includes(d.status))return [];
  const q={status:d.status,dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),
   ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.interruptedAt!=null?{interruptedAt:d.interruptedAt}:{}),
   ...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{})};
  return dispatchTimeline({at:call.at,locationAttached:true,...q})?[q]:[];
 });
}
function normalizeFieldAssignment(field){
 if(field==null)return null;
 if(typeof field!=='object'||!Number.isSafeInteger(field.number)||field.number<1||
    !policeTime(field.at)||!policeReason(field.reason)||!['assigned','departed','arrived'].includes(field.stage)||
    !Number.isSafeInteger(field.city)||field.city<0||field.city>=63||
    ![field.x,field.y].every(Number.isSafeInteger)||!policeAfter(field.dispatchAt,field.at)||
    (field.stage==='assigned'?field.departedAt!=null||field.arrivedAt!=null:!policeAfter(field.departedAt,field.dispatchAt))||
    (field.stage==='arrived'?!policeAfter(field.arrivedAt,field.departedAt):field.arrivedAt!=null))return null;
 // Only the officer's authorized active assignment carries exact coordinates.
 const {number,at,reason,stage,city,x,y,dispatchAt,departedAt,arrivedAt}=field;
 return {number,at,reason,stage,city,x,y,dispatchAt,
  ...(departedAt!=null?{departedAt}:{}),...(arrivedAt!=null?{arrivedAt}:{})}
}
export function normalizeMapPoliceDesk(data){
 if(typeof data?.paused!=='boolean'||typeof data?.atScene!=='boolean'||
    !Number.isSafeInteger(data?.revision))return null;
 const call=data.call;
 if(call!=null&&(!policeTime(call.at)||!policeReason(call.reason)||typeof call.status!=='string'||!Object.hasOwn(dispatchCallLabels,call.status)||
    typeof call.locationAttached!=='boolean'||call.intakeRoute!==undefined&&(!['station-desk','unassigned-location'].includes(call.intakeRoute)||!call.locationAttached||call.intakeRoute==='station-desk'&&call.status.startsWith('dispatch-'))||call.status==='review-assigned'&&
    (!call.locationAttached||!policeAfter(call.assignedAt,call.at))||
    call.status==='review-completed'&&(!call.locationAttached||!policeAfter(call.completedAt,call.at))||
    call.status.startsWith('dispatch-')&&!dispatchTimeline(call)))return null;
 if(call?.reviewDeskConfirmed!==undefined&&(call.reviewDeskConfirmed!==false||call.status!=='review-assigned'))return null;
 const queue=data.reviewQueue;
 if(queue!=null&&(!Array.isArray(queue)||queue.length>12||queue.some(q=>!Number.isSafeInteger(q?.number)||
  q.number<1||!policeReason(q.reason)||!policeTime(q.at)||q.mine!==undefined&&q.mine!==true||q.fieldDispatchAvailable!==undefined&&q.fieldDispatchAvailable!==false)))return null;
 const field=normalizeFieldAssignment(data.fieldAssignment);
 if(data.fieldAssignment!=null&&!field)return null;
 // A caller sees receipt milestones, never the officer or exact scene coordinates.
 const own=call==null?null:{at:call.at,reason:call.reason,status:call.status,locationAttached:call.locationAttached,...(call.intakeRoute!==undefined?{intakeRoute:call.intakeRoute}:{})};
 if(own&&call.reviewDeskConfirmed===false)own.reviewDeskConfirmed=false;
 if(own)for(const key of ['assignedAt','completedAt','dispatchAt','departedAt','arrivedAt','resolvedAt','interruptedAt'])
  if(policeTime(call[key]))own[key]=call[key];
 const previous=own?normalizePreviousDispatches(call.previousDispatches,own):[];
 if(previous.length)own.previousDispatches=previous;
 return {paused:data.paused,call:own,queue:queue?.map(({number,at,reason,mine,fieldDispatchAvailable})=>({number,at,reason,...(mine===true?{mine}: {}),...(fieldDispatchAvailable===false?{fieldDispatchAvailable}: {})}))??null,fieldAssignment:field};
}
export const mapPoliceRequest=kind=>typeof kind==='string'&&Object.hasOwn(mapPoliceReasons,kind)
 ?{type:'legal',op:'call',kind}:null;

// One current-page gate shared by both official report entry points. Never
// retry a potentially committed command or send asserted client coordinates.
export function createMapPoliceSubmission({scope,refreshPosition,submit}){
 let pending=null;
 const operations=new Set(['call','report','reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall','releaseCall']);
 const presenceRequired=new Set(['reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall']);
 return async (command,{onPhase,stillCurrent}={})=>{
  if(command?.type!=='legal'||!operations.has(command.op))return {error:'无效游戏接警请求，未提交。'};
  const role=scope(),current=()=>!!role&&scope()===role&&(!stillCurrent||stillCurrent()===true);
  if(!current())return {error:'角色或会话未确认，未提交请求。'};
  if(pending)return {error:'已有游戏接警请求正在处理，请勿重复提交。'};
  const token={role};pending=token;let sent=false;
  try{
   const release=command.op==='releaseCall';
   onPhase?.(release?'preparing':'position');
   const position=release?null:await refreshPosition();
   if(!current())return {error:'角色、会话或接警窗口已变化，未提交此次请求。'};
   if(presenceRequired.has(command.op)&&position!==true)return {error:'尚未确认当前位置，未提交本次操作。请在所需地点重试。'};
   sent=true;onPhase?.('submission');
   const result=await submit(command);
   return result??{error:'请求结果未确认，请查看正式接警记录，勿重复提交。'};
  }catch{
   return {error:sent?'请求结果未确认，请查看正式接警记录，勿重复提交。':'位置同步暂不可用，未提交请求。请稍后重试。'};
  }finally{if(pending===token)pending=null}
 }
}

export function installWorld63Phone({link,dialog,frame,scope,submit,refreshPosition,fetchDesk,button,navigateField,submitPolice}){
 if(!link||!dialog)return;
 link.textContent='手机';link.setAttribute('aria-label','打开随身手机');
 link.setAttribute('aria-haspopup','dialog');link.setAttribute('aria-controls',dialog.id);
 frame?.remove();
 const node=(name,text,attrs={})=>{
  const el=document.createElement(name);el.textContent=text;
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  return el;
 };
 const panel=node('section','',{id:'world63PolicePanel','aria-labelledby':'world63PoliceTitle'});
 const telecom=node('a','拨号与短信 ↗',{href:'/telecom#telecom-calls-title',target:'_blank',rel:'noopener noreferrer'});
 const handset=node('a','手机首页 ↗',{href:'/phone',target:'_blank',rel:'noopener noreferrer'});
 const phoneLinks=node('nav','',{'aria-label':'手机应用'});phoneLinks.append(telecom,handset);
 const simNote=node('small','未办理游戏 SIM 卡时，请先在通信页开通。');
 const title=node('h2','游戏接警台',{id:'world63PoliceTitle'});
 const about=node('p','只有主动提交才会留下游戏内记录。这不接入现实电话，也不会自动派警；警局一楼室内求助只进入初核，出警、到场和处置状态以服务端正式回执为准。');
 const status=node('p','',{id:'world63PoliceStatus',role:'status'});
 const receipt=node('p','',{id:'world63PoliceReceipt'});
 const past=node('section','',{id:'world63PolicePreviousDispatches',hidden:''});past.hidden=true;
 const choices=node('div','',{id:'world63PoliceReasons'});
 const desk=node('section','',{id:'world63OnDutyReview',hidden:''});desk.hidden=true;
 const refresh=button('刷新接警记录',()=>read());
 panel.append(phoneLinks,simNote,title,about,status,receipt,past,choices,desk,refresh);dialog.append(panel);
 let openedScope=null,sequence=0,posting=null,data=null;
 // Only the ordinary caller's potentially committed request is retained
 // across this window's private readbacks; do not alter the shared submit
 // gate or officer workflow.
 const unresolvedCalls=new Map(),pendingCall=()=>unresolvedCalls.get(openedScope);
 const pendingNotice=attempt=>attempt.phase==='submission'?
  '游戏接警请求尚待确认，请勿重复提交。':'未确认本次提交结果。请只刷新正式接警记录，不要重复提交。';
 const same=(n=sequence)=>dialog.open&&n===sequence&&!!openedScope&&openedScope===scope();
 const clear=()=>{data=null;receipt.textContent='';receipt.hidden=true;past.replaceChildren();past.hidden=true};
 function render(){
  for(const choice of choices.children)choice.disabled=!!posting||!!pendingCall()||!data||data.paused||!same();
  refresh.disabled=!!posting||!same();
  const call=data?.call,field=data?.fieldAssignment,viewSequence=sequence;
  receipt.hidden=!call;
  receipt.textContent=call?call.reason+' · '+dispatchCallLabels[call.status]+' · '+(call.locationAttached?'已附游戏内位置':'未附游戏内位置')+(call.intakeRoute==='station-desk'?' · 警局室内问询，仅初核，不派警':call.intakeRoute==='unassigned-location'?' · 暂未归属可接手辖区':''):'';
  if(call?.reviewDeskConfirmed===false)receipt.textContent+=' · 已有人接手，值班台暂未确认可继续核实';
  desk.hidden=(!data?.queue&&!field)||!same();
  const history=same()?(call?.previousDispatches??[]):[];
  past.replaceChildren();past.hidden=!history.length;
  if(history.length){
   past.append(node('h3','同一来电此前出警记录'));
   for(const [i,d] of history.entries()){
    const stages=['此前第'+(i+1)+'次','已派警'];
    if(d.departedAt!=null)stages.push('已确认出发');
    if(d.arrivedAt!=null)stages.push('已确认到场');
    stages.push(dispatchCallLabels[d.status]);
    past.append(node('p',stages.join(' · ')));
   }
  }
  desk.replaceChildren();
  if(!desk.hidden){
   const disabled=!!posting||data.paused||!same();
   if(field){
    const section=node('section','',{id:'world63PoliceFieldAssignment'});
    const stageLabel={assigned:'已领取，待确认出发',departed:'已出发，待确认到场',arrived:'已到场，待记录现场处置'}[field.stage];
    section.append(node('h3','私有现场任务 #'+field.number),
     node('p',field.reason+' · '+stageLabel),
     node('p',(cityNames[field.city]??'城市编号 '+field.city)+' · 地图坐标 ('+field.x+', '+field.y+')'),
     node('p','必须实际移动到现场并由服务端核实，导航不会自动出发或到场；记录处置不等于认定违法、立案或罚款。'));
    const current=()=>same(viewSequence)&&data?.fieldAssignment===field;
    const op={assigned:'departCall',departed:'arriveCall',arrived:'resolveCall'}[field.stage];
    const caption={assigned:'确认已在室外，开始出发',departed:'确认已到达现场',arrived:'完成现场处置记录'}[field.stage];
    for(const [label,action] of [[caption,op],['中断现场任务','releaseCall']]){
     const control=button(label,()=>send(current()?{type:'legal',op:action,number:field.number}:null));
     control.disabled=disabled;section.append(control)
    }
    if(typeof navigateField==='function'){
     const nav=button('导航至现场（不改变处置状态）',()=>{
      if(current()&&!posting&&data.paused===false)return navigateField({...field})
     });
     nav.disabled=disabled;section.append(nav)
    }
    desk.append(section)
   }
   if(data.queue){
    desk.append(node('h3','在岗核实台'));
    if(!data.queue.length)desk.append(node('p','本市暂无可接手的来电。'));
    for(const entry of data.queue){
     const stillMine=()=>same(viewSequence)&&data?.queue?.some(q=>q.number===entry.number&&q.mine===entry.mine&&q.fieldDispatchAvailable===entry.fieldDispatchAvailable);
     const take=button((entry.mine?'完成来电初核 #':'接手核实 #')+entry.number+' · '+entry.reason,()=>{
      return send(stillMine()?{type:'legal',op:entry.mine?'finishCallReview':'reviewCall',number:entry.number}:null)
     });
     take.disabled=disabled;desk.append(take);
     if(entry.fieldDispatchAvailable===false)desk.append(node('p','此记录为警局室内问询，仅初核，不直接派警。'));
     if(entry.mine&&!field&&entry.fieldDispatchAvailable!==false){
      const dispatch=button('派警并领取现场任务 #'+entry.number,()=>{
       return send(stillMine()&&!data?.fieldAssignment?{type:'legal',op:'dispatchCall',number:entry.number}:null)
      });
      dispatch.disabled=disabled;desk.append(dispatch)
     }
    }
   }
  }
 }
 async function read(fallback=''){
  const n=++sequence;clear();render();
  if(!same(n)){status.textContent='正在等待确认正式登录与当前角色；确认后会自动读取接警记录。若一直未确认，请关闭手机并重新进入正式地图。';return false}
  status.textContent=pendingCall()?pendingNotice(pendingCall()):'正在读取正式接警记录…';
  let projected;
  try{projected=normalizeMapPoliceDesk(await fetchDesk())}catch{}
  if(!same(n)){
   if(dialog.open&&n===sequence){status.textContent='角色或会话已变化，请重新打开手机。';clear();render()}
   return false
  }
  if(!projected){status.textContent=pendingCall()?pendingNotice(pendingCall())+' 接警台暂不可用，请稍后刷新。':fallback||'接警台暂不可用，未核实任何新记录。';render();return false}
  const attempt=pendingCall(),call=projected.call;
  // Older private reads cannot establish that a possibly committed POST
  // has completed. A newer same-reason receipt can; a confirmed pre-write
  // rejection is also clear once a valid same-role read succeeds.
  if(attempt&&attempt.phase!=='submission'&&(attempt.phase==='rejected'||
     call&&call.reason===attempt.reason&&(attempt.priorAt===null||call.at>attempt.priorAt))){
   fallback=attempt.feedback||fallback;unresolvedCalls.delete(openedScope);
  }
  data=projected;
  const waiting=pendingCall()?pendingNotice(pendingCall()):'';
  status.textContent=projected.paused?'正式世界已暂停，不能提交新请求。'+(waiting?' '+waiting:''):
   waiting||fallback||(data.call?'可查看上一次提交的正式记录。':'暂无你的接警记录。');
  render();return true
 }
 async function send(command){
  const ordinary=command?.type==='legal'&&command.op==='call';
  if(!command||posting||ordinary&&pendingCall()||data?.paused!==false||!same())return;
  const token={scope:openedScope};posting=token;render();
  const n=sequence;let sent=false,readStarted=false;
  const attempt=ordinary?{reason:mapPoliceReasons[command.kind],priorAt:data?.call?.at??null,phase:'preparing',feedback:''}:null;
  const markSubmission=()=>{
   sent=true;
   if(attempt){attempt.phase='submission';unresolvedCalls.set(token.scope,attempt)}
  };
  const settle=result=>{
   if(!attempt||!sent)return;
   const denied=result?.commandOutcome==='rejected'&&typeof result.error==='string'&&!!result.error;
   const accepted=!!result?.me&&!result?.error;
   attempt.phase=denied?'rejected':accepted?'accepted':'uncertain';
   attempt.feedback=denied?result.error:accepted?'请求已提交，回执以接警台记录为准。':'已核对到本人的正式接警记录。';
  };
  const readCurrent=async fallback=>{
   if(!same(n))return;
   readStarted=true;await read(fallback)
  };
  status.textContent='正在准备游戏接警请求…';
  const timer=setTimeout(()=>{if(same(n))status.textContent=sent?'请求仍待确认，请勿重复提交，可稍后查看正式接警记录。':'正在同步位置，尚未提交请求…'},6000);
  try{
   if(typeof submitPolice==='function'){
    const result=await submitPolice(command,{stillCurrent:()=>same(n),onPhase:phase=>{
     if(phase==='submission')markSubmission();
     if(same(n))status.textContent=sent?'正在提交游戏接警请求，等待正式回执…':phase==='position'?'正在同步位置，尚未提交请求…':'正在准备勤务操作…';
    }});
    settle(result);
    await readCurrent(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));
    return
   }
   // The assigned officer can explicitly release away from the scene.
   // Do not make that existing action wait for location synchronization.
   const release=command.type==='legal'&&command.op==='releaseCall';
   const position=release?null:await refreshPosition();
   if(!same(n))return;
   // Stages requiring presence still need a positively acknowledged
   // refresh. The ordinary call's location submission is unchanged.
   if(command.type==='legal'&&['reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall'].includes(command.op)&&position!==true){
    status.textContent='尚未确认当前位置，未提交本次勤务操作。请在所需地点重试。';
    return
   }
   markSubmission();
   status.textContent='正在提交游戏接警请求，等待正式回执…';
   const result=await submit(command);
   settle(result);
   await readCurrent(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));
  }catch{
   if(attempt&&sent)settle(null);
   if(same(n)){
    if(sent)await readCurrent('未确认提交结果，请查看正式记录。');
    else status.textContent='位置同步暂不可用，未提交请求。请稍后重试。'
   }
  }finally{
   clearTimeout(timer);
   if(posting===token){
    posting=null;render();
    if(dialog.open&&n!==sequence&&token.scope===openedScope&&same()&&(!data||attempt&&sent&&!readStarted))
     void read('先前请求已结束等待，请核对正式接警记录。')
   }
  }
 }
 for(const [kind,caption] of Object.entries(mapPoliceReasons))
  choices.append(button(caption,()=>send(mapPoliceRequest(kind))));
 dialog.addEventListener('close',()=>{
  sequence++;openedScope=null;clear();render();
 });
 link.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  e.preventDefault();if(dialog.open)return;
  openedScope=scope();dialog.showModal();
  void read(posting?'已有请求尚待确认，请勿重复提交；以下以正式记录为准。':'');
 });
 return ()=>{
  if(!dialog.open)return;
  const current=scope();
  // The first opening may precede the accepted map/role snapshot.
  // Only an initially unbound window may adopt the first verified scope.
  // Bound role changes or loss still close; do not repurpose a private view.
  if(openedScope){if(openedScope!==current)dialog.close();return}
  if(!current)return;
  openedScope=current;
  // The existing map reconciliation invokes this. Latch before reading,
  // so repeated frame calls cannot repeat the GET or send any command.
  void read(posting?'已有请求尚待确认，请勿重复提交；以下以正式记录为准。':'')
 };
}

// Only disclosure and UI focus. Never cancel a walk, board, pause or refocus the map.
export function installCompactMapTools(view,tools,toggle,inventory){
 if(!view||!tools||!toggle)return;
 const doc=view.ownerDocument,expanded=()=>view.hasAttribute('data-map-tools-open');
 let hiddenOpener=null;
 const set=open=>{
  view.toggleAttribute('data-map-tools-open',open);
  toggle.setAttribute('aria-expanded',String(open));
 };
 // New official shell has two direct item shortcuts, so the old disclosure
 // has no remaining content. Keep the legacy shell behavior unchanged.
 if(tools.querySelector?.('#equipmentShortcut')&&doc.body?.hasAttribute('data-world63-owner-play')){
  set(false);toggle.hidden=true;return;
 }
 toggle.addEventListener('click',()=>set(!expanded()));
 tools.addEventListener('click',e=>{
  const tapped=e.target.closest?.('button');
  if(!expanded()||!tapped||tapped===toggle)return;
  // The target click opens inventory before this bubble listener collapses
  // the tray. The native dialog cannot return focus to a hidden pocket button.
  if(tapped.id==='pocket'&&inventory?.open)hiddenOpener=tapped;
  set(false)
 });
 inventory?.addEventListener('close',()=>{
  const opener=hiddenOpener;
  hiddenOpener=null;
  if(!opener||expanded()||doc.hidden||doc.querySelector('dialog:modal')||!toggle.getClientRects().length)return;
  const at=doc.activeElement;
  if(!at||at===doc.body||at===opener||inventory.contains(at))toggle.focus({preventScroll:true})
 });
 doc.addEventListener('pointerdown',e=>{
  if(expanded()&&!tools.contains(e.target))set(false)
 },true);
 tools.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!expanded())return;
  e.preventDefault();e.stopPropagation();set(false);
  toggle.focus({preventScroll:true})
 });
}
