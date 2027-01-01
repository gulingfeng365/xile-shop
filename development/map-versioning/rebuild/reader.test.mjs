// CITY_NATIONAL=1 REVISE_ROOT=<sealed-directory> node --test reader.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openMapSnapshot,createNationalMap} from '../../../site/city2d-map-reader.js';
import {revise} from './revise.mjs';
import {housingDesign} from './housing-design.mjs';

const root=process.env.REVISE_ROOT;
const from=dir=>path=>readFile(join(dir,path));
const buildOptions=async dir=>({pin:JSON.parse(await from(dir)('pin.json')),read:from(dir),acceptCandidate:true});
const live={skip:!root};
const district='YD-BC-02-D01',door='road-597308753';

test('empty pins, revisions from a different frame and unbounded caches are refused',async()=>{
  await assert.rejects(openMapSnapshot({read:()=>null}));
  await assert.rejects(createNationalMap({limit:297,read:()=>null}),/reader/);
  await assert.rejects(createNationalMap({cacheBlocks:0,read:()=>null}),/reader/);
});

test('real manifest and directory pin, immutable physical reads, verified cache and retry',live,async()=>{
  const input=await buildOptions(root);
  await assert.rejects(openMapSnapshot({...input,acceptCandidate:false}),/unapproved/);
  for(const path of ['manifest.json','directory.json']){
    await assert.rejects(openMapSnapshot({...input,read:async file=>{
      const body=await input.read(file);
      if(file===path)body[42]^=1;
      return body;
    }}),/digest/);
  }
  let reads=0,breakOnce=true;
  const map=await createNationalMap({...input,limit:1,read:async(file,pin)=>{
    assert.deepEqual(pin,input.pin);
    const buf=await input.read(file);
    if(file.startsWith('districts/')){
      reads++;
      if(breakOnce){breakOnce=false;buf[3]^=1}
    }
    return buf;
  }});
  const view=map.view();
  assert.deepEqual(view.loaded(),[]);
  assert.equal(view.reuse,undefined);
  assert.equal(view.districtFor(door),district);
  assert.deepEqual(view.hierarchy(district),{state:'YD-BC',city:'YD-BC-02',district});
  assert.equal(view.hierarchy('YD-BC-02').state,'YD-BC');
  assert.equal(view.hierarchy('nonsense'),null);
  assert.equal(await map.locate('nonexistent'),null);
  await assert.rejects(map.district('invalid'),/unknown/);
  await assert.rejects(map.locate(door),/digest/);
  assert.equal(view.cached(district),null);
  const [lot,region]=await Promise.all([map.locate(door),map.district(district)]);
  assert.equal(reads,2);
  assert.equal(lot,region.locate(door));
  assert.equal(view.districtAt(...lot.point),district);
  assert.equal((await map.at(...lot.point)).lots.find(b=>b.id===door),lot);
  assert.throws(()=>{lot.point[0]++},TypeError);
  assert.throws(()=>{lot.spec.levels=0},TypeError);
  assert.throws(()=>{view.manifest.status='approved'},TypeError);
  const line=view.manifest.districts.find(d=>d.lines?.length);
  assert.equal(view.lineDistrict(line.lines[0]),line.id);
  await map.district(line.id);
  assert.deepEqual(view.loaded(),[line.id]);
  assert.equal(view.cached(district),null);
  await assert.rejects(map.district(line.id,{...view.pin,revision:'yesterday'}),/stale/);
});

test('a lost, mismatched or racing district update never mixes two revisions',live,async t=>{
  const parent=await buildOptions(root),dir=await mkdtemp(join(tmpdir(),'national-revision-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const output=join(dir,'child');
  const spec=housingDesign({type:'detached',householdSize:4,bedsPerUnit:6,grade:3,levels:2,perFloor:1});
  await revise({root,expected:parent.pin,output,edits:[{district,id:door,facing:'S',spec}]});
  const next=await buildOptions(output);
  const {amendment}=JSON.parse(await next.read('manifest.json'));
  const {changes}=amendment;
  const fence=Promise.withResolvers(),waiting=Promise.withResolvers();
  const map=await createNationalMap({...parent,read:async file=>{
    if(file==='districts/YD-BC-01-D02.json'){waiting.resolve();await fence.promise}
    return parent.read(file);
  }});
  const old=await map.locate(door),unchanged=await map.district('YD-BC-01-D01');
  const notified=[];
  map.subscribe('scene',event=>notified.push([event.current.revision,map.view().cached(district).locate(door).facing]));
  map.subscribe('assets',()=>assert.fail('unexpected area'),['YD-BC-01-D01']);
  await assert.rejects(map.replace(next,changes.slice(1),parent.pin),/scope/);
  await assert.rejects(map.replace({...next,read:async file=>{
    const buf=await next.read(file);
    if(file.startsWith('districts/'))buf[80]^=1;
    return buf;
  }},changes,parent.pin),/digest/);
  assert.equal(await map.locate(door),old);
  assert.deepEqual(notified,[]);
  const pending=map.district('YD-BC-01-D02');
  await waiting.promise;
  const racing=structuredClone(changes);
  const finished=await map.replace({...next,read:async file=>{
    if(file.startsWith('districts/'))racing.length=0;
    return next.read(file);
  }},racing,parent.pin);
  fence.resolve();
  await assert.rejects(pending,/stale/);
  assert.equal(await map.district('YD-BC-01-D01'),unchanged);
  assert.deepEqual(finished.failures,[]);
  assert.equal(finished.event.districts.length,1);
  assert.deepEqual(notified,[[next.pin.revision,'S']]);
  assert.deepEqual(map.pin(),next.pin);
  const reverse=changes.map(c=>({...c,before:c.after,after:c.before}));
  await map.replace(parent,reverse,next.pin);
  assert.equal(notified.length,2);
  assert.deepEqual(await map.locate(door),old);
  assert.deepEqual(map.pin(),parent.pin);
});
