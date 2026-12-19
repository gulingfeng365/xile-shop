import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const network=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const physical=readFileSync(new URL('../site/city2d-traffic-clock.js',import.meta.url),'utf8');

function exercise(source,id){
 const lo=source.indexOf('function dialogAt(id){');
 const hi=source.indexOf("\nmodal.addEventListener('close'",lo);
 assert(lo>=0&&hi>lo);
 const locNames={bus:'银杏路旧站牌',stop1:'大学与医院',stop120:'东湖花市'};
 const fields={title:{},body:{},visit:{removeAttribute(){}},rides:{
  rows:[],replaceChildren(){this.rows=[];},append(v){this.rows.push(v);}
 }};
 const events=[];
 const modal={showModal(){events.push('open');},close(){events.push('close');}};
 const deps={indoor:()=>false,world63OwnerPlay:true,$:key=>fields[key],locNames,
  street:{},city:{projects:[]},button:(label,click)=>({label,click}),modal,
  clearInput:()=>{},requestSilverApproach:()=>events.push('silver-walk'),
  openDestinationFinder:()=>events.push('finder'),openTransit:()=>events.push('old-transit')};
 const dialog=Function(...Object.keys(deps),source.slice(lo,hi)+';return dialogAt')(...Object.values(deps));
 dialog(id);assert.deepEqual(events,['open']);return {fields,events};
}

function check(source){
 // The original public directory lists Donghu as a historical route edge,
 // while the physical Silver Ginkgo service only serves Ginkgo and Daxue.
 assert.match(network,/银杏 1 路[^\n]*大学路[^\n]*东湖花市/);
 assert.match(physical,/silverBusStops=\['银杏路','大学路'\]/);
 for(const id of ['stop1','stop120']){
  const a=exercise(source,id);
  assert.match(a.fields.body.textContent,/找地点.*已核实.*此处不售票/);
  assert.doesNotMatch(a.fields.body.textContent,/本站班次|与票务|已经上车/);
  assert.equal(a.fields.visit.hidden,true);
  assert.deepEqual(a.fields.rides.rows.map(q=>q.label),['找地点']);
  a.fields.rides.rows[0].click();
  assert.deepEqual(a.events,['open','close','finder']);
 }
 const legacy=exercise(source,'bus');
 assert.match(legacy.fields.body.textContent,/银杏 1 路东向改在北街南侧/);
 assert.deepEqual(legacy.fields.rides.rows.map(q=>q.label),['步行到银杏 1 路新站位','找地点']);
 legacy.fields.rides.rows[0].click();assert.deepEqual(legacy.events,['open','silver-walk']);
}
check(source);
console.log('本站站牌：实际线路目录与原 UI，正常查站、未开实车分段、旧站右门提示 3/3');
