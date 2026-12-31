import {projectView,mountConstruction} from './national-construction.js';
import {head,numbers,cards,chip,fmt,table,pct,el,linkCity} from './national-views.js';
import {homeAt,buildingAt,settlements} from '../city2d-national-homes.js';
import {decodeBuildings,openStreetCity,unpackGzip} from '../city2d-national-streets.js';
import {mountUrbanApartmentCataloguePanel} from '../../../../site/city2d-urban-apartment-panel.js';
import {originY,width} from '../../../../site/city2d-region.js';
import {resolveUrbanApartmentAddress,urbanApartmentCatalogueAuthority} from '../../../../site/city2d-urban-apartment-catalogue.js';
import {existingMap,remodelTools,mountLookups,streetFor,showRemodel} from './national-remodel.js';

const kindLabel={main:'主城区',satellite:'卫星城',town:'城镇',village:'村庄',hamlet:'农庄',dispersed:'散居住宅组'};
const tenure={rental:'租住规划',owned:'自有规划',reserve:'周转储备'};
let selection,serial=0,plan;
const row=(name,s)=>[name,s.people,s.households,s.singleHouseholds,s.multiHouseholds,s.tenantTarget,s.ownerTarget,s.baseUnits,s.addedUnits,s.spare];

export function housing(ctx){
 const {data,city,homes:h,label}=ctx;
 const c=city===null?null:data.cities[city];
 const s=c?data.geo.streets[city].mix:data.geo.summary;
 const rural=c?data.geo.streets[city].rural.units:s.ruralUnits;
 const sources=c?.homes??data;
 const detail=c?'<details id="inspection"><summary>旧房改造与原街区门牌核验</summary>'+
   '<p class="note">只检查地图生成器中的楼层、走廊和床位。这里没有住户、房主、租约、室内物品或实时占用数据。</p>'+
   '<article id="streets"><h2>正在读取城镇地图…</h2></article><article id="design"></article></details>':
  '<article>'+head('补建前的各市住宅底数',chip('原街区与设计档案'))+
   table(['城市','全市户数','城镇户数','地图城镇候选','城镇至少缺少','地图农村门牌','规划增建','规划总套数'],
   data.cities.map(x=>{
     const g=data.geo.streets[x.city];
     return [linkCity(x),x.homes.summary.households,x.homes.urban.households,g.mix.units,g.mix.minimumShortage,
       g.rural.units,x.homes.summary.addedUnits,x.homes.summary.units];
   }))+'</article>';
 return projectView(ctx)+'<details class="reference"><summary>原街区底数及独立设计方案</summary><div class="stack">'+cards([['住房需求',h.households,fmt(h.singleHouseholds)+' 个单人户'],['原规划套数',h.baseUnits,'与地图存量分开核算'],
   ['拟增建套数',h.addedUnits,fmt(h.addedBuildings)+' 栋新楼'],['扩建后规划',h.units,'含 '+fmt(h.spare)+' 套周转储备']])+
   '<div class="grid equal"><article>'+head('补建前的地图楼栋 · 城镇',chip(label))+
   numbers([['可布局楼栋',s.eligibleBuildings],['可布局楼层',s.familyFloors],['候选房号',s.units],['按户型至少缺少',s.minimumShortage]])+
   '<p class="note">同一层整户和拆分单间互斥。按各市家庭结构，拆分比整层方案多出 '+fmt(s.additionalKeys)+' 个候选房号。床位和房号均未确认空置或产权。</p></article>'+
   '<article>'+head('地图与规划的区别')+
   numbers([['地图农村门牌',rural],['农村家庭户数',sources.rural.households]])+
   '<p>下表保留补建前的底数。另一份设计档案覆盖'+(c?'该市':'全国')+'全部聚居点，包含楼栋配比和周转储备，独立于本轮实际补建。</p>'+
   '<p class="note">两者不能相加。租住规划包括减免租金的住房，不代表已有租约。</p></article></div>'+
   '<article>'+head('城乡住宅规划',chip('人、户、套'))+
   table(['范围','人口','户数','单人户','多人户','租住','自有','原规划','拟增建','周转'],[row('城镇',sources.urban),row('农村',sources.rural),row('合计',h)])+
   '<p class="note">按各地 91%、92% 或 94% 的规划入住率保留周转空间，户型按 1 至 4 人分别计算。</p></article></div></details>'+detail;
}

function floorDrawing(real){
 const p=real.previewGeometry;
 const rect=([x,y,w,h],color,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>';
 const label=(x,y,s)=>'<text x="'+x+'" y="'+y+'" dominant-baseline="middle" text-anchor="middle" font-size="10" fill="#254c46">'+s+'</text>';
 const bed=([x,y,w,h])=>rect([x,y,w,h],'#386960',4)+rect([x+2,y+2,w-4,h-4],'#fffcf3',3)+
   rect([x+5,y+6,w-10,Math.round(h*.2)],'#dae7dd',3)+rect([x+3,y+h*.35,w-6,h*.65-3],'#7eb6a9',2);
 const bath=b=>rect(b,'#bcdce0',3)+label(b[0]+b[2]/2,b[1]+b[3]/2,'卫浴');
 let svg=rect([0,0,p.width,p.depth],'#294a45',3)+rect(p.hall??p.corridor,'#e3c496');
 const sections=p.rooms??p.units;
 for(const room of sections){
   const active=p.rooms||room.homeId===real.homeId;
   const [left,top,w,h]=room.bounds;
   svg+=rect(room.bounds,active?'#f9eacf':'#e0e4df')+rect(room.portal,'#e3c496');
   for(const item of room.layout.beds??room.layout.fixtures){
     const [a,b,c,d]=item.bounds;
     const area=p.rotate?[left+b,top+a,d,c]:[left+a,top+b,c,d];
     svg+=item.kind==='bed'?bed(area):bath(area);
   }
   if(!p.rooms)svg+=label(left+w/2,top+h-10,room.room+' 室');
 }
 if(p.rooms)svg+=bath(p.sanitaryZone);
 const [x,y]=p.entry??p.landing;
 svg+='<circle cx="'+x+'" cy="'+y+'" r="5" fill="#b44b23"/>';
 return '<svg class="layout" role="img" aria-label="按实际外廓显示本层床位和走廊" viewBox="-12 -12 '+(p.width+24)+' '+(p.depth+24)+'">'+svg+'</svg>';
}

function designView(c){
 const holder=el('design'),rows=settlements(c.homes);
 if(!plan||plan.city!==c.city)plan={city:c.city,settlement:0,building:1,floor:1};
 const draw=()=>{
   const r=rows[plan.settlement],b=buildingAt(c.homes,r.settlementId,plan.building);
   const levels=b.type==='detached'?1:b.levels;
   const units=Array.from({length:b.perFloor},(_,i)=>homeAt(c.homes,b.first+(plan.floor-1)*b.perFloor+i));
   holder.innerHTML=head('规划编号核验',chip('未落图 · '+fmt(rows.length)+' 个聚居点'))+
    '<form id="planForm"><label>聚居点<select id="site">'+rows.map((s,i)=>
      '<option value="'+i+'"'+(i===plan.settlement?' selected':'')+'>'+s.name+' · '+kindLabel[s.kind]+'</option>').join('')+
    '</select></label><label>楼栋 1–'+fmt(r.buildings)+'<input id="block" type="number" required min="1" max="'+r.buildings+'" value="'+b.building+'"></label>'+
    '<label>楼层 1–'+levels+'<input type="number" required id="floor" min="1" max="'+levels+'" value="'+plan.floor+'"></label>'+
    '<button class="primary">核验规划</button><button type="button" id="infill"'+(r.addedBuildings?'':' disabled')+'>定位新增楼栋</button></form>'+
    numbers([['聚居人口',r.people],['住房需求',r.households],['规划套数',r.units],['新增楼栋',r.addedBuildings]])+
    '<p>'+r.name+' · '+b.building+' 号楼 · '+(b.added?'拟增建':'原规划')+' · '+b.levels+' 层'+
      (b.type==='detached'?' · 整栋一户，内部楼层共用门牌':' · 每层 '+b.perFloor+' 户')+'</p>'+
    table(['房号','规划床位','用途','规划编号'],units.map(u=>[String(u.room),u.beds,tenure[u.tenure],u.homeId]));
   el('site').onchange=e=>{plan.settlement=+e.target.value;plan.building=1;plan.floor=1;draw()};
   el('infill').onclick=()=>{plan.building=r.buildings-r.addedBuildings+1;plan.floor=1;draw()};
   el('block').oninput=e=>{
     const next=buildingAt(c.homes,r.settlementId,+e.target.value);
     if(next){
       const max=next.type==='detached'?1:next.levels;
       el('floor').max=max;
       el('floor').parentElement.firstChild.nodeValue='楼层 1–'+max;
       if(+el('floor').value>max)el('floor').value=1;
     }
   };
   el('planForm').onsubmit=e=>{e.preventDefault();plan.building=+el('block').value;plan.floor=+el('floor').value;draw()};
 };
 draw();
}

// Expand an inspector only on an explicit developer action. This is a
// usability boundary. The entire tool lives outside the player asset tree.
export function mountHousing(ctx,reportError){
 mountConstruction(ctx,floorDrawing).catch(reportError);
 const section=el('inspection');
 if(!section)return;
 section.ontoggle=()=>{
   if(!section.open||!section.isConnected)return;
   section.ontoggle=null;
   inspectHousing(ctx).catch(reportError);
 };
}
async function inspectHousing(ctx,focus=null){
 const id=++serial,c=ctx.data.cities[ctx.city],geo=ctx.data.geo.streets[ctx.city];
 const holder=el('streets');
 designView(c);
 if(selection?.city!==ctx.city){
   const bytes=await unpackGzip(geo.shard.rows);
   const index=decodeBuildings(geo.shard,bytes);
   const street=openStreetCity(index,c.homes.urban);
   const rural=JSON.parse(new TextDecoder().decode(await unpackGzip(geo.rural.rows)));
   if(!holder.isConnected||id!==serial)return;
   selection={city:ctx.city,street,rural,ordinal:0};
 }
 const current=selection,{street:base,rural}=current;
 const street=streetFor(ctx,base);
 const s=street.summary;
 holder.innerHTML=head('城镇门牌索引 · '+c.name,chip('仅静态几何'))+
   numbers([['单间',s.byBeds[0]],['双床',s.byBeds[1]],['三床',s.byBeds[2]],['四床',s.byBeds[3]],['规划租住',s.rental],['规划自有',s.owned]])+
   remodelTools(ctx,street)+
   '<form id="streetForm"><label>输入本市序号（1–'+fmt(s.units)+'）或 road- 门牌<input type="text" maxlength="64" required id="address" autocomplete="off"></label>'+
   '<button class="primary">校验门牌</button><button type="button" id="prevHome">上一条</button><button type="button" id="nextHome">下一条</button></form>'+
   '<p class="warn" id="addressError" role="status"></p><div class="grid equal"><div class="stack"><div id="source" class="address"></div><div id="building"></div></div><div id="layout"></div></div>'+
   '<div id="remodelSection"></div>'+
   '<details id="originalLayouts"><summary>核对原图房号与同层可用户型</summary>'+
   '<p class="note">可跨城查询原图门牌。查看所在街区时，以当前选中的原楼为准。这里不计入改造方案。</p>'+
   '<div id="originalCatalogue"></div></details>'+
   (rural.length?'<details><summary>本市农村地图门牌 · '+fmt(rural.length)+' 条</summary><div id="ruralList"></div></details>':'<small>当前农村地块目录尚未覆盖本市。</small>');
 if(rural.length){
   const ruralNames=new Map(settlements(c.homes).map(r=>[r.settlementId,r.name]));
   let page=0;
   const renderRural=()=>{
     const start=page*60;
     el('ruralList').innerHTML=table(['聚居点','门牌','床位','房间','入口坐标'],rural.slice(start,start+60).map(([door,source,beds,rooms,x,y])=>
        [ruralNames.get(source),'road-'+door+'#101',beds??'未核实',rooms??'未核实',x+' / '+y]))+
       '<div class="head"><button id="back">上页</button><small>'+(page+1)+' / '+Math.ceil(rural.length/60)+'</small><button id="forward">下页</button></div>';
     el('back').disabled=page===0;el('forward').disabled=start+60>=rural.length;
     el('back').onclick=()=>{page--;renderRural()};el('forward').onclick=()=>{page++;renderRural()};
   };
   renderRural();
 }
 let seq=0;
 const stopLookup=mountLookups(ctx,base,street,go);
 let selectedPoint=null;
 // The original physical catalogue is bundled only into the protected lab.
 mountUrbanApartmentCataloguePanel(el('originalCatalogue'),{
   getMap:existingMap,getWorldPoint:()=>selectedPoint,cityNames:ctx.data.cities.map(city=>city.name)
 });
 async function go(u,suggest){
   if(!holder.isConnected)return;
   stopLookup();
   selectedPoint=null;
   el('remodelSection').replaceChildren();
   const err=el('addressError');
   if(!u){
     seq++;
     err.textContent='当前城市和布局下没有这个房号。';
     for(const id of ['source','layout','building'])el(id).replaceChildren();
     return;
   }
   err.textContent='';
   const task=++seq;
   current.ordinal=u.ordinal;
   el('address').value=u.ordinal+1;
   el('prevHome').disabled=!u.ordinal;el('nextHome').disabled=u.ordinal+1===s.units;
   el('source').textContent=u.homeId+' · '+u.beds+' 床 · '+tenure[u.tenure];
   el('building').innerHTML=street.building(u.buildingIndex).map(x=>
     '<button class="room'+(x.ordinal===u.ordinal?' active':'')+'" data-unit="'+x.ordinal+'">'+x.room+' 室</button>').join('');
   el('layout').textContent='正在复核楼层外廓和床位…';
   try{
     const real=await resolveUrbanApartmentAddress(existingMap(),u,urbanApartmentCatalogueAuthority,{includeGeometry:true});
     if(task!==seq||!holder.isConnected)return;
     if(!real||real.city!==c.city||real.verifiedIndependentBeds!==u.beds)throw Error('地图已变化，无法核实户型');
     selectedPoint=[real.i*width+width/2,originY(real.j)+220];
     el('layout').innerHTML=floorDrawing(real)+'<p class="note">'+(u.beds===1?'独立单间 · 共用走廊':'整层家庭套房')+
       ' · '+u.floor+' 楼 · 红点为入口。卫浴为预留空间。</p>';
     const section=document.createElement('div');
     section.className='remodel';
     el('remodelSection').append(section);
     await showRemodel(ctx,base,u,suggest,section,floorDrawing,homeId=>inspectHousing(ctx,homeId));
   }catch(e){if(task===seq&&holder.isConnected)err.textContent=e.message}
 }
 el('streetForm').onsubmit=e=>{
   e.preventDefault();
   const text=el('address').value.trim();
   go(/^[1-9][0-9]*$/.test(text)?street.at(Number(text)-1):street.resolve(text));
 };
 el('building').onclick=e=>{if(e.target.dataset.unit)go(street.at(+e.target.dataset.unit))};
 el('prevHome').onclick=()=>go(street.at(current.ordinal-1));
 el('nextHome').onclick=()=>go(street.at(current.ordinal+1));
 await go(street.resolve(focus)??street.at(current.ordinal)??street.at(0));
}
