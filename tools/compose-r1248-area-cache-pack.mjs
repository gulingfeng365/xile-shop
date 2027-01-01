import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
// Source-only R1248 packing and cache-edge preparation. No network, game,
// upload, deployment, credentials, signed map or production data writes.
export const areaPackPins=Object.freeze({
 entry:'a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8',
 worker:'d7afe5c0677eda26a712cf7f3291b23ea5321ecd8bff1a62af6b5ed5e598da85',
 access:'cd9a3425ec532b9ecf95a57a17c4018528be519842d9e1a103a93d08d75d1548',
 counter:'b06a1d5327a3fec931fb36c4d033febdc7e4491d8980be45d42c698f1cbd6936',
 game:'7e92fb8316f42f98481f05f3c85a5b4fc1c0ce2f19ebaec9e8aca04eb6b00ffc',
 city:'8b3b0c0ab593722e506943277d3e2d48d0f3bf646e7ea214e17fb98a152989f1',
 html:'bb5adde95c1a57affec2f984d4267a0d1255d7cc7eb3d2da93d8e3601e4fe5b3',
 housing:'d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d',
 accessCandidate:'4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5',
 counterCandidate:'5f2808d962495a6efe3c5ba007882bf41df0a3c507f5267e2f7a873c8af57838'
});
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(x,m)=>{if(!x)throw Error(m)};
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pinned=(x,h,label)=>{must(typeof x==='string'&&digest(h)&&sha(x)===h,'source SHA '+label);return x};
const pack=s=>gzipSync(Buffer.from(s),{level:9}).toString('base64');
function slot(owner,name,h){
 const key='"/'+name+'":"',i=owner.indexOf(key);
 must(i>=0&&owner.indexOf(key,i+key.length)<0,'unique packed slot '+name);
 const start=i+key.length,end=owner.indexOf('"',start),original=owner.slice(start,end);
 must(end>start&&/^H4sIA[A-Za-z0-9+/=]+$/.test(original),'gzip slot '+name);
 const bytes=Buffer.from(original,'base64');must(bytes.toString('base64')===original,'canonical packed slot');
 const text=gunzipSync(bytes,{maxOutputLength:16_000_000}).toString('utf8');
 pinned(text,h,name);return{name,start,end,original,text,sha:h};
}
function unique(source,from,to){
 const i=source.indexOf(from);must(i>=0&&source.indexOf(from,i+from.length)<0,'exact unique cache edge');
 return source.slice(0,i)+to+source.slice(i+from.length);
}
function result(source,edits){
 const candidate=edits.reduce((s,[a,b])=>unique(s,a,b),source);
 const rollback=next=>[...edits].reverse().reduce((s,[a,b])=>unique(s,b,a),next);
 must(rollback(candidate)===source,'cache edge inverse');
 return {candidate,sha:sha(candidate),edits:edits.map(x=>[...x]),rollback};
}
// Coordinator can use these on their independently verified exact shared
// game source if BOTH existing import edges still match, without replacing
// any functionality from other PRs. Optional explicit old URLs only when
// the coordinator has first verified their current source digest and edges.
export function advanceAreaGameCacheEdges(game,{expectedSha=areaPackPins.game,
 oldAccess='./city2d-rebuild-access.js?v=w63owner3-nation296',
 oldCounter='./city2d-rebuild-counter.js?v=w63owner3-nation296-store-counter-offer-v1'}={}){
 pinned(game,expectedSha,'game before cache-only edits');
 must(/^\.\/city2d-rebuild-access\.js\?v=[a-zA-Z0-9-]+$/.test(oldAccess)&&
      /^\.\/city2d-rebuild-counter\.js\?v=[a-zA-Z0-9-]+$/.test(oldCounter),'exact dependency URL');
 const a=oldAccess+'-building-net-room-'+areaPackPins.accessCandidate.slice(0,12);
 const c=oldCounter+'-building-net-room-'+areaPackPins.counterCandidate.slice(0,12);
 return result(game,[
  ["import {createStreetAccess} from '"+oldAccess+"';","import {createStreetAccess} from '"+a+"';"],
  ["import {createRebuildCounter,openRebuildCounter} from '"+oldCounter+"';","import {createRebuildCounter,openRebuildCounter} from '"+c+"';"]
 ]);
}
// The final combined game digest, not this standalone build's digest,
// names both original dynamic imports (normal and &retry=1).
export function advanceAreaCityCacheEdges(city,finalGameSha,{expectedSha=areaPackPins.city,
 oldSuffix='-park-confirmed-read-7e92fb8316f4'}={}){
 pinned(city,expectedSha,'city before cache-only edits');
 must(digest(finalGameSha)&&typeof oldSuffix==='string'&&oldSuffix.startsWith('-'),'game cache pin');
 const refs=[...city.matchAll(/import\('(\.\/city2d-rebuild-game\.js\?v=[^']+)'\)/g)].map(m=>m[1]);
 must(refs.length===2,'two actual game import edges');
 const base=refs.find(v=>!v.includes('&'));
 must(base&&base.endsWith(oldSuffix)&&refs.includes(base+'&retry=1'),'same original game import and retry');
 const next=base+'-building-net-room-'+finalGameSha.slice(0,12);
 return result(city,[
  ["import('"+base+"')","import('"+next+"')"],
  ["import('"+base+"&retry=1')","import('"+next+"&retry=1')"]
 ]);
}
export function advanceAreaHostCacheEdge(html,finalCitySha,{expectedSha=areaPackPins.html,
 oldSuffix='-typed-walk-8b3b0c0ab593'}={}){
 pinned(html,expectedSha,'modern HTML before cache-only edit');
 must(digest(finalCitySha)&&typeof oldSuffix==='string'&&oldSuffix.startsWith('-'),'city cache pin');
 const refs=[...html.matchAll(/<script type="module" src="(\/world63-assets\/city2d\.js\?v=[^"]+)"\s*><\/script>/g)];
 // Actual HTML has no extra script or guessed path. One exact module src.
 must(refs.length===1&&refs[0][1].endsWith(oldSuffix),'single verified modern entry script');
 const old=refs[0][1],next=old+'-building-net-room-'+finalCitySha.slice(0,12);
 return result(html,[[ 'src="'+old+'"','src="'+next+'"' ]]);
}
function edit(slot,newText){
 const encoded=pack(newText);
 must(gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')===newText,'exact candidate gzip');
 return {name:slot.name,start:slot.start,end:slot.end,original:slot.original,encoded,originalSha:slot.sha,candidateSha:sha(newText)};
}
function splice(owner,edits){
 let last=owner.length;
 for(const q of [...edits].sort((a,b)=>b.start-a.start)){
  must(q.end<=last&&q.start>=0&&q.start<q.end&&owner.slice(q.start,q.end)===q.original,'original disjoint slot '+q.name);
  owner=owner.slice(0,q.start)+q.encoded+owner.slice(q.end);last=q.start;
 }
 return owner;
}
function inverse(owner,edits){
 // Locate by original public asset names and exact candidate encoded bytes,
 // not stale offsets after preceding edits have changed lengths.
 for(const q of edits){
  const key='"/'+q.name+'":"';owner=unique(owner,key+q.encoded+'"',key+q.original+'"');
 }
 return owner;
}
export function areaLeafPackEdits(entry,composeArea){
 pinned(entry,areaPackPins.entry,'R1248 modern owner');
 const a=slot(entry,'city2d-rebuild-access.js',areaPackPins.access),
       c=slot(entry,'city2d-rebuild-counter.js',areaPackPins.counter);
 // New counter's housing dependency already exists in this exact modern
 // owner, same URL/version and unchanged signed-plan renderer.
 slot(entry,'city2d-rebuild-housing.js',areaPackPins.housing);
 must(typeof composeArea==='function','use merged #2393 composer');
 const candidate=composeArea({access:a.text,counter:c.text});
 pinned(candidate.access,areaPackPins.accessCandidate,'#2393 access');
 pinned(candidate.counter,areaPackPins.counterCandidate,'#2393 counter');
 must(candidate.exactInverse===true&&candidate.rollback({access:candidate.access,counter:candidate.counter}).access===a.text&&
  candidate.rollback({access:candidate.access,counter:candidate.counter}).counter===c.text,'#2393 exact inverse');
 const edits=[edit(a,candidate.access),edit(c,candidate.counter)];
 const owner=splice(entry,edits);
 must(inverse(owner,edits)===entry,'leaf-only owner exact inverse');
 return {edits,owner,sha:sha(owner),access:candidate.access,counter:candidate.counter,
  rollback:next=>inverse(next,edits)};
}
// Standalone exact-source proof only. When combining with other PRs use
// the two leaf edits + three cache-only functions above against THEIR
// final jointly verified code and compute the final content cache digests.
export function composeR1248AreaCachePack({entry,worker},composeArea){
 pinned(entry,areaPackPins.entry,'R1248 modern owner');pinned(worker,areaPackPins.worker,'R1248 worker owner');
 const leaf=areaLeafPackEdits(entry,composeArea),game=slot(entry,'city2d-rebuild-game.js',areaPackPins.game),
  city=slot(entry,'city2d.js',areaPackPins.city),html=slot(worker,'open-world.html',areaPackPins.html);
 const g=advanceAreaGameCacheEdges(game.text);
 const c=advanceAreaCityCacheEdges(city.text,g.sha);
 const h=advanceAreaHostCacheEdge(html.text,c.sha);
 const entryEdits=[...leaf.edits,edit(game,g.candidate),edit(city,c.candidate)],workerEdits=[edit(html,h.candidate)];
 const e=splice(entry,entryEdits),w=splice(worker,workerEdits);
 must(inverse(e,entryEdits)===entry&&inverse(w,workerEdits)===worker,'whole-owner exact inverse');
 return {entry:e,worker:w,entryEdits,workerEdits,exactInverse:true,
  sha:{entry:sha(e),worker:sha(w),access:areaPackPins.accessCandidate,counter:areaPackPins.counterCandidate,game:g.sha,city:c.sha,html:h.sha},
  sources:{access:leaf.access,counter:leaf.counter,game:g.candidate,city:c.candidate,html:h.candidate},
  rollback:({entry,worker})=>({entry:inverse(entry,entryEdits),worker:inverse(worker,workerEdits)})};
}
