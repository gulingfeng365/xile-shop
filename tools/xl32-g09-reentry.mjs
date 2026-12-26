// Build only. Survey original single-front entrances using the national
// geometry, then attach the minimal historical test to the indoor owner.
// No world is created at runtime and no map or server asset is replaced.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {width,originY,region,simulate} from '../site/city2d-region.js';
import {districtSites} from '../site/city2d-development.js';
import {blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {workplaceDoorApproach} from '../development/society/world63-workplace-door.mjs';
import {communityContinuity} from '../development/society/world63-workplace-continuity.mjs';
import {cityAssetPatch,sha} from './xl32-g09-host.mjs';

export function surveyFormerDoors(year=0) {
  assert.equal(process.env.CITY_NATIONAL,'1');
  assert.equal(districtSites.length,252);
  const map=expand(region(simulate(year)),year,()=>{});
  const profiles=[],lots={};
  for(const slot of [2,3])for(const kind of [1,2,3]){
    const doors=districtSites.filter(q=>q.slot===slot);
    const records=Object.fromEntries(doors.map(q=>[q.id,{phase:'open',kind}]));
    map.syncSites({});
    map.syncSites(records);
    for(const q of doors){
      const access=workplaceDoorApproach(map,q.id);
      if(!access)continue;
      const t=map.at(q.i*width,originY(q.j)),[x,y]=access.door;
      assert.ok(!t.fourLane&&!t.water);
      // All other doors lie entirely outside the interaction disk.
      for(const [key,p] of Object.entries(t.stops))
        if(key!==q.id)assert.ok(Math.hypot(p[0]-x,p[1]-y)>=58);
      // Reject a changed or non-convex footprint at build time. The old
      // approach and former entry foot must share one open strip bounded by
      // the inclusive pedestrian collision boxes of the actual facade.
      const free=(dx,dy)=>!blocker('street',x+dx,y+dy,map,true);
      const line=Array.from({length:59},(_,i)=>i-29).filter(dy=>free(0,dy));
      assert.ok(line.length);
      const lo=Math.max(-29,line[0]-1),hi=Math.min(29,line.at(-1)+1);
      assert.ok(access.point[1]-y>lo&&access.point[1]-y<hi);
      for(let dy=-28;dy<=28;dy++)for(let dx=-29;dx<=29;dx++)
        assert.equal(free(dx,dy),dy>lo&&dy<hi,'changed historic entry geometry');
      const shape=[x-t.x,y-t.y,lo,hi];
      const i=profiles.findIndex(a=>a.every((v,j)=>v===shape[j]));
      (lots[q.id]??=[null,null,null])[kind-1]=i<0?profiles.push(shape)-1:i;
    }
  }
  assert.equal(Object.values(lots).flat().filter(i=>i!==null).length,457);
  return {profiles,lots};
}

function once(source,from,after){
  if(!from||source.split(from).length!==2)throw Error('missing or ambiguous continuity anchor');
  return source.replace(from,()=>after);
}
export function installContinuity(source,survey) {
  for(const [start,end,digest] of [
    ['function resumeWorkplace(saved,','function districtReturnLot(saved)','830f72ea6433584d9181f50426eeb4524abf456703a699fb8defa731b0d4726f'],
    ['function communityDirectory(','const workplaceCommunity=communityDirectory(','ad76c498dd0d3cdc585b5ac535eb1cf00e89ecb5381baef659e087b1d7f5b258']
  ]){
    const part=source.slice(source.indexOf(start),source.indexOf(end));
    const actual=sha(part);
    // Optional two-floor rescue guide, also valid when installed first.
    if(start==='function resumeWorkplace(saved,' &&
       actual==='bfa874a36ebe3bed514abb7d574fb6c1b72f9f02cf5da738430092b6f7f6d0d3')continue;
    assert.equal(actual,digest,'unexpected workplace resolver');
  }
  const hook='function destinationEntriesStamp(operating){';
  const init=communityContinuity.toString()+'\n'+
    'const workplaceContinuity=communityContinuity({directory:workplaceCommunity,resume:resumeWorkplace,\n'+
    ' survey:'+JSON.stringify(survey)+',byDoor,builds,width,originY,workplaceDoorApproach,\n'+
    ' getMap:()=>world,getRecords:()=>development,\n'+
    ' active:()=>world63OwnerPlay&&national&&society?.live()===true&&!society.sessionRejected()});\n';
  let out=once(source,hook,init+hook);
  out=once(out,'const workplaceLot=resumeWorkplace(saved,','const workplaceLot=workplaceContinuity.restore(saved,');
  return once(out,'   officialHomeBuild=rentalEntryFoot=null;\n'+
    '   [x,y]=origin??workplaceCommunity.exit(locationId,lastSafeStreet)??street[locationId];',
    '   const foot=origin??workplaceContinuity.exit(locationId,lastSafeStreet);\n'+
    "   if(foot===null){tell('门前暂时无法通行，请稍后再试。');return}\n"+
    '   officialHomeBuild=rentalEntryFoot=null;\n   [x,y]=foot??street[locationId];');
}
export function continuityPatch(before,expected) {
  assert.equal(sha(before),expected.main);
  const entries=new Map([...before.matchAll(/"(\/[\w.-]+\.js)":"([A-Za-z0-9+/=]+)"/g)].map(([,k,v])=>[k,v]));
  const normalize=s=>s.replace(/\?v=[\w.\-]+/g,'').replace('city-lab-engine','city2d-engine');
  for(const base of ['roam','development','geometry','region','grid','streets']){
    const path='/city2d-'+base+'.js';
    const content=gunzipSync(Buffer.from(entries.get(path),'base64')).toString('utf8');
    const file=readFileSync(new URL('../site'+path,import.meta.url),'utf8');
    assert.equal(sha(normalize(content)),sha(normalize(file)),'resurvey required for '+path);
  }
  return cityAssetPatch(before,expected,'entry',src=>installContinuity(src,surveyFormerDoors()));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,main,city,page,out]=process.argv.slice(2);
  if(!out)throw Error('expected PRIOR_MAIN WORKER_SHA256 CITY_SHA256 HTML_SHA256 NEW_FILE');
  const {body,report}=continuityPatch(readFileSync(file,'utf8'),{main,city,page});
  writeFileSync(out,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}
