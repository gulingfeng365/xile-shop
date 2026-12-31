import {openConstruction,constructionMap} from '../construction-supply.js';
import {serviceLayer} from '../service-buildings.js';
import {supplyReport} from '../housing-cycle.js';
import {head,numbers,cards,chip,fmt,el,linkCity,table} from './national-views.js';
import {unpackGzip} from '../city2d-national-streets.js';
import {streetSurface} from '../../../../site/city2d-streets.js';
import {blockCoords} from '../../../../site/city2d-grid.js';
import {region,simulate,originY} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority} from '../../../../site/city2d-urban-family-interiors.js';
import {checkFrontage} from '../construction-roads.js';
import {quoteHome} from '../housing-market.js';

const names={E:'东',W:'西',S:'南',N:'北'};
export function projectView({city,state,label,data,batchMessage}){
 const h=state.housing,s=supplyReport(h,city);
 const count=city===null?63:1;
 const selected=city===null?data.cities:[data.cities[city]];
 const report=selected.map(c=>{
   const a=supplyReport(h,c.city),b=data.construction.projects[c.city].stats;
   return [linkCity(c),c.homes.summary.households,b.urban,b.rural,a.added,a.shortage,a.buildings,a.rental,a.owned];
 });
 return cards([['初始户型缺口',s.units,'按本地家庭规模核算'],['已补建住宅',s.added,fmt(s.buildings)+' 栋 · '+fmt(s.floors)+' 层'],
   ['剩余容量缺口',s.shortage,'未计入支付能力和房屋权益'],['已接入街区',s.blocks,s.completed+' / '+count+' 城已补齐']])+
 '<article class="build-panel">'+head('开发期一键补建 · '+label,
   '<button class="primary" id="completeBuild"'+(s.shortage?'':' disabled')+'>'+(s.shortage?
     '一键补齐'+(city===null?'全国':'本市')+' '+fmt(s.shortage)+' 套':'已补齐 · 无需重复建造')+'</button>')+
   numbers([['城镇新增',s.urban],['农村新增',s.rural],['规划租住',s.rental],['规划自有',s.owned]])+
   '<p role="status" id="batchReport">'+(batchMessage||'')+'</p>'+
   '<p class="note">开发世界按缺少的户型补建，复用已有街道，增设入户步道。未分配住户或登记产权。要对比建造前后，可选择顶部的“重置”，再选“从补建前开始”。</p></article>'+
 '<article>'+head('入口朝向',chip('按楼栋统计'))+numbers(Object.values(names).map((n,i)=>['朝'+n,s.faces[i]]))+
 '<p class="note">建筑按地块临街面设置入口，门外步道通向原有路网。补建采用可用地块，不占用既有住宅或公共设施。</p></article>'+
 (city===null?'<article>'+head('各市补建进度',chip('选择城市核验街区'))+
 table(['城市','全市户数','城镇初始缺口','农村初始缺口','已补建','剩余缺口','新增楼栋','规划租住','规划自有'],report)+'</article>':
   s.added?'<details open id="newArea"><summary>开发核验 · 街道、房屋朝向与出入口</summary><article id="newAudit">正在读取街区…</article></details>':'');
}

let loaded;
export async function cityLayer(ctx){
 const city=ctx.city;
 const homes=ctx.state.housing.builtOn[city]!==null;
 const publicSites=ctx.state.serviceBuild?.builtOn[city]!=null;
 if(loaded?.city===city&&loaded.homes===homes&&loaded.publicSites===publicSites)return loaded;
 const {demand,shard}=ctx.data.construction.projects[city];
 const model=homes?openConstruction(demand,shard,await unpackGzip(shard.rows)):null;
 const facilities=publicSites?serviceLayer(ctx.data.cities[city],ctx.data.serviceStock.cities[city]):null;
 const world=constructionMap(expand(region(simulate(0)),0,()=>{}),[model,facilities].filter(Boolean));
 return loaded={city,homes,publicSites,model,facilities,world,index:0};
}

// Render the game's road surface, not a schematic grid. The roof fascia,
// arrow, surveyed door and footway all use the same lot and stop coordinates.
export function drawMap(canvas,world,building,access=null){
 const {i,j}=blockCoords(building.key);
 const c=canvas.getContext('2d');
 c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);
 c.scale(canvas.width/1670,canvas.width/1670);
 const tileX=i*840,tileY=originY(j);
 c.translate(415,260);
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const point=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const wire=(path,color,width)=>{
   c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.beginPath();
   for(const [x,y] of path)c.lineTo(x,y);
   c.stroke();
 };
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const t=world.at((i+dx)*840+420,originY(j+dy)+220);
   if(!t)continue;
   c.save();c.translate(t.x-tileX,t.y-tileY);
   rect(0,0,840,560+t.dy,t.rural?'#c4d9b5':'#dae1c8');
   streetSurface(c,t);
   for(const [x,y] of t.trees||[]){
     point(x+5,y+5,15,'#98b38c');point(x,y,15,'#699276');
   }
   for(const g of t.initialHousing??t.initialServices??[]){
     const path=[...g.path,g.curb];
     wire(path,'#9e916b',31);wire(path,'#ffe3a8',24);
   }
   if(access&&t.key===building.key){
     const path=[access.entry,access.curb].map(([x,y])=>[x-t.x,y-t.y]);
     wire(path,'#9e916b',31);wire(path,'#ffe3a8',24);
   }
   for(const l of t.lots||[]){
     if(!l.use)continue;
     const active=l.plotId===building.door;
     const x=l.u-l.w/2,y=l.v-l.footprint,w=l.w,h=l.footprint;
     rect(x+6,y+10,w,h,'#41554860');
     const palette=active?['#983914','#ed9654','#da763d']:l.initialResidence?['#0c544c','#438276','#32695e']:
       l.initialService?['#29486d','#78a6c4','#477698']:['#716f66','#a49f8e','#938f80'];
     rect(x,y,w,h,palette[0]);
     rect(x+6,y+6,w-12,h-12,palette[1]);
     rect(x+20,y+20,w-40,h-40,palette[2]);
     const door=t.stops[l.plotId];
     if(!door||!(l.initialResidence||l.initialService||active&&access))continue;
     const [px,py]=[door[0]-t.x,door[1]-t.y];
     c.save();c.translate(px,py);c.rotate(({E:0,S:1,W:2,N:3})[l.facing]*Math.PI/2);
     const d=l.facing==='E'||l.facing==='W'?24:30;
     rect(-d-10,-32,17,64,active?'#722700':'#143d38');
     wire([[-d-41,0],[-d-12,0]],'#ffedbe',8);
     wire([[-d-23,-12],[-d-10,0],[-d-23,12]],'#ffedbe',8);
     c.restore();
     point(px,py,active?15:12,'#16382b');point(px,py,active?10:7,'#ffdf73');
     c.fillStyle='#fff9e8';c.font='bold 31px sans-serif';c.textAlign='center';
     c.fillText((l.tower?.floors??l.residentialFloors??l.levels)+'F',l.u,y+h/2+10);
   }
   c.restore();
 }
}
export async function mountConstruction(ctx,floorDrawing){
 const holder=el('newAudit');
 if(!holder)return;
 const a=await cityLayer(ctx);
 if(!holder.isConnected)return;
 const {model,world,city}=a;
 const c=ctx.data.cities[city],market=ctx.state.housing.cities[city];
 const namesBySite=new Map(c.homes.rows.map(r=>[c.id+'/'+['main','satellite','town','village','hamlet','dispersed'][r[2]]+'/'+String(r[3]).padStart(4,'0'),r[4]]));
 holder.innerHTML=head('补建街区 · '+c.name,chip('静态地图核验'))+
 '<div class="audit-tools"><label>本市楼栋序号<input id="projectIndex" type="number" min="1" max="'+model.stats.buildings+'"></label>'+
 '<label>入口朝向<select id="face">'+Object.entries(names).map(([k,n])=>'<option value="'+k+'">朝'+n+'</option>').join('')+'</select></label>'+
 '<label>楼层<select id="newFloor"></select></label><button id="prevBlock">上一栋</button><button id="nextBlock">下一栋</button></div>'+
 '<div class="grid equal"><div class="stack"><canvas id="neighborhood" width="1670" height="1160" role="img" aria-label="现有街道与补建楼栋的俯视图"></canvas>'+
   '<small>上北下南。橙色为所选楼栋，绿色为新增住宅，蓝色为补建学校与门诊，灰褐色为原建筑。屋顶箭头朝向正门，黄点标出入口，浅黄色表示入户步道。</small></div>'+
 '<div class="stack"><div id="roadResult"></div><details id="unitDetails"><summary>核验该层户型及估价</summary><div id="newLayout"></div></details></div></div>';
 const inspect=()=>{
   const b=model.building(a.index),f=b.floors[+el('newFloor').value-1];
   const {i,j}=blockCoords(b.key),tile=world.at(i*840+420,originY(j)+220),lot=tile.lots[b.slot];
   const g=tile.initialHousing?.find(x=>x.slot===b.slot);
   if(!g||!checkFrontage(tile,g))throw Error('当前街区的入口与道路不匹配');
   const row=market.rows.find(r=>r.district===b.district&&r.locality===b.locality);
   const d=c.districts.find(x=>x.district===b.district);
   const rooms=Array.from({length:f.slots},(_,i)=>model.at(f.first+i));
   el('roadResult').innerHTML='<h3>'+d.name+' · '+namesBySite.get(b.settlementId)+'</h3>'+
     '<p class="note">'+(b.locality==='urban'?'城镇':'农村')+' · 入口朝'+names[g.face]+' · '+(g.face==='N'?'经步行支路':'经临街步道')+'接入'+(g.axis===0?'南北向':'东西向')+'道路</p>'+
     numbers([['楼层数',b.levels],['全楼套数',b.units],['本层套数',f.slots],['本层床位',f.beds*f.slots]])+
     '<p class="note">入口、街道和相邻街区连通检查通过。</p>';
   el('newLayout').replaceChildren();
   if(!el('unitDetails').open)return;
   const p=planUrbanFamilyOrStudios(world,tile,lot,f.floor,urbanFamilyGeometryAuthority);
   const geom=f.slots===2?p?.studios?.layout:p?.families.find(x=>x.bedCount===f.beds);
   if(!geom)throw Error('新增楼层没有合适的户型');
   el('newLayout').innerHTML=floorDrawing({previewGeometry:geom,homeId:rooms[0].homeId})+
    table(['房号','用途','参考面积','参考售价','参考月租'],rooms.map(u=>{
      const quote=quoteHome(row,{beds:u.beds,floor:f.floor,levels:b.levels});
      return [String(u.room),u.tenure==='rental'?'租住规划':'自有规划',quote.areaM2+' m²',quote.price,quote.rent];
    }))+'<p class="note">'+b.door+' · 按标准品质、户型参考面积及所在楼层估算，未产生交易或签约。</p>';
 };
 const draw=()=>{
   const b=model.building(a.index);
   el('projectIndex').value=a.index+1;el('face').value=b.facing;
   el('prevBlock').disabled=a.index===0;el('nextBlock').disabled=a.index+1===model.stats.buildings;
   el('newFloor').innerHTML=b.floors.map(f=>'<option value="'+f.floor+'">'+f.floor+' 层</option>').join('');
   drawMap(el('neighborhood'),world,b);inspect();
 };
 el('unitDetails').ontoggle=()=>{if(holder.isConnected)inspect()};
 el('newFloor').onchange=inspect;
 el('projectIndex').onchange=e=>{const n=+e.target.value-1;if(model.building(n))a.index=n;draw()};
 el('face').onchange=e=>{
   for(let k=1;k<=model.stats.buildings;k++){
     const index=(a.index+k)%model.stats.buildings;
     if(model.building(index).facing===e.target.value){a.index=index;break}
   }
   draw();
 };
 el('prevBlock').onclick=()=>{a.index--;draw()};
 el('nextBlock').onclick=()=>{a.index++;draw()};
 draw();
}
