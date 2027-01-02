// Standalone/optional combined source-only exact R1263 ordinary ambient turns.
import { measuredTurnEdits } from './stage-r1263-measured-turn-lifecycle.mjs';
import { prepareR1263VehicleCombined } from './compose-r1263-vehicle-combined.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};

const main='world63-map296-entry.mjs',ambient='city2d-ambient-motion.js',city='city2d.js';
const baseEntry='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',expectedAmbient='ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd',expectedEntry='a6a2db7c9da2ef6ea8b6a7d0cfa14d359d0a50a51eedcd488f46b6aa454856bd';
function ambientCache(s){const p="'./"+ambient+'?v=',tag='r1263-measured-turn-lifecycle-ed90dece800e',edits=[];let a=0;while((a=s.indexOf(p,a))>=0){const start=a+p.length,end=s.indexOf("'",start),old=s.slice(start,end);ck(/^[A-Za-z0-9.-]+$/.test(old)&&old.endsWith('-shared-door-v1'),'original ambient cache');edits.push({old,start,end,replacement:old+'-'+tag});a=end+1}ck(edits.length===2&&edits[0].old===edits[1].old,'same two real ambient edges');let out=s;for(const e of [...edits].reverse())out=out.slice(0,e.start)+e.replacement+out.slice(e.end);let inv=out;for(const e of edits){ck(inv.slice(e.start,e.start+e.replacement.length)===e.replacement,'inverse cache');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}ck(inv===s,'exact inverse city cache');return out}
async function stage(entry){const old=await unpack(getSlot(entry,ambient).encoded);ck(await sha(old)==='dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455','exact ambient original');let next=old;for(const e of measuredTurnEdits){ck(next.split(e.old).length===2,'unique ambient source');next=next.replace(e.old,e.replacement)}let inv=next;for(const e of [...measuredTurnEdits].reverse())inv=inv.replace(e.replacement,e.old);ck(inv===old&&await sha(next)===expectedAmbient,'exact ambient V2 and inverse');return next;}
async function replacePair(entry,a,c){const list=[{...getSlot(entry,ambient),next:a},{...getSlot(entry,city),next:c}].sort((a,b)=>b.start-a.start);for(const p of list){p.replacement=await pack(p.next);ck(await unpack(p.replacement)===p.next,'gzip inverse')};let out=entry;for(const p of list)out=out.slice(0,p.start)+p.replacement+out.slice(p.end);let inv=out;for(const p of [...list].reverse())inv=inv.slice(0,p.start)+p.encoded+inv.slice(p.start+p.replacement.length);ck(inv===entry,'whole packed inverse');return out}
export const exactAmbientFull=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "requiredMainModule": "world63-map296-entry.mjs",
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "results": [
    {
      "mode": "ambientOnly",
      "frame": "5d89157da8cf08b4fb011ed44b4101f914d2055630730b72d5ef96bd90c43e4e",
      "roster": "d3fceb1e8571ece9faf133e181b01f928aae2e829c2caf23dfb434fb48ca2722",
      "framed": 36916124,
      "changed": [
        {
          "name": "world63-map296-entry.mjs",
          "bytes": 2920144,
          "sha": "a6a2db7c9da2ef6ea8b6a7d0cfa14d359d0a50a51eedcd488f46b6aa454856bd"
        }
      ],
      "leaves": [
        {
          "name": "city2d-ambient-motion.js",
          "old": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
          "new": "ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd"
        },
        {
          "name": "city2d.js",
          "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
          "new": "90c1ed9fc19fad371eb4a7dba9581244f41f9142831472e0665d7fb8bb5ecd93"
        }
      ]
    },
    {
      "mode": "ambientAndVehicle",
      "frame": "632d760f28bf551d9bb81a970c6fd80132d887213aa71c04633040bea5601e34",
      "roster": "afceb5e1124e59b9fe402ea74ed41a21666090e98b24b404b96514b8858353fe",
      "framed": 36917456,
      "changed": [
        {
          "name": "world63-map296-entry.mjs",
          "bytes": 2921476,
          "sha": "10c957d2c9c97ea96d405adecb8a03f6d2d5e4e41e1fbba55ea4f397ea63cd88"
        }
      ],
      "leaves": [
        {
          "name": "city2d-ambient-motion.js",
          "old": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
          "new": "ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd"
        },
        {
          "name": "city2d.js",
          "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
          "new": "9e7b292d1d81bd2480dc1b65fb989267b81b41810b06e2466e44101434f06cec"
        },
        {
          "name": "city2d-steering.js",
          "old": "853c9e93d1f3e6e9956e9eab344ffdf0d20b706092ca991f4e9313770cbcaa16",
          "new": "e9f48095e390959441b42b20c3aef7ee9bb64c4a3900e9dc5609e99c4ec1fc0b"
        },
        {
          "name": "city2d-rebuild-vehicle-resume.js",
          "old": "798699137d565acf6014ce37048ff662b935c2681624917ef574cab4ceedd3f9",
          "new": "e46f4d78eca611b7840aa8eb1cc45498f5ba2250bc13dff1fa87aa5511dc5b6d"
        }
      ]
    }
  ]
});
export async function prepareR1263AmbientFull({originalModules,observed}){const v=await prepareR1263VehicleCombined({originalModules,observed});const orig=originalModules.get(main),vehicle=v.modules.get(main);ck(await sha(orig)===baseEntry,'exact original modern main');const amb=await stage(orig),oc=await unpack(getSlot(orig,city).encoded),vc=await unpack(getSlot(vehicle,city).encoded),a=await replacePair(orig,amb,ambientCache(oc)),b=await replacePair(vehicle,amb,ambientCache(vc));ck(await sha(a)===expectedEntry,'exact independently reviewed standalone #2759');
 const o=await summary(originalModules),results=[];for(const [mode,entry] of [['ambientOnly',a],['ambientAndVehicle',b]]){const mods=new Map(originalModules);mods.set(main,entry);const s=await summary(mods),changed=s.rows.filter((x,i)=>x.sha!==o.rows[i].sha);ck(changed.length===1&&changed[0].name===main,'71 other modules unchanged');const names=[ambient,city,...(mode==='ambientAndVehicle'?['city2d-steering.js','city2d-rebuild-vehicle-resume.js']:[])],leaves=await Promise.all(names.map(async n=>({name:n,old:await sha(await unpack(getSlot(orig,n).encoded)),new:await sha(await unpack(getSlot(entry,n).encoded))})));results.push({mode,frame:s.frame,roster:s.roster,framed:s.framed,changed,leaves});}
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:main,original:{frame:o.frame,roster:o.roster,framed:o.framed},results};ck(JSON.stringify(proof)===JSON.stringify(exactAmbientFull),'exact full independently pinned candidates');return{entries:{ambientOnly:a,ambientAndVehicle:b},proof};
}