// Only publish the compressed geometry rows, never private state or owner data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodeBuildings,streetMix} from '../development/society/national-life/city2d-national-streets.js';
const json=(directory,file)=>JSON.parse(readFileSync(join(directory,file),'utf8'));
export function streetCity({city,homes},directory,rural=json(directory,'rural.json'),allRural=new Set()){
 assert.ok(Number.isSafeInteger(city)&&city>=0&&city<63);
 const shard=json(directory,'urban/city-'+city+'.json');
 assert.equal(shard.city,city);
 const bytes=gunzipSync(Buffer.from(shard.rows,'base64'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),shard.sha256);
 const index=decodeBuildings(shard,bytes);
 const mix=streetMix(index,homes.urban);
 const ruralIndex=rural[city];
 assert.equal(ruralIndex.city,city);
 const rows=JSON.parse(gunzipSync(Buffer.from(ruralIndex.rows,'base64')));
 assert.equal(ruralIndex.units,rows.length);
 const settlements=new Set(homes.rows.map(r=>homes.cityId+'/'+['main','satellite','town','village','hamlet','dispersed'][r[2]]+'/'+String(r[3]).padStart(4,'0')));
 for(const [door,settlement] of rows){
   assert.ok(settlements.has(settlement));
   assert.ok(!allRural.has(door));
   allRural.add(door);
 }
 return {shard,mix,rural:ruralIndex};
}
export function streetPack(data,directory){
 const rural=json(directory,'rural.json');
 assert.equal(rural.length,63);
 const allRural=new Set();
 const streets=data.cities.map(c=>streetCity(c,directory,rural,allRural));
 assert.equal(allRural.size,43582);
 const summary={};
 for(const k of ['tiles','entrances','eligibleBuildings','dwellingFloors','familyFloors','studioFloors',
   'studioUnits','units','rental','owned','bedPlaces','minimumShortage','additionalKeys'])
   summary[k]=streets.reduce((n,r)=>n+r.mix[k],0);
 for(const k of ['units','beds','unknownBeds'])
   summary['rural'+k[0].toUpperCase()+k.slice(1)]=streets.reduce((n,r)=>n+r.rural[k],0);
 return {summary,streets};
}
