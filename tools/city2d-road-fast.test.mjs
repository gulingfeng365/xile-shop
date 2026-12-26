import test from 'node:test';
import assert from 'node:assert/strict';
import {openRoadView,streetReplay} from '../site/city2d-road-view.js';
import {national} from '../site/city2d-grid.js';

test('fast statistics keep all frames and cancel on hide, reset and close',{skip:!national},t=>{
 const nodes=[],scheduled=new Map(),listeners=new Map();
 let id=0,paints=0;
 const ctx=new Proxy({orbit:0,drawImage(){paints++},measureText(){return {width:45}}},
  {get:(o,k)=>k in o?o[k]:()=>ctx});
 function createElement(tag){
  const el={tag,style:{},value:0,setAttribute(k,v){this[k]=v},append(){},replaceChildren(){},
   showModal(){this.open=true},click(){if(!this.disabled)this.onclick()},
   close(){this.open=false;this.onclose()},remove(){},getContext(){return ctx}};
  nodes.push(el);return el
 }
 const doc={createElement,body:{append(){}},hidden:false,
  addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:(k,v)=>{if(listeners.get(k)===v)listeners.delete(k)}};
 const enqueue=fn=>{scheduled.set(++id,fn);return id};
 const cancel=k=>scheduled.delete(k);
 const old=new Map();
 for(const [k,v] of Object.entries({document:doc,requestAnimationFrame:enqueue,
  cancelAnimationFrame:cancel,setTimeout:enqueue,clearTimeout:cancel})){
  old.set(k,Object.getOwnPropertyDescriptor(globalThis,k));globalThis[k]=v
 }
 t.after(()=>{for(const [k,d] of old)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]});
 const step=()=>{
  assert.equal(scheduled.size,1);
  const [[key,fn]]=scheduled;cancel(key);fn(performance.now())
 };
 const press=name=>{
  const el=nodes.find(n=>n.tag==='button'&&n.textContent===name);
  assert.ok(el&&!el.disabled,name);el.click()
 };
 openRoadView(54);
 const progress=nodes.find(n=>n.tag==='progress');
 const ward=nodes.find(n=>n['aria-label']==='选择演练片区');
 ward.value=3;ward.onchange();
 press('快速统计');step();assert.ok(progress.value>=0);
 doc.hidden=true;listeners.get('visibilitychange')();assert.equal(scheduled.size,0);
 doc.hidden=false;listeners.get('visibilitychange')();step();
 press('查看车主');assert.equal(scheduled.size,0);
 assert.ok(progress.value>0);
 press('继续');press('快速统计');step();press('恢复播放');step();
 press('重新演练');assert.equal(progress.value,0);
 press('快速统计');
 let turns=0;
 while(scheduled.size&&turns++<7600)step();
 assert.equal(progress.value,300);assert.ok(paints<7500);
 let final;
 for(const scene of streetReplay(54,3))final=scene;
 const {stats:s}=final;
 assert.ok(nodes.some(el=>el.textContent==='进入 '+s.entry+'　驶离 '+s.exit+'　路口内 '+final.occupied));
 assert.ok(nodes.some(el=>el.textContent==='最长等候 '+s.maxWait+' 秒　路口内最长停滞 '+s.maxInside.toFixed(1)+' 秒'));
 assert.equal(s.insideSpawn+s.lost+s.stall,0);
 press('重新演练');press('快速统计');ward.value=4;ward.onchange();
 assert.equal(scheduled.size,1);assert.equal(progress.value,0);
 const city=nodes.find(n=>n['aria-label']==='选择演练城市');
 ward.value=0;city.value=0;city.onchange();
 press('快速统计');step();press('加入行人');
 const info=nodes.find(n=>n.textContent?.includes('人车接触'));
 assert.ok(info&&!info.hidden&&info.textContent.includes('完成 0 次'));
 assert.equal(scheduled.size,1);assert.equal(progress.value,0);
 press('仅看车流');assert.ok(info.hidden);
 press('加入行人');press('快速统计');step();
 city.value=2;city.onchange();
 assert.ok(info.textContent.includes('不支持')&&!info.hidden);
 assert.ok(nodes.some(n=>n.textContent==='加入行人'&&n.disabled));
 assert.equal(progress.value,0);assert.equal(scheduled.size,1);
 city.value=0;city.onchange();assert.ok(info.hidden);
 press('加入行人');press('快速统计');press('返回');
 assert.equal(scheduled.size+listeners.size,0)
});
