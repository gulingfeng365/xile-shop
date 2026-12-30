import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn}from'node:child_process';
import {createInterface}from'node:readline';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {historicNativePreflightAuthority,nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
const root=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true}),lot=await view.locate('district-0-4',pin);
const raw=expand(region(simulate(0)),0,()=>{}),oldNative=nativeProjection(view).streets(raw),nowNative=nativeProjection(view,{historicNativePreflight:historicNativePreflightAuthority}).streets(raw);
const origin=[8274124,8549272],releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),base='https://historic-native-review.invalid',user='isolated-historic-browser-foot';
test('Actual Chromium manual steer uses exact original doorway egress and current ordinary owner, cold refresh retains midpoint and door',async t=>{
 const {db,d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const redirects=new Map([[lot.district,[null,null,null,lot.id,null,[]]]]);
 function owner(original,seed=false){
  const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects});
  const openActor=async(e,c)=>{const a=await open(e,c);return !seed||a.record?a:{...a,initialDoor:lot.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:origin[0],y:origin[1]}}}};
  return createOwnerScene({view,original,openActor});
 }
 async function send(original,body=null,seed=false,life){
  const res=await owner(original,seed)(new Request(base+'/scene/pose',{method:body?'POST':'GET',headers:{
   'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:base,...(life?{'X-Map-Local-Life':life}:{})},...(body?{body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
  return {status:res.status,body:await res.json()};
 }
 const initial=await send(oldNative,null,true);assert.equal(initial.status,200);assert.deepEqual(initial.body.pose.point,origin);
 const program=fileURLToPath(new URL('./historic-native-egress-browser.py',import.meta.url));
 const cwd=fileURLToPath(new URL('../../../../',import.meta.url));
 const child=spawn('python',[program,'--source',cwd,'--chromium',process.env.XILE_CHROMIUM??'/tmp/chromium',...(process.env.XILE_PUBLIC_NATIVE_SITE?['--site',process.env.XILE_PUBLIC_NATIVE_SITE]:[])],{stdio:['pipe','pipe','inherit']});
 const finished=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>code===0?resolve(true):reject(Error('local browser exit '+code)))});
 let results=[];try{
  for await(const line of createInterface({input:child.stdout})){
   const m=JSON.parse(line);if(m.op==='pose'){clock.motionMs+=1000;clock.worldMs+=1500;const resp=await send(nowNative,m.body,false,m.life);child.stdin.write(JSON.stringify(resp)+'\n')}
   else if(m.op==='result')results.push(m.result);
  }
  await finished;
 }finally{child.stdin.end();if(child.exitCode===null)child.kill()};
 assert.equal(results.length,1);const cr=results[0],final=await send(nowNative);assert.deepEqual(cr.cold.p,final.body.pose.point);assert.equal(cr.cold.seq,final.body.pose.seq);assert.equal(db.prepare('SELECT count(*) n FROM world63_formal_motion_heads').get().n,0);
 console.log(JSON.stringify(cr));
});
