import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{lakeFooting,blocker,lakePace,lakeReturnPoint,parkLakeSurface},{simulate,region},{expand},{coreI,coreJ,streetTop}]=await Promise.all([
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

// Official lake geometry: same-tile, physically traceable route, no teleport.
const from={x:x+420,y:y+343};
const clear=(u,v,final)=>world.at(u,v)?.key===lake.key&&
 !blocker('street',u,v,world,true,!final);
const bank=lakeReturnPoint(lake,from.x,from.y,clear);
assert.ok(bank);
assert.equal(lakeFooting(lake,bank.x,bank.y),null);
assert.ok(Math.hypot(bank.x-from.x,bank.y-from.y)<135);
assert.equal(lakeReturnPoint(lake,from.x,from.y,()=>false),null);
assert.equal(lakeReturnPoint({...lake,lake:false},from.x,from.y,clear),null);
assert.equal(lakeReturnPoint(lake,bank.x,bank.y,clear),null);
const onlySouth=(u,v,final)=>v>=from.y&&clear(u,v,final);
const south=lakeReturnPoint(lake,from.x,from.y,onlySouth);
assert.ok(south?.y>from.y,'find another bank when approaching dry land to the north is blocked');
const avoidBank=(u,v,final)=>clear(u,v,final)&&Math.hypot(u-bank.x,v-bank.y)>20;
assert.notDeepEqual(lakeReturnPoint(lake,from.x,from.y,avoidBank),bank);
console.log('World63 shore assist: actual exit is dry and reachable, respects obstacles, finds another bank or fails closed.');
