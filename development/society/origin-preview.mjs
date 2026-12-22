import {seats} from '../../site/city2d-nation-data.js';
import {cityNames} from '../../site/city2d-cities.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {streetTop,national} from '../../site/city2d-grid.js';
import {driveSurface} from '../../site/city2d-drive-ground.js';
import {blocker} from '../../site/city2d-geometry.js';

import {residentialUnits,residentialCapacity} from '../../site/city2d-residential-units.js';
// The existing market lists unit one, not the entire building.
const marketHomes=new Set(wards.map((_,i)=>apartment(i).id));

// Isolated preview only. The registering service must supply its own locked
// point balance and reservations. Never accept those from the form.
export function originChoice(choice={}){
 const {state,city,ward}=choice;
 const allowed=Object.keys(choice).every(k=>['state','city','ward'].includes(k));
 if(!allowed||state!==undefined&&!seats.some(s=>s.state===state)||
   city!==undefined&&(!Number.isSafeInteger(city)||!seats[city]||!state||seats[city].state!==state)||
   ward!==undefined&&(!Number.isSafeInteger(ward)||!wards[ward]||wards[ward].city!==city))throw Error('出生地区不匹配');
 const cost=ward!==undefined?3:city!==undefined?2:state!==undefined?1:0;
 const matches=[];
 for(const [index,d] of wards.entries()){
  if(ward!==undefined&&index!==ward||city!==undefined&&d.city!==city||
     state!==undefined&&seats[d.city].state!==state)continue;
  matches.push(index)
 }
 return {cost,matches}
}
export function* originSites(world,index,seed=0){
 const area=wards[index];
 if(!area||!national)throw Error('出生点需要全国街区');
 for(let k=0;k<144;k++){
  const slot=(seed%144+k*37)%144;
  const i=area.i-6+slot%12,j=area.j-6+Math.floor(slot/12);
  const tile=world.at(i*840+420,streetTop(j)+280);
  if(!tile||tile.lake||tile.water||tile.avenue||tile.place?.area?.city!==area.city||
     tile.place?.area?.n!==area.n||tile.network?.tunnel)continue;
  for(const [door,point] of Object.entries(tile.stops||{})){
   const lot=tile.lots?.find(l=>l.plotId===door);
   if(!residentialCapacity(lot))continue;
   const reserved=marketHomes.has(door)?residentialUnits(lot).next().value?.home:null;
   const [u,v]=point;
   if(!Number.isFinite(u)||!Number.isFinite(v))continue;
   for(const distance of [24,40,56,72])for(const sign of [-1,1]){
    const x=Math.round(u)+sign*distance,y=Math.round(v);
    const safe=(a,b)=>world.at(a,b)===tile&&driveSurface(tile,a,b)==='sidewalk'&&!blocker('street',a,b,world,true);
    if(!safe(x,y)||!safe(x-8,y)||!safe(x+8,y)||!safe(x,y-6)||!safe(x,y+6))continue;
    let clear=true;
    for(let n=0;n<=distance;n+=2){
     const a=x+(u-x)*n/distance,b=y+(v-y)*n/distance;
     if(world.at(a,b)!==tile||blocker('street',a,b,world,true)||driveSurface(tile,a,b)==='paved'){clear=false;break}
    }
    if(clear)for(const unit of residentialUnits(lot,seed)){
     if(unit.home===reserved)continue;
     yield {x,y,city:area.city,ward:index,...unit,homeName:lot.name,i,j}
    }
   }
  }
 }
}
// Each scenario owns its journal. Saving it never writes to live accounts.
// One doorway has a single horizontal sidewalk. Earliest x first maximizes
// the number of people spaced at least 32 units apart. Keep only one
// building in memory even when the request covers the entire country.
function* groupSites(sites,count,clear){
 if(count===1){for(const p of sites)if(clear(p))yield p;return}
 let door,homes;
 for(const point of sites){
  if(door!==point.door){door=point.door;homes=new Map()}
  if(!clear(point))continue;
  const spots=homes.get(point.home)??[];
  homes.set(point.home,spots);
  spots.push(point);spots.sort((a,b)=>a.x-b.x);
  let last=-Infinity,n=0;
  for(const spot of spots){
   if(spot.x-last<32)continue;
   last=spot.x;
   if(++n===count){yield spots[0];return}
  }
 }
}
export function allocateOrigin(world,scenario,actor,choice,clear,count=1){
 if(!Number.isSafeInteger(count)||count<1)throw Error('同胎人数无效');
 if(!actor||!Object.hasOwn(scenario.actors,actor))throw Error('无效试玩角色');
 const row=scenario.actors[actor];
 if(row.origin)return row.origin;
 if(row.newPlayer!==true||row.position!=null)throw Error('保留已有角色位置');
 const {cost,matches}=originChoice(choice);
 if(!Number.isSafeInteger(row.points)||row.points<cost)throw Error('点数不足');
 if(typeof clear!=='function'||!Number.isSafeInteger(row.seed)||row.seed<0)throw Error('缺少落点校验');
 // birthGroup is authenticated server data, never a choice field.
 const group=row.birthGroup;
 if(group!=null&&(typeof group!=='string'||!group.trim()))throw Error('出生关系无效');
 const used=[],taken=new Set(scenario.unavailableHomes??[]);let shared;
 for(const other of Object.values(scenario.actors)){
  if(other.position)used.push(other.position);
  if(other.home)taken.add(other.home);
  const prior=other.origin;
  if(!prior)continue;
  if(!other.position)used.push(prior);
  const home=prior.home??prior.door;
  if(group&&other.birthGroup===group){
   if(!prior.home||shared&&shared.home!==home)throw Error('同胎住宅记录冲突');
   shared=prior
  }else taken.add(home)
 }
 if(shared&&!matches.includes(shared.ward))throw Error('请选择同胎成员所在地区');
 const areas=shared?[shared.ward]:matches;
 for(let k=0;k<areas.length;k++){
  const index=areas[(row.seed%areas.length+k)%areas.length];
  const available=point=>(!shared||shared.home===point.home)&&!taken.has(point.door)&&!taken.has(point.home)&&
   !used.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<32)&&clear(point)===true;
  for(const point of groupSites(originSites(world,index,row.seed),count,available)){
   const origin={...point,cost};
   row.points-=cost;row.origin=origin;row.position={x:point.x,y:point.y};
   return origin
  }
 }
 throw Error('所选区域暂无可用住宅或安全落点，请稍后重试')
}

export function mountOriginChoice(root,available,onChange){
 const node=(tag,label)=>{const n=document.createElement(tag);n.textContent=label;return n};
 const select=label=>{const s=node('select','');s.setAttribute('aria-label',label);return s};
 const state=select('出生州'),city=select('出生城市'),ward=select('出生片区');
 const info=node('output',''),group=node('fieldset','');
 group.append(node('legend','出生地 · 点数分配'),state,city,ward,info);root.append(group);
 function option(s,name,value){
  const q=node('option',name);q.value=String(value);s.append(q)
 }
 function reset(s,name){s.replaceChildren();option(s,name,'')}
 function update(){
  const choice={};
  if(state.value)choice.state=state.value;
  if(city.value!=='')choice.city=Number(city.value);
  if(ward.value!=='')choice.ward=Number(ward.value);
  const cost=originChoice(choice).cost,left=available()-cost;
  const valid=Number.isSafeInteger(left)&&left>=0;
  info.textContent='消耗 '+cost+' 点 · '+(valid?'剩余 '+left+' 点':'点数不足');
  onChange({choice,cost,valid})
 }
 reset(state,'全国随机 · 0 点');
 for(const name of new Set(seats.map(s=>s.state)))option(state,name+' · 1 点',name);
 state.onchange=()=>{
  reset(city,'州内随机');city.disabled=!state.value;
  seats.forEach((s,i)=>{if(s.state===state.value)option(city,cityNames[i]+' · 共 2 点',i)});
  city.onchange()
 };
 city.onchange=()=>{
  reset(ward,'市内随机');ward.disabled=city.value==='';
  if(!ward.disabled)wards.forEach((a,i)=>{if(a.city===Number(city.value))option(ward,a.name+' · 共 3 点',i)});
  update()
 };
 ward.onchange=update;state.onchange();
 return {refresh:update,remove:()=>group.remove(),restore(choice){
  state.value=choice.state??'';state.onchange();
  city.value=String(choice.city??'');city.onchange();
  ward.value=String(choice.ward??'');update()
 }}
}
