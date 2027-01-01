// Source-only, exact R1244 owner adapter. No deployment, runtime launch,
// credentials, or data mutation. A different original source needs a new
// review. This only automates an existing same-position authority recovery;
// unacknowledged movement remains uncommitted and requires a separate
// authoritative path replay protocol.
import {createHash} from 'node:crypto';
// Git source and exact decompressed official asset are distinct; both
// have the same five recovery anchors verified byte-for-byte.
const originalBlobs=new Set(['3cf686bafd34cc5c4e217896d810c55e1e58881d','6fe0369743ffd9a468103a9dd2daa3b83bfcf56a']);
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s) + String.fromCharCode(0)).update(s).digest('hex');
const must=(ok,msg)=>{if(!ok)throw Error('登记车辆同位恢复组装失败 '+msg)};
const single=(s,a,b)=>{
 must(s.split(a).length===2,'原锚点不唯一 '+a.slice(0,72));
 return s.replace(a,()=>b);
};
const gap=String.raw`function scheduleRegisteredDriveGapRead(){
 const hold=registeredDriveGap;
 if(!hold?.claim||hold.stage!=='held'||document.hidden||performance.now()<hold.nextRead)return;
 void reviewRegisteredDriveGap();
}
function reviewedRegisteredDriveGap(){
 if(registeredDriveGap){scheduleRegisteredDriveGapRead();return true}
 if(!rebuilt||rebuilt.managed||!car||!parkingTitle()||registeredParkingReady!==drivingRegistered||
    !reviewedMapIdentityReady()||!mapEntryPainted||waterCommandPending||highwayStartHeld()||registeredParkAwaitingCurrent())return false;
 const scope=rebuilt.session.scope,person=society.tradeSnapshot()?.me,park=person?.caravan?.vehicleParking,key=drivingRegistered;
 // Do not intercept an already committed parking arrival, special water
 // recovery or another transport's independently guarded handoff.
 if(park?.status!=='driving'||online.registeredVehicleTransportInterrupted?.()===false)return false;
 const claim=typeof person?.cid==='string'&&person.cid&&Number.isSafeInteger(person.generation)&&person.generation>0&&
  park?.status==='driving'&&Number.isSafeInteger(park.revision)&&park.revision>0&&registeredTitle()?.key===key?
  {scope,key,cid:person.cid,generation:person.generation,revision:park.revision}:null;
 registeredDriveGap={scope,key,claim,stage:'held',nextRead:0,delay:250,note:'recovering'};
 // Current authoritative owner cannot accept an unconfirmed path. Keep
 // local pose and input intact while obtaining the original same-position
 // receipt, rather than rewinding or demanding a button click.
 throttle=wheelTurn=yawRate=0;stopParking();
 tell('车辆位置正在后台同步，当前画面已保留。');
 scheduleRegisteredDriveGapRead();return true;
}
async function reviewRegisteredDriveGap(){
 const hold=registeredDriveGap;
 if(!hold?.claim||hold.stage!=='held'||document.hidden||performance.now()<hold.nextRead)return false;
 hold.stage='reading';
 const session=rebuilt?.session,claim=hold.claim,mayDrive=i=>society.canDrive(i);
 const current=()=>registeredDriveGap===hold&&!!claim&&!document.hidden&&car&&drivingRegistered===claim.key&&
  session===rebuilt?.session&&session?.scope===claim.scope&&session.scene()==='street'&&!session.locked()&&
  society.visualReturnScope()===claim.scope&&!society.sessionRejected()&&reviewedMapIdentityReady()&&
  parkingTitle()&&registeredParkingReady===claim.key&&!registeredExternalRelease;
 const matches=q=>!!q&&q.scope===claim.scope&&q.title.key===claim.key&&q.cid===claim.cid&&
  q.generation===claim.generation&&q.revision===claim.revision;
 const localSample=()=>({x:Math.round(x),y:Math.round(y),angle:Math.round((bodyYaw%(2*Math.PI))*100)/100});
 const sameLocal=q=>atOrdinaryDrive(q,localSample());
 const message=(key,body)=>{if(hold.note!==key){hold.note=key;tell(body)}};
 try{
  if(typeof online.registeredVehicleTransportInterrupted!=='function'||typeof online.clearRegisteredVehicleTransportGap!=='function'||!current())return false;
  const q=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);
  if(!matches(q)||!current())return false;
  const {x:u,y:v,angle}=q.pose,dim=models[cars[q.title.model]?.[4]];
  // A different acknowledged pose is not a license to submit movement.
  // Keep the reached local view; the owner may later confirm the same
  // position after the original delayed request finishes.
  if(!sameLocal(q)){
   message('different','车辆当前位置仍待正式回执确认，正在后台恢复；未回退当前位置。');
   return false;
  }
  if(!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||
     !dim||!await session.world.ensure(u,v)||!current()||!session.world.ready(u,v)||
     !clearDriveHull(world,dim,u,v,angle)||!sameLocal(q)||
     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive)))return false;
  const latest=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);
  if(!current()||!sameOrdinaryDrive(q,latest)||!sameLocal(q)||
     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive)))return false;
  hold.stage='anchor';
  if(!await online.refresh()||!current()||!sameLocal(q))return false;
  const checked=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);
  if(!current()||!sameOrdinaryDrive(q,checked)||!sameLocal(q)||
     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||
     !online.clearRegisteredVehicleTransportGap())return false;
  registeredDriveGap=null;
  tell('原车辆位置已自动恢复同步。');return true;
 }catch{return false}
 finally{
  if(registeredDriveGap===hold){
   hold.stage='held';hold.nextRead=performance.now()+hold.delay;hold.delay=Math.min(4000,hold.delay*2);
  }
 }
}
`;
const pairs=[
 [
  "if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再进入城际道路。');return}",
  "if(reviewedRegisteredDriveGap()){tell('车辆位置正在后台同步，正式城际出发尚待确认。');return}"
 ],
 [
  "if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再使用车辆操作。');return}",
  "if(reviewedRegisteredDriveGap()){tell('车辆位置正在后台同步，正式车辆操作尚待确认。');return}"
 ],
 [
  "const control=$('vehicle'),label=registeredDriveGap?(registeredDriveGap.stage==='offered'?'恢复核实位置':registeredDriveGap.stage==='held'?'核对车辆位置':'核对中…'):registeredDepartureAwaitingCurrent()?'核对出发':car?'下车':'上车';",
  "const control=$('vehicle'),label=registeredDepartureAwaitingCurrent()?'核对出发':car?'下车':'上车';"
 ],
 [
  "if(registeredDriveGap){void reviewRegisteredDriveGap();return}",
  "if(registeredDriveGap){tell('车辆正在后台同步，当前不能确认正式下车。');return}"
 ]
];
// Staging artifact only. It deliberately cannot return a deployable city2d
// source until changed-pose journal recovery is implemented and reviewed.
export function stageRegisteredDriveGapRecovery(original){
 const originalBlob=typeof original==='string'?blob(original):null;
 must(originalBlobs.has(originalBlob),'非本次精确现役源');
 const start='function reviewedRegisteredDriveGap(){',end='function localRegisteredReleaseBlocked(title){';
 must(original.split(start).length===2&&original.split(end).length===2,'位置恢复入口');
 const i=original.indexOf(start),j=original.indexOf(end);
 must(i>=0&&j>i,'位置恢复范围');
 let candidate=single(original,original.slice(i,j),gap);
 for(const [a,b] of pairs)candidate=single(candidate,a,b);
 const digest=blob(candidate);
 let inverse=candidate;
 for(const [a,b] of [...pairs].reverse())inverse=single(inverse,b,a);
 inverse=single(inverse,gap,original.slice(i,j));
 must(inverse===original,'不能逐字还原');
 // Do not export the resulting whole file. The currently deployed manual
 // escape remains untouched. Only a later changed-pose path journal owner
 // can complete the composition, remove it safely, and review a new pin.
 return {replacement:gap,proof:{before:originalBlob,stagedAfter:digest,inverseExact:true,scope:'same-position-only',readyForRelease:false,blockedBy:'missing-authoritative-changed-pose-path-journal'}};
}
