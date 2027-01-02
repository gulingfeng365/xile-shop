// Exact R1278 immutable modern entry, active own rental presentation only.
// Source-only, no network, no game, no deployment. Uses original #2917 V2.
import {createHash} from 'node:crypto';
import zlib from 'node:zlib';
import {stageActiveRentalPickupStatus} from '../../../tools/stage-r1278-active-rental-pickup-status.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex'),check=(ok,m)=>{if(!ok)throw Error(m)};
export const proof={
  "original": {
    "entry": "013f8b8e71d7c810e5d6228695c6f2082ff4eff13a2d99324531dbec39bb5973",
    "bytes": 2963876,
    "frame": "5e7478e30d49dd1d62b3379395ed71a4b708a02bcce207ace0d5a6e3cb804b80",
    "roster": "408706c62af417b5151c1f0c83457d42ed858a6ef3719aee3155e526761b4135",
    "framed": 36962553
  },
  "candidate": {
    "entry": "1f577954846ec3672f4f3041996efd1d36fedf06adb09f5117e0b27e56500766",
    "bytes": 2965380,
    "frame": "9a0de531b768656b840eb7f1d6ef88c553cb080a2f54d7fbb1977eb9617914ed",
    "roster": "75e0ecc5eb8cedff88751042574417da6a83b665fd39e1d556bcd2783c3f3a12",
    "framed": 36964057
  },
  "leaves": [
    {
      "name": "city2d-society.js",
      "oldRaw": "8be5677395b29613f89832b6ca3a87b372b7454ce6a0a20c934042ff2a8be390",
      "newRaw": "f2f42da3d7e3def9dfe281a0d0dc4824ce0901bb074c9101da3596055ec43af0",
      "oldBytes": 423677,
      "newBytes": 427603,
      "oldPacked": "8f36488c1bd0aea17b0cf4ec299d9af3f82d18203e199cb690194371ae331bf1",
      "newPacked": "dedc2fbd3abd94fce24cd75f7b86862760baf743f82ac44790c21354b0aa54ce"
    },
    {
      "name": "city2d.js",
      "oldRaw": "5a8cf79411dcccbfdcc60eaca004674e6b86373bb8ccb4f1b352a2c1865ca8c5",
      "newRaw": "672a849dbf36305797680e154bfb76e006651a9e1b3fa203153a6290da81abe3",
      "oldBytes": 1004056,
      "newBytes": 1004086,
      "oldPacked": "6983810ddf766d3f276573b6e3c998dd6f9395f4d6ce8ca4a7a227daacf34033",
      "newPacked": "76a398b0425b9a799efe09e5c321c35fd524296eaa31119f42ceb051656b1291"
    }
  ],
  "aliases": {
    "before": "./city2d-society.js?v=case-clock-1180-retail-1c997a6c3baa-recruitment-stride-market-v1-wage-reference-cd018590464e-compare-stable-67df89e57271-r1260-narrow-ui-73e470eceedc78da-native-door-phase-v1-r1263-trade-b3857c2a7f26-r1265-found-c3a33b25b591-r1265-market-70d50ebb82a5",
    "after": "./city2d-society.js?v=case-clock-1180-retail-1c997a6c3baa-recruitment-stride-market-v1-wage-reference-cd018590464e-compare-stable-67df89e57271-r1260-narrow-ui-73e470eceedc78da-native-door-phase-v1-r1263-trade-b3857c2a7f26-r1265-found-c3a33b25b591-r1265-market-70d50ebb82a5-r1278-rental-f2f42da3d7e3def9"
  }
};
const slots=s=>new Map([...s.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const unzip=s=>zlib.gunzipSync(Buffer.from(s,'base64')).toString(),zip=async s=>Buffer.from(await new Response(new Blob([Buffer.from(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64');
const exact=(s,a,b)=>{check(s.split(a).length===2,'unique exact source');return s.replace(a,b)};
const sub=(s,n,a,b)=>exact(s,'"'+"/"+n+'":"'+a+'"','"'+"/"+n+'":"'+b+'"');
export async function stageR1278ActiveRentalFull(original){
 check(typeof original==='string'&&Buffer.byteLength(original)===proof.original.bytes&&hash(original)===proof.original.entry,'wrong actual R1278 parent');
 const old=slots(original);check(old.size===183,'183 assets');
 const rawSoc=unzip(old.get('city2d-society.js')),rawCity=unzip(old.get('city2d.js'));
 const nextSoc=stageActiveRentalPickupStatus(rawSoc,'active'),nextCity=exact(rawCity,proof.aliases.before,proof.aliases.after);
 const newSoc=await zip(nextSoc),newCity=await zip(nextCity);
 for(const [i,n,a,b,gzip] of [[0,'city2d-society.js',rawSoc,nextSoc,newSoc],[1,'city2d.js',rawCity,nextCity,newCity]]){
  const p=proof.leaves[i];check(n===p.name&&hash(a)===p.oldRaw&&hash(b)===p.newRaw&&Buffer.byteLength(a)===p.oldBytes&&Buffer.byteLength(b)===p.newBytes&&hash(old.get(n))===p.oldPacked&&hash(gzip)===p.newPacked,'leaf pins');
 }
 const candidate=sub(sub(original,'city2d-society.js',old.get('city2d-society.js'),newSoc),'city2d.js',old.get('city2d.js'),newCity);
 check(hash(candidate)===proof.candidate.entry&&Buffer.byteLength(candidate)===proof.candidate.bytes&&
   sub(sub(candidate,'city2d.js',newCity,old.get('city2d.js')),'city2d-society.js',newSoc,old.get('city2d-society.js'))===original&&
   exact(nextCity,proof.aliases.after,proof.aliases.before)===rawCity,'complete inverse');
 const after=slots(candidate);check(after.size===old.size&&[...old].filter(([n,a])=>after.get(n)!==a).map(([n])=>n).sort().join(',')==='city2d-society.js,city2d.js','exact two packed JS');
 return {entry:candidate,rawSoc,rawCity,nextSoc,nextCity}
}
