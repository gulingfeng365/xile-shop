// Run on the unmodified national map. Reject both occupied and reserved lots.
import {expansion} from '../site/city2d-cities.js';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {stops} from '../site/city2d-transit.js';
import {writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
assert.equal(process.env.CITY_NATIONAL,'1');
const occupied=new Set([...stops.values()].map(s=>s.i+','+s.j));
const worlds=[0,12].map(t=>expand(region(simulate(0)),t,()=>{}));
const locations=[];
for(const city of [50,49,13,12,23,22,24,29,30,10,18,21,43,42,45]){
 const c=expansion.find(q=>q.city===city);
 const name=c.name.slice(0,-1)+'高铁站';
 assert.ok(!stops.has(name));
 let found;
 search:for(let r=0;r<45;r++)for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
  if(Math.max(Math.abs(u),Math.abs(v))!==r)continue;
  const i=c.left+32+u,j=c.top-1+v;
  if(occupied.has(i+','+j))continue;
  const tiles=worlds.map(w=>w.at(i*width,originY(j)));
  if(tiles.some(t=>!t||!t.lots||t.terminal||t.subway||t.avenue||t.network||t.lake||t.place||t.harbor||
    !t.area?.startsWith(c.name)||t.zone!=='urban'))continue;
  for(const slot of [1,3,0,2]){
   if(tiles.some(t=>!t.lots[slot]||t.lots[slot].site||t.lots[slot].use||t.lots[slot].name))continue;
   found={city,name,i,j,slot,mode:'高铁'};break search;
  }
 }
 assert.ok(found,c.name);
 locations.push(found);
}
const target=new URL('../site/city2d-rail-stations.js',import.meta.url);
const content='// Surveyed on R483. Regenerate with tools/xl32-stations.mjs.\nexport const proposedStations='+JSON.stringify(locations,null,1)+';\n';
if(process.argv.includes('--write'))writeFileSync(target,content);
else assert.equal(readFileSync(target,'utf8'),content);
console.log('vacant station plots',locations.length);
