import {busSeatScope} from './city2d-bus-continuation.js';
import {visibleStreetBusBoarding} from './city2d-traffic.js';
import {readPublicClock} from './city2d-world-calendar.js';
import {streetBusAccess} from './city2d-vehicles.js';

const stableId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,95}$/.test(id);
const point=p=>[p?.x,p?.y].every(Number.isFinite);
const motion=t=>Number.isSafeInteger(t)&&t>=0;
const physicalCoach=v=>v?.bus===true&&v.mode==='大巴'&&['v-coach','v-night'].includes(v.model);
const liveClock=sample=>{
 const t=readPublicClock(sample);
 return t?.epoch==='world63-dual-phase-v1'&&!t.paused?t:null;
};

// Read-only map gate. readService and readActor must come from the operating
// registry and authoritative scene sampler, not a request body, cached pose,
// or the road directory. This module cannot create a ticket or a seat.
export function coachFinderRead({request,readService,walkable}={}){
 if(!stableId(request?.route)||typeof request.from!=='string'||!request.from||
    typeof request.to!=='string'||!request.to||request.from===request.to||
    typeof readService!=='function'||typeof walkable!=='function')return null;
 const s=readService(request.route,request.from,request.to);
 if(!s||s.status!=='operating'||s.mode!=='大巴'||s.route!==request.route||
    s.from!==request.from||s.to!==request.to||!stableId(s.geometryRevision))return null;
 const validBerth=(p,name)=>p?.kind==='coach-berth'&&stableId(p.id)&&p.name===name&&point(p)&&
  Number.isSafeInteger(p.city)&&p.city>=0&&p.city<63&&walkable(p.x,p.y);
 if(!validBerth(s.board,s.from)||!validBerth(s.exit,s.to)||s.board.id===s.exit.id||s.board.city===s.exit.city)return null;
 return {mode:'大巴',route:s.route,from:s.from,to:s.to,geometryRevision:s.geometryRevision,
  board:{id:s.board.id,x:s.board.x,y:s.board.y},exit:{id:s.exit.id,x:s.exit.x,y:s.exit.y}};
}

export function beginCoachWait(option,scope,{clock,readService,walkable}={}){
 if(busSeatScope(scope,scope)!=='same')return null;
 const now=liveClock(clock),verified=coachFinderRead({request:option,readService,walkable});
 if(!now||!verified||verified.geometryRevision!==option.geometryRevision||
    verified.board.id!==option.board?.id||verified.exit.id!==option.exit?.id)return null;
 return {scope,option:verified,since:now.phase,clockRevision:now.revision};
}

export function coachWaitView(wait,{scope,authRejected,clock,readService,readActor,rendered,rider,walkable,bodies}={}){
 if(!wait)return {state:'idle'};
 const identity=busSeatScope(wait.scope,scope,authRejected);
 if(identity!=='same')return {state:identity==='pending'?'pending-identity':'changed-role'};
 const t=liveClock(clock);
 if(!t||t.revision<wait.clockRevision||t.phase<wait.since)return {state:'clock-unavailable'};
 const {route,from,to,geometryRevision,board}=wait.option;
 const s=coachFinderRead({request:wait.option,readService,walkable});
 if(!s||s.geometryRevision!==geometryRevision||s.board.id!==board.id||
    s.exit.id!==wait.option.exit.id||s.board.x!==board.x||s.board.y!==board.y||
    s.exit.x!==wait.option.exit.x||s.exit.y!==wait.option.exit.y)return {state:'not-operating'};
 if(!point(rider)||Math.hypot(rider.x-board.x,rider.y-board.y)>=29)return {state:'walk-to-berth'};
 const waiting={state:'waiting'};
 const b=typeof readActor==='function'?readActor(route,from,to,t.phase):null;
 if(!physicalCoach(b)||b.route!==route||!stableId(b.vehicleId)||!motion(b.cycle)||
    b.atStop!==from||b.nextStop!==to||b.berthId!==board.id||b.groundRevision!==geometryRevision||
    b.doorsOpen!==true||b.clockRevision!==t.revision||!motion(b.observedPhase)||
    b.observedPhase<wait.since||b.observedPhase>t.phase||t.phase-b.observedPhase>2500||
    !motion(b.boardUntil)||t.phase>=b.boardUntil)return waiting;
 const actual=streetBusAccess(b,'大巴');
 if(!actual||Math.hypot(actual.curbX-board.x,actual.curbY-board.y)>.01)return waiting;
 if(!physicalCoach(rendered)||rendered.model!==b.model||rendered.berthId!==b.berthId||
    rendered.doorsOpen!==true||rendered.observedPhase!==b.observedPhase||
    !visibleStreetBusBoarding(b,rendered,rider.x,rider.y,{walkable,bodies}))return waiting;
 return {state:'at-boarding-door',route,from,to,vehicle:b.vehicleId,cycle:b.cycle,expiresAtMotion:b.boardUntil};
}
