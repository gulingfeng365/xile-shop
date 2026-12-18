import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {searchDestinations,busFinderIdentity} from '../site/city2d-destination-search.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=source.indexOf(' const existingRailStops=');
const rowsCode=source.slice(begin,source.indexOf(' if(coastScope()&&society?.live()',begin));
test('Find Place labels the Silver metro gate without replacing either bus or subway anchor',()=>{
 const id='银杏路',rows=[];
 const station={name:id,i:0,j:0};
 const gates=[];
 // Local coordinate fixtures distinguish the two resolver results.
 const transitPlatformPoint=(entry,mode)=>{assert.equal(entry,station);gates.push(mode);return {x:490,y:392}};
 runInNewContext('()=>{'+rowsCode+'}',{rows,metro2Stops:[id,'喜乐市政厅'],
  transportStops:new Map([[id,station]]),width:840,originY:()=>0,transitPlatformPoint})();
 const bus={key:'bus:'+id,name:id+'站牌',near:[435,330],point:()=>[435,330],
  ...busFinderIdentity(id,'喜乐城',[{from:id,to:'大学路',line:{mode:'公交',name:'银杏 1 路',route:'silver-bus:01'}}])};
 const matches=q=>searchDestinations([...rows,bus],q,[435,330]);
 assert.equal(matches(id).length,2);
 assert.equal(matches(id+'站牌')[0].key,bus.key);
 assert.equal(matches(id+'地铁站')[0].name,id+' · 地铁入口');
 assert.deepEqual([...matches(id+'地铁入口')[0].point()],[490,392]);
 assert.deepEqual(matches(id+'站牌')[0].point(),[435,330]);assert.deepEqual(gates,['地铁']);
});
