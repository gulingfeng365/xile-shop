// Only the in-memory managed developer server can expose a candidate pin.
// The exact same /open-world entry is used. No client-supplied pathname,
// coordinates, entitlement or query can select the revision or the fixture.
import {sceneHost} from './scene-host.mjs';
import {createDoorSearch} from './door-search.mjs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {readArtifact,sha} from './artifact.mjs';
import {createNationalMap} from '../../../site/city2d-map-reader.js';
import {housingSlots} from '../../../site/city2d-rebuild-housing.js';

export async function previewMap(env,db) {
  if(env.TRIAL_DB!==':memory:'||env.TRIAL_MANAGED!=='1'||env.CITY_NATIONAL!=='1')
    throw Error('National candidate requires a managed memory-only preview');
  const root=env.CITY_REBUILD_BUNDLE,artifact=readArtifact(root),{pin}=artifact;
  const prefix=pin=>'/world63-map/'+pin.revision+'/';
  let dir=prefix(pin),stage=null;
  const paths=new Set(['manifest.json','directory.json']);
  const reader=directory=>path=>readFile(join(directory,path));
  let read=reader(root);
  const map=await createNationalMap({pin,read,acceptCandidate:true,stageMapChange:async change=>{
    const bundle=stage;
    if(!bundle)throw Error('missing map input');
    const plan=await scene.stageMapChange({...change,artifact:bundle.artifact});
    return {cancel:plan.cancel,commit(){
      plan.commit();
      read=bundle.read;dir=prefix(change.current.pin);
    }};
  }});
  const view=map.view();
  if(view.manifest.status!=='candidate')throw Error('candidate expected');
  for(const ref of view.manifest.districts)paths.add('districts/'+ref.id+'.json');
  // The default family lives on extension land. Ordinary sessions resolve
  // only their starting district, even with thousands of regional routes.
  let door=env.CITY_REBUILD_START;
  if(!door){
    const lines=[];
    for(const {id,lines:refs} of view.manifest.districts)if(refs?.some(k=>k.startsWith('xlm-'))){
      const area=await view.district(id);
      lines.push(...area.metro.lines.filter(l=>l.id.startsWith('xlm-')));
    }
    door=lines.reduce((a,b)=>a.lengthM>b.lengthM?a:b).stations.at(-1).plotId;
  }
  const lot=await view.locate(door);
  if(!lot)throw Error('invalid candidate spawn');
  const units=lot.spec.kind==='housing'?[housingSlots(lot.spec,1)[0]?.room??'home']:[];
  const config=()=>JSON.stringify({pin:map.pin(),mode:'managed-memory'}).replaceAll('<','\\u003c');
  const anchor=db.prepare('SELECT start FROM anchor').get().start;
  const clock=()=>{
    const motionMs=72000+Date.now()-anchor;
    return {worldMs:motionMs*50,motionMs,rate:50,revision:1,paused:false,protocol:'world63-dual-phase-v1'};
  };
  function scope(req) {
    const token=req.headers.cookie?.split(/; */).find(c=>c.startsWith('trial_id='))?.slice(9);
    const row=token&&db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
      .get(sha(token),new Date().toISOString());
    return row?sha('candidate/'+row.user_id):null;
  }
  const directory=createDoorSearch(artifact);
  const scene=sceneHost({view,initial:lot,clock,units,scope,directory});
  return Object.freeze({
    // A trusted operator can stage a complete child or its exact parent.
    // Never expose a path, pin switch or administrative verb over HTTP.
    async replace(root,{previous,pin,changes}){
      if(stage)throw Error('revision switch already pending');
      const artifact=readArtifact(root,pin),nextRead=reader(root);
      stage={artifact,read:nextRead};
      try{return await map.replace({pin,read:nextRead},changes,previous)}
      finally{stage=null}
    },
    pin:map.pin,subscribe:map.subscribe,
    async project(req,res) {
      const key=scope(req);
      if(!res.ok||!key)return res;
      const body=await res.json();
      // Same in-memory guest and world clock as the managed society server.
      // Do not issue a scope for an error, an anonymous user or a preview
      // without a character. This adapter is never installed on a Worker.
      return Response.json(body.me?{...body,visualReturnScope:key,trafficClock:clock()}:body,
        {status:res.status,headers:{'Cache-Control':'no-store'}});
    },
    entry:html=>html.replace('</head>','<script id="nationalMapBinding" type="application/json">'+config()+'</script></head>')
      .replace('63 城 · 正式世界','63 城 · 地图验收'),
    async serve(req,res,url){
      if(!url.pathname.startsWith('/world63-map/'))return false;
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      const path=url.pathname.slice(dir.length);
      if(url.pathname.startsWith(dir)&&!url.search&&['scene/pose','scene/metro','scene/search','scene/guide'].includes(path)){
        await scene(req,res,path.slice(6));
        return true;
      }
      if(!url.pathname.startsWith(dir)||url.search||!paths.has(path)||!['GET','HEAD'].includes(req.method)){
        res.writeHead(404);res.end();return true;
      }
      try {
        const bytes=await read(path);
        res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Length':bytes.length});
        res.end(req.method==='HEAD'?null:bytes);
      } catch {res.writeHead(503);res.end()}
      return true;
    }
  });
}
