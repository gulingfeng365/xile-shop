import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Region} from './region.mjs';
import {bounds} from './world63.mjs';
import {regionKey} from './access.mjs';
import {createNeighborPositiveSource,createNeighborPositiveMirror} from './private-neighbor-positive.mjs';
const epoch='a'.repeat(64),world='world63';let now=1000,id=0;
const grant=(alias,x,y,owner=1,version=1)=>({alias,world,epoch,owner,version,life:1,handle:alias+'-'+owner,room:'street',x,y,expires:now+1500,active:true,allowed:true,vehicle:false,canRide:false});
const make=p=>{let map=new Map([p]);const r=new Region({key:regionKey(p,bounds),bounds,current:g=>map.get(g.alias)?.handle===g.handle&&map.get(g.alias)?.version===g.version,now:()=>now,wall:()=>now,id:()=>String(++id)});function add(g){map.set(g.alias,g);const c=r.connect(g,{bufferedAmount:0,send:()=>{},close:()=>{}});r.receive(c,JSON.stringify({type:'hello',version:1,last:0}));return c}return {r,map,c:add(p),add}}
test('strict original current grants, neighbor epoch and expiry; old replay never restores removed actor',()=>{
 now=1000;const a=grant('a',7899648,8331240),b=grant('b',7899648,8331266),left=make(a),right=make(b),source=createNeighborPositiveSource(right.r,{wall:()=>now,id:()=>String(++id)}),mirror=createNeighborPositiveMirror(left.r,{wall:()=>now});
 const f=source.read();assert.ok(f);assert.equal(f.peers.length,1);assert.equal(Object.hasOwn(f.peers[0],'handle'),false);assert.equal(mirror.apply(right.r.key,f),true);assert.equal(mirror.project(left.c,new Map()).get('b').y,b.y);
 assert.equal(mirror.apply(right.r.key,f),false,'identical replay denied');assert.equal(mirror.apply(right.r.key,{...f,number:2,complete:true}),false);assert.equal(mirror.apply(right.r.key,{...f,number:2,peers:[{...f.peers[0],epoch:'b'.repeat(64)}]}),false);
 assert.equal(mirror.apply(right.r.key,{...f,number:2,until:now+251}),false,'longer cache denied');
 now+=251;assert.equal(mirror.project(left.c,new Map()).size,0);assert.equal(mirror.apply(right.r.key,f),false,'expired cannot resurrect');
 const next=source.read();assert.ok(next);assert.equal(mirror.apply(right.r.key,next),true);right.map.delete('b');right.r.close(right.c,'access');const off=source.read();assert.equal(off.peers.length,0);assert.equal(mirror.apply(right.r.key,off),true);assert.equal(mirror.project(left.c,new Map()).size,0);assert.equal(mirror.apply(right.r.key,next),false,'older positive after empty denied');
});
