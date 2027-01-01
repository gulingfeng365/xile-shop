// Exact source-only R1244 modern entry owner combination. No runtime,
// production write, HTML, worker replacement, binding, data or deploy action.
import { createHash } from 'node:crypto';
import { gzipSync,gunzipSync } from 'node:zlib';

const ENTRY='world63-map296-entry.mjs',WORKER='worker.js';
const sha=value=>createHash('sha256').update(value).digest('hex');
const need=(ok,msg)=>{if(!ok)throw Error('R1244 modern owner: '+msg)};
const freezePlan=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freezePlan(x);Object.freeze(v)}return v};
export const exactR1244ModernEntryPin=freezePlan({
  "parent": "d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd",
  "worker": "0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580",
  "candidate": "32a295d32c5470961192c9074f02d32995149c2cd6a94dc9131c3c024ffc0c21",
  "length": 2860293,
  "bundle": "51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0",
  "slots": [
    {
      "name": "city2d-traffic.js",
      "original": "998f52f0d9fb7e3dedc2d539b0b4cc14ed194f0dc6b102ef0786e7fe96794c02",
      "candidate": "c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380",
      "gzipParent": "5a8455246056f21f243445eaf3598fc3f2902453774cb3adcf000af5357b47fb",
      "gzipCandidate": "df9823eba76ac72308ee860193811f4306c90e04bebe760057bdec7fff0e154b"
    },
    {
      "name": "city2d-npc-street-mobility.js",
      "original": "dc12f170b18c146522760c20c0784b26582aae82eb8c7a0b8a88a9665ede33d2",
      "candidate": "526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df",
      "gzipParent": "dcfee3e615118bd67317b95bc96ac553147602324db206096459d6845695c5c4",
      "gzipCandidate": "277dc7993b1652aa3617f1b28cd3e9d245ca09e6f82a144450057c6ccfccfbc9"
    },
    {
      "name": "city2d-ambient-motion.js",
      "original": "3ced8fdaa3c51772d5412a122b4983b99358cdaf4197c2c6ebbf8ccb4fd75560",
      "candidate": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
      "gzipParent": "1ca0513acd350e0c7eeecfdf9065985cea683952e42035ab10d7232465febbc9",
      "gzipCandidate": "ef8c4da475c9400a98cd87ff6c34b29463500ce1849a5c83638cef9d4bf4ff04"
    },
    {
      "name": "city2d.js",
      "original": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
      "candidate": "ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4",
      "gzipParent": "51282fdff2dbe471b4aa6d7823e98ec6072b8d89460befe0d4071b9bc142f02a",
      "gzipCandidate": "ba60abdf13a3c07969cc971893b1c41d7e619ef6ebb546c94decf3fd4b05be53"
    },
    {
      "name": "city2d-rebuild-session.js",
      "original": "bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570",
      "candidate": "f60586aac77d11054d4b0c5f4ba3155f037297dcc412953df913427db1691eda",
      "gzipParent": "5c953b3be0be94854efaef614d8caed63649c3be1ba5a06c85afbfc349d0aa0a",
      "gzipCandidate": "4242bee01a436de71237a7a3ad134f6f66d31c6086912152eb29a42aea402e12"
    },
    {
      "name": "city2d-rebuild-game.js",
      "original": "07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55",
      "candidate": "71680ac45f82eec86174c0560f9d1aa70abb15bdd75410f7843094c43df0c0aa",
      "gzipParent": "142589b293b588b15bef52d60b251242944e4a4bc8cccd0bf14248e651335a69",
      "gzipCandidate": "b580ab7ff4ac20f746b4e58775a1301a4df8b85fdb8ff29b85d75c4ac315088c"
    },
    {
      "name": "city2d-rebuild-population.js",
      "original": "855976367fb2370fb9d204f5f3e10cde91a8d639afd977a34dde42ad05a5949c",
      "candidate": "6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628",
      "gzipParent": "43f6da9f98c87acddfcbcc9d6e7180d2d32a6b808fd63ab3f434f01929132b99",
      "gzipCandidate": "0bbaa81b18d2cab0f4612ecf22d5c4c3d46913c69d0e2704dcadaa3256c1c2e5"
    },
    {
      "name": "city2d-society.js",
      "original": "f44d1c2716b5ee9391db163139a8d9abb6a4cad92d6fb09b1df01e2c80f8120c",
      "candidate": "88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581",
      "gzipParent": "9c7c99b21ae852e58e7a8940c363ad572d083f15611af7b8be8093c3e94f8fd3",
      "gzipCandidate": "43cc8ed5ece8bf428a920a7f3a059d75138e00403de0c3bb63dd1e7752c351f8"
    }
  ]
});
const hostEdges=freezePlan([
  [
    "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1'",
    "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1'"
  ],
  [
    "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1&retry=1'",
    "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1&retry=1'"
  ],
  [
    "city2d-society.js?v=case-clock-1180'",
    "city2d-society.js?v=case-clock-1180-retail-88000c2b301e'"
  ]
]);
function slot(owner,name){
  const key='"/'+name+'":"',at=owner.indexOf(key),start=at+key.length,end=owner.indexOf('"',start);
  need(at>=0&&owner.indexOf(key,at+1)<0&&end>start,'unique slot '+name);
  const packed=owner.slice(start,end);
  need(packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),'gzip format '+name);
  const zip=Buffer.from(packed,'base64');
  need(zip.toString('base64')===packed,'canonical base64 '+name);
  const bytes=gunzipSync(zip,{maxOutputLength:4*1024*1024}),text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  need(Buffer.from(text,'utf8').equals(bytes),'UTF-8 source '+name);
  return {name,start,end,packed,text,hash:sha(bytes),gzip:sha(zip)};
}
function bundle(owner){
  const key='"bundle":',at=owner.indexOf(key),start=at+key.length,end=owner.indexOf(',"bundleDigest":',start);
  need(at>=0&&owner.indexOf(key,at+1)<0&&end>start,'signed bundle');
  const text=owner.slice(start,end);
  need(sha(JSON.stringify(JSON.parse(text))+'\n')===exactR1244ModernEntryPin.bundle,'signed bundle digest');
  return text;
}
function replaceOnce(text,from,to){
  const i=text.indexOf(from);
  need(i>=0&&text.indexOf(from,i+1)<0,'unique source/pack anchor');
  return text.slice(0,i)+to+text.slice(i+from.length);
}
// Caller supplies the already reviewed callbacks from #2341, #2362 (with
// #2355), #2360 and #2358. Their exact original and final pins are all checked
// here. No callback result for HTML/worker is ever returned or committed.
export function composeR1244ModernEntryOwner(original,originalWorker,{
  composeBus,composeMetro,composeStreet,composeStreetImport,composeRetail
}={}){
  need(typeof original==='string'&&sha(original)===exactR1244ModernEntryPin.parent,'exact owner original');
  need(typeof originalWorker==='string'&&sha(originalWorker)===exactR1244ModernEntryPin.worker,'exact existing worker proof input');
  for(const cb of [composeBus,composeMetro,composeStreet,composeStreetImport,composeRetail])need(typeof cb==='function','required source callback');
  const sealed=bundle(original),bus=composeBus({[ENTRY]:original,[WORKER]:originalWorker});
  const retail=composeRetail(original);
  need(bus?.proof?.exactInverse&&bus?.modules&&bus.rollback(bus.modules)[ENTRY]===original,'bus exact owner inverse');
  need(retail?.proof?.exactModuleInverse&&retail.rollback(retail.candidate)===original,'retail exact owner inverse');
  const busNames=new Set(['city2d-traffic.js','city2d-npc-street-mobility.js','city2d-ambient-motion.js','city2d.js']);
  const changes=[];
  for(const p of exactR1244ModernEntryPin.slots){
    const old=slot(original,p.name);
    need(old.hash===p.original&&old.gzip===p.gzipParent,'original slot '+p.name);
    let source;
    if(busNames.has(p.name)){
      source=slot(bus.modules[ENTRY],p.name).text;
      if(p.name==='city2d.js'){
        // Three disjoint host edges: both initial/retry game imports, and
        // the actual society import. Bus source already updated its own edges.
        for(const [a,b] of hostEdges)source=replaceOnce(source,a,b);
      }
    }else if(p.name==='city2d-rebuild-session.js'||p.name==='city2d-rebuild-game.js'){
      source=composeMetro(p.name,old.text,{withLink:true});
      if(p.name==='city2d-rebuild-game.js')source=composeStreetImport(source);
    }else if(p.name==='city2d-rebuild-population.js')source=composeStreet(old.text);
    else if(p.name==='city2d-society.js')source=slot(retail.candidate,p.name).text;
    else throw Error('unexpected asset');
    need(typeof source==='string'&&sha(source)===p.candidate,'final exact source '+p.name);
    const zip=gzipSync(Buffer.from(source,'utf8'),{level:6});
    need(sha(zip)===p.gzipCandidate,'final exact gzip '+p.name);
    changes.push({name:p.name,before:old.packed,after:zip.toString('base64')});
  }
  let result=original;
  for(const c of changes)result=replaceOnce(result,c.before,c.after);
  need(sha(result)===exactR1244ModernEntryPin.candidate&&result.length===exactR1244ModernEntryPin.length,'combined owner');
  need(bundle(result)===sealed,'signed bundle original bytes');
  for(const p of exactR1244ModernEntryPin.slots){
    const s=slot(result,p.name);
    need(s.hash===p.candidate&&s.gzip===p.gzipCandidate,'final candidate readback '+p.name);
  }
  const rollback=next=>{
    need(typeof next==='string'&&sha(next)===exactR1244ModernEntryPin.candidate,'rollback candidate');
    for(const c of [...changes].reverse())next=replaceOnce(next,c.after,c.before);
    need(next===original&&bundle(next)===sealed,'owner exact inverse');
    return next
  };
  need(rollback(result)===original,'exact owner inverse');
  return {candidate:result,rollback,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,module:ENTRY,changedSlots:changes.length,exactSignedBundle:true,exactModuleInverse:true,parentSha256:exactR1244ModernEntryPin.parent,candidateSha256:exactR1244ModernEntryPin.candidate})};
}
