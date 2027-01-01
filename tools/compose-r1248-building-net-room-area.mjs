import {createHash} from 'node:crypto';
// Exact R1248 modern signed-map read/display candidate, no runtime,
 // new data reads, private grants, geometry edits, deployment or DB writes.
const PIN=Object.freeze({access:'cd9a3425ec532b9ecf95a57a17c4018528be519842d9e1a103a93d08d75d1548',counter:'b06a1d5327a3fec931fb36c4d033febdc7e4491d8980be45d42c698f1cbd6936'});
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(x,m)=>{if(!x)throw Error(m)};
function unique(s,a,b){const i=s.indexOf(a);must(i>=0&&s.indexOf(a,i+a.length)===-1,'source anchor '+a.slice(0,100));return s.slice(0,i)+b+s.slice(i+a.length)}
const accessEdits=[
 ["export function doorBuildingArea(session,q){","export function doorBuildingArea(session,q,netDetail=false){"],
 ["  return formatDoorArea(lot,q);\n }catch{return ''}\n}\nfunction formatDoorArea(lot,q){","  return formatDoorArea(lot,q,netDetail);\n }catch{return ''}\n}\nfunction formatDoorArea(lot,q,netDetail=false){"],
 ["  const {footprintM2,levels,grossM2}=buildingSpace(lot);","  const {footprintM2,levels,grossM2,usableM2,freeM2,walkableM2}=buildingSpace(lot);"],
 ["  return '占地 '+footprintM2.toFixed(1)+' ㎡ · '+levels+' 层 · 总楼面 '+grossM2.toFixed(1)+' ㎡'","  const summary='占地 '+footprintM2.toFixed(1)+' ㎡ · '+levels+' 层 · 总楼面 '+grossM2.toFixed(1)+' ㎡';\n  // The old official street card remains byte-identical for #2224. Finder's\n  // explicit detail may add the already signed aggregate of clear rooms,\n  // never one private unit, a leaseable area or a title/occupancy claim.\n  if(netDetail!==true||!Number.isFinite(usableM2)||usableM2<0||usableM2>grossM2+1e-6)return summary;\n  const net=summary+' · 整栋净房间 '+usableM2.toFixed(1)+' ㎡';\n  if(!Number.isFinite(freeM2)||!Number.isFinite(walkableM2)||walkableM2<0||walkableM2>freeM2+1e-6||freeM2>grossM2+1e-6)return net+'（地图净面积，非产权面积）';\n  return net+' · 几何可步行 '+walkableM2.toFixed(1)+' ㎡（按地图固定障碍及行人半径，非公共通行或产权面积）'"],
 ["async function resolveDoorArea(session,q){","async function resolveDoorArea(session,q,netDetail=false){"],
 [" return formatDoorArea(lot,q);\n}\n\nexport function locateSign"," return formatDoorArea(lot,q,netDetail);\n}\n\nexport function locateSign"],
 ["   const local=doorBuildingArea(session,q);\n   if(local)return local;\n   if(areaReads>=2||typeof session.destination!=='function')return '';\n   areaReads++;\n   let timer;\n   try{\n    const job=resolveDoorArea(session,q).finally(()=>{areaReads--});",
  "   const local=doorBuildingArea(session,q,true);\n   if(local)return local;\n   if(areaReads>=2||typeof session.destination!=='function')return '';\n   areaReads++;\n   let timer;\n   try{\n    const job=resolveDoorArea(session,q,true).finally(()=>{areaReads--});"]
];
const counterEdits=[
 ["import {isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';",
  "import {isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';\nimport {housingFloor} from './city2d-rebuild-housing.js?v=w63owner3-nation296';"],
 ["const homeLabels={living:'客厅',bedroom:'卧室',kitchen:'厨房',study:'书房'};",
  "const homeLabels={living:'客厅',bedroom:'卧室',kitchen:'厨房',study:'书房',bathroom:'卫生间'};"],
 ["const openCounterViews=new WeakMap();",
 `// Called only after the existing confirmed indoor position AND same unit
// grant. Reconstruct this unit's signed local plan, not another unit or
// residence/owner record. A detached duplex uses its single original
// numbered (or unnumbered) unit across both physically modelled floors.
function exactGrantedDwellingArea(spec,level,unit,room){
 try{
  if(spec?.kind!=='housing'||!Number.isSafeInteger(spec.levels)||spec.levels<1||spec.levels>99||
     !Number.isSafeInteger(level)||level<1||level>spec.levels||
     !room||room.common||!Number.isSafeInteger(room.slot)||room.slot<1||
     (room.unit??'home')!==unit||typeof room.id!=='string'||!Object.hasOwn(homeLabels,room.kind)||
     !Number.isFinite(spec.usableM2)||spec.usableM2<=0)return null;
  const sameUnit=r=>!r.common&&r.slot===room.slot&&(r.unit??'home')===unit;
  const rectValid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&
   r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=spec.frontage&&r[1]+r[3]<=spec.depth;
  const current=housingFloor(spec,level);
  const match=current.rooms.filter(r=>sameUnit(r)&&r.id===room.id&&r.kind===room.kind&&
   rectValid(r.rect)&&rectValid(room.rect)&&r.rect.every((v,i)=>v===room.rect[i]));
  if(match.length!==1)return null;
  const duplex=spec.type==='detached'&&spec.levels===2;
  const floors=duplex?[1,2]:[level];
  let sum=0;
  for(const f of floors){
   const plan=f===level?current:housingFloor(spec,f);
   const rooms=plan.rooms.filter(sameUnit);
   if(!rooms.length||rooms.some(r=>!rectValid(r.rect)))return null;
   for(const r of rooms)sum+=r.rect[2]*r.rect[3];
  }
  const unitM2=sum/metre**2,roomM2=room.rect[2]*room.rect[3]/metre**2;
  if(!Number.isFinite(unitM2)||unitM2<=0||unitM2>spec.usableM2+1e-6||
     !Number.isFinite(roomM2)||roomM2<=0||roomM2>unitM2+1e-6)return null;
  return {unitM2,roomM2};
 }catch{return null}
}
const openCounterViews=new WeakMap();`],
 ["  if(unit){\n    lines.push((unit==='home'?'家':unit+' 室')+' · 套内 '+spec.unitM2.toFixed(1)+' 平方米 · '+spec.bedsPerUnit+' 个床位。');\n    add('查看我的家',()=>leave(()=>dialogAt('home')));",
  "  if(unit){\n    // unitM2 in the signed building spec is a measured template average,\n    // not proof of an individually measured dwelling. Prefer the exact\n    // same granted unit's own room plan, including its duplex floors.\n    const measured=exactGrantedDwellingArea(spec,level,unit,room);\n    const average=Number.isFinite(spec.unitM2)&&spec.unitM2>0?spec.unitM2.toFixed(1)+' 平方米':'未知';\n    lines.push((unit==='home'?'家':unit+' 室')+' · '+(measured?'本套净房间合计 '+measured.unitM2.toFixed(1)+' 平方米':'本套净房间待核实；设计每套平均 '+average)+' · '+spec.bedsPerUnit+' 个床位。');\n    if(measured){\n      lines.push('当前'+homeLabels[room.kind]+'净面积 '+measured.roomM2.toFixed(1)+' 平方米。');\n      if(average!=='未知')lines.push('本栋设计每套平均净房间面积 '+average+'。');\n    }\n    add('查看我的家',()=>leave(()=>dialogAt('home')));"]
];
const sourceConditions=Object.freeze([
 'Existing official street card exact original footprint/floor/gross string stays unchanged for #2224.',
 'Explicit Finder uses same signed local/remote door identity checks, same limit, no additional network requests.',
 'Public Finder displays only signed aggregate usableM2/walkableM2 with geometric clearance label, no unit/room number, occupant, lease, rights or budget lookup.',
 'Authorized counter still requires original exact indoor position, scope/door/level/unit grant and current callback; no permission changes.',
 'Current room must match exact reconstructed signed same-unit geometry; valid rectangles, actual area / metre², no approximation.',
 'One normal dwelling floor or same detached duplex original unit across both floors; no other unit is summed.',
 'Signed aggregate usableM2 bounds exact unit; missing/mismatching floor/room data never shown as exact; fallback explicitly labels measured template average.',
 'Bathroom information is visible only to existing allowed current unit grant, same counter confirmation path; no new navigation or rights.'
]);
export function composeR1248BuildingNetArea({access,counter}){
 must(sha(access)===PIN.access&&sha(counter)===PIN.counter,'not exact R1248 modern read owners');
 const apply=(s,edits)=>edits.reduce((v,[a,b])=>unique(v,a,b),s);
 const inverse=(s,edits)=>[...edits].reverse().reduce((v,[a,b])=>unique(v,b,a),s);
 const a=apply(access,accessEdits),c=apply(counter,counterEdits);
 must(inverse(a,accessEdits)===access&&inverse(c,counterEdits)===counter,'exact inverse');
 must(a.includes("if(netDetail!==true||!Number.isFinite(usableM2)")&&a.includes("const job=resolveDoorArea(session,q,true).finally")&&
  a.includes("const job=resolveDoorArea(session,q).finally"),'Finder detailed only, old street unchanged');
 must(c.includes("!reply.units.includes(unit)")&&c.includes("if(!current())return false;")&&
   c.includes("sameUnit=r=>!r.common&&r.slot===room.slot")&&c.includes("const floors=duplex?[1,2]:[level]")&&
   c.includes("unitM2=sum/metre**2,roomM2=room.rect[2]*room.rect[3]/metre**2"),'authorized same plan physical measures');
 return {access:a,counter:c,original:PIN,candidate:{access:sha(a),counter:sha(c)},exactInverse:true,sourceConditions,
  rollback:({access,counter})=>({access:inverse(access,accessEdits),counter:inverse(counter,counterEdits)})};
}
export const r1248BuildingNetAreaSourceEdits=()=>({access:accessEdits.map(x=>[...x]),counter:counterEdits.map(x=>[...x])});
