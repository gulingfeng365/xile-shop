import test from 'node:test';
import assert from 'node:assert/strict';
import {measureNonresidential,assessFloorProposal,buildSurvey} from './xl-map-02-d-survey.mjs';
test('actual rectangle is in square metres; facade and storeys do not prove GFA or capacity',()=>{
 const q=measureNonresidential({plotId:'fixture',use:'education',w:312,footprint:282,h:800,levels:3});
 assert.equal(q.footprintM2,152.75);
 assert.equal(q.rectangularRepeatScenarioM2,458.25);
 assert.equal(q.verifiedGrossM2,null);
 assert.equal(q.verifiedOperatingCapacity,null);
 assert.equal(measureNonresidential({plotId:'fixture',use:'retail',site:'building'}),null);
 assert.equal(measureNonresidential({plotId:'fixture',use:'civic',w:240,footprint:240}).mappedLevels,null);
});
test('floor proposal conserves explicitly supplied net area and rejects duplicates or over-allocation',()=>{
 const floor={level:1,grossM2:100,commonM2:20,equipmentM2:10,spaces:[{use:'classroom',areaM2:70}]};
 const proposal={footprintM2:100,floors:[floor,{...floor,level:2,grossM2:90,spaces:[{use:'classroom',areaM2:60}]}]};
 assert.deepEqual(assessFloorProposal(proposal),{grossM2:190,usableM2:130,scope:'proposal-only',verifiedOperatingCapacity:null});
 assert.equal(assessFloorProposal({...proposal,floors:[floor,floor]}),null);
 assert.equal(assessFloorProposal({...proposal,floors:[{...floor,spaces:[{use:'classroom',areaM2:71}]}]}),null);
 assert.equal(assessFloorProposal({...proposal,footprintM2:99}),null);
});
test('real map generator: atlas, explicit catalogues and design-settlement samples cover the nation',()=>{
 const r=buildSurvey();assert.equal(r.districts.length,296);
 assert.equal(r.districts.filter(d=>d.designPointCount>0).length,296);
 assert.equal(r.districts.filter(d=>d.observedCount>0).length,296);
 assert.equal(new Set(r.districts.map(d=>d.city)).size,63);
 assert.equal(r.sampledTileCount,7445);
 assert.equal(r.observedCount,12262);
 assert.equal(r.missing.length,0);assert.equal(r.orphan.length,0);
 const rows=r.districts.flatMap(d=>d.buildings);
 assert.equal(new Set(rows.map(b=>b.id)).size,r.observedCount);
 for(const b of rows){assert.ok(b.footprintM2>0,b.id);assert.equal(b.verifiedGrossM2,null);assert.equal(b.verifiedOperatingCapacity,null)}
 console.log(JSON.stringify({tiles:r.sampledTileCount,buildings:r.observedCount,districts:r.districts.length,footprintM2:r.districts.reduce((n,d)=>n+d.observedFootprintM2,0)}));
});
