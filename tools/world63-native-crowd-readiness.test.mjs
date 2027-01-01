import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {resolve} from 'node:path';
const dir=process.env.XILE_SIGNED_MAP_ROOT;
test('original signed native crowd keeps its ordinary walkers across readiness and missing address', {skip:!dir}, async()=>{
process.env.CITY_NATIONAL='1';
const site=new URL('../site/',import.meta.url),fixture=JSON.parse(await readFile(new URL('./fixtures/world63-native-crowd-readiness-r1024.json',import.meta.url)));
const sha=v=>createHash('sha256').update(v).digest('hex');
async function loadSource(source){
 const absolute=source.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g,(_,a,b,c)=>a+new URL(b,site).href+c);
 return import('data:text/javascript;base64,'+Buffer.from(absolute).toString('base64'));
}
const raw=await readFile(process.env.XILE_CROWD_ACTUAL_AFTER??new URL('city2d-crowd.js',site),'utf8');
const m=fixture;
const transform=(s,reverse)=>{
 const i=s.indexOf(m.scopeStart),j=s.indexOf(m.scopeEnd);assert.ok(i>=0&&j>i);
 let scope=s.slice(i,j);
 for(const a of reverse?[...m.anchors].reverse():m.anchors){const f=reverse?a.after:a.before,t=reverse?a.before:a.after;assert.equal(scope.split(f).length-1,a.count);scope=scope.replaceAll(f,t);}
 return s.slice(0,i)+scope+s.slice(j);
};
const before=transform(raw,true);assert.equal(transform(before,false),raw);
if(process.env.XILE_CROWD_ACTUAL_AFTER){assert.equal(sha(raw),m.afterAssetSHA);assert.equal(sha(before),m.beforeAssetSHA)}
const {outsideCrowd:old}=await loadSource(before),{outsideCrowd:next}=await loadSource(raw);
const {createNationalMap}=await import(new URL('city2d-map-reader.js',site));
const {createRebuildWorld}=await import(new URL('city2d-rebuild-world.js',site));
const {region,simulate}=await import(new URL('city2d-region.js',site));
const {expand}=await import(new URL('city2d-roam.js',site));
const {streetTop,streetInset}=await import(new URL('city2d-grid.js',site));
const {wards}=await import(new URL('city2d-atlas.js',site));
const root=resolve(dir),pin=JSON.parse(await readFile(root+'/pin.json'));
assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
assert.equal(sha(await readFile(root+'/manifest.json')),pin.manifestDigest);
const map=await createNationalMap({pin,acceptCandidate:true,read:async path=>new Uint8Array(await readFile(root+'/'+path))});
const v=createRebuildWorld(map),world=v.install(expand(region(simulate(0)),0,()=>{}),()=>{});
const ordinary=people=>people.filter(p=>!p.id.startsWith('local-')),households=people=>people.filter(p=>p.id.startsWith('local-'));
const report={nativeTiles:0,missingAddressTiles:0,missingOldExceptions:0,validAddressTiles:0,oldIdentityMismatch:0,maxOldOrdinaryJump:0,ordinarySame:0,householdsSame:0,loadedStateSame:0,otherNativeSame:0,exampleMissing:null,exampleIdentity:null};
const testTimes=[7,8,9,12,17,18,19,21].flatMap(h=>[1,1.5/50].map(scale=>[h,scale,h*72000-576000+300]));
for(const w of wards.slice(0,4)){
 await v.ensure(w.i*840+420,streetTop(w.j)+streetInset(w.j)+280);
 for(let i=w.i-2;i<=w.i+2;i++)for(let j=w.j-2;j<=w.j+2;j++){
  const pt=[i*840+420,streetTop(j)+streetInset(j)+280],tile=world.at(...pt);
  assert.ok(tile&&!tile.rebuild&&tile.place?.area);
  report.nativeTiles++;
  const address=tile.lots[0]?.address;address?report.validAddressTiles++:report.missingAddressTiles++;
  for(const [h,scale,ms] of testTimes){
   const oReady=old(tile,ms,h,false,true,ms,scale),nReady=next(tile,ms,h,false,true,ms,scale),nCold=next(tile,ms,h,false,false,ms,scale);
   assert.deepEqual(nReady,oReady);report.loadedStateSame++;
   assert.deepEqual(ordinary(nCold),ordinary(nReady));report.ordinarySame++;
   if(!address){
    assert.throws(()=>old(tile,ms,h,false,false,ms,scale),TypeError);report.missingOldExceptions++;
    assert.equal(households(nCold).length,0);
    report.exampleMissing??={pt,key:tile.key,ordinary:ordinary(nCold).length};
   }else{
    const oCold=old(tile,ms,h,false,false,ms,scale);assert.deepEqual(households(nCold),households(oCold));report.householdsSame++;
    const a=ordinary(oCold),b=ordinary(oReady);
    if(a.length===b.length&&a.some((p,k)=>p.id!==b[k].id)){
     report.oldIdentityMismatch++;
     for(let k=0;k<a.length;k++){const d=Math.hypot(a[k].x-b[k].x,a[k].y-b[k].y);
      if(d>report.maxOldOrdinaryJump){report.maxOldOrdinaryJump=d;report.exampleIdentity={pt,key:tile.key,h,scale,jump:d,oldId:a[k].id,newCanonicalId:b[k].id};}
     }
    }
   }
  }
 }
}
assert.equal(report.nativeTiles,100);assert.ok(report.missingAddressTiles>=4&&report.validAddressTiles>0&&report.oldIdentityMismatch>0&&report.maxOldOrdinaryJump>=244);
const other=[7713985,8325744];await v.ensure(...other);
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
 const tile=world.at(other[0]+i*840,other[1]+j*720);
 if(!tile||tile.rebuild||tile.place?.area)continue;
 for(const [h,scale,ms] of testTimes){
  for(const scheduled of [false,true]){assert.deepEqual(next(tile,ms,h,false,scheduled,ms,scale),old(tile,ms,h,false,scheduled,ms,scale));report.otherNativeSame++}
 }
}
assert.ok(report.otherNativeSame>0);
console.log(JSON.stringify(report,null,2));

});
