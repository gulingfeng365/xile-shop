import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const [actualSource,geometry,compiler,signedRoot]=process.argv.slice(2);
assert(actualSource&&geometry&&compiler&&signedRoot);assert.equal(process.env.CITY_NATIONAL,'1');
const src=readFileSync(actualSource,'utf8');
const digest=v=>createHash('sha256').update(v).digest('hex');
const proof=JSON.parse(readFileSync(new URL('./resident-window-motion-r1260.proof.json',import.meta.url)));assert.equal(digest(src),proof.actualStandalonePacked.world.after);
const roster=readFileSync(join(geometry,'exact-asset-roster.json'));assert.equal(digest(roster),'cb1cf328635dc9a6089b164d5d24df4b285b3029ee67f5f17973100a87a719ec');
for(const row of JSON.parse(roster)){const raw=readFileSync(join(geometry,row.name));assert.equal(digest(raw),row.sha);assert.equal(raw.length,row.bytes)}
const grid=await import(pathToFileURL(join(geometry,'city2d-grid.js')).href),block=await import(pathToFileURL(join(geometry,'city2d-rebuild-block.js')).href);
const {openDistrict}=await import(pathToFileURL(join(geometry,'city2d-rebuild-district.js')).href);
const {sameRevision}=await import(pathToFileURL(join(geometry,'city2d-map-contract.js')).href);
const {districtScenePolygons}=await import(pathToFileURL(join(compiler,'site/city2d-district-infill-polygons.js')).href);
assert.equal(digest(readFileSync(join(compiler,'site/city2d-district-infill-polygons.js'))),'8f66577ef14ac8d5dabc74bf9bfef83b994c3d23eedcc4c6df6636e4ce789b41');
const p1=JSON.parse(readFileSync(join(signedRoot,'pin.json'))),raw=readFileSync(join(signedRoot,'manifest.json'));assert.equal(digest(raw),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const manifest=JSON.parse(raw),views=new Map();
function view(id){if(!views.has(id)){const bytes=readFileSync(join(signedRoot,'districts',id+'.json'));assert.equal(digest(bytes),manifest.districts.find(x=>x.id===id).digest);views.set(id,openDistrict(JSON.parse(bytes),{cacheLimit:48}));}return views.get(id)}
const ext=src.slice(src.indexOf('const extents='),src.indexOf(src.includes('export function combineRebuildDistricts')?'export function combineRebuildDistricts':'export {combineRebuildDistricts}')).replaceAll('export function','function');
const scope=src.slice(src.indexOf('    world.crosstownGroundScope='),src.indexOf('    return world;',src.indexOf('    world.crosstownGroundScope=')));
const part=src.slice(src.indexOf('  // A full neighbourhood'),src.indexOf('  function ready(x,y)'));
assert(ext.length>100&&scope.length>100&&part.length>100);
const deps={...grid,...block,districtScenePolygons,sameRevision,p1};
const make=Function(...Object.keys(deps),ext+
 "let rev=p1,current=p1,area=null,localKey='old',crosstownScopeArea=null,crosstownScopeToken=null;const map={pin:()=>current};const world={w:across*840,h:deep*720,top:0};"+
 scope+part+
 ";return {districtWindow,residentMotionSegment,set:(a,p=p1,r=p1,key='old')=>{area=a;current=p;rev=r;localKey=key}}")(...Object.values(deps));
function area(ids){const all=ids.map(view);return {districts:new Set(ids),footways:{roads:all.flatMap(x=>x.footways?.roads??[]),transfers:all.flatMap(x=>x.footways?.transfers??[])}}}
const point=(i,j)=>[block.streetX(i),block.streetY(j)],a=point(9659,11825),b=point(9660,11825);
const oldIDs=make.districtWindow(...a),nextIDs=make.districtWindow(...b);assert.deepEqual(oldIDs,['YD-XL-XLC-YX']);assert.deepEqual(nextIDs,['YD-XL-XLC-NW','YD-XL-XLC-YX']);
const old=area(oldIDs),next=area(nextIDs);assert(old.footways.roads.length||old.footways.transfers.length);
make.set(old);
assert(make.residentMotionSegment(a,a));assert(make.residentMotionSegment(b,b));assert(make.residentMotionSegment(b,[b[0]+3,b[1]]));assert(make.residentMotionSegment(b,[b[0]-3,b[1]]));
let denied=null;
outer:for(let i=9650;i<=9678;i++)for(let j=11806;j<=11844;j++){const q=point(i,j);if(!make.residentMotionSegment(q,q)){make.set(next);if(make.residentMotionSegment(q,q)){denied={i,j,q};break outer}make.set(old);}}
assert(denied,'must find an actual missing current-neighbour dependency');
make.set(old);assert(!make.residentMotionSegment(denied.q,denied.q));
make.set(next);assert(make.residentMotionSegment(denied.q,denied.q));
make.set(old,{...p1,revision:'synthetic-other'},p1);assert(!make.residentMotionSegment(b,b));
make.set(old,p1,p1,'');assert(!make.residentMotionSegment(b,b));
make.set({...old,footways:{roads:[],transfers:[]}});assert(!make.residentMotionSegment(b,b));
make.set(old);assert(!make.residentMotionSegment([NaN,0],b));assert(!make.residentMotionSegment(b,point(9689,11825)));
console.log(JSON.stringify({staticOnly:true,signedManifest:p1.manifestDigest,oldIDs,nextIDs,actualOldRoads:old.footways.roads.length,actualOldTransfers:old.footways.transfers.length,admittedCrossWindow:{i:9660,j:11825,point:b},deniedUntilTruePeerLoaded:denied,actualCoverageChecks:10}));
