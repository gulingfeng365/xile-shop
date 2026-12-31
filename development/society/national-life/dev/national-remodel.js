import {inspectOriginalFloor,findRemodelFloor,reviewRemodel,remodelKey,remodeledStreet} from '../remodel-street.js';
import {unpackGzip,decodeBuildings,openStreetCity} from '../city2d-national-streets.js';
import {quoteHome} from '../housing-market.js';
import {drawMap} from './national-construction.js';
import {head,chip,numbers,el,table,fmt} from './national-views.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';

let map;
export function existingMap(){return map??=expand(region(simulate(0)),0,()=>{})}
async function cityIndex(data,city){
 const geo=data.geo.streets[city],raw=await unpackGzip(geo.shard.rows);
 return openStreetCity(decodeBuildings(geo.shard,raw),data.cities[city].homes.urban);
}
export async function loadRemodels(data,requests){
 if(!Array.isArray(requests))throw Error('旧房改造记录无效');
 const groups=new Map(),projects=new Map();
 for(const req of requests){
   if(!req||!Number.isInteger(req.city)||!data.cities[req.city]||
     !/^road-[1-9]\d{4,9}#[1-9]\d{0,2}01$/.test(req.homeId)||!/^[a-f0-9]{64}$/.test(req.proof))
     throw Error('旧房改造记录无效');
   if(!groups.has(req.city))groups.set(req.city,[]);
   groups.get(req.city).push(req);
 }
 // Never trust a saved room list, an acquisition flag or layout geometry.
 // Re-read the original map, re-check current access and only then activate.
 for(const [city,rows] of groups){
   const street=await cityIndex(data,city);
   for(const q of rows){
     const key=remodelKey(city,q.homeId);
     if(projects.has(key))throw Error('同一楼层有重复改造记录');
     projects.set(key,await reviewRemodel(street,existingMap(),q));
   }
 }
 return projects;
}
export const localProjects=ctx=>Array.from(ctx.remodels.values()).filter(p=>p.city===ctx.city);
export function streetFor(ctx,base){
 return remodeledStreet(base,ctx.data.cities[base.city].homes.urban,localProjects(ctx));
}
export function remodelTools(ctx,street){
 const {summary:s}=street,projects=localProjects(ctx);
 return '<div class="build-panel" id="remodelTools">'+head('原有住宅改造',chip('开发期独立方案'))+
   numbers([['已改造楼层',s.remodeled],['本市方案套数',s.units],['套数净变化',(s.delta>0?'+':'')+fmt(s.delta)],
     ['独立床位',s.bedPlaces],['按户型至少缺少',s.minimumShortage]])+
   '<p class="note">按旧街区选一层拆分、合户或重排。原套与改造后房号互斥，保留其他楼层的用途。仅改变这份旧房方案，不把它与全国补建、租赁结果累加。</p>'+
   '<div class="row"><button id="lookupSplit">找可拆分整层</button><button id="lookupJoin">找可合并单间</button>'+
   '<button id="lookupBeds">找可重排户型</button></div>'+
   (projects.length?'<label>查看已改造楼层 <select id="alteredFloors"><option value="">选择楼层</option>'+
     projects.map(p=>'<option value="'+p.after[0].homeId+'">'+p.door+' · '+p.floor+' 层</option>').join('')+'</select></label>':'')+
   '<p class="note" role="status" id="lookupStatus"></p></div>';
}
export function mountLookups(ctx,base,street,go){
 const status=el('lookupStatus');
 let generation=0;
 for(const [id,mode] of [['lookupSplit','split'],['lookupJoin','join'],['lookupBeds','rearrange']]){
   el(id).onclick=async()=>{
     const n=++generation;
     const cancelled=()=>!status.isConnected||n!==generation;
     const omit=new Set(localProjects(ctx).map(p=>p.floorKey));
     status.textContent='正在核验原楼门、道路与楼层…';
     try{
       const choice=await findRemodelFloor(base,existingMap(),mode,{omit,cancelled});
       if(cancelled())return;
       status.textContent=choice?'已定位可改造楼层，请在下方核对。':'该市暂无符合条件的其他楼层。';
       if(choice)await go(street.resolve(choice.floor.old[0].homeId),choice.beds);
     }catch(e){if(!cancelled())status.textContent=e.message}
   };
 }
 if(el('alteredFloors'))el('alteredFloors').onchange=e=>{if(e.target.value)go(street.resolve(e.target.value))};
 return ()=>{generation++};
}

const caption=beds=>beds===1?'两间独立单间':'整层家庭套房 · '+beds+' 床';
const purpose=key=>key==='rental'?'规划出租':'规划自有';
const direction={E:'东',W:'西',N:'北',S:'南'};
export async function showRemodel(ctx,base,u,suggest,holder,floorDrawing,reload){
 const homeId=u.door+'#'+(u.floor*100+1),key=remodelKey(base.city,homeId);
 const survey=await inspectOriginalFloor(base,existingMap(),homeId);
 if(!holder.isConnected)return;
 if(!survey){
   holder.textContent='当前楼层未通过旧房改造的户型、门前道路或连通检查，不能应用改造。';
   return;
 }
 const {old,layouts,access}=survey,existing=ctx.remodels.get(key),current=existing?.after??old;
 const market=ctx.state.housing.cities[base.city].rows.find(r=>r.district===access.district&&r.locality==='urban');
 const names=new Map(layouts.map(g=>[g.units[0].verifiedIndependentBeds,g]));
 const def=suggest??(current.length===2?Array.from(names.keys()).find(n=>n>1):names.has(1)?1:
   Array.from(names.keys()).find(n=>n!==current[0].beds))??current[0].beds;
 const mixed=old.length===2&&old[0].tenure!==old[1].tenure;
 holder.innerHTML=head('改造方案 · '+u.floor+' 层',chip('原门朝'+direction[access.facing]))+
   '<p class="note">原状为'+caption(old[0].beds)+'，'+old.map(v=>v.room+' 室'+purpose(v.tenure)).join('、')+'。'+
   (existing?'本层已应用改造。再次应用将替换本层方案。':'尚未改造。')+'</p>'+
   '<div class="audit-tools"><label>改造后户型<select id="remodelBeds">'+Array.from(names.keys()).map(n=>
     '<option value="'+n+'">'+caption(n)+'</option>').join('')+'</select></label>'+
   '<label>规划用途<select id="remodelTenure"><option value="keep">沿用原规划</option>'+
     '<option value="rental">规划出租</option><option value="owned">规划自有</option></select></label>'+
   '<button id="applyRemodel" class="primary">应用本层改造</button>'+
   '<button id="undoRemodel"'+(existing?'':' disabled')+'>恢复原层</button></div>'+
   '<div class="grid equal"><div class="stack"><h3>原有街道与正门</h3>'+
   '<canvas id="remodelMap" width="1670" height="1160" role="img" aria-label="旧住宅原有道路、朝向与门前通路"></canvas>'+
   '<small>上北下南。橙色为原楼栋，黄点为原楼门。改造保留原来可通行的步道与路网。</small></div>'+
   '<div class="stack"><h3>拟改造户型</h3><div id="remodelPreview"></div></div></div>'+
   '<div id="remodelQuotes"></div><p id="remodelStatus" class="note" role="status"></p>';
 drawMap(el('remodelMap'),existingMap(),{key:access.key,door:u.door},access);
 const select=el('remodelBeds'),intent=el('remodelTenure'),status=el('remodelStatus');
 const apply=el('applyRemodel');
 select.value=String(def);
 intent.value=existing?.request.tenure??'keep';
 function update(){
   const beds=+select.value,option=names.get(beds),next=option.units;
   const inherited=intent.value==='keep';
   const tenures=next.map((_,i)=>inherited?(old[i]??old[0]).tenure:intent.value);
   const original=beds===old[0].beds&&tenures.every((v,i)=>v===old[i]?.tenure);
   const unchanged=beds===current[0].beds&&tenures.every((v,i)=>v===current[i]?.tenure);
   const conflict=mixed&&inherited&&next.length===1;
   apply.disabled=conflict||unchanged||original;
   const label=next.length===current.length?'同层重排或用途调整':next.length>current.length?'拆分后增加 1 套':'合户后减少 1 套';
   const estimate=market?quoteHome(market,{beds,floor:u.floor,levels:access.levels}):null;
   el('remodelPreview').innerHTML=floorDrawing({previewGeometry:option.previewGeometry,homeId});
   el('remodelQuotes').innerHTML=table(['改造后房号','床位','规划用途','标准品质参考月租','参考售价'],next.map((x,i)=>
     [x.room+' 室',beds,conflict?'待选择':purpose(tenures[i]),estimate?.rent??'—',estimate?.price??'—']));
   status.textContent=conflict?'两个单间的规划用途不同，合户前请明确新用途。':unchanged?'与本层当前方案相同。':
     original?'使用“恢复原层”可撤销这层改造。':label+'。价格按本区同床数与楼层估算，未变更产权或租约。';
 }
 select.onchange=intent.onchange=update;
 apply.onclick=async()=>{
   holder.inert=true;
   try{
     const plan=await reviewRemodel(base,existingMap(),{city:base.city,homeId,beds:+select.value,tenure:intent.value,proof:survey.proof});
     if(!holder.isConnected)return;
     ctx.remodels.set(key,plan);
     await reload(homeId);
   }catch(e){if(holder.isConnected)status.textContent=e.message}
   finally{holder.inert=false}
 };
 el('undoRemodel').onclick=async()=>{
   if(!holder.isConnected)return;
   ctx.remodels.delete(key);
   await reload(homeId);
 };
 update();
}
