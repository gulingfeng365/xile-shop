import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{simulate,region},{expand},{coreI,coreJ,anchors,streetTop},{wards},{blockArt}]=await Promise.all([
 import('../site/city2d-region.js'),import('../site/city2d-roam.js'),import('../site/city2d-grid.js'),
 import('../site/city2d-atlas.js'),import('../site/city2d-art.js')
]);
const r=expand(region(simulate(12)),12,()=>{}),blocks=new Map();
for(const [i,j] of [[coreI+1,coreJ+1],...anchors.flatMap(([i,j])=>[[i,j],[i+1,j],[i,j+1],[i+85,j+25],[i+250,j-80]]),...wards.filter(w=>[0,1,6,9,12,24].includes(w.n)).flatMap(({i,j})=>[[i,j],[i+1,j],[i-1,j],[i,j+1],[i,j-1]])]){
 const t=r.at(i*840+1,streetTop(j)+3);if(t)blocks.set(t.key,t)
}
const tiles=[...blocks.values()],lakes=tiles.filter(t=>t.lake),ponds=tiles.filter(t=>!t.lake&&t.water);
assert.equal(tiles.length,2206);assert.equal(lakes.length,1);assert.equal(ponds.length,4);
assert.ok(ponds.every(t=>t.place.pond&&(t.place.area?.city??t.place.city)===2&&t.stops['pond-'+t.key]));
assert.ok(tiles.filter(t=>!t.lake&&!t.water).every(t=>!t.stops['pond-'+t.key]));
const greens=new Map(tiles.filter(t=>t.place?.city===2&&!t.water&&!t.avenue).map(t=>[t.place.cover,t]));
assert.deepEqual([...greens.keys()].sort(),[0,1,2,3]);

// Run the actual painter on all four dry tiles and the real pond; record its
// ground primitives (no separate Chromium preview).
const ink=[];
global.document={createElement(){return {getContext(){return new Proxy({},{
 get(o,k){return o[k]??((...args)=>{if(k==='ellipse'||k==='roundRect')ink.push([k,...args])})}
})}}}};
const mark=(tile)=>{ink.length=0;blockArt(tile,true,.5);return ink.slice()};
for(const g of greens.values())assert.ok(!mark(g).some(([tag,a,b,rx])=>tag==='ellipse'&&a===168&&b===607&&rx>=139));
const painted=mark(ponds[0]),[u,v,rx]=ponds[0].water;
assert.ok(painted.some(([tag,a,b,px])=>tag==='ellipse'&&a===u&&b===v&&px===rx+6));
console.log(JSON.stringify({tiles:tiles.length,namedLake:lakes.length,authoredPonds:ponds.length,distinctUplandPlots:greens.size,paintedLandAndPond:true}));
