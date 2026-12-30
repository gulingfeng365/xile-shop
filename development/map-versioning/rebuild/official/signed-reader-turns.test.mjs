// CITY_NATIONAL=1 REVISE_ROOT=<sealed 7-district fixture> node --test signed-reader-turns.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
const root=process.env.REVISE_ROOT,ids=['YX','D05','SQ','DH','NW','D06'].map(x=>'YD-XL-XLC-'+x).concat('YD-XL-03-D01');
test('owner uses no browser scheduler; signed hierarchy, cache identity and immutable recovered door points intact',{skip:!root},async()=>{
 assert.equal(typeof document,'undefined');
 const pin=JSON.parse(await readFile(join(root,'pin.json'),'utf8')),reads=new Map();
 const read=async path=>{reads.set(path,(reads.get(path)??0)+1);return readFile(join(root,path))};
 const view=await openMapSnapshot({read,pin,acceptCandidate:true,limit:12});
 const data=await Promise.all(ids.concat(ids).map(id=>view.district(id)));
 assert.equal(view.loaded().length,ids.length);
 for(let i=0;i<ids.length;i++){
   assert.equal(data[i],data[i+ids.length]);assert.equal(reads.get('districts/'+ids[i]+'.json'),1);
   const lot=data[i].blocks().next().value.lots[0];assert.equal(await view.locate(lot.id),lot);
   assert.equal(view.districtFor(lot.id),ids[i]);assert(Object.isFrozen(lot.point));
 }
 assert(Object.isFrozen(view.manifest.districts[0].summary));
});
test('owner never admits corrupted map bytes or a partial map to cache',{skip:!root},async()=>{
 const pin=JSON.parse(await readFile(join(root,'pin.json'),'utf8'));
 for(const broken of ['manifest.json','directory.json','districts/'+ids[0]+'.json']){
   const read=async name=>{const bytes=await readFile(join(root,name));if(broken===name)bytes[30]^=1;return bytes};
   if(!broken.startsWith('districts/'))await assert.rejects(openMapSnapshot({read,pin,acceptCandidate:true}),/digest/);
   else {const snap=await openMapSnapshot({read,pin,acceptCandidate:true});await assert.rejects(snap.district(ids[0]),/digest/);assert.deepEqual(snap.loaded(),[]);}
 }
});
