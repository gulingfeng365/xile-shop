import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{lakeFooting,blocker,lakePace,parkLakeSurface},{simulate,region},{expand},{coreI,coreJ,streetTop}]=await Promise.all([
 import('../site/city2d-geometry.js'),import('../site/city2d-region.js'),
 import('../site/city2d-roam.js'),import('../site/city2d-grid.js')
]);
const world=expand(region(simulate(12)),12,()=>{});
const x=(coreI+1)*840,y=streetTop(coreJ+1),lake=world.at(x+1,y+1);
assert.ok(lake.lake);
assert.deepEqual(lake.water,parkLakeSurface);
assert.deepEqual([463,460,425,398,343,230,222].map(v=>lakeFooting(lake,x+420,y+v)?.kind??null),
 [null,'shore','shore','deep','deep','shore',null]);
assert.equal(blocker('street',x+420,y+398,world,true),'water','normal routes and resume still avoid unsafe positions');
for(const v of [464,461,450,425,398,343,290,265,230,223])assert.equal(
 blocker('street',x+420,y+v,world,true,true),undefined,'manual traversable along southern and northern park approaches');
assert.equal(blocker('street',x+420,y+398,{...world,at:()=>({...lake,lake:false})},true,true),'water','no swimming in decorative or unknown water');
assert.equal(blocker('street',x+420,y+398,{...world,at:()=>({...lake,boxes:[[409,386,22,16]]})},true,true),'wood','manual entry does not bypass physical obstacles');
assert.equal(lakePace(null,false),1);
assert.equal(lakePace({kind:'shore'},false),.62);
assert.ok(lakePace({kind:'deep'},true)>lakePace({kind:'deep'},false));
console.log('World63 lake: rendered shoreline matches ground; manual can enter and exit; dry auto routes/resume, other ponds and obstacles unchanged.');
