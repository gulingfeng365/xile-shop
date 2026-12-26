import test from 'node:test';
import assert from 'node:assert/strict';
import {developmentEntrance,districtSites,develop} from '../site/city2d-development.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';
const check=(v,message)=>{if(!v)throw Error(message)};
const target=districtSites.find(q=>q.id==='road-903635414');
const make=()=>({now:0,firms:[{city:2,sector:9,open:true,sealed:false,stock:1,cash:0,name:'试点营造社'}]});
test('actual north-facing site entry alone passes old server bound',()=>{
 const old={room:'street',x:target.i*840+180,y:streetTop(target.j)+streetInset(target.j)+520},entry=developmentEntrance(target.id);
 assert.deepEqual(entry,{room:'street',x:7012510,y:7808896});
 assert.ok(Math.hypot(old.x-entry.x,old.y-entry.y)>86);
 const s=make();assert.throws(()=>develop(s,{id:target.id,kind:1},old,check),/告示牌/);assert.equal(s.firms[0].stock,1);
 assert.throws(()=>develop(s,{id:target.id,kind:1},{...entry,room:'inside'},check),/建设用地/);
 assert.throws(()=>develop(s,{id:target.id,kind:1},{...entry,x:entry.x+86},check),/告示牌/);
 assert.equal(develop(s,{id:target.id,kind:1},entry,check)[0],-240);
 assert.equal(s.development[target.id].phase,'building');assert.equal(s.firms[0].stock,0);
 assert.throws(()=>develop(s,{id:target.id,kind:1},entry,check),/地块状态/);
});
test('all 252 registered entrances are distinct, finite, only valid known id',()=>{
 assert.equal(districtSites.length,252);assert.equal(new Set(districtSites.map(q=>{const p=developmentEntrance(q.id);assert.equal(p.room,'street');assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));return p.x+','+p.y})).size,252);assert.equal(developmentEntrance('unknown'),null);
});
