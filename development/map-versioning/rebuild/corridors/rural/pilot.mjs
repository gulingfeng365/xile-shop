// Isolated test of a real four-stop, two-village, one-vehicle duty.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {put} from '../../artifact.mjs';
import {hydrography,retainedWorld} from '../../settlement-audit.mjs';
import {ruralSource,junction,gridPoint} from '../rural-roads.mjs';
import {roadEnvironment,obstruction} from './ground.mjs';
import {measurePair,twoWay} from './survey.mjs';
import {adjacent} from './links.mjs';
import {pool,assemble,dispatch} from './schedule.mjs';
import {validRuralGroup,verifyRuralStop,ruralDirectory} from './reader.mjs';
import {ruralPack} from './packing.mjs';
import {districtAt} from '../rural-roads.mjs';

const examples=[
  ['xlr-yd-xl2-01-village-0179','xlr-yd-xl2-01-village-0202'],
  ['xlr-yd-ht-06-village-0085','xlr-yd-ht-06-village-0100'],
  ['xlr-yd-fy-01-village-0092','xlr-yd-fy-01-village-0104']
];
function metres(q){
  const [a,b]=q.stops.map(t=>junction(gridPoint(t.point)));
  return (Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]))/24;
}
export async function pilot(od,fixture=0,phaseMs=3000){
  const {a,rows}=ruralSource(od),cases=rows.filter(r=>examples[fixture].includes(r.line));
  assert.equal(cases.length,2);
  const {district}=cases[0],world=retainedWorld(a),env=roadEnvironment(a.district(district),world,hydrography());
  const pairs=cases.map(r=>({...r,...measurePair(env,r),metres:metres(r)}));
  assert(pairs.every(q=>!q.reason));
  const [e]=adjacent(pairs),r=twoWay(env,'v-port',e.stops);
  assert(!r.reason,r.reason);
  const link={...e,legs:r.legs,anchors:e.stops.map(s=>s.anchorId)};
  const joined=pool(pairs,[link],30);
  assert.equal(joined.length,1);
  const plan=joined[0];
  const title='乡村联络1路';
  const draft=assemble(plan,title,id=>env.gates.get(id).entry.name);
  const group=await dispatch(draft,phaseMs);
  assert(validRuralGroup(group));
  const groundAt=Object.assign(async()=>env.g,{districtAt:(x,y)=>districtAt([x,y])});
  for(const s of group.stations)assert(await verifyRuralStop(world,s,groundAt,group));
  for(const c of group.calls)assert.equal(obstruction(env,group.fleet,c.rows),null);
  const files=new Map();
  const receipt=await ruralPack(a.pin,[group],(k,bytes)=>files.set(k,bytes));
  const reader=ruralDirectory({pin:a.pin,view:{pin:a.pin},ruralTablePin:receipt.ruralTablePin,read:k=>files.get(k)});
  for(const s of group.stations){
    const nearby=await reader.nearby(s.street,3);
    assert(nearby.some(t=>t.siteId===s.siteId&&t.anchorId===s.anchorId));
    assert.deepEqual(await reader.group(s.siteId),group);
  }
  return {group,files,receipt,draft,plan,env};
}
if(import.meta.main){
  const [od,n,out]=process.argv.slice(2);
  const {group,plan,receipt,files}=await pilot(od,n?+n:0);
  if(out){
    mkdirSync(out);mkdirSync(join(out,'links'));mkdirSync(join(out,'links/rural-map'));
    for(const [k,b] of files)writeFileSync(join(out,k),b,{flag:'wx'});
    put(join(out,'survey.json'),{...receipt,anchors:group.stations,offer:plan.offer});
  }
  console.log(plan.offer,group.stations.map(s=>s.name),receipt);
}
