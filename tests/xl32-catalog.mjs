// National owner pages suppress the retired four-block Apricot graph.
// Exercise physical-route presentation without registering a live service.
import {apricotBus} from '../site/city2d-physical-bus.js';
import {certifiedCityBusSpecs} from '../site/city2d-city-bus-certified.js';
export function catalogFixture(name){
 const spec=[apricotBus,...certifiedCityBusSpecs].find(q=>q.name===name);
 if(!spec)throw Error('No physical route '+name);
 return {name,mode:spec.mode,path:spec.stops.map(s=>s.name),stations:spec.stops};
}
import {stops} from '../site/city2d-transit.js';
export function registerTestLine(t,name){
 const line=catalogFixture(name);
 for(const p of line.stations)if(!stops.has(p.name)){
  stops.set(p.name,p);
  t.after(()=>stops.delete(p.name));
 }
 return line;
}
