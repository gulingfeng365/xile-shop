import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {createRebuildWorld} from '../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';
import {npcSceneSample} from '../../site/city2d-routine.js';
import {blocker} from '../../site/city2d-geometry.js';
import {perspectiveView} from '../../site/city2d-perspective.js';
import {figure} from '../../site/city2d-art.js';

const dist='YD-XL-XLC-YX';
const pinFile=process.env.REBUILD_PIN||new URL('../map-versioning/rebuild/rail-map/pin.json',import.meta.url);
const districtFile=process.env.REBUILD_DISTRICT||new URL('../map-versioning/rebuild/rail-map/districts/'+dist+'.json',import.meta.url);
async function realWalk(){
 const pin=JSON.parse(readFileSync(pinFile)),bytes=readFileSync(districtFile);
 const permitted=new Map([
  ['306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'],
  ['83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee','8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4'],
 ]);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),permitted.get(pin.manifestDigest));
 const raw=JSON.parse(bytes),dm=openDistrict(raw),legacy=new Set(raw.legacy.map(row=>row[0]));
 const map={pin:()=>pin,view:()=>({manifest:{directory:{digest:pin.manifestDigest}},isLegacy:id=>legacy.has(id)}),district:async id=>{assert.equal(id,dist);return dm},subscribe(){}};
 const rebuild=createRebuildWorld(map),world=rebuild.install(expand(region(simulate(0)),0,()=>{}),()=>{});
 const centre=[7889016,8451248];await rebuild.ensure(...centre);const ground=rebuild.ground();
 const sampler=createRebuildWalkers({ground,pin}),tiles=new Map();
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  const tile=world.at(centre[0]+840*i,centre[1]+720*j);
  if(tile?.rebuild)tiles.set(tile.key,tile);
 }
 const start=npcSceneSample(1805046630409).artMs,hour=ms=>Math.floor(((ms+576000)%1728000+1728000)%1728000/72000);
 const sight=(a,p)=>{const n=Math.ceil(Math.hypot(p.x-a[0],p.y-a[1])/9);for(let i=1;i<n;i++)if(blocker('street',a[0]+(p.x-a[0])*i/n,a[1]+(p.y-a[1])*i/n,world))return false;return true};
 for(let k=0;k<100;k++)for(const tile of tiles.values())for(const p of sampler.sample(tile,start+k*200,hour(start+k*200),1)){
  const viewer=[[p.x,p.y+144],[p.x,p.y-144],[p.x+144,p.y],[p.x-144,p.y]].find(q=>world.at(...q)?.rebuild?.onFootway(...q)&&ground.clear(q,q)&&sight(q,p));
  if(viewer&&p.originDoor!==p.destinationDoor&&dm.locate(p.originDoor)&&dm.locate(p.destinationDoor)){
   assert.equal(p.formalPresence,false);return {world,p,viewer,sight,dist,pin};
  }
 }
 assert.fail('No measured, clear, original door-to-door walker');
}
function draw(f,w,h,side,offset,p,occluded=false){
 const ctx=new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),measureText:()=>({width:50})},{get(o,k){return k in o?o[k]:()=>{}},set(o,k,v){o[k]=v;return true}});
 const canvas={dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:w,height:h})};globalThis.devicePixelRatio=1;
 const heading=Math.atan2(f.p.y-f.viewer[1],f.p.x-f.viewer[0])-side*offset;
 const calls=[],view=perspectiveView(canvas,{initial:heading,figure(...args){calls.push(args[7]);figure(...args)},canSee:()=>!occluded&&f.sight(f.viewer,p)});
 const frame=view.frame({x:f.viewer[0],y:f.viewer[1],room:'street',world:f.world,people:[p],props:[],night:false,t:100});
 return {local:frame.streetArtworkModelCount,sealed:frame.sealedStreetCount,id:calls.find(q=>q?.id===p.id)?.id};
}
test('ordinary measured door-to-door walker only occupies the true wide first-person frame, not the formal presence layer',{skip:process.env.CITY_NATIONAL!=='1'&&'requires the national map (CITY_NATIONAL=1)',timeout:60000},async()=>{
 const f=await realWalk(),p=f.p,yaw=Math.atan(1.035),foreign={...p,modelOnly:false,activitySource:'other',id:'isolated-control'};
 for(const [w,h] of [[896,320],[1920,640]])for(const side of [-1,1]){
  const visible=draw(f,w,h,side,yaw,p);assert.deepEqual(visible,{local:1,sealed:0,id:p.id});
  for(const hidden of [draw(f,w,h,side,yaw+.35,p),draw(f,w,h,side,yaw,p,true),draw(f,390,844,side,yaw,p)])
   assert.deepEqual(hidden,{local:0,sealed:0,id:undefined});
  assert.deepEqual(draw(f,w,h,side,yaw,foreign),{local:0,sealed:0,id:undefined},'keep original out-of-cone handling of other actors');
  assert.equal(draw(f,w,h,side,0,foreign).id,foreign.id,'ordinary actor directly ahead is unchanged');
 }
});
