import assert from 'node:assert/strict';
import test from 'node:test';
import {bindFootStatus} from '../site/city2d-foot-status.js';
import {superWalkPaces} from '../site/city2d-super-walk.js';

function fixture(){
 const data={},caption={textContent:''};
 const meter={stored:null,get value(){return this.stored??0},set value(v){this.stored=v},
  hasAttribute:key=>key==='value'&&meter.stored!==null,removeAttribute(key){if(key==='value')this.stored=null}};
 const panel={hidden:true,firstElementChild:caption,lastElementChild:meter};
 return {status:bindFootStatus(panel,data),data,caption,meter,panel};
}
const stamina=(ratio,more={})=>({ratio,canRun:true,...more});

test('when a full meter hides, the fresh ordinary walking pace replaces a previous accelerated reading',()=>{
 const {status,data,panel,caption,meter}=fixture();
 const pace=equipped=>superWalkPaces(36,36,{authorized:equipped,equipped,focused:true,land:true,freeFoot:true,sprint:false}).manual;
 status.update(stamina(.72),{pace:pace(true)});
 assert.equal(panel.hidden,false);
 assert.deepEqual(data,{stamina:'72',pace:'3636'});
 status.update(stamina(1),{pace:pace(false)});
 assert.deepEqual(data,{stamina:'100',pace:'36'});
 assert.equal(panel.hidden,true);
 assert.equal(caption.textContent,'');
 assert.equal(meter.hasAttribute('value'),false);
 status.update(stamina(1),{pace:pace(true)});
 assert.deepEqual(data,{stamina:'100',pace:'3636'});
 assert.equal(panel.hidden,true);
});

test('background, a camera without walking samples, or an unresolved character never leaves the old gauge visible',()=>{
 const {status,data,panel,caption,meter}=fixture();
 status.update(stamina(.84),{pace:84,exerting:true,sprinting:true});
 assert.equal(caption.textContent,'跑步 · 耐力 84.0%');
 status.clear();
 assert.deepEqual(data,{});
 assert.equal(panel.hidden,true);assert.equal(caption.textContent,'');
 status.update(stamina(.84),{active:false,pace:84});
 assert.deepEqual(data,{});assert.equal(meter.hasAttribute('value'),false);
 assert.equal(panel.hidden,true);
 status.update(stamina(.86),{pace:36});
 assert.equal(caption.textContent,'恢复 · 耐力 86.0%');
 assert.deepEqual(data,{stamina:'86',pace:'36'});
 status.update(undefined,{pace:84});
 assert.deepEqual(data,{});assert.equal(panel.hidden,true);
});

test('a pending stop may label the last estimate but never exports it as current stamina',()=>{
 const {status,data,panel,caption,meter}=fixture();
 status.update(stamina(.62),{pace:80,exerting:true,sprinting:true});
 status.update(stamina(.62,{stopPending:true}),{pace:36});
 assert.equal(panel.hidden,false);
 assert.equal(caption.textContent,'停止同步中 · 上次耐力 62.0%');
 assert.deepEqual(data,{pace:'36'});
 assert.equal(meter.value,62);
 status.update(stamina(.61),{pace:36});
 assert.deepEqual(data,{stamina:'61',pace:'36'});
 assert.equal(caption.textContent,'恢复 · 耐力 61.0%');
});

test('a real zero remains visible, while an invalid sample or unsupported pace cannot masquerade as the previous value',()=>{
 const {status,data,panel,caption,meter}=fixture();
 status.update(stamina(0,{winded:true,canRun:false}),{pace:0,exerting:true});
 assert.deepEqual(data,{stamina:'0',pace:'0'});assert.equal(meter.value,0);
 assert.equal(meter.hasAttribute('value'),true);
 assert.equal(caption.textContent,'放慢脚步 · 耐力 0.0%');
 status.update(stamina(.10),{pace:NaN});
 assert.deepEqual(data,{stamina:'10'});
 status.update(stamina(NaN),{pace:84});
 assert.deepEqual(data,{});assert.equal(panel.hidden,true);
});
