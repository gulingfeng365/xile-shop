import test from 'node:test';
import assert from 'node:assert/strict';
import {metre as m} from '../../../site/city2d-grid.js';
import {galleryClear} from './rail-link-ground.mjs';

const a=[0,0],b=[100*m,0];
function site(levels,offset=0){
  const lot={spec:{levels},rect:[40*m,offset*m,20*m,20*m]};
  return {around:()=>[{lots:[lot]}]};
}

test('the roof and protective soil both clear the building base, including the gallery shoulders',()=>{
  assert.ok(galleryClear(site(6),a,b));
  assert.ok(!galleryClear(site(7),a,b));
  assert.ok(!galleryClear(site(18,2.5),a,b));
  assert.ok(galleryClear(site(18,2.6),a,b));
  assert.ok(!galleryClear(site(undefined),a,b));
});

test('street passage shafts need independent protection even where tunnels run at different heights',()=>{
  const q=site(1),p=[40*m,7*m],t=[40*m,-16*m];
  q.passages=[{depthM:6,ends:[{shaft:p},{shaft:t}],path:[p,p,t,t]}];
  assert.ok(!galleryClear(q,a,b));
  p[1]+=m;
  assert.ok(galleryClear(q,a,b));
  q.passages[0].depthM=12;
  assert.ok(!galleryClear(q,a,b));
});
