// Exact R1260 live module replacement; no deployment, request, database or game execution.
// Only the already-authenticated self read projection and its existing embedded panel are changed.
import {createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const pins=Object.freeze({
  "module": "formal-household-economy.mjs",
  "originalSHA256": "a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244",
  "candidateSHA256": "d64a99de9049e3358cec95454a518a93d219ca33caa7300b45e23e19c50dc342",
  "oldLength": 149752,
  "newLength": 150881,
  "parkingRuntimeSHA256": "651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a",
  "workerSHA256": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
  "activeVersion": "8403e42f-dbdc-4eb3-81d8-2af93ff4113c"
});
const edits=Object.freeze([
  {
    "start": 15444,
    "end": 15530,
    "beforeSha": "15bb99680a2fa0ea204263da7f421fc7480e70efee464ebb12f2d79b61e4b861",
    "afterSha": "fa21c6868497d5117091575c63184e6fe19049c96a3105ade13ee0ee2092a03c",
    "before": " const view=(status,recordCount=null)=>({...base,status,slotRecordCount:recordCount});",
    "after": " const view=(status,recordCount=null,ownParkingRecord='unverified')=>({...base,status,slotRecordCount:recordCount,ownParkingRecord});\n // Mirrors original parking runtime P4 shape, not its separate map/owner/occupancy checks.\n // Only a validated own title may carry this narrowly labelled snapshot observation.\n const observeParking=car=>{\n  if(!has(car,'vehicleParking')||car.vehicleParking===null)return 'no-stored-record';\n  const v=car.vehicleParking,p=v?.pose;\n  if(!v||typeof v!=='object'||Array.isArray(v)||!['parked','stopped','driving'].includes(v.status)||\n     !nat(v.revision)||v.revision<1||!nat(v.at)||v.at>now||!p||\n     !Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||!Number.isFinite(p.angle))return 'unverified';\n  return 'stored-'+v.status;\n };"
  },
  {
    "start": 17213,
    "end": 17297,
    "beforeSha": "1533b4dc803bd38f32f863986d051aef5101dbca7ce5f8f04b16689ae0384c4f",
    "afterSha": "60b355aff2a1100de142aadbf77fcab072b9e61eca6a9c57a57f5e1ca0f99ccc",
    "before": "return view(car.rentedUntil>now?'slot-rental-record':'slot-expired-rental-record',1)",
    "after": "return view(car.rentedUntil>now?'slot-rental-record':'slot-expired-rental-record',1,observeParking(car))"
  },
  {
    "start": 17535,
    "end": 17567,
    "beforeSha": "ac5c8cf2bd58558d24613fcc3f9e70658b1371c2f450cbbd00818f9839ddd013",
    "afterSha": "c6f598c77d596fc7d8acae7cfa28b92dbf9b2d3573e70dd7d9a12cfcc8143a32",
    "before": "return view('slot-own-record',1)",
    "after": "return view('slot-own-record',1,observeParking(car))"
  },
  {
    "start": 27435,
    "end": 27497,
    "beforeSha": "db9f294a2c1b2b12a2121744ea271d4b67540c2775943f242338019c8eb0b6a4",
    "afterSha": "db33c2cb123f269f41f06436f5980f5a36584ba2b6a74abd13a4a59332f8463d",
    "before": "  add('p','仅核对本人当前原登记栏；未核验全家庭车辆、独立产权、车位、共享驾驶及地图实车，不能据此授予权利。');",
    "after": "  add('p','仅核对本人当前原登记栏；未核验全家庭车辆、独立产权、车位、共享驾驶及地图实车，不能据此授予权利。');\n  const parkingLabels={'no-stored-record':'本次读取的原车辆登记没有停车存档（未证明无车或车辆所在位置）','stored-parked':'原存档记录为已停车','stored-stopped':'原存档记录为路边临停','stored-driving':'原存档记录为驾驶中','unverified':'原停车存档待核验'};\n  add('p','本人原车辆停车记录：'+(parkingLabels[vehicle.ownParkingRecord]??'待核验')+'。这是本次读取的存档状态，不是当前地图实车、车位占用或合法停放的证明。');\n  add('p','如已通过原车行业务取得本人车辆，请回正式游戏汽车业务，按原「导航去提车」及实际车门、上车、出库和停车流程办理；不会自动召车。家庭购车、共用车位与家庭成员驾驶不由本只读页面办理。');"
  }
].map(Object.freeze));
export function composeR1260FormalOwnParkingRecord(source){
 if(typeof source!=='string'||source.length!==pins.oldLength||digest(source)!==pins.originalSHA256)throw Error('exact R1260 household module required');
 let result='',cursor=0,delta=0;const spans=[];
 for(const e of edits){
  if(e.start<cursor||source.slice(e.start,e.end)!==e.before||digest(e.before)!==e.beforeSha||digest(e.after)!==e.afterSha)throw Error('source span mismatch');
  result+=source.slice(cursor,e.start)+e.after;spans.push({start:e.start,end:e.end,afterStart:e.start+delta,afterEnd:e.start+delta+e.after.length,beforeSha:e.beforeSha,afterSha:e.afterSha});
  delta+=e.after.length-(e.end-e.start);cursor=e.end;
 }
 result+=source.slice(cursor);
 if(result.length!==pins.newLength||digest(result)!==pins.candidateSHA256)throw Error('candidate pin mismatch');
 let inverse=result;for(let i=spans.length-1;i>=0;i--){const a=spans[i];inverse=inverse.slice(0,a.afterStart)+edits[i].before+inverse.slice(a.afterEnd)}
 if(inverse!==source)throw Error('inverse mismatch');
 return Object.freeze({source:result,spans:Object.freeze(spans.map(Object.freeze)),pins,changedModule:pins.module,inverseVerified:true});
}
