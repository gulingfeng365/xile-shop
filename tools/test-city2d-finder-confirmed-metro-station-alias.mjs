import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchDestinations,busFinderIdentity} from '../site/city2d-destination-search.js';
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const corridors=readFileSync(new URL('../site/city2d-corridors.js',import.meta.url),'utf8');
const traffic=readFileSync(new URL('../site/city2d-traffic-clock.js',import.meta.url),'utf8');
function check(map,corridors,traffic,searchDestinations,busFinderIdentity,assert){
 const lo=map.indexOf(' const existingRailStops=');
 const hi=map.indexOf(' if(coastScope()&&society?.live()',lo);assert.ok(lo>=0&&hi>lo);
 assert.match(corridors,/metro2Stops=Object\.freeze\(\['银杏路','喜乐市政厅'\]\)/);
 assert.match(corridors,/tile\.stops\['metro-0'\]=\[x,y,'银杏路地铁站'/);
 assert.match(traffic,/silverBusStops=\['银杏路','大学路'\]/);
 const station={name:'银杏路',i:9337,j:11593};
 const later={name:'湖畔公园',mode:'地铁',i:1,j:1};
 const rows=[],resolver=[];
 const gate=(entry,mode)=>{resolver.push([entry.name,mode]);return entry===station?{x:7843645,y:8347164}:null;};
 Function('rows','metro2Stops','transportStops','width','originY','transitPlatformPoint',map.slice(lo,hi))(
  rows,['银杏路','喜乐市政厅'],new Map([[station.name,station],[later.name,later]]),840,j=>j*720,gate);
 rows.push({key:'bus:银杏路',name:'银杏路站牌',near:[7843625,8346762],point:()=>[7843625,8346762],
  ...busFinderIdentity('银杏路','喜乐城',[{from:'银杏路',to:'大学路',line:{mode:'公交',name:'银杏 1 路',route:'silver-bus:01'}}])});
 const find=q=>searchDestinations(rows,q,[7843625,8346762]);
 assert.deepEqual(find('银杏路站').map(r=>r.key),['station:地铁:银杏路','bus:银杏路']);
 assert.deepEqual(find('银杏路站')[0].point(),[7843645,8347164]);
 assert.deepEqual(find('银杏路地铁站').map(r=>r.key),['station:地铁:银杏路']);
 assert.deepEqual(find('银杏路站牌').map(r=>r.key),['bus:银杏路']);
 assert.deepEqual(find('银杏路站牌')[0].point(),[7843625,8346762]);
 assert.deepEqual(find('湖畔公园站'),[]);
 assert.deepEqual(find('银杏路地铁B口'),[]);
 assert.deepEqual(resolver,[['银杏路','地铁']]);
}
check(map,corridors,traffic,searchDestinations,busFinderIdentity,assert);
