// Exact R1018 combined #1907 + #1908 public assets. Offline preparation only.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {patches as pose,prepareAsset as checkedPose} from './r1018-registered-drive-gap-packed.mjs';
const road=JSON.parse(readFileSync(new URL('../../development/world63-r1018-actual-contact-stop-packed-patch.json',import.meta.url),'utf8'));
export const expected=JSON.parse(readFileSync(new URL('./r1018-contact-and-drive-gap-packed.json',import.meta.url),'utf8'));
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unique anchor missing');return s.replace(a,b)};
const apply=(s,p)=>p.reduce((v,[a,b])=>exact(v,a,b),s);
const reverse=(s,p)=>[...p].reverse().reduce((v,[a,b])=>exact(v,b,a),s);
function extract(source,name){
 const marker=JSON.stringify(name)+':"';
 if(source.split(marker).length!==2)throw Error('Unexpected unique embedded asset '+name);
 const start=source.indexOf(marker),i=start+marker.length,j=source.indexOf('"',i);
 return{token:source.slice(start,j+1),raw:gunzipSync(Buffer.from(source.slice(i,j),'base64')).toString('utf8')};
}
const encoded=(name,s)=>JSON.stringify(name)+':'+JSON.stringify(gzipSync(s,{level:9}).toString('base64'));
export function prepareMapEntry(entry,worker){
 if(sha(entry)!==expected.entry||sha(worker)!==expected.worker)throw Error('Unverified R1018 module base');
 const city='/city2d.js',ambient='/city2d-ambient-motion.js',online='/city2d-online.js';
 const originals={[city]:extract(entry,city),[ambient]:extract(entry,ambient),[online]:extract(worker,online)};
 if(entry.includes('"/city2d-online.js":"')||entry.lastIndexOf('"patched":{',entry.indexOf(originals[city].token))<0||entry.lastIndexOf('"patched":{',entry.indexOf(originals[ambient].token))<0)throw Error('Unexpected overlay');
 const results={};
 for(const n of [city,ambient,online]){
   const old=originals[n].raw,m=expected.out[n],r=road.assets.find(a=>a.asset===n)?.edits??[],p=pose[n]??[];
   if(sha(old)!==m.base)throw Error('Original mismatch '+n);
   const roadOnly=apply(old,r),poseOnly=p.length?checkedPose(n,old):old;
   if(r.length&&sha(roadOnly)!==m.road||p.length&&n!==online&&sha(poseOnly)!==m.pose)throw Error('Independent mismatch '+n);
   const candidate=apply(roadOnly,p);
   if(candidate!==apply(poseOnly,r)||sha(candidate)!==m.joint||reverse(reverse(candidate,p),r)!==old||reverse(reverse(candidate,r),p)!==old)throw Error('Combined inverse/commute mismatch '+n);
   results[n]={original:old,candidate};
 }
 const cityBlob=encoded(city,results[city].candidate)+','+encoded(online,results[online].candidate);
 const ambientBlob=encoded(ambient,results[ambient].candidate);
 const prepared=exact(exact(entry,originals[city].token,cityBlob),originals[ambient].token,ambientBlob);
 if(exact(exact(prepared,ambientBlob,originals[ambient].token),cityBlob,originals[city].token)!==entry)throw Error('Packed module inverse failed');
 return{prepared,results,originalEntry:entry,workerUnchanged:worker};
}
