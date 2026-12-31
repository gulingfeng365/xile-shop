import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPassengerFlow, advancePassengerFlow, advanceModeledPassengerFlow, passengerSupply, passengerScene,
  crossPassengerService, busPassengerCall, metroPassengerCall, taxiPassengerCall}
  from './world63-passenger-flow.mjs';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {survey} from '../../../site/city2d-crosstown-survey.js';
import {extended} from '../../../site/city2d-catalog.js';
import {metro2Name, metro2Stops, metro2SampleAtMotion} from '../../../site/city2d-corridors.js';

const stops = ['甲', '乙', '丙'];
const spec = {key:'west', route:'line', stops, mode:'公交', capacity:3, vehicleIds:['v1','v2']};
const flow = (services=[spec], population=200) => createPassengerFlow({services,population});
const rider = (cid, from='甲', to='丙') => ({id:'trip.' + cid, service:'west', from, to, cid});
const call = (index, options={}) => ({service:'west', vehicleId:'v1', stop:stops[index],
  nextStop:stops[index+1] ?? null, stopped:true, doors:1, visitId:'first.'+index, ...options});
const count = state => state.waiting.reduce((a,p)=>a+p.count,0);
function balanced(s) {
  assert.equal(count(s) + s.completed + s.vehicles.reduce((a,v) => a + v.load,0), s.entered);
  for (const v of s.vehicles) {
    assert.equal(v.riders.reduce((a,r) => a+r.count,0), v.load);
    assert.ok(v.reserved + v.load <= v.capacity);
  }
}

test('forecast reacts to population, assigned commuters, time, direction, duration and finite fleets', () => {
  for (const mode of ['公交','地铁','出租车']) {
    const line = {...spec, mode, stops:stops.slice(0,2), peak:'am', capacity:10, travelMinutes:10,
      vehicleIds:Array.from({length:100}, (_,i) => 'unit' + i)};
    const supply = (n, minute, commuters, overrides={}) =>
      passengerSupply(createPassengerFlow({population:n, travelMinute:minute,
        services:[{...line,commuters,...overrides}]}))[0];
    const base = supply(1000,480,100);
    assert.ok(base.target > supply(1000,900,100).target);
    assert.ok(base.target > supply(1000,1020,100).target);
    assert.ok(base.target > supply(1000,480,0).target);
    assert.ok(supply(100000,480,100).target > base.target);
    assert.ok(supply(1000,480,100,{travelMinutes:50}).target > base.target);
    assert.ok(supply(1000,480,100,{vehicleIds:[]}).shortage > 0);
    assert.equal(supply(1000,480,100,{vehicleIds:[]}).headwayMinutes, null);
    assert.ok(base.vehicleIds.length > supply(1000,0,100).vehicleIds.length);
    assert.deepEqual(supply(0,480,0).vehicleIds, []);
  }
});

test('busy units remain assigned across peak changes; opposite directions cannot allocate the same unit', () => {
  const back = {...spec,key:'east',stops:[...stops].reverse(),commuters:100};
  const state = advancePassengerFlow(flow([spec,back]), {nowMs:1, travelMinute:480,
    arrivals:[rider('A')], calls:[call(0)]});
  const [out, inbound] = passengerSupply(state);
  assert.deepEqual(out.vehicleIds, ['v1']);
  assert.deepEqual(inbound.vehicleIds, ['v2']);
  assert.ok(inbound.shortage > 0);
  assert.equal(passengerScene(state).vehicles.length, 1);
  assert.equal(passengerSupply(advancePassengerFlow(state,{nowMs:2, travelMinute:0}))[0].occupied, 1);
});

test('alight before boarding, FIFO, reserved seats, carry remaining riders through, cumulative waiting time', () => {
  let state = advancePassengerFlow(flow(), {nowMs:1,
    arrivals:[rider('A','甲','乙'), rider('B'), rider('C'), rider('D','乙')]});
  state = advancePassengerFlow(state, {nowMs:101, calls:[call(0,{reserved:1})]});
  assert.equal(state.waitMs, 200);
  assert.equal(state.leftBehind, 1);
  assert.deepEqual(state.waiting.map(p=>p.cid), ['C','D']);
  const start = JSON.parse(JSON.stringify(state));
  assert.deepEqual(advancePassengerFlow(start,{nowMs:101, calls:[call(0,{reserved:1})]}), state);
  state = advancePassengerFlow(start, {nowMs:151, calls:[call(1)]});
  assert.deepEqual(state.events.map(e=>[e.action,e.ids[0]]), [['下车','A'],['上车','D']]);
  assert.equal(state.waitMs, 350);
  assert.deepEqual(state.vehicles[0].riders.map(p=>p.cid), ['B','D']);
  state = advancePassengerFlow(state,{nowMs:202,
    arrivals:[rider('E')], calls:[call(0,{vehicleId:'v2',reserved:2}),call(2)]});
  assert.equal(state.completed, 3);
  assert.equal(state.waitMs, 551);
  assert.deepEqual(state.waiting.map(p=>p.cid), ['E']);
  assert.deepEqual(state.vehicles[1].riders.map(p=>p.cid), ['C']);
  balanced(state);
});

test('duplicate trip, conflicting request, missing stops, opposite direction and duplicate vehicles never mutate the original', () => {
  const s = advancePassengerFlow(flow(), {nowMs:1,arrivals:[rider('A')],calls:[call(0)]});
  const copy = JSON.parse(JSON.stringify(s));
  assert.throws(()=>advancePassengerFlow(s,{nowMs:0}),/clock/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,calls:[call(2)]}),/missed stop/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,arrivals:[rider('B','乙','甲')]}),/direction/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,arrivals:[{...rider('A'),id:'another'}]}),/already/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,arrivals:[rider('A','甲','乙')]}),/replay/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,calls:[call(1,{vehicleId:'unknown'})]}),/vehicle/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,calls:[call(1),call(2)]}),/simultaneous/);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,calls:[call(1,{reserved:3})]}),/occupied/);
  assert.throws(()=>flow([spec,{...spec,key:'east',capacity:9}]),/conflicting/);
  assert.throws(()=>flow([{...spec,commuters:100},{...spec,key:'east',commuters:101}]),/commuter/);
  assert.deepEqual(s,copy);
  const repeat = advancePassengerFlow(s, {nowMs:2,arrivals:[rider('A')],calls:[call(0)]});
  assert.equal(repeat.boarded,1);
  assert.equal(repeat.events.length,0);
});

test('600k aggregate stays compact without fabricated CIDs; closed or moving doors never board', () => {
  let s = advancePassengerFlow(flow([spec], 600000), {nowMs:1,
    arrivals:[{service:'west',from:'甲',to:'丙',id:'cohort',count:600000}],
    calls:[null,call(0,{doors:.59}),call(0,{stopped:false})]});
  assert.equal(count(s),600000);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:2,arrivals:[rider('A')]}),/population/);
  s = advancePassengerFlow(s,{nowMs:3,calls:[call(0)]});
  assert.equal(s.leftBehind,599997);
  assert.equal(s.waiting.length,1);
  assert.equal(s.waiting[0].sinceMs,1);
  assert.equal(passengerScene(s).waiting[0].count,599997);
  assert.deepEqual(passengerScene(s).waiting[0].ids,[]);
  assert.ok(JSON.stringify(s).length < 2500);
  balanced(s);
});

test('visible queue and event samples are copied, scoped and bounded', () => {
  const s = advancePassengerFlow(flow(),{nowMs:1,calls:[call(0)],arrivals:
    Array.from({length:160},(_,i)=>rider(i))});
  const a = passengerScene(s,{limit:2});
  assert.equal(a.waiting[0].count,157);
  assert.deepEqual(a.waiting[0].ids,[3,4]);
  assert.equal(a.events.length,2);
  a.events[0].ids.pop();
  a.vehicles[0].load=999;
  assert.equal(passengerScene(s).vehicles[0].load,3);
  assert.deepEqual(passengerScene(s).events[0].ids,[0]);
  const f = passengerScene(s,{stops:['丙'],vehicleIds:['v2']});
  assert.equal(f.vehicles.length+f.events.length+f.waiting.length,0);
});

test('all surveyed crosstown geometries preserve direction and every leg; no live dispatch claim', () => {
  const list = Object.keys(survey).map(id=>{
    const [city,number] = id.split('|').map(Number);
    return {city,number,hub:id+'站',name:number+' 路'};
  });
  assert.equal(new Set(list.map(l=>l.city)).size,63);
  const cross = crosstown({list},new Map());
  for (const e of cross.book.list) {
    const a = crossPassengerService(e,1,{vehicleIds:[],capacity:36});
    const b = crossPassengerService(e,-1,{vehicleIds:[],capacity:36});
    assert.equal(a.legRoutes.length+b.legRoutes.length, e.legs.length);
    assert.notEqual(a.key,b.key);
    assert.equal(new Set(a.stops.concat(b.stops)).size,e.stops.length);
  }
});

test('one actual crosstown timetable run, changing route keys, full bus, verified terminal curb', () => {
  const cross = crosstown({list:[{city:0,number:1,hub:'测试站',name:'1 路'}]},new Map());
  const e = cross.book.list[0], world = {};
  const legs = e.legs.slice(0,e.legs.length/2);
  let t = cross.next(0,legs[0].key,legs[0].from)+1;
  const first = cross.at(world,t,legs[0].key);
  const capacity = extended.find(row=>row[4]==='v-city')[5];
  const service = crossPassengerService(e,1,{vehicleIds:[first.vehicleId],capacity});
  assert.equal(busPassengerCall(service, {...first,doors:0}),null);
  assert.equal(busPassengerCall(service, {...first,footX:undefined}),null);
  assert.equal(busPassengerCall(service, {...first,route:'other'}),null);
  assert.equal(busPassengerCall(service, cross.at(world,t+20000,legs[0].key)),null);
  const trip = {id:'cohort',service:service.key,from:legs[0].from,to:legs.at(-1).to,count:capacity+2};
  let s = advancePassengerFlow(flow([service]),{nowMs:0,arrivals:[trip]});
  let b;
  for (const leg of legs) {
    b = cross.at(world,t,leg.key);
    assert.equal(b.vehicleId,first.vehicleId);
    s = advancePassengerFlow(s,{nowMs:Math.floor(t),calls:[busPassengerCall(service,b)]});
    assert.equal(s.vehicles[0].load,capacity);
    assert.equal(count(s),2);
    t=b.arrivalPhase+1;
  }
  const terminal = cross.arrived(world,t,{...legs.at(-1),arrivalPhase:b.arrivalPhase,
    vehicleId:b.vehicleId,cycle:b.cycle,serviceRevision:0});
  const rest = cross.nearby(world,t,terminal.x,terminal.y).find(row=>row.vehicleId===b.vehicleId);
  assert.equal(busPassengerCall(service,rest),null);
  const end = busPassengerCall(service,rest,{terminal});
  s = advancePassengerFlow(s,{nowMs:Math.floor(t),calls:[end]});
  assert.equal(s.completed,capacity);
  assert.equal(s.vehicles[0].load,0);
  assert.equal(s.leftBehind,2);
  balanced(s);
});

test('metro 2 motion samples respect door phase, terminal turnover and missed connections', () => {
  const train = {mode:'地铁',route:metro2Name,stops:[...metro2Stops],key:'out',
    vehicleIds:['train'],capacity:2};
  const back = {...train,key:'back',stops:[...metro2Stops].reverse()};
  const at = (s,ms) => metroPassengerCall(s,metro2SampleAtMotion(ms),{vehicleId:'train'});
  const [from,to] = train.stops;
  let s = advancePassengerFlow(flow([train,back]), {nowMs:0, arrivals:[
    {id:'out',service:'out',from,to,count:3}, {id:'in',service:'back',from:to,to:from,count:2}]});
  assert.equal(at(train,0),null);
  assert.equal(at(train,25000),null);
  assert.equal(at(back,1000),null);
  s = advancePassengerFlow(s,{nowMs:1000,calls:[at(train,1000)]});
  s = advancePassengerFlow(s,{nowMs:2000,calls:[at(train,2000)]});
  assert.equal(s.boarded,2);
  assert.equal(s.leftBehind,1);
  s = advancePassengerFlow(s,{nowMs:171000,calls:[at(back,171000)]});
  assert.deepEqual(s.events.map(e=>[e.service,e.action,e.count]),[['out','下车',2],['back','上车',2]]);
  assert.equal(count(s),1);
  balanced(s);
});

test('taxi: no car from availability alone, one booking per dispatch, reallocation after confirmed finish', () => {
  const cab = {key:'taxi',route:'cab',mode:'出租车',vehicleIds:['car'],capacity:4,stops:['甲','乙']};
  const unit = {unit:'car',driver:'driver',accepted:true,inService:true,routeConfirmed:true,seats:4};
  const pick = {ok:true,status:'door-ready',unit:'car'};
  assert.equal(taxiPassengerCall(cab,unit,null,'visit'),null);
  assert.equal(taxiPassengerCall(cab,{...unit,inService:false},pick,'visit'),null);
  assert.equal(taxiPassengerCall(cab,unit,{...pick,unit:'unknown'},'visit'),null);
  const trips = [2,1].map((count,i)=>({count,id:['one','two'][i],from:'甲',to:'乙',service:'taxi'}));
  let s = advancePassengerFlow(flow([cab]),{nowMs:1,arrivals:trips});
  assert.equal(passengerSupply(s)[0].shortage,1);
  s = advancePassengerFlow(s,{nowMs:2,calls:[taxiPassengerCall(cab,unit,pick,'one')]});
  assert.equal(s.vehicles[0].load,2);
  assert.equal(count(s),1);
  assert.throws(()=>advancePassengerFlow(s,{nowMs:3,calls:[
    taxiPassengerCall(cab,unit,{...pick,status:'arrived'},'other')]}),/taxi booking/);
  s = advancePassengerFlow(s,{nowMs:3,calls:[taxiPassengerCall(cab,unit,{...pick,status:'arrived'},'one')]});
  assert.equal(s.completed,2);
  assert.equal(s.vehicles[0].load,0);
  s = advancePassengerFlow(s,{nowMs:4,calls:[taxiPassengerCall(cab,unit,pick,'two')]});
  assert.equal(count(s),0);
  balanced(s);
});

const od = [{service:'west',from:'甲',to:'乙',weight:1},{service:'west',from:'甲',to:'丙',weight:3}];
test('observed OD windows materialize anonymous queues and choose real units without replay or identity blending', () => {
  const s = flow([{...spec,commuters:40,peak:'am'}],1000);
  const step = {calendarMinute:480,nowMs:1,od};
  const peak = advanceModeledPassengerFlow(s,step);
  const night = advanceModeledPassengerFlow(s,{...step,calendarMinute:120});
  assert.deepEqual(peak.waiting.map(p=>p.count),[2,6]);
  assert.equal(peak.entered,8);
  assert.equal(night.entered,0);
  assert.equal(peak.model.dispatch[0].vehicleIds.length,2);
  assert.equal(peak.model.dispatch[0].shortage,4);
  assert.deepEqual(advanceModeledPassengerFlow(JSON.parse(JSON.stringify(peak)),step),peak);
  const boarded = advanceModeledPassengerFlow(peak,{...step,nowMs:11,calls:[call(0),call(0,{vehicleId:'v2'})]});
  assert.equal(count(boarded),2);
  assert.equal(boarded.waitMs,60);
  assert.deepEqual(passengerScene(boarded).waiting[0].ids,[]);
  assert.deepEqual(advanceModeledPassengerFlow(boarded,{...step,nowMs:11,calls:[call(0)]}),boarded);
  const later = advanceModeledPassengerFlow(boarded,{...step,nowMs:20,calendarMinute:495,calls:[call(0)]});
  assert.equal(later.entered,16);
  assert.equal(later.boarded,6);
  assert.equal(later.waiting[0].sinceMs,1);
  assert.throws(()=>advanceModeledPassengerFlow(later,step),/calendar/);
  assert.throws(()=>advanceModeledPassengerFlow(s,{...step,arrivals:[rider('A')]}),/mix/);
  assert.throws(()=>advancePassengerFlow(peak,{nowMs:5,arrivals:[rider('A')]}),/modeled/);
  assert.throws(()=>advanceModeledPassengerFlow(advancePassengerFlow(s,{nowMs:0,arrivals:[rider('A')]}),step),/mix/);
  assert.throws(()=>advanceModeledPassengerFlow(s,{...step,od:[...od,...od]}),/duplicate OD/);
  assert.throws(()=>advanceModeledPassengerFlow(s,{...step,od:[{...od[0],to:'未核对'}]}),/OD weight/);
  balanced(later);
});

test('model caps active demand by population and ignores idle units outside dispatch', () => {
  const route = {...spec,commuters:100,capacity:36,travelMinutes:5};
  let s = advanceModeledPassengerFlow(flow([route],100),{nowMs:1,calendarMinute:420,od,
    calls:[call(0,{vehicleId:'v2'})]});
  assert.deepEqual(s.model.dispatch[0].vehicleIds,['v1']);
  assert.equal(s.vehicles.length,0);
  assert.ok(s.entered>0);
  const accepted = advanceModeledPassengerFlow(s,{nowMs:2,calendarMinute:420,od,calls:[call(0)]});
  assert.equal(accepted.boarded,s.entered);
  for (let i=1; i<=20; i++) {
    s=advanceModeledPassengerFlow(s,{nowMs:i+1,calendarMinute:420+15*i,od});
    assert.ok(count(s)<=100);
    balanced(s);
  }
  assert.equal(count(s),100);
  assert.equal(s.receipts.length,0);
});

test('model picks a single taxi booking from a compact cohort, no standby request counts as a pickup', () => {
  const s = flow([{...spec,mode:'出租车',stops:['甲','乙'],commuters:40}],1000);
  const r = advanceModeledPassengerFlow(s,{nowMs:1,calendarMinute:480,od:od.slice(0,1),
    calls:[call(0)]});
  assert.equal(r.model.generated,8);
  assert.equal(r.model.dispatch[0].parties,8);
  assert.equal(r.boarded,1);
  assert.equal(count(r),7);
  assert.equal(r.waiting.length,1);
  balanced(r);
});

test('modeled metro shares one train across terminal arrivals, return and next departure', () => {
  const out = {key:'east',mode:'地铁',route:metro2Name,stops:[...metro2Stops],
    vehicleIds:['train'],capacity:5,commuters:128,peak:'am'};
  const back = {...out,key:'west',stops:[...metro2Stops].reverse(),commuters:80};
  const od = [out,back].map(s=>({service:s.key,from:s.stops[0],to:s.stops[1],weight:1}));
  const arrival = (s,ms) => metroPassengerCall(s,metro2SampleAtMotion(ms),{vehicleId:'train'});
  let state = advanceModeledPassengerFlow(flow([out,back],1000),
    {nowMs:1000,calendarMinute:480,od,calls:[arrival(out,1000)]});
  assert.equal(state.boarded,5);
  state = advanceModeledPassengerFlow(state,{nowMs:171000,calendarMinute:482,od,calls:[arrival(back,171000)]});
  assert.equal(state.completed,5);
  assert.equal(state.boarded,10);
  state = advanceModeledPassengerFlow(state,{nowMs:341000,calendarMinute:485,od,calls:[arrival(out,341000)]});
  assert.equal(state.completed,10);
  assert.equal(state.boarded,15);
  balanced(state);
});

test('one-way metro releases all riders at observed terminal doors without creating reverse service',()=>{
  const train = {mode:'地铁',route:metro2Name,stops:[...metro2Stops],key:'out',
    vehicleIds:['train'],capacity:2};
  const [from,to] = train.stops;
  const read = (ms,terminalOnly) => metroPassengerCall(train,metro2SampleAtMotion(ms),
    {vehicleId:'train',terminalOnly});
  assert.equal(read(1000,true),null);
  const s = advancePassengerFlow(flow([train]),{nowMs:1000,
    arrivals:[{id:'one',service:'out',from,to}],calls:[read(1000,false)]});
  const done = advancePassengerFlow(s,{nowMs:171000,calls:[read(171000,true)]});
  assert.equal(done.completed,1);
  assert.equal(done.vehicles[0].load,0);
  assert.deepEqual(done.events.map(e=>e.action),['下车']);
  balanced(done);
});

test('family drivers cannot queue, dispatched taxi picks its own booking, no booking ID in vehicle summary',()=>{
  const cab={key:'west',route:'cab',mode:'出租车',vehicleIds:['v1'],capacity:4,stops:['甲','乙']};
  const unit={unit:'v1',driver:'driver',accepted:true,inService:true,routeConfirmed:true,seats:4};
  const trips=['A','B'].map(cid=>rider(cid,'甲','乙'));
  assert.throws(()=>advancePassengerFlow(flow([cab]),{nowMs:1,arrivals:trips,busyCids:['B']}),/already/);
  const call=taxiPassengerCall(cab,unit,{ok:true,status:'door-ready',unit:'v1'},trips[1].id);
  const s=advancePassengerFlow(flow([cab]),{nowMs:2,arrivals:trips,calls:[call]});
  assert.deepEqual(s.waiting.map(p=>p.cid),['A']);
  assert.deepEqual(s.vehicles[0].riders.map(p=>p.cid),['B']);
  assert.ok(!JSON.stringify(passengerScene(s).vehicles).includes(trips[1].id));
});
