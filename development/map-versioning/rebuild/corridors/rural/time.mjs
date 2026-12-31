// Replay the published clock at the final boarding millisecond and one
// millisecond later for every actual slot. Attach each direction to the
// correct approach, ground walk, vehicle doors and original store.
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {put,load} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {ruralDirectory,ruralSiteId} from './reader.mjs';
import {ruralReplacements} from './replacement.mjs';

const inputs=JSON.parse(readFileSync(new URL('./evidence.json',import.meta.url)));
const sum=(q,f)=>q.reduce((n,v)=>n+f(v),0);
const round=x=>Math.round(x*1000)/1000;
const order=(a,b)=>a.line<b.line?-1:a.line>b.line?1:0;
const byLine=q=>new Map(q.rows.map(r=>[r.line,r]));
async function sampler(root=process.env.CORRIDOR_LINK_ROOT??resolve(import.meta.dirname,'../../../../..')){
  return import(pathToFileURL(join(root,'site/city2d-rebuild-link-bus.js')).href);
}
function readings(){
  const samples=[];
  let slots=0,total=0,worst=0;
  function record(ms,n){
    assert(ms>0&&Number.isSafeInteger(n)&&n>0);
    slots+=n;total+=ms*n;worst=Math.max(worst,ms);
    samples.push([ms,n]);
  }
  function finish(){
    assert(slots);
    samples.sort((a,b)=>a[0]-b[0]);
    const p=percent=>{
      let n=0;
      for(const [ms,count] of samples){
        n+=count;if(n*100>=percent*slots)return Math.round(ms);
      }
    };
    const above=minutes=>sum(samples,([ms,n])=>ms>minutes*60_000?n:0);
    return {units:slots,meanMs:Math.round(total/slots),p50Ms:p(50),p90Ms:p(90),p95Ms:p(95),p99Ms:p(99),
      maxMs:Math.ceil(worst),over30:above(30),over45:above(45),over60:above(60)};
  }
  return {record,finish};
}
export function checkRide(clock,group,r,i){
  const {busCall,busVehicle,busLeg}=clock,[a,b]=[r.stops[i],r.stops[1-i]],proposal=r.legs[i];
  const leg=busLeg(group,proposal);
  assert(leg&&leg.stops===1&&leg.vehicleId===group.vehicleId&&leg.fleet===group.fleet);
  assert.equal(leg.origin.anchorId,a.anchorId);assert.equal(leg.destination.anchorId,b.anchorId);
  assert.equal(leg.capacity,r.cost.seats);assert.equal(leg.travelMs,proposal.travelMs);
  const ids=new Set(),values=[],windowMs=3_600_000;
  const complete=Math.floor(windowMs/r.headwayMs);
  const first=busCall(leg,0);
  assert(first&&first.dockMs>=0&&first.dockMs<r.headwayMs,'missing launch slot '+r.lineId);
  assert(busVehicle(leg,first,first.openMs).canBoard);
  const firstOpens=Math.ceil((windowMs-first.openMs)/r.headwayMs);
  const firstDeadlines=Math.ceil((windowMs-first.boardUntilMs)/r.headwayMs);
  const startupMs=first.alightMs+b.doorMs+a.walkMs+b.walkMs;
  for(let k=0;k<group.vehicles.length;k++){
    const now=group.period*4+k*r.headwayMs+leg.offset;
    const board=busCall(leg,now),last=busCall(leg,board.boardUntilMs);
    assert.equal(board.runId,last.runId);
    assert.equal(board.vehicleId,group.vehicles[k]);
    assert(busVehicle(leg,board,board.boardUntilMs).canBoard);
    assert(!busVehicle(leg,board,board.boardUntilMs+1).canBoard);
    assert(busVehicle(leg,board,board.alightMs).canAlight);
    assert(board.alightMs+b.doorMs<=board.clearMs);
    const miss=board.boardUntilMs+1,next=busCall(leg,miss);
    assert.equal(next.dockMs-board.dockMs,r.headwayMs);
    assert.equal(next.openMs-miss,proposal.worstWaitMs);
    assert.notEqual(next.runId,board.runId);
    // Start a rolling hour immediately AFTER a deadline. The final
    // complete call belongs inside it, the following call cannot.
    const lastInside=busCall(leg,miss+(complete-1)*r.headwayMs);
    const beyond=busCall(leg,lastInside.boardUntilMs+1);
    assert.equal(lastInside.boardUntilMs,board.boardUntilMs+complete*r.headwayMs);
    assert(lastInside.boardUntilMs<miss+windowMs&&beyond.boardUntilMs>=miss+windowMs);
    const fixed=b.doorMs+a.walkMs+b.walkMs;
    const fastest=board.alightMs-board.boardUntilMs+fixed,slowest=next.alightMs-miss+fixed;
    assert.equal(slowest,proposal.worstMs);
    assert.equal((fastest+slowest)/2,proposal.meanMs);
    values.push(slowest);ids.add(board.vehicleId);
  }
  assert.equal(ids.size,group.vehicles.length);
  return {slots:ids.size,complete,minSeats:complete*leg.capacity,firstOpens,firstDeadlines,startupMs,meanMs:proposal.meanMs,worstMs:Math.max(...values),worstWaitMs:proposal.worstWaitMs};
}
export async function verifyTimes({input,root,digest,clock}){
  clock??=await sampler();
  const access=byLine(checked(join(input,'access.json'),inputs.access));
  const history=byLine(checked(join(input,'history.json'),inputs.history));
  const scan=checked(join(root,'survey.json'),digest),{ruralTablePin:pin}=scan;
  assert.deepEqual(pin.pin,approved);
  const manifest=load(join(root,pin.key),pin),study=load(join(root,'study.json'),scan.study);
  const table=ruralDirectory({view:{pin:approved},read:k=>readFileSync(join(root,k)),pin:approved,ruralTablePin:pin});
  const source=byLine(study),rows=[];
  let slots=0;
  const startup={directions:0,maxMs:0,lessOpens:0,fewerDeadlines:0,overHour:0};
  const readers=[0,1].map(()=>({prior:readings(),mean:readings(),worst:readings()}));
  for(const ref of manifest.routes){
    const group=await table.group(ruralSiteId(ref.group,0));
    for(const r of ruralReplacements(group)){
      const line=r.lineId,old=history.get(line),{samples}=access.get(line),proof=source.get(line);
      const directions=[];
      for(const i of [0,1]){
        const ride=checkRide(clock,group,r,i),walk=samples.map(q=>q[i]),oldMs=old.old[i].expectedMs;
        const maxMs=ride.worstMs+Math.max(...walk);
        if(study.pressure?.window){
          assert(ride.minSeats>=proof.projected*study.pressure.share*study.pressure.busiest);
          startup.directions++;
          if(ride.firstOpens<ride.complete)startup.lessOpens++;
          if(ride.firstDeadlines<ride.complete)startup.fewerDeadlines++;
          const ms=Math.max(maxMs,ride.startupMs+Math.max(...walk));
          if(ms>3_600_000)startup.overHour++;
          startup.maxMs=Math.max(ms,startup.maxMs);
        }
        assert.equal(maxMs,proof.timing.maxByDirection[i]);
        for(const sample of samples){
          const n=sample[2],approach=sample[i];
          readers[i].prior.record(oldMs+approach,n);
          readers[i].mean.record(ride.meanMs+approach,n);
          readers[i].worst.record(ride.worstMs+approach,n);
        }
        const footMs=sum(samples,q=>q[i]*q[2])/proof.timing.units;
        slots+=ride.slots;
        directions.push({maxMs,...study.pressure?.window?{callsPerHour:ride.complete,minHourlySeats:ride.minSeats}:{},meanMs:round(ride.meanMs+footMs),priorMs:round(oldMs+footMs),
          worstWaitMs:ride.worstWaitMs,walkMs:round(footMs)});
      }
      rows.push({line,district:r.district,key:r.key,units:proof.timing.units,headwayMs:r.headwayMs,directions});
    }
  }
  assert.equal(rows.length,scan.stats.conversions);
  assert.deepEqual(rows.filter(r=>r.directions.some(q=>q.maxMs>3_600_000)).map(r=>r.line).sort(),
    study.overHour.slice().sort());
  const summary=readers.map((v,i)=>({direction:i?'shop-to-residence':'residence-to-shop',
    prior:v.prior.finish(),mean:v.mean.finish(),worst:v.worst.finish()}));
  for(const r of summary)assert.equal(r.worst.units,scan.summary.units);
  return {mode:'motion-clock-final-millisecond',digest,ruralTablePin:pin,slots,lines:rows.length,
    homes:scan.summary.homes,summary,...study.pressure?.window?{startup}:{},rows:rows.sort(order)};
}
if(import.meta.main){
  const [input,root,digest,out]=process.argv.slice(2);
  assert(out,'supply INPUT TABLE SURVEY_SHA256 OUT');
  const proof=await verifyTimes({input,root,digest});
  console.log(JSON.stringify({receipt:put(out,proof),summary:proof.summary,slots:proof.slots}));
}
