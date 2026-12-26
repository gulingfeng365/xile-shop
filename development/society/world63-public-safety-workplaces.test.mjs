// CITY_NATIONAL=1 XILE_G07_WORKPLACES=1 node development/society/world63-public-safety-workplaces.test.mjs
// Read #550 from the existing Git object, without changing the checked out
// map or making the pilot dependent on a different release's shared files.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {atDesk,insideDoor,responseProfile,safetyScope} from './world63-public-safety-authority.mjs';
import {createSafetyPilot} from './world63-public-safety-coverage-owner.mjs';
import {approvedSafetySpace,verifySafetySeat} from './world63-public-safety-workplaces.mjs';
import {safetyStation} from './world63-public-safety-planning.mjs';
import {admit,initializeStore,sqliteD1} from '../../tools/xl32-g07-store.mjs';

const revision = '2bcd3ca97f3d1f6cf233350350185d0769a5028a';
const exec = promisify(execFile), here = dirname(fileURLToPath(import.meta.url));
async function loadG09(t) {
  const dir = mkdtempSync(join(tmpdir(),'safety-space-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {build,version} = await import(process.env.ESBUILD_PACKAGE ?? 'esbuild-service');
  assert.equal(version,'0.28.2');
  const files = new Map(await Promise.all(['space','layout','door'].map(async suffix=>{
    const filename = 'world63-workplace-'+suffix+'.mjs';
    const ref=revision+':development/society/'+filename;
    const {stdout} = await exec('git',['show',ref],{cwd:here,encoding:'utf8'});
    return [join(here,filename),stdout];
  })));
  const plugin = {name:'g09-comparison-only',setup(api) {
    api.onResolve({filter:/world63-workplace-(space|layout|door)\.mjs$/},args=>{
      const path=join(args.resolveDir,args.path);
      assert.ok(files.has(path));
      return {path,namespace:'pinned-workplaces'};
    });
    api.onLoad({filter:/.*/,namespace:'pinned-workplaces'},({path})=>({
      contents:files.get(path),resolveDir:here,loader:'js'
    }));
  }};
  const result=await build({stdin:{contents:"export * from './world63-workplace-space.mjs';",resolveDir:here},
    format:'esm',target:'es2022',platform:'node',bundle:true,write:false,metafile:true,plugins:[plugin]});
  assert.equal(Object.keys(result.metafile.inputs).filter(k=>k.startsWith('pinned-workplaces:')).length,3);
  const path=join(dir,'spaces.mjs');
  writeFileSync(path,result.outputFiles[0].contents);
  return import(pathToFileURL(path));
}

test('all 126 safety entrances match #550, plus service, brigade, rescue, four police seats and refusal on drift',
  {skip:process.env.XILE_G07_WORKPLACES!=='1',timeout:180000},async t=>{
  const api=await loadG09(t), map=pilotSceneMap();
  let venues=0, paths=0, seats=0;
  const policeDesks=[[420,153],[107,244],[704,244],[107,297]];
  for (let city=0;city<63;city++) for (const kind of ['police','fire']) {
    const site=approvedSafetySpace(map,city,kind,api);
    assert.ok(site,city+' '+kind);
    const expected=safetyStation(map,city,kind);
    assert.deepEqual(site.entrance.position,expected.door);
    assert.equal(site.entrance.facing,expected.facing);
    assert.deepEqual(site.landing,insideDoor);
    assert.equal(site.actualAttendance,null);
    const [x,y]=site.entrance.approach,[u,v]=expected.door;
    assert.ok(Math.hypot(x-u,y-v)>=18);
    venues++;
    const base={plotId:site.plotId,floor:1,others:[]}, start={room:site.room,position:insideDoor};
    const desk=site.stations.find(s=>s.key==='service');
    assert.deepEqual(desk.position,atDesk);
    const entry=api.workplaceRoute(map,{...base,from:start,target:desk.id});
    assert.deepEqual(entry.pts[0],insideDoor);
    assert.deepEqual(entry.pts.at(-1),atDesk);
    paths++;
    const assignments=kind==='police' ? policeDesks.map((feet,i)=>['base:'+i,feet]) :
      ['extra:firefighter','extra:rescue-worker'].map(k=>[k,responseProfile(k).workPoint]);
    for (const [key,position] of assignments) {
      assert.ok(verifySafetySeat(map,city,{kind,key,desk:position},api));
      assert.equal(verifySafetySeat(map,city,{kind,key,desk:[position[0]+1,position[1]]},api),false);
      const point=site.stations.find(s=>s.kind==='staff' && s.roles.includes(key));
      assert.deepEqual(point.position,position);
      const go=api.workplaceRoute(map,{...base,from:kind==='police'?start:desk,target:point.id});
      const back=api.workplaceRoute(map,{...base,from:point,target:'exit'});
      assert.deepEqual(go.pts.at(-1),position);
      assert.deepEqual(back.pts.at(-1),insideDoor);
      assert.ok(go.distance>0 && back.distance>0);
      assert.equal(api.workplaceRoute(map,{...base,from:desk,target:point.id,others:[point]}),null);
      paths+=2;
      seats++;
    }
  }
  assert.deepEqual([venues,paths,seats],[126,882,378]);
  const db=sqliteD1(':memory:');
  t.after(()=>db.close());
  await initializeStore(db);
  assert.ok((await admit(db,{roleKey:'extra:firefighter',fireKits:1,rescueKits:1})).ok);
  const pilot=createSafetyPilot(db,safetyScope,api);
  const original=await pilot.view();
  assert.equal(original.coverage.units.length,2);
  for (const mutate of [x=>x.entrance.position[0]++,x=>x.stations.find(s=>s.key==='fire').position[1]++,
    x=>x.stations.find(s=>s.key==='service').roles=[],x=>x.floor=2,x=>x.city=2]) {
    const stale = {workplaceSpace(...args) {
      const site=structuredClone(api.workplaceSpace(...args));
      if (site.type==='fire') mutate(site);
      return site;
    }};
    assert.equal((await createSafetyPilot(db,safetyScope,stale).view()).ok,false);
  }
  assert.deepEqual(await pilot.view(),original);
  console.log(JSON.stringify({revision,venues,paths,seats,driftRejected:5}));
});

test('three private field roles use the assigned #550 staff point and fail closed on role or room drift',
  {skip:process.env.XILE_G07_WORKPLACES!=='1',timeout:60000},async t=>{
  const api=await loadG09(t), map=pilotSceneMap();
  const {fieldJobs}=await import('./world63-public-safety-field-authority.mjs');
  const {approvedFieldSeat}=await import('./world63-public-safety-field-operations.mjs');
  for (const job of fieldJobs) {
    assert.ok(approvedFieldSeat(map,job,api),job.roleKey);
    const site=approvedSafetySpace(map,1,job.branch,api);
    const point=site.stations.find(s=>s.kind==='staff' && s.roles.includes(job.roleKey));
    const base={plotId:site.plotId,floor:1,others:[]};
    const from=site.stations.find(s=>s.key==='service');
    const out=api.workplaceRoute(map,{...base,from,target:point.id});
    const back=api.workplaceRoute(map,{...base,from:point,target:'exit'});
    assert.deepEqual(out.pts.at(-1),point.position);
    assert.deepEqual(back.pts.at(-1),insideDoor);
    assert.equal(api.workplaceRoute(map,{...base,from,target:point.id,others:[point]}),null);
    for (const mutate of [p=>p.roles=[],p=>p.position[0]++,p=>p.room='district-2-1:1']) {
      const stale={workplaceSpace(){
        const copy=structuredClone(site);
        mutate(copy.stations.find(s=>s.id===point.id));
        return copy;
      }};
      assert.equal(approvedFieldSeat(map,job,stale),false);
    }
  }
});
