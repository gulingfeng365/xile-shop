import test from 'node:test';
import assert from 'node:assert/strict';
import {visualReturnMemory,preferLocalPose,originPose} from '../site/city2d-visual-return.js';

const scope='a'.repeat(64);
const store=()=>{
 const m=new Map();
 return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),map:m};
};

test('page refresh restores walking, auto-nav, driving, and indoor poses',()=>{
 const storage=store();
 const walkable=(x,y)=>x>=0&&y>=0;
 const boot=()=>visualReturnMemory({storage:()=>storage,walkable,now:()=>1});
 let mem=boot();
 assert.equal(mem.observe(scope),null);
 assert.equal(mem.rememberPose({scene:'street',x:420,y:880},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:420,y:880});
 assert.equal(mem.pose().scene,'street');

 mem=boot();mem.observe(scope);
 assert.equal(mem.rememberPose({scene:'auto',x:910,y:1204},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:910,y:1204});
 assert.equal(mem.pose().scene,'auto');

 mem=boot();mem.observe(scope);
 assert.equal(mem.rememberPose({scene:'drive',x:1500,y:1660,heading:1.2},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:1500,y:1660});
 assert.equal(mem.pose().scene,'drive');
 assert.equal(mem.pose().heading,1.2);

 mem=boot();mem.observe(scope);
 assert.equal(mem.rememberPose({scene:'indoor',x:420,y:490,locationId:'shop',floor:1,streetX:300,streetY:410},true),true);
 mem=boot();
 assert.deepEqual(mem.observe(scope),{x:420,y:490});
 assert.equal(mem.pose().scene,'indoor');
 assert.equal(mem.pose().locationId,'shop');
});

test('async origin or stale hydration cannot overwrite a freshly restored local pose',()=>{
 const origin=originPose(100,200);
 const local={x:1880,y:2440,at:50,scene:'drive'};
 const staleServer={x:origin.x,y:origin.y,at:10};
 const older={x:1700,y:2100,at:20};
 assert.deepEqual(preferLocalPose(local,staleServer,origin),local);
 assert.deepEqual(preferLocalPose(local,older,origin),local);
 assert.deepEqual(preferLocalPose(local,null,origin),local);
 const storage=store();
 const first=visualReturnMemory({storage:()=>storage,walkable:()=>true,now:()=>1});
 first.observe(scope);
 first.rememberPose(local,true);
 const reload=visualReturnMemory({storage:()=>storage,walkable:()=>true,now:()=>1});
 const restored=reload.observe(scope);
 const kept=preferLocalPose({...reload.pose(),...restored},staleServer,origin);
 assert.equal(kept.x,1880);assert.equal(kept.y,2440);
});

test('legacy street records still restore after refresh',()=>{
 const storage=store();
 storage.setItem('xile.world63.visual-return.v1:'+scope,JSON.stringify({version:1,mode:'national-63',scene:'street',x:12,y:34}));
 const mem=visualReturnMemory({storage:()=>storage,walkable:(x,y)=>x===12&&y===34});
 assert.deepEqual(mem.observe(scope),{x:12,y:34});
});
