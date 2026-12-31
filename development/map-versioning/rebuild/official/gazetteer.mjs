// Companion for the authenticated server. Name lists only shortlist
// district shards. All final rooms, doors and points come from their pin.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {join} from 'node:path';
import {buildingPrefix} from '../../../../site/city2d-map-contract.js';
import {territories} from '../../../../site/city2d-territories.js';
import {streetX,streetY} from '../../../../site/city2d-rebuild-block.js';

const root=process.argv[2],dest=process.argv[3];
if(!root||!dest)throw Error('expected verified map and output');
const names=new Map(territories.map(r=>[r.id,r.name])),sha=b=>createHash('sha256').update(b).digest('hex');
function read(path,digest){
 const b=readFileSync(join(root,path));
 if(sha(b)!==digest)throw Error('source changed');
 return JSON.parse(b);
}
const pin=JSON.parse(readFileSync(process.argv[4]??new URL('../review/evidence/pin.json',import.meta.url)));
const manifest=read('manifest.json',pin.manifestDigest);
const index=[];
for(const ref of manifest.districts){
 const d=read('districts/'+ref.id+'.json',ref.digest);
 const candidates=new Map(),places=[],old=[];
 let publicDoor=null,anchor=null;
 for(const [door,,name] of d.legacy)old.push(name);
 for(const p of d.places){
  const prefix=buildingPrefix(p.id);
  const [first]=p.blocks;
  places.push([p.name,streetX(first[0]),streetY(first[1])]);
  // A structural template for an unindexed former birthplace. A reference
  // is a wayfinding target, never a grant, a vacancy claim or a transfer.
  for(const r of p.blocks){
   let n=r[7];
   for(const k of [...r[5],...r[6]]){
    const s=d.specs[k<0?d.legacy[-1-k][1]:k];
    const id=k<0?d.legacy[-1-k][0]:prefix+(n++).toString(36);
    if(s.kind!=='housing'&&s.type!=='terminal'){
     publicDoor??=id;
     if(!anchor||anchor[1]>1&&s.use==='retail')anchor=[id,s.use==='retail'?1:2];
    }
    if(k<0||s.kind!=='housing'||s.unnumbered||s.perFloor!==4)continue;
    const key=s.levels+':'+(s.slotMasks?.join('.')??'');
    if(!candidates.has(key))candidates.set(key,[id,s.slotMasks??Array(s.levels).fill(15)]);
   }
  }
 }
 if(!anchor||!publicDoor||!places.length)throw Error('no public landing in '+d.district);
 const plans=Array.from(candidates.values()).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'en'));
 index.push([d.district,names.get(d.district),names.get(d.city),anchor[0],plans,places,old]);
}
if(index.length!==296)throw Error('incomplete map');
const data=gzipSync(JSON.stringify([pin.manifestDigest,index]),{level:9,mtime:0});
writeFileSync(dest,data.toString('base64'));
console.log(JSON.stringify({districts:index.length,bytes:data.length,digest:sha(data),
 residences:index.filter(r=>r[4].length).length,names:index.reduce((n,r)=>n+r[5].length+r[6].length,0)}));
