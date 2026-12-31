import {catalog,generate,validate,walk,rect} from './city2d-build-model.js';
import {homeFootPoints,homeStops} from './city2d-build-access.js';
import {paintHome} from './city2d-build-art.js';
import {matchesHomeAddress} from './city2d-housing-return.js?v=29daa33fc682';
import {confirmAtPlace} from './city2d-leisure.js';
import {editHome} from './city2d-build-editor.js?v=1798f4ebe0de';
export {prepareHomeEditorStyle} from './city2d-build-editor.js?v=1798f4ebe0de';

export const homeBuildHeaders=Object.freeze({'X-Xile-Map-Mode':'national-63'});
export const homeBuildEndpoint='/api/world/world63/home-build';
const actions=Object.freeze({sofa:'坐下',chair:'坐下',bed:'躺下休息',lamp:'切换灯光',tv:'看电视',table:'用餐',plant:'浇水'});
export const editStop=Object.freeze([470,490,'住宅装修','调整现有家具和饰面']);
const token=/^[a-f0-9]{64}$/;
const layoutToken=/^[A-Za-z0-9_-]{32,128}$/;
const furnitureKeys=new Set(['id','kind','x','y','r','stored']);
export function homeDraftPrefix(binding,layoutScope){
 return ['xile.home-build',binding.scope,layoutScope,binding.unit].join('.')+'.'
}
export function discardHomeDrafts(binding,layoutScope){
 const prefix=homeDraftPrefix(binding,layoutScope);
 try{
  for(let i=localStorage.length-1;i>=0;i--){
   const key=localStorage.key(i);
   if(key?.startsWith(prefix))localStorage.removeItem(key)
  }
 }catch{}
}

/** Local UI gating only. The server derives the current official unit again. */
export function localHomeLease({scope,lease,tick,plotId,room},apartment){
 if(typeof scope!=='string'||!token.test(scope)||!Number.isSafeInteger(tick)||tick<0||
    !Number.isSafeInteger(lease?.unit)||lease.unit<0||!Number.isSafeInteger(lease?.city)||
    !Number.isSafeInteger(lease?.until)||lease.until<=tick)return null;
 let home;
 try{home=apartment(lease.unit)}catch{return null}
 const floor=lease.floor??1;
 if(!matchesHomeAddress(home,lease,floor)||home.id!==plotId||room!==home.id+':'+floor)return null;
 return {scope,unit:room,city:home.city,until:lease.until}
}
export const sameHome=(a,b)=>!!a&&!!b&&a.scope===b.scope&&a.unit===b.unit&&a.city===b.city&&a.until===b.until;

function portalsFor(stops){
 return [stops.exit,stops.service,stops.stairs,editStop].filter(Boolean)
}
export function usableHome(plan,ordinary){
 const invalid=validate(plan);
 if(invalid)return {error:invalid};
 const points=homeFootPoints(plan),portals=portalsFor(ordinary);
 if(portals.some(([x,y])=>!walk(plan,x,y)||!points.some(([u,v])=>Math.hypot(u-x,v-y)<=7)))
  return {error:'请保留出口、楼梯、值班台和装修位置的通道'};
 const stops=homeStops(plan,portals,points);
 if(stops.size!==plan.items.filter(i=>!i.stored).length)return {error:'请为每件家具保留可走到的独立使用位置'};
 return {stops}
}
/** Free-placement allowlist: preserve furniture IDs, kinds, walls and labels. */
export function freeHomeChange(base,next,ordinary){
 if(next?.v!==base.v||!Array.isArray(next?.items)||next.items.length!==base.items.length||
    !Array.isArray(next.walls)||next.walls.length!==base.walls.length||
    Object.keys(next).length!==Object.keys(base).length||Object.keys(next).some(k=>!Object.hasOwn(base,k))||
    next.items.some(item=>!item||Object.keys(item).length!==furnitureKeys.size||Object.keys(item).some(k=>!furnitureKeys.has(k)))||
    JSON.stringify(next.walls)!==JSON.stringify(base.walls)||JSON.stringify(next.labels)!==JSON.stringify(base.labels))
  return '目前只可调整现有家具和免费饰面';
 const invalid=usableHome(next,ordinary).error;
 if(invalid)return invalid;
 const before=new Map(base.items.map(i=>[i.id,i.kind]));
 const still=next.items.length===before.size&&next.items.every(i=>before.get(i.id)===i.kind);
 return still?'':'目前只可调整现有家具和免费饰面'
}
export function readHome(data,binding,ordinary){
 if(!data||!binding||typeof binding.unit!=='string'||!Number.isSafeInteger(binding.city)||binding.city<0||data.unit!==binding.unit||data.city!==binding.city||data.canEdit!==true||typeof data.layoutScope!=='string'||!layoutToken.test(data.layoutScope)||
    !Number.isSafeInteger(data.revision)||data.revision<0)return null;
 return freeHomeChange(generate(binding.unit),data.plan,ordinary)?null:{
  unit:data.unit,city:data.city,revision:data.revision,plan:data.plan,canEdit:true,layoutScope:data.layoutScope
 }
}
export async function fetchHomeInterior(binding,ordinary,fetcher=fetch){
 const response=await fetcher(homeBuildEndpoint,{credentials:'same-origin',cache:'no-store',headers:homeBuildHeaders,signal:AbortSignal.timeout(10000)});
 const value=await response.json().catch(()=>null);
 if(!response.ok)throw Object.assign(new Error(value?.error||'正式住宅暂不可读取'),{status:response.status,code:value?.code});
 const data=readHome(value,binding,ordinary);
 if(!data)throw new Error('住宅房间、租约或布局不匹配');
 return data
}
// 沿用现有休息与地图背包指令。打开面板不消耗物品，体力变化由服务端确认。
function dailyUse(kind,ui){
 const {society,modal,title,body,actions,button,visit,clearInput}=ui;
 const data=society.tradeSnapshot(),me=data?.me;
 if(!me||data.paused!==false||!ui.current())return '当前无法使用，请稍后再试。';
 const resting=kind==='bed',whole=me.bag?.[6]||0,parts=me.servings||0;
 const canRest=d=>!d.me.work&&!d.me.assignment&&!d.me.tram&&d.me.rested!==d.tick&&d.me.energy<100;
 const options=[];
 let line='体力 '+me.energy+' / 100';
 if(resting){
  if(canRest(data)){
   line+='。每班可以在家休息一次。';
   options.push(confirmAtPlace(ui,'休息 · 体力 +'+Math.min(100-me.energy,30),{type:'rest'},canRest,
    (_,result)=>result.me.rested===result.tick))
  }else line+=me.energy>=100?'。体力已满。':me.rested===data.tick?'。本班已休息过。':'。请先结束当前工作。'
 }else{
  line+='\n地图背包 · 营养餐 '+whole+' 份 · 分餐 '+parts+' 份';
  if(!whole&&!parts)line+='\n可到面包房购买营养餐。';
  else if(me.energy>=100)line+='\n体力已满。';
  else{
   if(whole)options.push(confirmAtPlace(ui,'吃一整份营养餐 · +'+Math.min(100-me.energy,35),
    {type:'eat'},d=>d.me.energy<100&&d.me.bag?.[6]===whole,
    (_,result)=>result.me.bag?.[6]===whole-1));
   if(parts)options.push(confirmAtPlace(ui,'吃一份分餐 · +'+Math.min(100-me.energy,parts%2?18:17),
    {type:'eatServing'},d=>d.me.energy<100&&d.me.servings===parts,
    (_,result)=>result.me.servings===parts-1))
  }
 }
 title.textContent=resting?'卧室 · 休息':'餐桌 · 用餐';
 body.textContent=line;visit.hidden=true;
 actions.replaceChildren(...options,button('离开',()=>modal.close()));
 clearInput();modal.showModal()
}

function paintTelevision(c,item,time){
 const [x,y,w,h]=rect(item);
 c.save();c.translate(x+w/2,y+h/2);c.rotate(item.r*Math.PI/2);c.translate(-26,-8);
 c.beginPath();c.rect(5,-5,42,11);c.clip();
 c.fillStyle='#90cee1';c.fillRect(5,-5,42,11);
 c.fillStyle='#fff6b6';c.beginPath();c.arc(37,-2,3,0,Math.PI*2);c.fill();
 for(const [color,speed,base] of [['#57839c',120,1],['#27586b',60,4]]){
  c.fillStyle=color;c.beginPath();c.moveTo(5,6);
  for(let u=5;u<=47;u+=2)c.lineTo(u,base+Math.sin((u+time/speed)*.31)*1.7);
  c.lineTo(47,6);c.fill()
 }
 c.restore()
}
export function homeInterior(snapshot,ordinary){
 const art=document.createElement('canvas');art.width=840;art.height=560;
 const ctx=art.getContext('2d'),{plan}=snapshot,places=usableHome(plan,ordinary).stops;
 const stops={...ordinary,'home-build-edit':editStop},items=new Map(),off=new Set();
 for(const item of plan.items){
  const spot=places.get(item.id);if(item.stored||!spot)continue;
  const k='home-furn-'+item.id;
  items.set(k,item);stops[k]=[...spot,catalog[item.kind].name,actions[item.kind],rect(item)]
 }
 paintHome(ctx,plan);
 let active=null,stationary=null;
 const watered=new Map();
 function near(x,y){
  if(!walk(plan,x,y))return;
  // Stops are assigned unique reachable feet. For a confirmed home choose
  // the nearest of them, not the first key in the shared interaction radius.
  let key,best=29;
  for(const [id,[u,v]] of Object.entries(stops)){
   const gap=Math.hypot(u-x,v-y);
   if(gap<best&&Array.from({length:Math.max(1,Math.ceil(gap/2))},(_,i)=>{const f=(i+1)/Math.max(1,Math.ceil(gap/2));return walk(plan,x+(u-x)*f,y+(v-y)*f)}).every(Boolean)){key=id;best=gap}
  }
  return key
 }
 function still(x,y){
  if(active&&(x!==stationary[0]||y!==stationary[1])){active=null;stationary=null}
  return active
 }
 return {art,stops,snapshot,canWalk:(x,y)=>walk(plan,x,y),near,
 seated(x,y){return !!still(x,y)&&['chair','sofa'].includes(active.kind)},
 use(key,x,y,ui){
  const item=items.get(key);if(!item||near(x,y)!==key)return;
  if(ui&&(item.kind==='bed'||item.kind==='table'))return dailyUse(item.kind,ui);
  if(item.kind==='lamp'){
   if(off.has(item.id))off.delete(item.id);else off.add(item.id);
   paintHome(ctx,plan,off);return off.has(item.id)?'关灯了':'开灯了'
  }
  if(item.kind==='plant'){
   if(watered.has(item.id))return '这盆花已经浇过水了';
   watered.set(item.id,{item,start:performance.now()});return '浇好水了，花开了'
  }
  if(active===item){active=null;stationary=null;return '结束使用'}
  active=item;stationary=[x,y];return actions[item.kind]+' · 移动可结束'
 },drawUse(c,x,y,time=performance.now()){
  for(const {item,start} of watered.values()){
   const [u,v]=rect(item),elapsed=time-start;
   c.save();c.translate(u+12,v+7);
   if(elapsed<1100){
    c.fillStyle='#73cddf';
    for(let i=0;i<4;i++)c.fillRect(i*5-8,(elapsed/26+i*6)%22-24,3,5)
   }else{
    c.fillStyle='#ffb6bb';
    for(let i=0;i<5;i++){
     c.rotate(Math.PI*.4);c.beginPath();c.arc(4,0,3,0,Math.PI*2);c.fill()
    }
    c.fillStyle='#ffdf7a';c.beginPath();c.arc(0,0,3,0,Math.PI*2);c.fill()
   }
   c.restore()
  }
  if(!still(x,y))return;
  if(active.kind==='tv')paintTelevision(c,active,time);
  const [u,v,w]=rect(active);c.save();c.fillStyle='#19463e';c.textAlign='center';
  c.font='bold 15px sans-serif';c.fillText(actions[active.kind]+'中',u+w/2,v-18);c.restore()
 }}
}
export function openHomeEditor(snapshot,binding,ordinary,title,canUse,onSave){
 return editHome(snapshot,onSave,{
  title,endpoint:homeBuildEndpoint,headers:homeBuildHeaders,
  portals:portalsFor(ordinary).map(p=>[p[0],p[1],
   p===editStop?'装修':p===ordinary.service?'值班台':p[2]??(p===ordinary.exit?'出口':'楼梯')]),
  draftPrefix:homeDraftPrefix(binding,snapshot.layoutScope),paint:paintHome,
  purgeDrafts:()=>discardHomeDrafts(binding,snapshot.layoutScope),
  async checkScope(){
   const fresh=await fetchHomeInterior(binding,ordinary);
   return fresh.layoutScope===snapshot.layoutScope
  },
  canUse,validate:plan=>freeHomeChange(snapshot.plan,plan,ordinary),
  readReply(value,submitted){
   const saved=readHome(value,binding,ordinary);
   if(!submitted||!saved||saved.layoutScope!==snapshot.layoutScope||saved.revision!==snapshot.revision+1)return null;
   const {plan}=saved;
   if(['ceiling','paper','floor'].some(k=>plan[k]!==submitted[k]))return null;
   // 服务端会按原清单顺序恢复家具，核对时按原件编号比对。
   for(const item of plan.items){
    const requested=submitted.items.find(i=>i.id===item.id);
    if(!requested||Object.keys(item).some(k=>item[k]!==requested[k]))return null
   }
   return saved
  }
 })
}
