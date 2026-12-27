import {test} from 'node:test';
import assert from 'node:assert/strict';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {makeBulkGroupPlan} from './world63-pop-bulk-scheduler.mjs';
import {nationalQualificationPlan,nationalQualificationRangeDigest,makeNationalQualificationRanges,previousWindows} from './world63-pop-national-600k-ranges.mjs';
test('full national qualification structural simulation, not actual identity or gameplay activity',async()=>{
 const index=populationIndexInfo(),map=new Map(index.districts.map(d=>[d.district,d])),p=nationalQualificationPlan(),ranges=p.ranges,plan=makeBulkGroupPlan({ranges});
 assert.equal(ranges.length,296);assert.equal(new Set(ranges.map(r=>map.get(r.originDistrict).city)).size,63);assert.equal(new Set(ranges.map(r=>r.originDistrict.split('-')[1])).size,12);assert.equal(p.total,567744);assert.equal(p.total+previousWindows.reduce((n,r)=>n+r[2]-r[1]+1,0),600000);
 assert.equal(await nationalQualificationRangeDigest(ranges),'4ff6a92ceec823cb09967e40d1c93b5e7f42d64c95006341c3cafbf5340312e6');assert.deepEqual(makeNationalQualificationRanges(),ranges);
 assert.ok(ranges.every(r=>{const d=map.get(r.originDistrict);return r.firstOrdinal>=d.ordinalFirst&&r.lastOrdinal<=d.ordinalLast&&previousWindows.every(([district,a,b])=>district!==r.originDistrict||b<r.firstOrdinal||a>r.lastOrdinal)}));
 const cursor=new Map();let people=0;for(const g of plan.groups){assert.ok(g.length>=2&&g.length<=3);assert.equal(new Set(g.map(x=>ranges[x.rangeIndex].originDistrict)).size,g.length);for(const x of g){const r=ranges[x.rangeIndex],prior=cursor.get(x.rangeIndex)??r.firstOrdinal;assert.equal(x.firstOrdinal,prior);assert.ok(x.count>=1&&x.count<=512&&prior+x.count-1<=r.lastOrdinal);cursor.set(x.rangeIndex,prior+x.count);people+=x.count}}
 assert.equal(cursor.size,296);assert.ok(ranges.every((r,i)=>cursor.get(i)===r.lastOrdinal+1));assert.equal(people,567744);assert.equal(p.groups,444);assert.equal(p.lanes,1259);assert.equal(p.waves,259);assert.equal(p.dualWaves,185);
 console.log(JSON.stringify({structuralOnly:true,qualificationTarget:600000,newScope:people,oldRequired:32256,districts:296,cities:63,states:12,groups:p.groups,lanes:p.lanes,waves:p.waves,dualWaves:p.dualWaves,actualActiveSimulation:0,productionWrites:0}));
});