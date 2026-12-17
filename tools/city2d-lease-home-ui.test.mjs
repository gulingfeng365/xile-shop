import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {generate,rect}=await import('../site/city2d-build-model.js');
const {fetchHomeInterior,homeInterior,homeBuildEndpoint,localHomeLease,readHome,freeHomeChange,openHomeEditor}=await import('../site/city2d-home-interior.js');
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const noPaint=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
 get:(o,k)=>o[k]??(()=>{})
});
const {id:plot,city}=apartment(0);
const binding={scope:'a'.repeat(64),unit:plot+':1',city,until:99};
const ordinary={
 exit:[420,490,'出口','走出公寓',[341,495,158,60]],stairs:[630,450,'楼梯','上楼',[570,472,128,61]],service:[420,250,'值班台','查看',[325,164,190,60]]
};
const base=generate(binding.unit);
const snapshot={unit:binding.unit,city,revision:0,layoutScope:'b'.repeat(64),plan:base,canEdit:true};
const change=(fn,b=base)=>{const p=structuredClone(b);fn(p);return p};
const sofa=p=>p.items.find(q=>q.id==='sofa');
const rotated=change(p=>{Object.assign(sofa(p),{x:450,y:300,r:1});p.floor=1});
function view(snapshot){
 globalThis.document={createElement(){return {getContext:()=>noPaint}}};
 return homeInterior(snapshot,ordinary)
}
test('only the actual formal lease door and matching first-floor official reply may activate the UI',async()=>{
 const a=lease=>localHomeLease({scope:binding.scope,lease,tick:23,plotId:plot,room:binding.unit},apartment);
 const lease={unit:0,city,until:99};
 assert.deepEqual(a(lease),binding);
 assert.equal(a({...lease,until:23}),null);
 assert.equal(a({...lease,city:city+1}),null);
 assert.equal(localHomeLease({scope:binding.scope,lease,tick:23,plotId:plot,room:plot+':2'},apartment),null);
 assert.equal(readHome({...snapshot,unit:'home:1:101'},binding,ordinary),null);
 assert.equal(readHome({...snapshot,canEdit:false},binding,ordinary),null);
 let called=0;
 const reader=async(url,options)=>{
  called++;assert.equal(url,homeBuildEndpoint);assert.equal(options.credentials,'same-origin');assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');
  return new Response(JSON.stringify(snapshot),{headers:{'Content-Type':'application/json'}});
 };
 assert.deepEqual(await fetchHomeInterior(binding,ordinary,reader),snapshot);
 assert.equal(called,1);
 const source=app.slice(app.indexOf('function officialHomeBinding(){'),app.indexOf('function sameOfficialHome('));
 const env=vm.createContext({world63OwnerPlay:true,indoor:()=>true,floor:1,inStore:()=>false,inMetro:()=>false,
  inDetention:()=>false,society:{live:()=>true,sessionRejected:()=>false,
   tradeSnapshot:()=>({me:{lease},tick:23}),visualReturnScope:()=>binding.scope},
  apartment,wards,here:()=>plot,roomKey:()=>binding.unit});
 assert.equal(vm.runInContext(source+'\nofficialHomeBinding()?.unit',env),binding.unit);
 env.here=()=>apartment(1).id;
 assert.equal(vm.runInContext('officialHomeBinding()',env),null);
});
test('placed/rotated furniture, collision and reachable use reflect one confirmed plan',()=>{
 assert.equal(freeHomeChange(base,rotated,ordinary),'');
 const before=view(snapshot),after=view({...snapshot,revision:1,plan:rotated});
 assert.ok(before.canWalk(462,320));assert.equal(after.canWalk(462,320),false);
 assert.equal(after.canWalk(385,183),true);
 assert.deepEqual(after.stops['home-furn-sofa'][4],rect(sofa(rotated)));
 assert.equal(after.canWalk(...after.stops['home-furn-sofa'].slice(0,2)),true);
 assert.equal(after.use('home-furn-sofa',...after.stops['home-furn-sofa'].slice(0,2)),'坐下 · 移动可结束');
 assert.deepEqual(after.stops.exit,ordinary.exit);assert.deepEqual(after.stops.stairs,ordinary.stairs);
 const stored=change(p=>{sofa(p).stored=true},rotated);
 assert.equal(freeHomeChange(rotated,stored,ordinary),'');
 assert.equal(view({...snapshot,revision:2,plan:stored}).stops['home-furn-sofa'],undefined);
 const again=view({...snapshot,revision:1,plan:rotated});assert.deepEqual(again.stops,after.stops);
});
test('new assets, wall edits or blocked fixed portals cannot be submitted by the UI',()=>{
 assert.match(freeHomeChange(base,change(p=>p.items.push({id:'extra',kind:'lamp',x:650,y:400,r:0,stored:false})),ordinary),/只可/);
 assert.match(freeHomeChange(base,change(p=>{p.walls[0].door=300}),ordinary),/只可|通道/);
 const blocked=change(p=>{Object.assign(sofa(p),{x:610,y:431})});
 assert.match(freeHomeChange(base,blocked,ordinary),/通道/);
 assert.equal(openHomeEditor(snapshot,binding,ordinary,'公寓',()=>false,()=>assert.fail()),false);
 assert.doesNotMatch(readFileSync(new URL('../site/city2d-build-editor.js',import.meta.url),'utf8'),/trial_id|隔离账户|添置|出售|扣款|复制/);
 assert.doesNotMatch(readFileSync(new URL('../site/city2d-build-art.js',import.meta.url),'utf8'),/^import .*plot|paintSuite/m);
});
