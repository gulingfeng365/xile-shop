import test from 'node:test';
import assert from 'node:assert/strict';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {isolatedLocalClearance} from './world63-exclusive-latency-step.mjs';
const national=process.env.CITY_NATIONAL==='1';
test('actual isolated seq17 traffic conflict keeps the unique legal foot edge and requests wait; later real step is not an unsafe bypass',{skip:!national},()=>{
 const {world,table}=declaredIsolatedRoster({records:[]});
 // Exact actual isolated live sample at the declined eighteenth step.
 const actor={cid:'qa-isolated-cid-shark-pilot-20261225',generation:1,worldEpoch:'national-initial-world.formal.v1:1804470164668'};
 const topology='c03e3d74f82eb6aea7566ed79b1aea8d2b9a4fcdedf5dc4e169844333b839460';
 const accepted={source:'street-hop',cid:actor.cid,worldEpoch:actor.worldEpoch,generation:1,room:'street',topologyVersion:topology,sequence:17,x:7948384,y:8328836,worldMs:1804473503897,motionMs:36691339787,clockRevision:3};
 const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3,motionMs:36691341998,worldMs:1804473507214};
 const p=planWorld63StreetHop({actor,accepted,step:{direction:'east',sequence:18},world,topologyVersion:topology,clock});
 assert.ok(p,'the real foot edge is legal on the static map');
 assert.equal(isolatedLocalClearance(world,table,clock,p),'traffic','actual sampled nominal and corrected car cover the next edge');
 assert.equal(p.expected.x,7948384);assert.equal(p.next.x,7948396);
 // No position or receipt is written by this pure reproduction; no new fake
 // live sample is generated. The actual later HTTP step is in the issue log.
});
