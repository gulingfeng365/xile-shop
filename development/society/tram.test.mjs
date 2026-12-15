import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,advance} from './model.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
test('A return tram shift moves fares once, stimulates local trade and pays from reserved funds',()=>{
 for(let city=0;city<3;city++){
  const s=create(0),treasury=s.treasury;
  const action=(type,leg)=>act(s,'driver',{type,city,leg,number:1});
  action('takeLine');
  const q=s.people.driver.tram;
  assert.equal(s.treasury,treasury-14);
  for(const type of ['start','reportIn','takeLine','linePay'])assert.throws(()=>action(type));
  let fare=0;
  for(let leg=1;leg<=14;leg++){
   assert.throws(()=>action('openDoors',leg));
   for(let i=0;i<4;i++){
    advance(s,s.now+250000);action('pulse')
   }
   assert.throws(()=>action('openDoors',leg+1));
   const before=s.firms[city*12+8].cash;
   const money=()=>s.npcs.reduce((v,n)=>v+n.funds,0);
   const total=money();action('openDoors',leg);
   assert.equal(total-money(),q.boarded);
   assert.equal(s.firms[city*12+8].cash-before,q.boarded);
   fare+=q.boarded;
   assert.throws(()=>action('openDoors',leg))
  }
  assert.equal(q.riders,fare);assert.equal(fare,56);
  assert.ok(s.districts[city].fairUntil>s.tick);
  assert.throws(()=>action('linePay'));
  advance(s,shiftMs);action('pulse');
  assert.equal(action('linePay'),14);
  assert.throws(()=>action('linePay'))
 }
});
test('Long absence earns no tram time, stale doors and stale releases cannot affect another shift',()=>{
 const s=create(0),a=(type,number=1)=>act(s,'player',{type,city:1,number,leg:1});
 a('takeLine');
 advance(s,shiftMs);
 assert.throws(()=>a('openDoors'));
 a('pulse');assert.equal(s.people.player.tram.elapsed,0);
 const balance=s.treasury;
 a('releaseLine');assert.equal(s.treasury,balance+14);
 a('takeLine');
 assert.throws(()=>a('releaseLine'));
 a('releaseLine',2)
});
