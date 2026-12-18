import {readFileSync} from 'node:fs';
import {posix,resolve} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
// Run: node --experimental-vm-modules --test tools/city2d-finder-outdoor-field.test.mjs
process.env.CITY_NATIONAL='1';
const sourceRoot=resolve(process.env.CITY_SOURCE_ROOT??'site');
const sourceAt=name=>readFileSync(resolve(sourceRoot,name.slice(1)),'utf8');
const graph=new Map();
function mod(name){
 if(!graph.has(name)) {
   const source=sourceAt(name);
   if(!source)throw Error(name);
   graph.set(name,new vm.SourceTextModule(source,{identifier:name}));
 }
 return graph.get(name)
}
const head=new vm.SourceTextModule(`
import {region,simulate} from '/city2d-region.js';
import {expand} from '/city2d-roam.js';
import {streetStops,blocker} from '/city2d-geometry.js';
import {outdoorFarmTrial,inOutdoorFarmTrial} from '/city2d-farm-sites.js';
import {findFootPath} from '/city2d-journey-guide.js';
import {searchDestinations,destinationAccess} from '/city2d-destination-search.js';
export {outdoorFarmTrial,inOutdoorFarmTrial,searchDestinations,destinationAccess};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
export const pass=(x,y)=>!blocker('street',x,y,world,true);
const f=outdoorFarmTrial,at=world.at(f.x,f.y);
export const actual={tile:at.key,name:at.area,stops:Object.entries(at.stops).map(([id,p])=>[id,p[2],p[0],p[1]])};
const work=[];
for(const [dx,dy] of [[-600,0],[600,0],[0,-600],[0,600]]){
 const start=[f.x+dx,f.y+dy],path=pass(...start)?findFootPath(start,[f.x,f.y],{width:world.w,maxNodes:3800,passable:pass}):[];
 work.push({start,pass:pass(...start),hops:path.length,last:path.at(-1)});
}
export const candidates=work;
`,{identifier:'/fixture.mjs'});
await head.link((spec,ref)=>mod(posix.resolve(posix.dirname(ref.identifier),spec.split('?')[0])));
await head.evaluate();
const {pass,outdoorFarmTrial:f,searchDestinations:search,destinationAccess:access,actual,candidates,inOutdoorFarmTrial}=head.namespace;
assert.equal(pass(f.x,f.y),true,'verified farm ground');
assert.equal(inOutdoorFarmTrial({room:'street',x:f.x+15,y:f.y+1}),true,'arrival within the existing interaction polygon');
assert.ok(candidates.some(c=>c.hops>0&&!inOutdoorFarmTrial({room:'street',x:c.start[0],y:c.start[1]})),'a verified route reaches the real plot from outside it');
const variant=sourceAt('/city2d.js');
const beforeAnchor=" door('shop','喜乐超市',street.shop,'喜乐城 · 银杏路',['超市']);";
const afterAnchor=" if(book.home)rows.push(";
const farmBlock=code=>{
 const start=code.indexOf(beforeAnchor)+beforeAnchor.length;
 const end=code.indexOf(afterAnchor,start);
 assert(start>beforeAnchor.length&&end>start);
 return code.slice(start,end);
};
const added=farmBlock(variant);
assert.match(added,/key:'field:'\+outdoorFarmTrial.id/);
const main=process.env.R134_CITY2D_BASE?readFileSync(process.env.R134_CITY2D_BASE,'utf8'):
 variant.replace(added,'\n');  // only remove this registration for the old catalogue control
const compile=src=>new Function('rows','national','society','walkable','outdoorFarmTrial',farmBlock(src));
const rows=(source,ctx)=>{
 const into=actual.stops.map(([id,name,x,y])=>({key:'door:'+id,name,near:[x,y],point:()=>[x,y]}));
 compile(source)(into,ctx.national??true,ctx.society??null,ctx.walkable??pass,f);
 return into;
}
let grant={status:'idle'},live=()=>grant;
const principal={officialFarm:live,tradeSnapshot:()=>({})};
const query=(source,ctx)=>search(rows(source,ctx),'室外小麦示范田',[f.x,f.y]);
assert.equal(query(main,{society:principal}).length,0,'old catalogue and real terrain stops omit the exact place');
const result=query(variant,{society:principal});
assert.deepEqual(result.map(q=>q.key),['field:'+f.id]);
assert.deepEqual(result[0].point(),[f.x,f.y]);
assert.equal(access(result[0].point(),pass,{approximate:true}).approximate,false);
assert.equal(query(variant,{}).length,0);
assert.equal(query(variant,{society:principal,walkable:()=>false}).length,0);
assert.equal(query(variant,{society:principal,national:false}).length,0);
grant=null;
assert.equal(result[0].point(),null);
assert.equal(access(result[0].point(),()=>true,{approximate:true}),null,'no synthetic point after visibility lost');
const from=variant.indexOf(' if(!data?.farmTrial){',variant.indexOf('async function outdoorFarmDialog()'));
const to=variant.indexOf(' const trial=data.farmTrial',from);
assert(from>=0&&to>from);
const officialOnly=variant.slice(from,to);
assert.match(officialOnly,/正式地图暂不开放播种或收获。/);
assert.doesNotMatch(officialOnly,/\b(?:submit|compete|harvest|sow)\s*\(/);
assert.doesNotMatch(added,/\b(?:submit|compete|harvest|sow)\s*\(/);
console.log(JSON.stringify({actual,candidates,verifiedExterior:[f.x,f.y],sourceReadOnlyOnly:true,assertions:'passed'}));
