import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{roadTreeClear,prepareRoadPlantings},{trees,blocker},{simulate,region},{expand},{coreI,coreJ,coreX,coreY,anchors,streetTop}]=await Promise.all([
 import('../site/city2d-streets.js'),import('../site/city2d-geometry.js'),import('../site/city2d-region.js'),
 import('../site/city2d-roam.js'),import('../site/city2d-grid.js')
]);
const {wards}=await import('../site/city2d-atlas.js');
const fixtures=[
 [{dy:0},[100,280],[100,130]],
 [{dy:160,place:{bend:50}},[500,440],[628,264]],
 // A 36-unit bypass passes behind the marked bay. The old "good" root
 // at 288 now reaches its pavement, even though its centre is outside.
 [{dy:160,place:{bend:50}},[628,288],[628,268]],
 [{dy:160,fourLane:true},[216,316],[216,225]],
 [{dy:160,place:{bend:0,promenade:true}},[420,573],[482,603]],
 [{dy:160,network:{closed:1}},[420,650],[565,650]],
 [{dy:160,avenue:{tram:true,edge:0}},[200,360],[200,40]],
 [{dy:160,avenue:{tram:false,edge:0}},[185,550],[185,70]],
 [{dy:160,network:{spine:{number:1},edge:1}},[520,390],[660,281]],
 [{dy:160,rural:true},[90,440],[90,300]],
 [{dy:160,lake:true},[95,437],[112,510]]
];
for(const [options,bad,good] of fixtures){
 const b={x:0,y:0,key:17,trees:[bad,good],boxes:[...([bad,good].map(([u,v])=>[u-11,v-12,22,16])),[70,20,180,54]],...options};
 assert.equal(roadTreeClear(b,...bad),false,JSON.stringify([options,bad]));
 assert.equal(roadTreeClear(b,...good),true,JSON.stringify([options,good]));
 prepareRoadPlantings(b);
 assert.deepEqual(b.trees,[good]);assert.deepEqual(b.boxes,[[good[0]-11,good[1]-12,22,16],[70,20,180,54]])
}
const grove={key:17,dy:160,center:true,zone:'forest',area:'红枫谷',lots:[{u:260,v:765}],trees:[],boxes:[]};
prepareRoadPlantings(grove);
assert.equal(grove.roadPlantedScenery,true);
assert.ok(grove.trees.length>0&&grove.trees.length<6);
assert.equal(grove.trees.length,grove.boxes.length);
assert.ok(grove.trees.every(([u,v])=>roadTreeClear(grove,u,v)));
const world=expand(region(simulate(12)),12,()=>{}),marks=new Set();
let roots=0;
function sample(i,j){
 const t=world.at(i*840+1,streetTop(j)+3);
 if(!t||marks.has(t.key))return;
 marks.add(t.key);
 for(const [u,v] of t.key?t.trees:trees)assert.ok(roadTreeClear(t,u,v),JSON.stringify([i,j,u,v]));
 roots+=(t.key?t.trees:trees).length
}
sample(coreI,coreJ);
for(const [i,j] of anchors)
 for(const [di,dj] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[19,4],[-17,-12]])sample(i+di,j+dj);
// R484 has 560 roots across the original 442 blocks after widening.
// Keep that footprint, then include all 1,890 ward centres as well.
const original={tiles:marks.size,roots};
assert.ok(original.tiles>=442&&original.roots>=560,JSON.stringify(original));
for(const {i,j} of wards)sample(i,j);
assert.equal(blocker('street',coreX+22,coreY+357,world,true),undefined);
assert.equal(blocker('street',coreX+35,coreY+65,world,true),'wood');
assert.ok(marks.size>=430&&roots>=2300);
console.log(JSON.stringify({fixtures:fixtures.length,original,tiles:marks.size,retainedTrees:roots,coreTrees:trees.length}))
