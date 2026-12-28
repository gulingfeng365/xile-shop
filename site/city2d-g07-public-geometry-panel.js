// Public geometry only. This helper makes no fetch or gameplay command.
const add=(d,p,tag,text)=>{const el=d.createElement(tag);if(text!==undefined)el.textContent=text;p.append(el);return el;};
const n=v=>Number.isSafeInteger(v)&&v>=0;
const text=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const labels={hospital:'医院','public-university':'大学单位','police-station':'警察局','fire-station':'消防救援站','primary-school':'小学','lower-secondary-school':'初中','upper-secondary-school':'高中',university:'大学','graduate-school':'研究生院','doctoral-school':'博士研究院'};
const valid=(p,q)=>p?.definition==='world63-public-facility-geometry-city-v1'&&p.archiveVersion==='world63-public-facilities-map-v1'&&p.geometryVersion==='XL-GEO-1.0-rc1'&&p.city===q.city&&p.worldVersion===q.worldVersion&&p.processedMs===q.processedMs&&p.readOnly===true&&p.staticCatalogOnly===true&&p.dynamicDevelopmentsIncluded===false&&p.writes===0&&p.authorizesEmployment===false&&p.authorizesPay===false&&p.authorizesDispatch===false&&p.operatingHours===null&&p.staffing===null&&p.effectiveCapacity===null&&p.actualTransportCoverage===null&&Array.isArray(p.facilities)&&p.facilities.length<=64&&p.currentVerifiedFacilities===p.facilities.length&&n(p.unverifiedArchiveFacilities)&&p.mappedArchiveFacilities===p.currentVerifiedFacilities+p.unverifiedArchiveFacilities&&p.facilities.every(f=>f?.city===q.city&&text(f.id)&&text(f.name)&&Object.hasOwn(labels,f.kind)&&Array.isArray(f.floors)&&f.floors.length>=1&&f.floors.length<=3&&f.floors.every((row,i)=>row?.floor===i+1&&n(row.workstations)&&n(row.visitorPositions)&&row.counterRouteVerified===true&&row.stairRouteVerified===(i<f.floors.length-1?true:null)));
export function appendPublicFacilityGeometryPanel(host,packet,expected){
 const d=host.ownerDocument,detail=add(d,host,'details');detail.dataset.publicFacilityGeometry='';
 detail.style.cssText='min-width:0;overflow-wrap:anywhere;margin:.55rem 0';
 const title=add(d,detail,'summary','地图公共设施目录（几何）');title.style.minHeight='2.75rem';
 if(!valid(packet,expected)||new Set(packet.facilities.map(f=>f.id)).size!==packet.facilities.length){add(d,detail,'p','地图公共设施目录暂不可核验。未知不等于零。');return;}
 add(d,detail,'p','当前核验的原目录建筑：'+packet.currentVerifiedFacilities+' / '+packet.mappedArchiveFacilities+'；未核验：'+packet.unverifiedArchiveFacilities+'。');
 add(d,detail,'small','仅核验既有地图门点、楼层、物理工作位置和访客位置；不包含动态开业设施，不代表实际营业、在岗、服务容量或公交可达。');
 for(const f of packet.facilities){
  const section=add(d,detail,'details');
  add(d,section,'summary',f.name+' · '+labels[f.kind]);
  add(d,section,'p','已核验楼层：'+f.floors.length+'；地图入口朝向：'+({N:'北',E:'东',S:'南',W:'西'}[f.facing]??'未知'));
  for(const row of f.floors)add(d,section,'p',row.floor+'层 · 物理工作位置 '+row.workstations+' / 访客位置 '+row.visitorPositions+'；核验室内通路');
  add(d,section,'small','实际营业、在岗和有效服务容量：未知，等待服务 owner。');
 }
}
