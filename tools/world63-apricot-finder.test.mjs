import assert from 'node:assert/strict';
import {test} from 'node:test';
import {apricotShortBus} from '../site/city2d-apricot-short-bus.js';
import {landmarks} from '../site/city2d-institutions.js';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';

test('remote exact Finder query validates the existing Apricot routes, not nearby or planning placeholders',()=>{
 const raw=expand(region(simulate(0)),0,()=>{});
 const world=raw, registry=apricotShortBus({timer:()=>0});
 const office=landmarks.find(q=>q.code==='president');
 const pos={x:office.i*width+420,y:originY(office.j)+360};
 const west='杏花北苑西站',east='杏花北苑东站';
 assert.equal(registry.state(world,pos.x,pos.y),'out-of-area');
 assert.equal(registry.requestFinderStop(world,'没有的规划站'),null);
 assert.equal(registry.pump(world,{...pos,finder:true}),false);
 assert.equal(registry.requestFinderStop(world,west),'validating');
 assert.equal(registry.finderPlatform(world,west),null);
 assert.equal(registry.pump(world,{...pos,finder:false}),false);
 const verify=(name,label)=>{
  const count=()=>registry.services(world).filter(l=>l.line.name===label).length;
  for(let i=0;i<2000&&!count();i++)registry.pump(world,{...pos,finder:true,maxSteps:160});
  assert.equal(count(),2);
  assert.equal(registry.requestFinderStop(world,name),'ready');
  const p=registry.finderPlatform(world,name);
  assert.ok(p&&!blocker('street',p.x,p.y,world,true));
  return p
 };
 console.log(JSON.stringify({office:pos,west:verify(west,'杏花北苑 4 路'),
  east:(registry.requestFinderStop(world,east),verify(east,'杏花北苑 5 路'))}));
 assert.equal(registry.services(world).length,4,'only the two requested routes were compiled');
 const rejected=apricotShortBus({timer:()=>0,work:function*(){return null}});
 assert.equal(rejected.requestFinderStop(world,west),'validating');
 assert.equal(rejected.pump(world,{...pos,finder:true}),true,'refresh the result even if the route is rejected');
 assert.equal(rejected.requestFinderStop(world,west),'unavailable');
 assert.equal(rejected.finderPlatform(world,west),null);
 assert.equal(rejected.services(world).length,0);
});
