// The private scene owner passes the verified actor, pin, clock and prior
// record. Never take any of these fields from a browser action.
import {expectRevision,requireId} from '../../../../site/city2d-map-contract.js';
import {readPublicClock} from '../../../../site/city2d-world-calendar.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';

export class Refused extends Error{}
export function requireAir(ok,reason='air-unavailable'){
  if(!ok)throw new Refused(reason);
}
export const whole=n=>Number.isSafeInteger(n)&&n>=0;
export const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export const equal=(p,q)=>point(p)&&point(q)&&p[0]===q[0]&&p[1]===q[1];
const version='xl-air-v1';
const actorKeys=['epochId','epochAt','generation','cid'];
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&
  (Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const required=(o,fields)=>plain(o)&&fields.every(k=>Object.hasOwn(o,k));

export function flightRights(rights,journeyBusy){
  if(journeyBusy)return 'journey-active';
  if(!required(rights,['branch','assigned','vehicle','work'])||
    !(rights.branch===null||whole(rights.branch))||typeof rights.assigned!=='boolean'||
    typeof rights.vehicle!=='boolean'||rights.work!==null&&typeof rights.work!=='string')return 'rights-unavailable';
  if(rights.vehicle)return 'driving';
  if(rights.assigned)return 'duty-active';
  return null;
}
export const reasonText=Object.freeze({
  'air-unavailable':'航空场景暂时无法核验，请返回地图重新同步。',
  'ground-required':'请先回到街道，再从通航入口进入。',
  'map-unavailable':'地图版本已更换，原行程仍保留，请先同步地图。',
  'identity-unavailable':'当前角色尚未通过核验，请返回原角色界面。',
  'clock-unavailable':'运行时钟尚未同步，航空操作已暂停。',
  'clock-rewound':'时钟回退，原行程仍保留。请等待正式时钟同步。',
  'paused':'世界已暂停，恢复后继续原行程。',
  'out-of-date':'航空记录已更新，请查看最新进度。',
  'journey-active':'已有行程。请返回原乘车、包机或值勤界面结束行程。',
  'driving':'请先回到原驾驶界面停稳车辆并离车。',
  'duty-active':'已在值勤。请先回原部门完成任务，专用飞行仍从原调度台办理。',
  'rights-unavailable':'当前上岗资格无法核实，请回到原角色界面同步。',
  'invalid-action':'该操作不符合当前进度，请重新同步。',
  'door-required':'请步行至通航楼或原机场正门，再申请进入。',
  'blocked-door':'通往入口的路径被阻挡，请从正门接近。',
  'needs-first-officer':'请先通过副驾驶实操，之后再进行机长训练。',
  'rotor-safety':'旋翼未停稳时须在等候线外。等机组发出登机指令后再靠近。',
  'priority-required':'救援任务优先。公众须留在通航侧安全线外，听候调度。',
  'record-unavailable':'本角色的航空进度暂时无法恢复，原记录已保留。',
  'flight-locked':'行程起点已变化，请恢复原步行位置后再继续。'
});

export function verifyMap({view,pin,ground}){
  try{
    expectRevision(pin,airPin);
    expectRevision(view.pin,pin);
    expectRevision(ground.pin,pin);
  }catch{throw new Refused('map-unavailable')}
}

export function readAirRecord(context,log){
  const {subject,scope,pin,clock,nowMs,tick,record,ground}=context;
  verifyMap(context);
  requireAir(hash(scope)&&required(subject,actorKeys)&&whole(subject.epochAt)&&subject.epochAt>0&&
    whole(subject.generation)&&subject.generation>0,'identity-unavailable');
  try{requireId(subject.epochId);requireId(subject.cid)}catch{throw new Refused('identity-unavailable')}
  const time=readPublicClock(clock);
  requireAir(whole(nowMs)&&whole(tick)&&time?.epoch===railMotionProtocol&&time.phase===nowMs&&
    time.worldMs>=subject.epochAt,'clock-unavailable');
  requireAir(whole(ground.seq)&&point(ground.point)&&whole(ground.motionMs)&&
    typeof ground.district==='string'&&['street','indoor'].includes(ground.scene),'ground-required');
  requireAir(ground.motionMs<=nowMs,'clock-rewound');
  const actor=Object.fromEntries(actorKeys.map(k=>[k,subject[k]]));
  if(record==null)return {format:version,pin:{...airPin},subject:actor,scope,seq:0,trip:null,log};
  requireAir(plain(record)&&record.format===version&&record.scope===scope&&
    actorKeys.every(k=>record.subject?.[k]===actor[k]),'record-unavailable');
  try{expectRevision(record.pin,pin)}catch{throw new Refused('map-unavailable')}
  const {anchor,seq}=record;
  requireAir(whole(seq)&&seq>0&&seq<Number.MAX_SAFE_INTEGER&&plain(record.log)&&
    whole(anchor?.motionMs)&&whole(anchor?.worldMs)&&whole(anchor?.revision)&&whole(anchor?.tick),'record-unavailable');
  requireAir(anchor.motionMs<=nowMs&&anchor.worldMs<=time.worldMs&&anchor.revision<=time.revision&&
    anchor.tick<=tick,'clock-rewound');
  if(record.trip!==null){
    const q=record.lock;
    requireAir(plain(record.trip)&&whole(record.trip.at)&&record.trip.at<=anchor.motionMs,'record-unavailable');
    requireAir(ground.scene==='street'&&q?.seq===ground.seq&&q.district===ground.district&&
      equal(q.point,ground.point),'flight-locked');
  }else requireAir(record.lock==null,'record-unavailable');
  return record;
}

// This record is returned to the private host. It is never the public reply.
export function saveAirRecord(context,record,next){
  const {clock,nowMs,tick,ground}=context;
  return {...record,...next,seq:record.seq+1,
    lock:next.trip?{seq:ground.seq,point:[...ground.point],district:ground.district}:null,
    anchor:{motionMs:nowMs,worldMs:clock.worldMs,tick,revision:clock.revision}};
}
export function selectAction(intent,seq,actions,paused){
  requireAir(required(intent,['id','seq'])&&whole(intent.seq)&&typeof intent.id==='string','invalid-action');
  requireAir(intent.seq===seq,'out-of-date');
  requireAir(!paused,'paused');
  const selected=actions.find(a=>a.id===intent.id&&
    Object.keys(intent).every(k=>k==='seq'||Object.hasOwn(a.fields??{},k)||k==='id')&&
    Object.entries(a.fields??{}).every(([k,v])=>Object.hasOwn(intent,k)&&intent[k]===v));
  requireAir(selected&&!selected.disabled,'invalid-action');
  return selected;
}
