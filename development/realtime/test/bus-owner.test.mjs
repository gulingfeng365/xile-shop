import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {busPose} from '../src/transit.mjs';

// Retain every assertion and the complete paid owner fixture. Add two
// read-only observations in a temporary module, never in a shared file.
const source=new URL('../../society/world63-paid-owner-current-native.test.mjs',import.meta.url);
const call='assert.equal(ride.state,\'riding\');';
const leave='assert.equal(exit.state,\'walking\',JSON.stringify(exit));';
let sample=readFileSync(source,'utf8');
for(const key of [call,leave])assert.equal(sample.split(key).length,2);
sample=sample.replaceAll('import.meta.url',JSON.stringify(source.href))
 .replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,source).href+"'")
 .replace(call,call+' capture(ride,f.clock);')
 .replace(leave,leave+' capture(exit,f.clock);');
const observations=[];
const projected=await import('data:text/javascript;base64,'+Buffer.from('export let capture;export function watch(f){capture=f}\n'+sample).toString('base64'));
projected.watch((view,clock)=>{
 const p=busPose(view,{world:'world63',epoch:'trial',life:1,permitted:true,version:1,
  motionMs:clock.motionMs,worldMs:clock.worldMs});
 observations.push({phase:view.state,pose:p});
});
test('paid bus owner after reconnection: project the same vehicle, release it on confirmed exit',t=>{
 assert.equal(observations.length,2);
 const [{phase,pose},last]=observations;
 assert.equal(phase,'riding');assert.ok(pose);
 assert.equal(pose.mode,'bus');assert.equal(pose.phase,'riding');
 assert.doesNotMatch(JSON.stringify(pose),/leaseId|session|offer|uid|holder/);
 assert.equal(last.phase,'walking');assert.equal(last.pose,null);
 t.diagnostic(JSON.stringify({service:pose.service,cycle:pose.cycle,route:pose.route,from:pose.from,to:pose.to,exit:last.phase}));
});
