import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {urbanBinGroup} from './bus-window-build.mjs';
import {busBinMs,busWindow,busWindowFormat,busWindowRoot,withinBusWindow} from './bus-window.mjs';
import {windowReader,windowKey} from './windows.mjs';
import {windowAssets} from './window-assets.mjs';

const pin=JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
const table={pin,key:'links/bus-map/manifest.json',digest:'c'.repeat(64)};
const group={key:'sample',city:1,vehicleId:'sample:vehicle',period:42000.5,
  stations:[{siteId:'regional:sample:桥东',street:[100,100]}],
  calls:[{offset:0,rows:[[0,100,100,0,0],[12000.25,1900,100,0,1800]]},
    {offset:21000.25,rows:[[0,1900,100,Math.PI,0],[12000.25,100,100,Math.PI,1800]]}]};
function scene(){
  const data=new Map();
  const put=(key,value)=>{
    const bytes=Buffer.from(JSON.stringify(value));data.set(key,bytes);
    return {key,bytes:bytes.length,digest:createHash('sha256').update(bytes).digest('hex')};
  };
  const q=urbanBinGroup(group),tableDigest=table.digest;
  const city=put(busWindowRoot+'c-01.json',{tableDigest,city:1,groups:[q.group]});
  const index=put(busWindowRoot+'manifest.json',{pin,tableDigest,format:busWindowFormat,binMs:busBinMs,
    cities:[{...city,city:1,groups:1,bounds:q.bounds}]});
  const anchor={pin,tableDigest,...index};
  const view={pin,districtAt:()=> 'YD-TEST'};
  const log=[];
  const options=windowReader({pin,view,linkTables:{busTablePin:table,busWindowPin:anchor},read:key=>{
    log.push(key);return data.get(key.replace('v-'+index.digest+'/',''));
  }},'bus');
  return {data,log,options,anchor,window:busWindow(options)};
}
test('urban broad phase covers fractional wraps, rolling horizon and a complete turning hull',()=>{
  const q=urbanBinGroup(group).group;
  assert.ok(withinBusWindow(q,[100,222],0,0,0));
  assert.ok(!withinBusWindow(q,[1900,100],0,0,0));
  assert.ok(withinBusWindow(q,[1900,100],0,0,24999));
  assert.ok(withinBusWindow(q,[100,100],0,35000,9500));
  for(let t=0;t<group.period;t+=127){
    const f=Math.min(1,Math.max(0,((t<21000.25?t:42000.5-t)-(t<21000.25?9000:0))/12000.25));
    const point=[100+1800*f,100];
    assert.ok(withinBusWindow(q,point,0,t+group.period*1234,0));
  }
});
test('visible city lookup authenticates the physical table and avoids distant reads',async()=>{
  const {log,window,anchor,data,options}=scene();
  assert.deepEqual(await window.nearby([1e6,2e6],1,10,'YD-TEST'),[]);
  assert.equal(log.length,1);
  const result=await window.nearby([100,100],1,10,'YD-TEST');
  assert.equal(result.length,1);assert.equal(result[0].vehicleId,group.vehicleId);
  assert.equal(log.length,2);assert.ok(log.every(key=>key.includes('/v-'+anchor.digest+'/')));
  await window.nearby([130,100],1,50,'YD-TEST');assert.equal(log.length,2);
  await assert.rejects(window.nearby([100,100],1,10,'YD-OTHER'));
  await assert.rejects(window.nearby([100,100],241,0,'YD-TEST'));
  await assert.rejects(window.nearby([100,100],1,0,'YD-TEST',30001));
  assert.equal(windowAssets(k=>data.get(k),pin,table,anchor).files,2);
  assert.throws(()=>windowKey(pin,table,anchor,busWindowRoot+'../manifest.json'));
  assert.throws(()=>windowKey(pin,{...table,digest:'d'.repeat(64)},anchor,anchor.key));
  data.set(busWindowRoot+'c-01.json',Buffer.from('changed'));
  assert.throws(()=>windowAssets(k=>data.get(k),pin,table,anchor));
  const other=busWindow({...options,view:{...options.view}});
  await assert.rejects(other.nearby([100,100],1,10,'YD-TEST'));
});
