import {connections,terminals,hasOrdinaryRail} from '../../site/city2d-hubs.js';
import {railMotionProtocol} from '../../site/city2d-rail-resume.js';

const allowedLines=['G101','G102'];
const blockers=[
 ['departure-unpublished','未提供可售的正式发车班次'],
 ['fare-unpublished','未公布官方票价'],
 ['inventory-unavailable','未提供正式席位库存']
];
const repl=(data,status=200)=>Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'
}});
const safeWhole=n=>Number.isSafeInteger(n)&&n>=0;
const station=name=>terminals.find(t=>t.mode==='高铁'&&t.name===name);

function officialRailClock(clock){
 if(clock?.protocol!==railMotionProtocol||!safeWhole(clock.worldMs)||!safeWhole(clock.motionMs)||
    !safeWhole(clock.revision)||typeof clock.paused!=='boolean'||
    (clock.paused?clock.rate!==0:![1.5,50].includes(clock.rate)))return {state:'unavailable'};
 const {worldMs,motionMs,revision,rate,paused}=clock;
 return {state:paused?'paused':'current',worldMs,motionMs,revision,rate};
}

// The live catalogue proves corridors and station entrances, not departures.
function knownDirections(){
 return allowedLines.flatMap(name=>{
  const line=connections.find(r=>r.name===name&&r.mode==='高铁');
  if(!line||line.path.length!==2||line.path[0]===line.path[1]||!line.path.every(station))return [];
  const [a,b]=line.path;
  return [[a,b],[b,a]].map(([from,to])=>({line:name,from,to}));
 })
}

export function createRailPurchasePreview({authorize,readClock}){
 return async function railPurchasePreview(request,env){
  if(request.method!=='GET')return repl({},405);
  const query=new URL(request.url).searchParams;
  for(const key of new Set(query.keys())){
   if(!['feed','line','from','to'].includes(key)||query.getAll(key).length!==1)
    return repl({code:'invalid-preview-query'},400)
  }
  if(query.get('feed')!=='rail-purchase-preview')return repl({},404);
  let user;
  try{user=await authorize(request,env)}catch{return repl({code:'preview-auth-unavailable'},503)}
  if(user instanceof Response)return user;
  if(typeof user!=='string'||!user)return repl({},401);
  const line=query.get('line'),from=query.get('from'),to=query.get('to');
  if(line!==null&&!allowedLines.includes(line)||from!==null&&!station(from)||to!==null&&!station(to)||from!==null&&from===to)
   return repl({code:'unknown-rail-direction'},404);
  const routes=knownDirections().filter(r=>(!line||r.line===line)&&(!from||r.from===from)&&(!to||r.to===to));
  if(!routes.length)return repl({code:'unknown-rail-direction'},404);
  let clock;
  try{clock=officialRailClock(await readClock(env))}catch{clock={state:'unavailable'}}
  const clockBlock=clock.state==='unavailable'?['clock-unavailable','正式铁路时钟未确认']:
   clock.state==='paused'?['clock-paused','正式铁路时钟已暂停']:null;
  return repl({kind:'rail-purchase-preview',clock,saleStatus:'not-on-sale',departures:[],
   reasons:[...(clockBlock?[clockBlock]:[]),...blockers].map(([code,text])=>({code,text})),
   routes:routes.map(r=>({...r,entrance:{
    station:r.from,label:hasOrdinaryRail(r.from)?'进入铁路候车厅':'进入高铁候车厅',
    purchase:'not-open',onsiteGate:'01 高铁检票口',onsiteGateIsPurchase:false
   }}))
  });
 };
}
