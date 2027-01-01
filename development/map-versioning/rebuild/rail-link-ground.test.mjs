import test from 'node:test';
import assert from 'node:assert/strict';
import {metre as m} from '../../../site/city2d-grid.js';
import {galleryClear,routeGallery} from './rail-link-ground.mjs';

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

test('an indirect route skirts the whole closed foundation without exceeding the station limit',()=>{
  const view=site(12,-10);
  const route=limit=>routeGallery(view,a,b,[],'A','B',()=>true,limit);
  const path=route(300);
  assert.equal(path.length,4);
  assert.deepEqual(path,route(300));
  for(let i=1;i<path.length;i++)assert.ok(galleryClear(view,path[i-1],path[i]));
  assert.equal(route(101),null);
  assert.equal(routeGallery(view,a,b,[],'A','B',()=>false,300),null);
});

test('a third shallow track obstructs the route while the two served lines use their own surveyed shafts',()=>{
  const view=site(2),path=[[50*m,-400*m],[50*m,400*m]];
  const rail={id:'X',path,segments:[path]};
  assert.equal(routeGallery(view,a,b,[rail],'A','B',()=>true,300),null);
  assert.deepEqual(routeGallery(view,a,b,[rail],'X','B',()=>true,300),[a,b]);
});
