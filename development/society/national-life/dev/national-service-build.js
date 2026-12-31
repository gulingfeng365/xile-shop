import {serviceSpec,footprint} from '../service-buildings.js';
import {checkFrontage,connectedRoad} from '../construction-roads.js';
import {originY} from '../../../../site/city2d-region.js';
import {cityLayer,drawMap} from './national-construction.js';
import {head,chip,numbers,el,fmt,sum} from './national-views.js';

export const networkNames={mapped:'地图网点',expanded:'补建网点',planned:'区级规划'};
export const networkMetric={mapped:1,planned:2,expanded:4};
const faces={N:'北',E:'东',W:'西',S:'南'};
export function serviceBuildPanel(ctx){
 const {data,state,city,network}=ctx;
 const scope=data.serviceStock.cities.filter(c=>city===null||c.city===city);
 const date=c=>state.serviceBuild.builtOn[c.city];
 const built=scope.filter(c=>date(c)!==null),active=built.filter(c=>date(c)<state.day);
 const left=scope.filter(c=>date(c)===null);
 const available=k=>sum(built,c=>c.summary[k]);
 const needed=k=>sum(left,c=>c.summary[k]);
 const btn='<button id="completeServices" class="primary"'+(left.length?'':' disabled')+'>'+
   (left.length?'一键补齐'+(city===null?'全国':'本市')+'学校与门诊':'已补齐 · 无需重复建造')+'</button>';
 const pending=built.length-active.length;
 const info=(left.length?'可再建 '+fmt(needed('schools'))+' 所学校和 '+fmt(needed('clinics'))+' 家门诊。':'')+
   (pending?pending+' 城将于第 '+(state.day+1)+' 天开放。请推进一天查看分流结果。':'')+
   (built.length&&network!=='expanded'?'切换到“补建网点”可查看投入使用后的学校与门诊。':'');
 const inspect=network==='expanded'&&city!==null&&built.length?
   '<article id="facilityInspect">'+head('校区与门诊入口',chip(ctx.label))+
   '<div id="facilityMapPanel">正在读取设施街区…</div></article>':'';
 return '<article id="serviceBuild" class="build-panel">'+head('开发期补建 · '+ctx.label,btn)+
  numbers([['已建学校',available('schools')+' 所'],['新增学位',available('schoolSeats')],['已建门诊',available('clinics')+' 家'],
   ['新增日接诊上限',available('clinicVisits')],['已投用城市',active.length+' / '+scope.length]])+
  '<p id="serviceProgress" role="status">'+info+'</p>'+
  '<p class="note">按首日学段缺口、年龄与地区需求选址。当天完成建设，次日开始服务，原有队列继续排队。仅在“补建网点”中生效。新增网点按楼栋估算容量，最高为建筑设计上限。</p></article>'+inspect;
}

export async function mountServiceMap(ctx){
 const holder=el('facilityMapPanel');
 if(!holder)return;
 const {facilities,world,city}=await cityLayer(ctx);
 if(!holder.isConnected)return;
 const {sites}=facilities;
 const active=new Map(ctx.state.expanded.facilities.filter(f=>f.city===city).map(f=>[f.id,f]));
 const cityData=ctx.data.cities[city];
 const districts=new Map(cityData.districts.map(d=>[d.district,d.name]));
 const activity=ctx.state.serviceBuild.builtOn[city];
 holder.innerHTML='<div class="audit-tools"><label>类别<select id="facilityKind"><option value="0">小学</option><option value="1">初中</option>'+
  '<option value="2">高中</option><option value="3">门诊部</option></select></label>'+
  '<label>网点<select id="facilitySite"></select></label><label>楼栋<select id="facilityWing"></select></label></div>'+
  '<div class="grid equal"><div class="stack"><canvas id="facilityMap" width="1670" height="1160" role="img" aria-label="学校与门诊的街道、朝向和步道"></canvas>'+
  '<small>上北下南。橙色为当前楼栋，蓝色为其他补建网点，绿色为新增住宅。黄点标出正门，浅黄色步道通向街道。</small></div>'+
  '<div id="facilityResult" class="stack"></div></div>';
 const kind=el('facilityKind'),site=el('facilitySite'),wing=el('facilityWing');
 const id=f=>String(f.stage??3);
 const previous=sites.find(s=>s.id===ctx.facilityDoor);
 const byId=new Map(sites.map(f=>[f.id,f]));
 for(const opt of kind.options)opt.disabled=!sites.some(f=>id(f)===opt.value);
 kind.value=id(previous??sites[0]);
 function inspect(){
   const f=byId.get(site.value),medical=f.kind==='medical';
   const b=facilities.building(footprint(f.plots[+wing.value]).door);
   const t=world.at(b.i*840+420,originY(b.j)+220);
   const entrance=t.initialServices?.find(g=>g.slot===b.slot);
   if(!entrance||!checkFrontage(t,entrance)||connectedRoad(t,world)!==b.link||
      t.lots[b.slot].initialService?.facilityId!==f.id)throw Error('当前网点门前道路发生变化');
   ctx.facilityDoor=f.id;ctx.facilityWing=+wing.value;
   drawMap(el('facilityMap'),world,b);
   const s=active.get(f.id);
   const floorPlan=medical?'首层接待，二、三层各设 '+serviceSpec.clinicRoomsPerFloor+' 间诊室，每间每天接诊 '+serviceSpec.visitsPerRoom+' 人。':
     '首层为公共空间，二至四层每层一间 '+serviceSpec.classSize+' 人的教室。';
   el('facilityResult').innerHTML='<h3>'+b.name+'</h3><small>'+districts.get(b.district)+' · '+b.door+' · 第 '+activity+' 天补建</small>'+
     numbers([['楼层',b.levels],['入口','朝'+faces[b.facing]],[medical?'每日接诊上限':'该栋学位',b.capacity],
      [medical?'今天接诊':'全校在读',s?fmt(s.used)+' / '+fmt(s.capacity):'次日开放']])+
     '<p class="note">'+floorPlan+'正门经步道接入'+(entrance.axis===0?'南北向':'东西向')+'道路，已核实相邻街区连通。</p>';
 }
 function select(){
   const f=byId.get(site.value);
   wing.replaceChildren(...f.plots.map((_,i)=>new Option((i+1)+' 号楼',i)));
   wing.disabled=wing.length===1;
   if(f.id===ctx.facilityDoor&&ctx.facilityWing<wing.length)wing.value=String(ctx.facilityWing);
   inspect();
 }
 function filter(){
   site.replaceChildren(...sites.filter(f=>id(f)===kind.value).map(f=>new Option(f.name,f.id)));
   if(byId.has(ctx.facilityDoor)&&id(byId.get(ctx.facilityDoor))===kind.value)site.value=ctx.facilityDoor;
   select();
 }
 kind.onchange=filter;site.onchange=select;wing.onchange=inspect;
 filter();
}
