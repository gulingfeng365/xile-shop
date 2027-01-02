import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {verifyOriginalFloorDoorEvidence} from './original-residential-retail-floor-door-evidence.mjs';
const root=new URL('./evidence/original-residential-retail-floor-door-v1/',import.meta.url);
const raw=readFileSync(new URL('manifest.json',root),'utf8'),m=JSON.parse(raw);
const parts=m.parts.map(p=>({file:p.file,content:readFileSync(new URL(p.file,root),'utf8')}));
test('actual original 296 district floor entry frame/clearance, 466 exact designs and scoped private rooms',()=>{
 const x=verifyOriginalFloorDoorEvidence(raw,parts);
 assert.equal(x.exterior.length,296);assert.equal(x.designs.length,466);assert.equal(x.profiles.length,466);
 assert.equal(x.counts.exterior.buildings,4840817);assert.equal(x.counts.weightedDesign.slots,14287935);
 assert.equal(x.counts.weightedScope.scopeErrors,0);
});
test('reject changed source packet, wrong actual module or invented access/room',()=>{
 const bad=structuredClone(parts);bad[0].content+=' ';assert.throws(()=>verifyOriginalFloorDoorEvidence(raw,bad));
 const wrong=structuredClone(m);wrong.actualFloorPins['city2d-rebuild-floor.js']='wrong';assert.throws(()=>verifyOriginalFloorDoorEvidence(JSON.stringify(wrong),parts));
 const authority=structuredClone(m);authority.actualSiteEntry=true;authority.newRoomsCreated=100;assert.throws(()=>verifyOriginalFloorDoorEvidence(JSON.stringify(authority),parts));
});
