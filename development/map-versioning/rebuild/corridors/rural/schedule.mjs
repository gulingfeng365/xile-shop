// Public planning scenarios. PassengerTrips is a settlement projection,
// without observed OD/hour shares. Size against one declared demand case
// and expose the alternate peak/quiet cases. Time is always motion time.
import assert from 'node:assert/strict';
import {ruralModel,ruralBerth} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {seats} from '../../../../../site/city2d-nation-data.js';
import {trace,dwellMs} from './trace.mjs';
import {ruralSiteId,validRuralGroup,dispatchTag} from './reader.mjs';
import {groupKey} from './packing.mjs';

const slot=60_000,hour=60*slot;
export const sizing=Object.freeze({casesMinutes:[15,30,45],share:.25,busiest:.6,usable:.8,
  maxGroup:5,connectorShare:.55,slotMs:slot});
const total=(q,f)=>q.reduce((n,r)=>n+f(r),0);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const length=pair=>total(pair.legs,l=>l.length);
const period=pair=>total(pair.legs,l=>l.travel+dwellMs);
const selected=(small,big)=>small.price<big.price?small:big;
const peak=q=>q.tripScenarios.projected*sizing.share*sizing.busiest;

function schedule(rows,links,minutes,fleet){
  const {seats,price}=ruralModel(fleet),highest=Math.max(...rows.map(peak));
  const cap=Math.min(minutes,Math.floor(60*seats*sizing.usable/Math.max(highest,.001)));
  if(cap<1)return null;
  const duration=total(rows,period)+total(links,period),count=Math.ceil(duration/(slot*cap));
  const headwayMs=Math.ceil(duration/count/slot)*slot;
  const seatsPerHour=hour*seats/headwayMs;
  assert(headwayMs<=slot*minutes&&seatsPerHour*sizing.usable>=highest-1e-6);
  const lineM=total(rows,length)/24,linkM=total(links,length)/24;
  const stops=2*(rows.length+links.length);
  return {fleet,count,headwayMs,seats,seatsPerHour,price:price*count,period:headwayMs*count,
    steps:stops,duration,slotMinutes:minutes,lineM,linkM,seatsPerGameDay:seatsPerHour*24/50};
}

export function plan(rows,links,minutes){
  assert(rows.length===links.length+1&&rows.every(q=>!q.protect.length&&!q.reason));
  const light=schedule(rows,links,minutes,'v-taxibus');
  const heavy=rows.every(q=>q.fleet==='v-port')&&schedule(rows,links,minutes,'v-port');
  const offer=heavy&&light?selected(light,heavy):heavy||light;
  assert(offer);
  return {rows,links,offer};
}

function join(a,b,edge,minutes){
  if(a===b||a.rows.length+b.rows.length>sizing.maxGroup)return null;
  const p=plan([...a.rows,...b.rows],[...a.links,...b.links,edge],minutes);
  const {lineM,linkM,price,count}=p.offer;
  if(linkM/(lineM+linkM)>sizing.connectorShare||count>a.offer.count+b.offer.count)return null;
  const saved=a.offer.price+b.offer.price-price;
  if(saved<=0)return null;
  const hoursLost=total([a,b],q=>total(q.rows,r=>r.tripScenarios.projected)*
    (p.offer.headwayMs-q.offer.headwayMs)/2/hour);
  // Interlined links also carry passengers. Prefer short links and low
  // waiting exposure when two feasible links save similar capital.
  const score=saved/(1+length(edge)/24/2000+Math.max(0,hoursLost)/20);
  return {...p,score};
}
export function pool(rows,links,minutes){
  assert(sizing.casesMinutes.includes(minutes));
  const owners=new Map(rows.map(q=>[q.line,plan([q],[],minutes)]));
  const feasible=links.filter(l=>l.legs&&l.lines.every(id=>owners.has(id)));
  for(;;){
    let best;
    for(const e of feasible){
      const [a,b]=e.lines.map(id=>owners.get(id)),p=join(a,b,e,minutes);
      if(p&&(!best||p.score>best.score))best=p;
    }
    if(!best)break;
    for(const r of best.rows)owners.set(r.line,best);
  }
  return [...new Set(owners.values())];
}

// A tree walk covers every original and connecting leg exactly once in
// each direction. Each stop remains at its actual side of the street.
// Intermediate turns and through rides do not create new vehicles.
export function order(group){
  const next=new Map();
  function link(a,b,arc){
    for(const [i,from,to] of [[0,a,b],[1,b,a]]){
      if(!next.has(from))next.set(from,[]);
      next.get(from).push({from,to,leg:arc.legs[i]});
    }
  }
  for(const r of group.rows)link(r.stops[0].anchorId,r.stops[1].anchorId,r);
  for(const e of group.links)link(...e.anchors,e);
  const leaves=[...next].filter(([,v])=>v.length===1).map(([id])=>id).sort(compare);
  assert(leaves.length>=2);
  const arcs=[],seen=new Set();
  function visit(id,parent){
    assert(!seen.has(id));seen.add(id);
    for(const e of next.get(id)){
      if(e.to===parent)continue;
      arcs.push(e);visit(e.to,id);
      arcs.push(next.get(e.to).find(q=>q.to===id));
    }
  }
  visit(leaves[0],null);
  assert.equal(seen.size,next.size);assert.equal(arcs.length,group.offer.steps);
  return arcs;
}
const heading=['东','南','西','北'];
function station(s,fleet,siteId,name){
  const berth=ruralBerth(fleet,s.dir,s.street);
  assert(berth);
  return {...s,...berth,siteId,name:name+'（'+heading[s.dir]+'向）'};
}
export function assemble(group,name,gateName){
  const {rows,offer}=group,{fleet,period,count}=offer;
  const arcs=order(group);
  const city=seats.findIndex(q=>q.id===rows[0].city),district=rows[0].district;
  assert(city>=0&&rows.every(q=>q.district===district&&q.city===rows[0].city));
  const key=groupKey(arcs.map(e=>e.from));
  const signed=rows.flatMap(r=>r.stops).sort((a,b)=>compare(a.anchorId,b.anchorId));
  const names=new Map();
  const stations=signed.map((s,n)=>{
    const label=gateName(s.anchorId);assert(label);
    const index=1+(names.get(label)??0);names.set(label,index);
    return station(s,fleet,ruralSiteId(key,n),label+(index>1?'·'+index:''));
  });
  const indices=new Map(stations.map((s,i)=>[s.anchorId,i]));
  const calls=[];
  // Round up the whole cycle to a minute grid, slowing the entire motion
  // slightly. Leave every 9 s berth window and every stop position intact.
  const oldDrive=offer.duration-dwellMs*arcs.length,newDrive=period-dwellMs*arcs.length;
  let offset=0,raw=0,scaled=0;
  for(const [i,e] of arcs.entries()){
    const from=indices.get(e.from),to=indices.get(e.to);
    const leg=trace(stations[from],stations[to],e.leg.turns);
    assert.equal(leg.travel,e.leg.travel);assert.equal(leg.length,e.leg.length);
    raw+=leg.travel;
    const next=Math.round(newDrive*raw/oldDrive);
    const travel=next-scaled;
    assert(travel>=leg.travel);
    for(const row of leg.rows)row[0]=row[0]*travel/leg.travel;
    leg.rows.at(-1)[0]=travel;
    const service='rural-'+key+'-'+i;
    calls.push({...leg,name,from,to,offset,travel,service});
    stations[from].service??=service;
    scaled=next;offset+=dwellMs+travel;
  }
  assert.equal(offset,period);
  const vehicles=Array.from({length:count},(_,i)=>'rural-'+key+'-bus-'+(i+1));
  const draft={key,city,district,stations,calls,fleet,vehicleId:vehicles[0],vehicles,period};
  assert(validRuralGroup(draft));
  return draft;
}
export async function dispatch(draft,phaseMs=0){
  assert(!draft.phaseMs&&!draft.dispatchTag&&Number.isSafeInteger(phaseMs));
  const calls=draft.calls.map(c=>({...c,offset:c.offset+phaseMs}));
  const group={...draft,phaseMs,calls};
  assert(validRuralGroup(group));
  return {...group,dispatchTag:await dispatchTag(group)};
}
