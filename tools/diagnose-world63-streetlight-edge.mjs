// R127 read-only repro of an adjacent street-lamp pool clipped at a tile seam.
// Run CITY_NATIONAL=1 node tools/diagnose-world63-streetlight-edge.mjs
// This diagnoses the render enrollment seam; it is not a browser or a fix.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {camera} from '../site/city2d-orbit.js';
import {column,width} from '../site/city2d-region.js';
import {installStreetLights,streetLightPoints} from '../site/city2d-streets.js';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const ground=/for\(let i=column\(Math\.max\(0,cam\.left\)\);i<=column\(cam\.right\)&&i<across;i\+\+\)\{[\s\S]*?blocks\.push\(tile\)/.test(map);
const lightStart=map.indexOf('if(!indoor()&&nightMix>0){');
const lightSample=map.slice(lightStart,lightStart+1800);
const sameBlocks=lightStart>=0&&/for\(const tile of blocks\)\{\s*for\(const p of tile\.streetLights\?\?\[\]\)\{/.test(lightSample);
if(!ground||!sameBlocks){
 console.log(JSON.stringify({status:'render enrollment has changed; re-audit directly',ground,sameBlocks}));
 process.exit(0);
}
const neighbor={x:width,y:0,dy:160,key:2,boxes:[],avenue:{tram:false}};
const lamp=installStreetLights(neighbor).find(p=>p.x===63);
assert.ok(lamp);
const {ground:[x,y]}=streetLightPoints(lamp,neighbor.x+lamp.x,neighbor.y+lamp.y);
const cam=playerX=>camera(0,playerX,y,360,160,1,180-playerX,80-y,true);
const before=cam(640),after=cam(661);
const neighborCol=column(neighbor.x);
const beforeAdmits=column(before.right)>=neighborCol,afterAdmits=column(after.right)>=neighborCol;
const uncovered=Math.min(before.right,x+lamp.reach)-Math.max(before.left,x-lamp.reach);
assert.equal(beforeAdmits,false);
assert.equal(afterAdmits,true);
assert.ok(uncovered>0&&y>=before.top&&y<=before.bottom);
console.log(JSON.stringify({
 status:'reproduced in geometry/source, not in a browser',lamp:[x,y,lamp.reach],poolStarts:x-lamp.reach,
 before:[before.left,before.right,beforeAdmits],after:[after.left,after.right,afterAdmits],
 intersectingButOmittedWorldUnits:uncovered
}));
