// R136 audit: CITY_NATIONAL=1 node --test development/society/world63-courier-visible-retirement-audit.mjs
// Requires @napi-rs/canvas for pixel proof. No account, production read/write, or runtime change.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {drawTraffic,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {sendDriver} from './traffic.mjs';
import {departure,vanPosition} from '../../site/city2d-junction.js';
import {camera} from '../../site/city2d-orbit.js';
import {driveSurface} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {shiftMs} from '../../site/city2d-jobs.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j);};
const getVans=new Function('society','streetTime','departure','vanPosition',`
 const dutyOrders=[]; `+part('  const freightRuns=society?.tradeSnapshot()?.couriers','  canvas.dataset.railPhase=')+`
 return vans;
 `);
const getCulled=new Function('vans','cam',`
 let onScreenRuns=0;const traffic=[],colors=['#8a3c4c','#4c5574','#c79b5d','#496a50','#b8ae88','#b76d63'];
 `+part('   for(const v of vans){\n    if(v.x<cam.left-180','   if(vans.length)crowd=')+`
 return traffic;
 `);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const entered=()=>{
 // Same dispatch producer as the official economy, with disposable drivers
 // and no orders, account, wallet, vehicle title or live timetable reads.
 for(let city=0;city<12;city++){
  const firm={city,sector:8},role=2,idx=city*60+40+role;
  const state={tick:1,firms:[],npcs:[]};
  state.npcs[idx]={};state.firms[city*12+8]=firm;
  sendDriver(state,firm,role);
  for(const run of state.couriers??[]){
   const go=departure(run,run.arrive+1250000,[],[]);
   const limit=go+(420+run.node.bars[0]+96)/80*50000;
   if(go&&limit+1250<run.arrive+1800000)return {...run,go,limit};
  }
 }
};
const run=entered();assert.ok(run);
const tradeSnapshot=()=>({me:{},couriers:[run]});
const select=(at,cam)=>getCulled(getVans({tradeSnapshot},at/50,departure,vanPosition),cam);
const w=412,h=915,scale=915/560;
const camFor=(x,y)=>camera(2*Math.PI,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true);
const inside=(v,c)=>c.left<v.x&&v.x<c.right&&c.top<v.y&&v.y<c.bottom;
const checkpoint=[run.limit-2500,run.limit-1250,run.limit,run.limit+1250,run.limit+2500];
const lens=camFor(run.node.x+420,run.node.y+76);
const require=createRequire(import.meta.url);
const {createCanvas}=require('@napi-rs/canvas');
function painted(vans,cam,x,y){
 const canvas=createCanvas(w,h),c=canvas.getContext('2d');
 c.setTransform(scale,0,0,scale*cam.pitch,w/2-x*scale,h/2-y*scale*cam.pitch);
 drawTraffic(c,vans,0);
 return c.getImageData(0,0,w,h).data.reduce((n,v,i)=>n+(i%4===3&&v>0),0)
}
test('same actual dispatch disappears in the center while the same source manifest and viewport remain',()=>{
 const [a,b,c,d,e]=checkpoint.map(at=>select(at,lens));
 assert.deepEqual([a.length,b.length,c.length,d.length,e.length],[1,1,1,0,0]);
 assert.ok([a,b,c].every(([v])=>v.driver==='civic-'+run.index&&v.style==='van'&&inside(v,lens)));
 assert.equal(c[0].x,run.node.x+420);
 assert.ok(Math.abs(c[0].x-b[0].x-2)<.001);
 assert.ok(Math.abs(b[0].x-a[0].x-2)<.001);
 assert.equal(tradeSnapshot().couriers[0],run);
 assert.ok(checkpoint.at(-1)<run.arrive+1800000);
 assert.ok(getVans({tradeSnapshot},checkpoint[3]/50,departure,vanPosition).length===0,'upstream trajectory ends before drawing cull');
 const x=run.node.x+420,y=run.node.y+76;
 const ink=painted(c,lens,x,y);
 assert.ok(ink>100);assert.equal(painted(d,lens,x,y),0);
 const p=roadVehicleFootprint(c[0]);
 assert.equal(p.halfLength,models.van[0]);
 assert.equal(driveSurface(world.at(c[0].x,c[0].y),c[0].x,c[0].y),'paved');
 console.log(JSON.stringify({identity:[c[0].driver,run.arrive],node:[run.node.x,run.node.y],tile:world.at(c[0].x,c[0].y).key,
  last:[c[0].x,c[0].y],frames:[a[0].x,b[0].x,c[0].x,null,null],ink,expiryLead:run.arrive+1800000-checkpoint[3]}))
});
test('actual offscreen crop does not retire or recreate the same scheduled actor',()=>{
 const at=checkpoint[1],x=run.node.x+420,y=run.node.y+76;
 const near=select(at,lens);
 assert.deepEqual(select(at,camFor(x+1400,y)),[]);
 const returned=select(at,lens);
 assert.equal(getVans({tradeSnapshot},at/50,departure,vanPosition).length,1);
 assert.deepEqual(returned,near);
 assert.equal(returned[0].driver,'civic-'+run.index);
});