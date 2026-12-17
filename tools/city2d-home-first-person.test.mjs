import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {apartment}=await import('../site/city2d-atlas.js');
const {generate,rect,wallRects,walk}=await import('../site/city2d-build-model.js');
const {homeInterior,freeHomeChange}=await import('../site/city2d-home-interior.js');
const {drawHomeEyeLayout,homeEyeLineVisible,perspectiveView}=await import('../site/city2d-perspective.js');
const unit=apartment(0).id+':1',base=generate(unit);
const ordinary={exit:[420,490],stairs:[630,450],service:[420,250]};
const art=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
 {get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>art})};
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function preview(plan=base){return homeInterior({unit,revision:1,plan},ordinary)}
function batch(view){
 const ground=[],solids=[];
 drawHomeEyeLayout(view.eyeLayout,view.lightsOut,(...args)=>ground.push(args),(...args)=>solids.push(args));
 return {ground,solids}
}
test('authentic unit0 walls share footprints with collision, leaving the two physical door openings unpainted',()=>{
 const view=preview();
 assert.deepEqual(view.eyeLayout.walls,base.walls.flatMap(wallRects));
 assert.equal(view.eyeLayout.objects.length,7);
 const {solids}=batch(view);
 assert.deepEqual(solids.slice(0,4).map(args=>args[0]),base.walls.flatMap(wallRects));
 assert.equal(homeEyeLineVisible(view.canWalk,260,375,310,375),true,'through the actual main partition door');
 assert.equal(homeEyeLineVisible(view.canWalk,260,340,310,340),false,'solid partition occludes');
 assert.equal(homeEyeLineVisible(view.canWalk,170,275,170,335),true,'through the smaller partition door');
 assert.equal(homeEyeLineVisible(view.canWalk,230,275,230,335),false);
});
test('a rotated sofa, a stored lamp and chosen finishes have matching eye scene and game walkability',()=>{
 const changed=structuredClone(base),sofa=changed.items.find(i=>i.id==='sofa');
 Object.assign(sofa,{x:450,y:300,r:1});changed.items.find(i=>i.id==='lamp').stored=true;
 Object.assign(changed,{floor:3,paper:2,ceiling:1});
 assert.equal(freeHomeChange(base,changed,ordinary),'');
 const before=preview(),after=preview(changed);
 const eye=after.eyeLayout.objects.find(i=>i.id==='sofa'),[x,y,w,h]=rect(sofa);
 assert.deepEqual(eye.box,[x,y,w,h]);assert.deepEqual(eye.parts[0].box,[x,y,w,h]);
 assert.ok(eye.parts[1].box[2]<eye.parts[1].box[3],'backrest rotates with the actual sofa');
 assert.equal(after.canWalk(x+3,y+3),walk(changed,x+3,y+3));assert.equal(after.canWalk(x+3,y+3),false);
 assert.equal(before.canWalk(x+3,y+3),true);
 assert.equal(after.eyeLayout.objects.find(i=>i.id==='lamp'),undefined);
 assert.notDeepEqual(batch(before).ground,batch(after).ground);
 assert.equal(after.eyeLayout.floor,'#add3bc');assert.equal(after.eyeLayout.paper,'#ffc2ac');assert.equal(after.eyeLayout.trim,'#f8e7bf');
 const lamp=before.stops['home-furn-lamp'];assert.ok(batch(before).solids.some(s=>s[2]==='#ffdb66'));
 assert.equal(before.use('home-furn-lamp',...lamp.slice(0,2)),'关灯了');
 assert.ok(!batch(before).solids.some(s=>s[2]==='#ffdb66'));
 assert.ok(batch(before).solids.some(s=>s[2]==='#b8894c'));
});
test('render branch accepts only active one-floor official layout and otherwise keeps ordinary rendering',()=>{
 const code=app.slice(app.indexOf('const home=world63OwnerPlay&&indoor()&&floor===1&&officialHomeBuild&&'),
  app.indexOf('perspective.frame({x,y,room:place,world,people,props,homeEye,'));
 assert.ok(code);
 const view=preview(),room={},officialHomeBuild={room,view,binding:{}};
 const select=extra=>runInNewContext(code+'\nhomeEye',{world63OwnerPlay:true,indoor:()=>true,floor:1,officialHomeBuild,
  room,sameOfficialHome:()=>true,...extra});
 assert.equal(select({}).layout,view.eyeLayout);
 for(const overrides of [{indoor:()=>false,officialHomeBuild:undefined,room:undefined},{floor:2},{sameOfficialHome:()=>false},{world63OwnerPlay:false},{room:{}}])
  assert.equal(select(overrides),null);
 // Run the real perspective raster path using a synthetic drawing context:
 // confirm the normal room's old furniture tint does not show underneath
 // the official partition/object primitives.
 globalThis.devicePixelRatio=1;
 const seen=[];
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
  get:(o,k)=>o[k]??(()=>{}),set(o,k,v){if(k==='fillStyle')seen.push(v);o[k]=v;return true}
 });
 const canvas={dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:840,height:560})};
 const perspective=perspectiveView(canvas,{initial:-Math.PI/2,figure(){},canSee:()=>true});
 const frame={x:420,y:490,room:unit,world:null,people:[],props:[],night:false,t:50};
 perspective.frame({...frame,homeEye:select({})});
 assert.ok(seen.includes(view.eyeLayout.paper));
 assert.ok(!seen.includes('#ab7e54'));
 seen.length=0;
 perspective.frame({...frame,t:100});
 assert.ok(seen.includes('#ab7e54'));
});
