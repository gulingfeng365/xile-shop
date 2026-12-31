// CITY_NATIONAL=1 node --test development/map-versioning/rebuild/official/surveyed-walk-prefix.test.mjs
// Real sealed geometry; synthetic scope, clock and ephemeral in-process owner only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {blocker} from '../../../../site/city2d-geometry.js';
import {createPoseHost} from '../pose-host.mjs';

test('surveyed Xile curb: commit only prior legal feet, preserve speed, blockage and one sequence',async()=>{
 const read=p=>readFile(new URL('../rail-map/'+p,import.meta.url)),pin=JSON.parse(await read('pin.json'));
 const view=await openMapSnapshot({pin,read,acceptCandidate:true}),native=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
 const d=await view.district('YD-XL-XLC-YX'),initial=d.blocks().next().value.lots[0];
 const clock={motionMs:1000,worldMs:50000,rate:50,paused:false,revision:1},scope='a'.repeat(64);
 const host=createPoseHost({pin,view,original:native,initial,clock:()=>clock});
 const start=[8105810,8508371],curb=[8105810,8508375],road=[8105810,8508379];
 assert.equal(view.districtAt(...curb),d.district);
 assert.equal(blocker('street',...road,native,true,true),undefined);
 host.read(scope);const landing=await host.handoff(scope,0,start);assert.equal(landing.ok,true);
 const move=q=>host.move(scope,{pin,action:'move',seq:landing.pose.seq,points:[curb,road],...q});
 let q=await move({acceptPrefix:true});
 assert.equal(q.reason,'too-fast');assert.deepEqual(q.pose.point,start);
 clock.motionMs+=1000;
 q=await move({});assert.equal(q.reason,'blocked-street');assert.deepEqual(q.pose.point,start);
 q=await move({acceptPrefix:true,points:[road]});assert.equal(q.reason,'blocked-street');assert.deepEqual(q.pose.point,start);
 q=await move({acceptPrefix:true,action:'enter',door:initial.id});assert.equal(q.reason,'invalid-request');assert.deepEqual(q.pose.point,start);
 q=await move({acceptPrefix:true});assert.equal(q.ok,true);assert.equal(q.acceptedPoints,1);assert.deepEqual(q.pose.point,curb);
 assert.equal(q.pose.seq,landing.pose.seq+1);
 assert.equal((await move({acceptPrefix:true})).reason,'stale-pose');assert.deepEqual(host.read(scope).point,curb);
 clock.motionMs+=500;
 const next=[curb[0]+4,curb[1]-2];q=await move({seq:q.pose.seq,acceptPrefix:true,points:[next]});
 assert.equal(q.ok,true);assert.equal(q.acceptedPoints,undefined);assert.deepEqual(q.pose.point,next);
});
