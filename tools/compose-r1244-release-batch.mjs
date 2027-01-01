// R1244 source-only batch composition, no network, file I/O or deployment.
// Both independent composers receive the ORIGINAL pinned module(s), never one
// another's changed worker. The caller retains the original release authority,
// current deployment check, binding manifest and each gameplay acceptance gate.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const worker='worker.js',modernOwner='world63-map296-entry.mjs',stat='world63-statistics-runtime.mjs';
export const r1244BatchPins=Object.freeze({
 activeVersion:'127ab292-267d-41a2-9dad-19140f3ecfc3',
 deployment:'5b32db3a-718c-48f4-8d37-fdc4d27ad3fe',
 worker:'xile-world63-official',
 modules:Object.freeze({
  'worker.js':'0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580',
  'world63-map296-entry.mjs':'d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd',
  'world63-statistics-runtime.mjs':'5e7d60aac5a957d399ced2612570feb89b66e52e88726afeccd4d7453295a34e'
 }),
 statisticsCandidate:'f757cdd4fa8f1bf9f36e1d4b18596c32b9b3ca5d4ab9b08d70560f808736e85e'
});
const modernAssets=[
  {
    "name": "city2d-traffic.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "998f52f0d9fb7e3dedc2d539b0b4cc14ed194f0dc6b102ef0786e7fe96794c02",
    "candidateSha": "c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380"
  },
  {
    "name": "city2d-npc-street-mobility.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "dc12f170b18c146522760c20c0784b26582aae82eb8c7a0b8a88a9665ede33d2",
    "candidateSha": "526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df"
  },
  {
    "name": "city2d-ambient-motion.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "3ced8fdaa3c51772d5412a122b4983b99358cdaf4197c2c6ebbf8ccb4fd75560",
    "candidateSha": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455"
  },
  {
    "name": "city2d.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
    "candidateSha": "5483d453118f9028af24b290c6cfbc30f1a63cac295aebc89bd91b0524523561"
  },
  {
    "name": "open-world.html",
    "owner": "worker.js",
    "originalSha": "ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4",
    "candidateSha": "7401c703494c0d1cbcce80c210cfdfa18298aa82f370a1a743a9cc181add857a"
  }
];
const legacyAssets=[
  {
    "name": "city2d.js",
    "owner": "worker.js",
    "originalSha": "04721cec65d9bc2b6569697cfe8168bf14033acaae575854402a81f0df5a4225",
    "candidateSha": "91d04819a321e971b7ecc41d174add3c4982cb37c4dc29398abd83675de84685"
  },
  {
    "name": "city2d-ambient-motion.js",
    "owner": "worker.js",
    "originalSha": "180783612a27a775f4049a023c175ee05b9b2195b1f844e88b69c135d139d150",
    "candidateSha": "dfec235f4fe4e85a6847c7c9e2e1bd9640d022b64f831ef30522d48658ed74c2"
  }
];
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const must=(v,m)=>{if(!v)throw Error('R1244 batch: '+m)};
function parts(raw){
 must(typeof raw==='string','multipart input');
 const e=raw.indexOf('\r\n'),boundary=raw.slice(0,e),separator='\r\n'+boundary,all=new Map();
 must(e>2&&e<=72&&/^--[A-Za-z0-9'()+_,.\/:=?-]+$/.test(boundary),'boundary');
 let at=0;
 for(;;){
  must(raw.startsWith(boundary,at),'delimiter');const k=at+boundary.length;
  if(raw.slice(k,k+2)==='--'){must(['','\r\n'].includes(raw.slice(k+2)),'trailer');break}
  must(raw.slice(k,k+2)==='\r\n','prefix');const h=raw.indexOf('\r\n\r\n',k+2);
  must(h>=0&&h-k<=8192,'header');
  const headers=raw.slice(k+2,h),n=headers.match(/^Content-Disposition: form-data; name="([^"]+)"(?:; filename="([^"]+)")?\r?$/m),start=h+4,end=raw.indexOf(separator,start);
  must(n&&!all.has(n[1])&&end>=start,'part');
  if(Object.hasOwn(r1244BatchPins.modules,n[1]))must(n[2]===n[1]&&/^Content-Type: application\/javascript\+module\r?$/m.test(headers),'owner MIME');
  all.set(n[1],{start,end,body:raw.slice(start,end)});at=end+2;
 }
 return all;
}
function splice(s,changes){
 let v=s,last=s.length;
 for(const x of [...changes].sort((a,b)=>b.start-a.start)){
  must(x.start>=0&&x.end>x.start&&x.end<=last&&s.slice(x.start,x.end)===x.before,'overlapping or wrong source interval');
  v=v.slice(0,x.start)+x.after+v.slice(x.end);last=x.start;
 }
 return v;
}
function asset(module,name,expected){
 const key='"/'+name+'":"',i=module.indexOf(key);
 must(i>=0&&module.indexOf(key,i+key.length)<0,'missing or duplicate '+name);
 const start=i+key.length,end=module.indexOf('"',start),packed=module.slice(start,end);
 must(end>start&&packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),'gzip '+name);
 const encoded=Buffer.from(packed,'base64');must(encoded.toString('base64')===packed,'noncanonical base64 '+name);
 const decoded=gunzipSync(encoded,{maxOutputLength:2*1024*1024});
 must(Buffer.from(decoded.toString('utf8'),'utf8').equals(decoded)&&createHash('sha256').update(decoded).digest('hex')===expected,'decoded UTF8 SHA '+name);
 return {start,end,packed};
}
function selectChanges(input,candidate,list){
 const chosen=new Map();
 for(const a of list){
  const original=asset(input[a.owner],a.name,a.originalSha),next=asset(candidate[a.owner],a.name,a.candidateSha);
  const edits=chosen.get(a.owner)??[];
  edits.push({start:original.start,end:original.end,before:original.packed,after:next.packed});chosen.set(a.owner,edits);
 }
 // Every independent composer must touch only its own selected encoded ranges.
 for(const [name,edited] of chosen)must(splice(input[name],edited)===candidate[name],'independent composer drift '+name);
 return chosen;
}
export function composeR1244ReleaseBatch(raw,{modern,statistics,legacy=null}={}){
 must(typeof modern==='function'&&typeof statistics==='function'&&(legacy===null||typeof legacy==='function'),'exact independent composer functions required');
 const originalParts=parts(raw);must(originalParts.size===71,'module manifest count');
 const verifyPackedCounts=t=>{for(const {name}of modernAssets){const needle='"/'+name+'":"';must(t.split(needle).length-1===(name==='open-world.html'?1:2),'unexpected owner asset occurrence '+name)}};
 verifyPackedCounts(raw);
 const input=Object.fromEntries(Object.entries(r1244BatchPins.modules).map(([name,pin])=>{
  const src=originalParts.get(name)?.body;must(typeof src==='string'&&sha(src)===pin,'original module pin '+name);return [name,src];
 }));
 const scope=Object.freeze({[worker]:input[worker],[modernOwner]:input[modernOwner]});
 const modernOutput=modern(scope);must(modernOutput?.modules&&typeof modernOutput.rollback==='function','modern output');
 const modernRestored=modernOutput.rollback(modernOutput.modules);
 must(modernRestored[worker]===input[worker]&&modernRestored[modernOwner]===input[modernOwner],'modern inverse');
 const selected=selectChanges(input,modernOutput.modules,modernAssets);
 if(legacy){
  // Directly invoke the independent #2346 exact original-worker composer.
  // Caller must separately verify the official ordinary legacy entrance.
  const old=legacy(input[worker]);must(typeof old?.candidate==='string'&&typeof old.rollback==='function'&&old.proof?.nativeExactCount===17&&old.proof?.knownVisualInverseCount===1,'legacy output');
  must(old.rollback(old.candidate)===input[worker],'legacy inverse');
  const changes=selectChanges(input,{[worker]:old.candidate},legacyAssets);
  selected.set(worker,[...(selected.get(worker)??[]),...changes.get(worker)]);
 }
 const st=statistics(input[stat]);must(st?.content&&sha(st.content)===r1244BatchPins.statisticsCandidate&&st.exactInverse===true&&st.sourceOnly===true,'statistics exact source');
 const modules=new Map([...selected].map(([name,edits])=>[name,splice(input[name],edits)]));modules.set(stat,st.content);
 const candidate=splice(raw,[...modules].map(([name,value])=>({...originalParts.get(name),before:input[name],after:value})));
 const candidateParts=parts(candidate);must(candidateParts.size===originalParts.size,'module count changed');
 verifyPackedCounts(candidate);
 for(const [name,p]of originalParts){const next=candidateParts.get(name);must(next&&next.body===(modules.get(name)??p.body),'unrelated part changed '+name)}
 const pin=sha(candidate);
 const rollback=proposal=>{must(typeof proposal==='string'&&sha(proposal)===pin,'candidate changed');const p=parts(proposal);const back=splice(proposal,[...modules].map(([name,value])=>({...p.get(name),before:value,after:input[name]})));must(back===raw,'exact multipart inverse');return back};
 must(rollback(candidate)===raw,'rollback verification');
 return Object.freeze({content:candidate,rollback,proof:Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,parts:71,
  changedModules:Object.freeze([...modules.keys()]),unchangedParts:71-modules.size,modern:true,statistics:true,legacy:!!legacy,exactInverse:true})});
}
