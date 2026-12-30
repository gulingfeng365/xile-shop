import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,junctionTraffic,ordinaryApproachGuard,createRoadClearance,
 stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {instruction,crossing} from '../site/city2d-junction.js';
import {sweptDriveGround,clearDriveHull} from '../site/city2d-drive-ground.js';

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9468-native-avenue-lane-seams.json',import.meta.url)));
const signedFootways=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
assert.equal(signedFootways.sourceDigest,fixture.sourceDigest);
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,signedFootways.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links??[],gates:new Map()},footways:signedFootways.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=world.at(x,y);return tile&&!tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});



import {groundPitch} from '../site/city2d-projection.js';
import {skylineReach} from '../site/city2d-towers.js';
const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8'),orbit=await readFile(new URL('../site/city2d-orbit.js',import.meta.url),'utf8');
const begin=host.indexOf('    const dx=v.x-x,dy=v.y-y,r=v.bus?155:106;'),end=host.indexOf('    if(!visualOnly){',begin);
assert.ok(begin>0&&end>begin&&host.indexOf('addRoadBody(v,true);',end)>end);
const snippet=host.slice(begin,end);
const makeCull=Function('vehicle','x','y','cam','scale','w','h','roadVehicleFootprint',`const cos=Math.cos(cam.a),sin=Math.sin(cam.a);for(const v of [vehicle]){${snippet} return true}return false`);
function extract(name){const start=orbit.indexOf('export function '+name+'('),end=orbit.indexOf('\n}',start)+2;return orbit.slice(start,end).replace('export ','')}
const camera=Function('groundPitch','skylineReach',extract('rotate')+'\n'+extract('camera')+'\nreturn camera')(groundPitch,skylineReach);
const w=412,h=732,scale=.75;
function view(v,a,sx,sy){
 const pitch=a?groundPitch:1,P=(sx-w/2)/scale,Q=(sy-h/2)/scale/pitch,c=Math.cos(a),s=Math.sin(a);
 const x=v.x-(P*c+Q*s),y=v.y-(-P*s+Q*c);
 return {x,y,cam:camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale)};
}
function cornerPixels(v,p){const b=fp(v),cos=Math.cos(p.cam.a),sin=Math.sin(p.cam.a),coords=[];
 for(const u of [-b.halfLength,b.halfLength])for(const t of [-b.halfWidth,b.halfWidth]){
  const dx=v.x+u*b.c-t*b.s-p.x,dy=v.y+u*b.s+t*b.c-p.y;
  coords.push([p.cam.sx+(dx*cos-dy*sin)*scale,p.cam.sy+(dx*sin+dy*cos)*p.cam.pitch*scale]);
 }return coords}
const visibleCorners=(v,p)=>cornerPixels(v,p).some(([x,y])=>x>=0&&x<=w&&y>=0&&y<=h);
function exactVehicle(id,shape){const t=world.at(streetX(9397),streetY(11583));assert.ok(t.avenue&&!t.avenue.tram);
 for(let phase=0;phase<=60000;phase+=50){const v=flows(t,phase,undefined,null,world).find(q=>q.route===id&&q.shape===shape&&Math.abs(Math.sin(q.angle))<.01);if(v)return v}
 assert.fail('existing signed native route '+id+' not available');
}
for(const [id,shape,edge] of [['a11583/2/1/-1','v-coach',118],['a11583/1/2/-1','v-moon',110]])test(`actual ${shape} ground end stays visible at exact existing screen cull`,()=>{
 const v=exactVehicle(id,shape),a=0,p=view(v,a,-edge*scale,h/2);assert.ok(fp(v).halfLength>106);
 assert.ok(visibleCorners(v,p),'actual vehicle body corner is visibly inside phone frame');
 assert.ok(makeCull(v,p.x,p.y,p.cam,scale,w,h,roadVehicleFootprint),'host retains visible physical body and same draw/road-body block');
 // The same body leaves the edge continuously; no visual disappearance
 // on any camera position still containing its real body pixel.
 for(let u=95;u<=155;u+=.5){const p=view(v,a,-u*scale,h/2);if(visibleCorners(v,p))assert.ok(makeCull(v,p.x,p.y,p.cam,scale,w,h,roadVehicleFootprint),`${id} visible at ${u}`)}
 const far=view(v,a,-200*scale,h/2);assert.equal(visibleCorners(v,far),false);assert.equal(makeCull(v,far.x,far.y,far.cam,scale,w,h,roadVehicleFootprint),false);
});
test('actual yawed camera honors projected full coach and interior path still does no extra body work',()=>{
 const v=exactVehicle('a11583/2/1/-1','v-coach'),a=Math.PI/6,edge=115,p=view(v,a,-edge*scale,h/2);
 assert.ok(visibleCorners(v,p));assert.ok(makeCull(v,p.x,p.y,p.cam,scale,w,h,roadVehicleFootprint));
 let calls=0;const centre=view(v,a,w/2,h/2),counted=r=>{calls++;return roadVehicleFootprint(r)};
 for(let n=0;n<500;n++)assert.ok(makeCull(v,centre.x,centre.y,centre.cam,scale,w,h,counted));
 assert.equal(calls,0,'existing fully in-view fast path retained; only old edge rejects compute projected box');
});
