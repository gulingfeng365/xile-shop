// Build a reproducible comparison without inferring service from a terminal,
// or adding surveys of planned corridors to the actual station registry.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {baseFare,routeMetres} from '../../../../site/city2d-rebuild-fares.js';
import {connections,terminals,hasOrdinaryRail} from '../../../../site/city2d-hubs.js';
import {territories} from '../../../../site/city2d-territories.js';
import {metre,national} from '../../../../site/city2d-grid.js';

const [routesFile,out]=process.argv.slice(2);
const json=p=>JSON.parse(readFileSync(p));
const transport=json(new URL('../../../../design/world/transport-network.json',import.meta.url));
const audit=json(routesFile);
assert(national&&metre===24);
assert.equal(audit.routes.length,60);
assert.deepEqual(audit.pin,json(new URL('../review/stations/evidence/pin.json',import.meta.url)));
const areas=new Map(territories.map(t=>[t.id,t]));
const name=k=>areas.get(k).name;
function result(code,mode,from,to,km){
 const m=routeMetres(km),previous=mode==='air'?15+Math.ceil(m*8/100000):mode==='hsr'?Math.max(5,Math.ceil(m*6/100000)):null;
 const proposal=baseFare(mode,m);
 const diff=previous==null?null:proposal-previous;
 if(diff!==null)assert(diff>=0);
 return {code,mode,from,to,km:m/1000,previous,proposal,diff};
}
const modes={'高铁':'hsr','航空':'air','普通铁路':'rail'};
const services=connections.filter(c=>Object.hasOwn(modes,c.mode)).map(c=>{
 assert.equal(c.path.length,2);
 assert(c.path.every(n=>terminals.some(t=>t.name===n)));
 return result(c.name,modes[c.mode],...c.path,c.km);
});
const plans=transport.routes.filter(r=>['高速铁路','航空'].includes(r.mode)).map(r=>
 result(r.id,r.mode==='航空'?'air':'hsr',name(r.origin),name(r.destination),r.km));
assert.equal(services.length,38);assert.equal(plans.length,24);
const hubs=[];
const walks=audit.routes.map(({terminal,directM,walkingM,totalM,indoorM,plan:p})=>{
 const a=p.from,b=p.to,depart=a.id.startsWith('hall/');
 const station=depart?b:a,cityHall=depart?a:b;
 const record=terminals.find(t=>t.name===station.name);
 assert(record&&a.district===b.district&&walkingM<=800&&station.id==='station/'+terminal&&cityHall.id==='hall/'+terminal);
 const district=areas.get(a.district),city=areas.get(district.parentId);
 const distance=Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])/metre;
 const mode=hasOrdinaryRail(station.name)?'高铁与普通铁路':record.mode;
 if(depart)hubs.push({mode,city:city.name,district:district.name,station:station.name,hall:cityHall.name,
   stationId:station.id,hallId:cityHall.id,offset:distance,stationX:station.point[0],stationY:station.point[1],
   hallX:cityHall.point[0],hallY:cityHall.point[1],link:p.mode==='metro'?'地铁接驳':'步行',
   walkingM,services:services.filter(r=>[r.from,r.to].includes(station.name)).map(s=>s.code).join('、')});
 const waits=p.legs.filter(l=>l.kind==='wait').reduce((s,l)=>s+l.durationMs,0);
 return {mode,from:a.name,to:b.name,direction:depart?'去程':'回程',directM,walkingM,indoorM,totalM,
   line:p.entry?.lineId??'',rideM:p.rideM,wait:waits/1000,seconds:p.durationMs/1000};
});
assert.equal(new Set(hubs.map(q=>q.stationId)).size,30);
assert.equal(hubs.filter(h=>h.link==='地铁接驳').length,8);
assert.equal(hubs.filter(h=>h.mode.includes('普通铁路')).length,2);
assert.equal(hubs.filter(h=>h.mode==='航空').length,20);
assert(Math.abs(Math.max(...hubs.map(h=>h.offset))-audit.summary.maxHallOffsetM)<1e-5);
assert.equal(walks.filter(r=>r.line).length,16);
for(const h of hubs)assert.equal(walks.filter(r=>r.from===h.station&&r.to===h.hall).length,1);
const samples=[10,30,50,100,150,200,300,350,400,500,600].flatMap(k=>['hsr','air'].map(m=>result('',m,'','',k)));
const meta={revision:audit.pin.revision,startMs:audit.startMs,hubs:hubs.length,journeys:walks.length,services:services.length,plans:plans.length};
writeFileSync(out,JSON.stringify({meta,hubs,walks,services,plans,samples})+'\n',{flag:'wx'});
console.log(JSON.stringify(meta));
