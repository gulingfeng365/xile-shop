// Optional related visual mobility source artifact, same R1263 immutable baseline.
import { prepareR1263NativeDoorPhaseFull } from './compose-r1263-native-door-phase-full.mjs';
import { prepareR1263AmbientFull } from './compose-r1263-ambient-full.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};

const main='world63-map296-entry.mjs',ambient='city2d-ambient-motion.js',city='city2d.js';
function ambientCache(s){const p="'./"+ambient+'?v=',tag='r1263-measured-turn-lifecycle-ed90dece800e',edits=[];let a=0;while((a=s.indexOf(p,a))>=0){const start=a+p.length,end=s.indexOf("'",start),old=s.slice(start,end);ck(/^[A-Za-z0-9.-]+$/.test(old)&&old.endsWith('-shared-door-v1'),'original ambient cache');edits.push({old,start,end,replacement:old+'-'+tag});a=end+1}ck(edits.length===2&&edits[0].old===edits[1].old,'same two real ambient edges');let out=s;for(const e of [...edits].reverse())out=out.slice(0,e.start)+e.replacement+out.slice(e.end);let inv=out;for(const e of edits){ck(inv.slice(e.start,e.start+e.replacement.length)===e.replacement,'inverse cache');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}ck(inv===s,'exact inverse city cache');return out}
async function replacePair(entry,a,c){const list=[{...getSlot(entry,ambient),next:a},{...getSlot(entry,city),next:c}].sort((a,b)=>b.start-a.start);for(const p of list){p.replacement=await pack(p.next);ck(await unpack(p.replacement)===p.next,'gzip inverse')};let out=entry;for(const p of list)out=out.slice(0,p.start)+p.replacement+out.slice(p.end);let inv=out;for(const p of [...list].reverse())inv=inv.slice(0,p.start)+p.encoded+inv.slice(p.start+p.replacement.length);ck(inv===entry,'whole packed inverse');return out}

export const exactAmbientWalker=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "requiredMainModule": "world63-map296-entry.mjs",
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "candidate": {
    "roster": "21090ba95c87e1e9c6302c25c6e2acbecd7822814487559a7ef3f84ce007bcc3",
    "frame": "c1c0d6d4dd78b34f12e01db4de88dcb20df36235a55659fdedb2e846f208b501",
    "framed": 36919624,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2923188,
        "sha": "41d5db952de48e8d40235ce4d435dbd4f358a0064be47b215290f10eb0dd5c35"
      }
    ]
  },
  "city": "1acf4c96de25f1abecf4d505f5197adaada18f7d4f0d1502f17ac3ed3b546a8f",
  "ambient": "ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd",
  "packedInverse": true
});
export async function prepareR1263AmbientWalkerFull({originalModules,observed}){
const [walker,ambientOnly]=await Promise.all([prepareR1263NativeDoorPhaseFull({originalModules,observed}),prepareR1263AmbientFull({originalModules,observed})]);
const original=originalModules.get(main),w=walker.modules.get(main),a=ambientOnly.entries.ambientOnly,ambientLeaf=await unpack(getSlot(a,ambient).encoded),wc=await unpack(getSlot(w,city).encoded),oc=await unpack(getSlot(original,city).encoded);
ck(await sha(ambientLeaf)==='ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd','exact reviewed ambient');ck(await replacePair(original,ambientLeaf,ambientCache(oc))===a,'exact independently reviewed ambient-only and two cache edges');const combined=await replacePair(w,ambientLeaf,ambientCache(wc)),modules=new Map(walker.modules);modules.set(main,combined);
const before=await summary(originalModules),after=await summary(modules),changed=after.rows.filter((r,i)=>r.sha!==before.rows[i].sha);const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:main,original:{roster:before.roster,frame:before.frame,framed:before.framed},candidate:{roster:after.roster,frame:after.frame,framed:after.framed,changed},city:await sha(await unpack(getSlot(combined,city).encoded)),ambient:await sha(ambientLeaf),packedInverse:true};ck(JSON.stringify(proof)===JSON.stringify(exactAmbientWalker),'full exact source candidate');return{modules,proof};
}