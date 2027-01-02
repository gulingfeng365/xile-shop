// Source only. Immutable original Git geometry and previously measured rail evidence.
// No website runtime, movement, route permission, signing or write authorization.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const ck=(x,m)=>{if(!x)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex'),hash=x=>sha(JSON.stringify(x)+'\n'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const originalRef='3f8337f05e92cbd448813c92dc3ef54f8463a970',scopeRef='0b4d6b95ac81e90589fceb97eb73df13593e55dc',coverRef='8e8e0e1ec82795d3150d4aea514f100109aa6517',yardRef='a21888ea19d9ad04b8e63d0a4d12bfc0199d41b3';
const base='development/map-versioning/rebuild/review/evidence/',root=process.argv[2];
ck(root,'explicit checkout containing immutable Git refs required');
const git=(ref,path)=>execFileSync('git',['-C',root,'show',ref+':'+path],{maxBuffer:64*1024*1024});
const m=git(scopeRef,base+'canonical-native-rail-yard-publisher-component-v1/manifest.json');
ck(blob(m)==='8b7426a98784a4aabeba9f4376055e2689309ab7','exact scope manifest');const M=JSON.parse(m),sc=[];
ck(M.sourceOnly===true&&M.mayActivate===false&&M.allPending['metro/lines']===70&&M.states.length===12,'scope mismatch');
for(const s of M.states){const z=Buffer.from(git(scopeRef,base+'canonical-native-rail-yard-publisher-component-v1/'+s.path).toString().trim(),'base64'),b=gunzipSync(z);ck(sha(z)===s.gzipSHA&&sha(b)===s.rawSHA&&b.length===s.rawBytes,'state exact');const X=JSON.parse(b);for(const r of X.rows){const refs=r.otherRouteRefsPending.filter(q=>q[0]==='metro'&&q[1]==='lines');if(refs.length)sc.push({district:r.district,originalSHA:r.originalSHA,baseSHA:r.baseSHA,compactSHA:r.compactSHA,draftMaskSHA:r.draftMaskSHA,nativeOriginalMetroSHA:r.nativeOriginalMetroSHA,nativeYardProofRowSHA:r.nativeYardProofRowSHA,nativeCoverProofRowSHA:r.nativeCoverProofRowSHA,refs});}}
const cb=gunzipSync(Buffer.from([1,2].map(i=>git(coverRef,base+'native-rail-cover-final-candidate-v1/review.json.gzip.b64.part-'+i).toString().trim()).join(''),'base64')),yb=git(yardRef,base+'native-rail-yard-final-candidate-v1/review.json');
ck(sha(cb)==='f1a24ed86553d997bd0b411cb9162698d98c9c99dd10d441c85246476696f8ce'&&sha(yb)==='1a664ad5b83e6ca54d1d3006ec5bb3c739172ea3a18a87b91a4bb3e4510f436e','upstream exact proof');const C=JSON.parse(cb),Y=JSON.parse(yb);
const rows=[];
for(const s of sc){const c=C.rows.find(r=>r.district===s.district),y=Y.rows.find(r=>r.district===s.district);ck(c&&y&&hash(c)===s.nativeCoverProofRowSHA&&hash(y)===s.nativeYardProofRowSHA&&y.metroSHA===s.nativeOriginalMetroSHA&&c.originalDigest===s.originalSHA&&y.originalDigest===s.originalSHA&&c.candidateDigest===s.baseSHA&&y.candidateDigest===s.baseSHA&&y.exactEqual,'upstream actual row binding '+s.district);
const raw=git(originalRef,'development/map-versioning/rebuild/rail-map/districts/'+s.district+'.json'),x=JSON.parse(raw);ck(sha(raw)===s.originalSHA&&x.district===s.district&&hash(x.metro)===s.nativeOriginalMetroSHA&&x.metro.lines.length===y.originalLines,'original signed metro '+s.district);
const lines=[];for(const r of s.refs){const l=x.metro.lines[r[2]],p=c.rows.filter(q=>q.id===l.id);ck(hash(l)===r[3]&&p.length===1&&hash([l.track,...(l.returnTrack?[l.returnTrack]:[])])===p[0].trackSHA&&l.depthM===p[0].depthM&&!p[0].newOrWorse,'actual original line '+s.district);
lines.push({ordinal:r[2],recordSHA:r[3],id:l.id,trackSHA:p[0].trackSHA,depthM:l.depthM,stations:l.stations.map(q=>({id:q.id,point:q.point,plotId:q.plotId})),cover:p[0],surfaceAccessPending:s.draftMaskSHA!==null,formalRouteAuthority:null,fullSweptClearance:null,actualTravel:null});}
rows.push({...s,originalGitBlob:blob(raw),rows:lines});}
const r=rows.flatMap(x=>x.rows),out={format:'xl-native-original-line-locator-binding-v1',sourceOnly:true,mayActivate:false,signedMap:false,actualRailAuthority:null,fullSweptClearance:null,actualTravel:null,originalGitRef:originalRef,scopeProof:scopeRef,originalCoverProof:coverRef,originalYardProof:yardRef,counts:{districts:rows.length,refs:r.length,uniqueLines:new Set(r.map(x=>x.id)).size,maskedRefs:r.filter(x=>x.surfaceAccessPending).length,unmaskedRefs:r.filter(x=>!x.surfaceAccessPending).length,oldDeficit:r.filter(x=>x.cover.oldDeficit).length,currentDeficit:r.filter(x=>x.cover.newDeficit).length,newOrWorse:r.filter(x=>x.cover.newOrWorse).length},rows};
ck(out.counts.refs===70&&out.counts.uniqueLines===70&&hash(out)==='b130a90fca7940aa210dfb480fd01b336630f63701892455edeac6b8bbad32e5','exact review output mismatch');console.log(JSON.stringify(out));
