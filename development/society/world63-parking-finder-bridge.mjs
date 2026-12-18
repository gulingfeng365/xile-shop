import {isolatedRegisteredPickup} from './world63-registered-parking-pickup.mjs';
const scopeId=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const tick=v=>Number.isSafeInteger(v)&&v>=0;
const no=reason=>({ok:false,reason});
const viewOf=read=>{const v=read();return v&&{scope:v.scope,clockRevision:v.clockRevision,motionMs:v.motionMs}};
// Internal server reader only. No new public route, D1 migration, movement
// authority, asset permission, or browser position claim.
export function isolatedParkingFinderRead({enabled=false,env,world,owner,readParkedScene}={}){
 const local=enabled===true&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1';
 return isolatedRegisteredPickup({enabled:local,env,world,owner,readParkedScene,finderSnapshot:local});
}
// Intended adapter for the existing Finder "定位我的车辆" map callback. It
// places an ordinary directions marker only, never a 'pickup'/'depotKey'
// marker that could enable the existing board/drive action.
export function isolatedParkingFinderAction({enabled=false,lookup,readView,setWaypoint,tell}={}){
 let sequence=0;
 return async function markRegisteredPickup(){
  const nonce=++sequence;
  if(enabled!==true||[lookup,readView,setWaypoint,tell].some(f=>typeof f!=='function'))return no('finder-unavailable');
  const start=viewOf(readView);
  if(!scopeId(start?.scope)||!tick(start.clockRevision)||!tick(start.motionMs))return no('finder-authority-unavailable');
  let result;
  try{result=await lookup();}catch{return no('finder-authority-unavailable')}
  const cur=viewOf(readView);
  if(nonce!==sequence||cur?.scope!==start.scope||cur.clockRevision!==start.clockRevision||
     !tick(cur.motionMs)||cur.motionMs<start.motionMs)return no('finder-scope-changed');
  if(!result?.ok){
   if(result?.code==='no-recorded-location'){tell('原车没有已确认的停车位置，未生成路线。');return no('finder-no-recorded-location')}
   tell('原车位置或实际车门暂无法核验，未生成路线。');
   return no('finder-authority-unavailable');
  }
  if(result.scope!==cur.scope||result.clockRevision!==cur.clockRevision||!tick(result.motionMs)||
     result.motionMs<start.motionMs||result.motionMs>cur.motionMs||cur.motionMs-result.motionMs>450)
   return no('finder-stale-frame');
  if(result.state==='at-verified-door'){
   tell('已在原车的已核验车门旁。');return {ok:true,state:result.state}
  }
  const p=result.waypoint;
  if(result.state!=='walk-to-parked-door'||![p?.x,p?.y].every(Number.isFinite)||p.x<0||p.y<0||
     ![-1,1].includes(p.side))return no('finder-authority-unavailable');
  const name='原登记车辆 · '+(p.side<0?'左':'右')+'侧车门';
  setWaypoint({name,x:p.x,y:p.y});return {ok:true,state:result.state}
 };
}
