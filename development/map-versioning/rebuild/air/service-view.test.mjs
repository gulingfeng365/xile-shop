import test from 'node:test';
import assert from 'node:assert/strict';
import {airSupply,airRun} from './schedule.mjs';
import {crewProgress,airQualifications} from './crew.mjs';
import {tracedCanvas} from './ui-fixture.mjs';
import {airConnection,airDepartures} from '../../../../site/city2d-rebuild-air-connection.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {countdown,liveConnection} from '../../../../site/city2d-rebuild-air-board.js';
import {drawAirportView} from '../../../../site/city2d-rebuild-air-terminal-view.js';

const plans=airSupply().runs.map(t=>airRun('air/'+t.service+'/2/'+t.direction));
const crew=airQualifications({log:{crew:crewProgress()}});
const phases=new Set();
function render(itinerary,run,t,options={}){
  const {ctx,state}=tracedCanvas(),pose=projectAirport(itinerary,t);
  const frame={itinerary,pose,run,nowMs:t,commercial:true,crew,...options};
  phases.add(pose.phase);
  for(const [width,height] of [[334,592],[718,334],[328,213]]){
    assert.equal(drawAirportView(ctx,{...frame,width,height,topInset:44,bottomInset:78}),true);
    assert.equal(state.depth,0);assert.equal(ctx.orbit,.4);assert.equal(ctx.flatOrbit,false);
  }
  return state;
}

test('relative departures and train fallback stay aligned with server times and retain touch targets',()=>{
  assert.equal(countdown(-1),'00:00');
  assert.equal(countdown(1),'00:01');
  assert.equal(countdown(7282000),'2:01:22');
  for(const run of plans){
    const {runId,from}=run,at=run.boardOpenMs-950000;
    const itinerary={kind:'air',stage:'selection',at,from,runId,role:null};
    const connection=airConnection(runId,at);
    const missed=at+connection.transfer.waitMs+1;
    const later=liveConnection(connection,missed);
    assert.ok(later.transfer.departMs>connection.transfer.departMs);
    assert.deepEqual(later,airConnection(runId,missed));
    assert.deepEqual(liveConnection(connection,at),connection);
    assert.equal(liveConnection(connection,connection.latestDeskMs+1).canReach,false);
    render(itinerary,run,at,{connection,quote:{payable:false}});
    const departures=airDepartures(from,at),rows=[];
    render({...itinerary,stage:'departures'},run,at,{departures,rows,selectedRun:runId});
    assert.ok(rows.some(q=>q.runId===runId));
    assert.ok(rows.every(q=>q.x>=0&&q.y>=0&&q.w>0&&q.h>0));
  }
});

test('all transfer, boarding and service camera stages draw without changing the owner itinerary',()=>{
  const run=plans[0],{from,runId}=run;
  const at=run.boardOpenMs-950000;
  const arrival={kind:'air',stage:'express',at,from,runId,role:null};
  const transfer=airJourney(arrival).transfer;
  for(const part of transfer.steps)render(arrival,run,Math.floor(part.startMs+part.durationMs*.5));
  for(const when of [transfer.endMs,run.boardOpenMs,run.boardCloseMs]){
    const checkin=when===run.boardOpenMs?{remaining:2,seat:5,fare:{payable:true,free:true}}:null;
    render(arrival,run,when,{checkin});
  }
  for(const key of ['captain','first-officer','ground','cabin',1,8]){
    const role=typeof key==='string'?key:null;
    const itinerary={...arrival,stage:'aboard',role,seat:role?null:key,transferAt:at,at:run.boardOpenMs};
    const snapshot=JSON.stringify(itinerary);
    const {carriage,returning}=airJourney(itinerary);
    const duty=role?{label:crew[role].label,role,active:true,total:3,accepted:1,skipped:0,
      title:'机组操作',refreshMs:run.arriveMs,attention:1}:undefined;
    const {flow:f,flight}=carriage;
    const times=[carriage.at,run.departMs-100,run.departMs+500];
    if(role==='ground')times.push(f.clearMs+100,f.exitMs+500);
    else{
      times.push(f.approachMs+100,f.mergeMs+200,f.seatedMs-100,f.exitMs+100);
      for(const step of f.seatPath.steps)times.push(f.aisleMs+step.stopMs-100);
      for(const step of f.exitPath.steps)times.push(f.exitMs+step.stopMs-100);
      for(const part of flight.parts)times.push(run.departMs+Math.floor((part.startMs+part.endMs)*.5));
      if(!role){
        for(const t of [run.departMs-1000,run.departMs+flight.marks.liftMs+3000,
          run.departMs+300000,run.arriveMs-10000]){
          render(itinerary,run,t,{camera:'map'});
          const frame=render(itinerary,run,t,{camera:'window'});
          assert.ok(frame.words.some(text=>text.endsWith(key===1?'左侧舷窗':'右侧舷窗')));
        }
      }
    }
    for(const time of times)render(itinerary,run,time,{duty});
    for(const part of returning.steps)render(itinerary,run,Math.floor(part.startMs+part.durationMs*.46),{duty});
    render(itinerary,run,returning.endMs+2000,{duty});
    render(itinerary,run,returning.endMs+15000,{duty});
    assert.equal(snapshot,JSON.stringify(itinerary));
  }
  for(const phase of ['concourse','lift','platform','wait-express','board-express','express','leave-express',
    'hall','wait-gate','gate-open','gate-closed','queue','board-aisle','seated','line-up','takeoff-roll',
    'enroute','approach','rollout','leave-stairs','clear-stand','outside'])assert.ok(phases.has(phase),phase);
});
