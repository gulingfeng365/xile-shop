import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {apartment} from '../site/city2d-atlas.js';
import {generate} from '../site/city2d-build-model.js';
import {homeInterior,freeHomeChange} from '../site/city2d-home-interior.js';
import {findFootPath} from '../site/city2d-journey-guide.js';

test('a moved original chair near the desk remains independently reachable and actionable',()=>{
 const unit=apartment(0).id+':1',plan=generate(unit),moved=structuredClone(plan);
 Object.assign(moved.items.find(i=>i.id==='chair'),{x:390,y:225,r:1});
 const ordinary={exit:[420,490],stairs:[630,450],service:[420,250]};
 assert.equal(freeHomeChange(plan,moved,ordinary),'');
 const art=new Proxy({}, {get:(obj,k)=>obj[k]??(()=>({addColorStop(){}}))});
 globalThis.document={createElement:()=>({getContext:()=>art})};
 const view=homeInterior({unit,revision:1,plan:moved},ordinary);
 const position=view.stops['home-furn-chair'].slice(0,2);
 assert.deepEqual(position,[400,260]);
 const path=findFootPath(ordinary.exit,position,{width:840,maxNodes:8000,passable:view.canWalk});
 assert.deepEqual(path.at(-1),position);
 for(const step of path)assert.ok(view.canWalk(...step));
 assert.equal(view.canWalk(400,235),false,'new chair footprint still has collision');
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=src.indexOf('const near=()=>');
 const code=src.slice(start,src.indexOf('function target(){',start));
 const frame=createContext({world63OwnerPlay:false,officialHomeBuild:{room:view.stops,view},room:view.stops,indoor:()=>true,
  local:()=>view.stops,pois:()=>view.stops,x:position[0],y:position[1]});
 const run=s=>runInContext(s,frame);
 run(code);
 assert.equal(run('near()'),'home-furn-chair');
 assert.equal(view.use(run('near()'),...position),'坐下 · 移动可结束');
 [frame.x,frame.y]=ordinary.service;
 assert.equal(run('near()'),'service','the exact desk point still opens the desk');
 [frame.x,frame.y]=position;frame.room={};
 assert.equal(run('near()'),'service','a different room keeps the old switch and interaction order');
 frame.room=view.stops;frame.indoor=()=>false;
 assert.equal(run('near()'),'service','outdoors keeps the old switch and interaction order');
});
