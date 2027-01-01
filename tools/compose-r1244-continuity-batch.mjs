// Static composition only: independent original-owner callback results are
// validated by the existing #2347 composer; no runtime/deployment/data API.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {composeR1244ReleaseBatch,r1244BatchPins} from './compose-r1244-release-batch.mjs';
const proof={
  "modern": {
    "sourceOnly": true,
    "module": "world63-map296-entry.mjs",
    "parent": "d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd",
    "candidate": "42856b1fa59448b4091d257b6921a95e27e05881b13b2c6cc917e32f3bc0b414",
    "assets": [
      {
        "name": "city2d-traffic.js",
        "parent": "998f52f0d9fb7e3dedc2d539b0b4cc14ed194f0dc6b102ef0786e7fe96794c02",
        "candidate": "c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380",
        "gzip": "df9823eba76ac72308ee860193811f4306c90e04bebe760057bdec7fff0e154b"
      },
      {
        "name": "city2d-npc-street-mobility.js",
        "parent": "dc12f170b18c146522760c20c0784b26582aae82eb8c7a0b8a88a9665ede33d2",
        "candidate": "526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df",
        "gzip": "277dc7993b1652aa3617f1b28cd3e9d245ca09e6f82a144450057c6ccfccfbc9"
      },
      {
        "name": "city2d-ambient-motion.js",
        "parent": "3ced8fdaa3c51772d5412a122b4983b99358cdaf4197c2c6ebbf8ccb4fd75560",
        "candidate": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
        "gzip": "ef8c4da475c9400a98cd87ff6c34b29463500ce1849a5c83638cef9d4bf4ff04"
      },
      {
        "name": "city2d.js",
        "parent": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
        "candidate": "b041820631a7edf2859305d0a13ef52825c2b059c0740ea7541ff5242ee629eb",
        "gzip": "270e96cb0c22574179d0897246d87b2de45b60d1cfffe762b62eea07e9e32e85"
      },
      {
        "name": "city2d-rebuild-session.js",
        "parent": "bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570",
        "candidate": "11c2c27af4b9287f4ac0c84d355c460b3e7291a5d60c92c3d978047edd3bd019",
        "gzip": "42978b370ba93e1c30e78948d28a644cce3c322292ed9aaf0dfce311dc034b93"
      },
      {
        "name": "city2d-rebuild-game.js",
        "parent": "07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55",
        "candidate": "74276f1141e49e97ff460793c6c2b627a756a0b77eb431fee56ef2085b026cbf",
        "gzip": "094a86707aa341386fa86d37e283576982b1980b423b4e2f869fc6d12b2ef786"
      }
    ],
    "exactInverse": true
  },
  "html": {
    "name": "open-world.html",
    "parent": "ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4",
    "candidate": "d1ae53ce991bdcde6c592fccce5009b8991cb244d7cd064d91f474bd137ef94b",
    "gzip": "497dcc3c78e749e21407fa20fe504d1f12237f8183e1c476ebc4b521adbf6613",
    "exactInverse": true
  },
  "roster": {
    "matches": 1,
    "header": "Content-Disposition: form-data; name=\"world63-map296-runtime.mjs\"; filename=\"world63-map296-runtime.mjs\"",
    "partCount": 71,
    "moduleBytes": 2212126,
    "oldSHA": "ceb91870b7d725ca3e505c230659f8211978264e2b71d0fbfaa4a228c946009d",
    "newSHA": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562",
    "inverse": true,
    "oldModuleMatch": 1
  }
};
const modern='world63-map296-entry.mjs',worker='worker.js',rosterModule='world63-map296-runtime.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const require=(ok,msg)=>{if(!ok)throw Error('R1244 continuity batch: '+msg)};
function parse(raw){const n=raw.indexOf('\r\n'),b=raw.slice(0,n),sep='\r\n'+b,parts=new Map();require(n>2&&n<=72&&/^--[A-Za-z0-9'()+_,.\\/:=?-]+$/.test(b),'multipart boundary');let offset=0;while(true){require(raw.startsWith(b,offset),'delimiter');const a=offset+b.length;if(raw.slice(a,a+2)==='--'){require(['','\r\n'].includes(raw.slice(a+2)),'trailer');break}require(raw.slice(a,a+2)==='\r\n','prefix');const h=raw.indexOf('\r\n\r\n',a),start=h+4,end=raw.indexOf(sep,start),headers=raw.slice(a,h),name=headers.match(/^Content-Disposition: form-data; name="([^"]+)"(?:; filename="([^"]+)")?\r?$/m);require(h>=0&&end>=start&&name&&!parts.has(name[1]),'part');if([modern,worker,rosterModule].includes(name[1]))require(name[1]===name[2]&&/^Content-Type: application\/javascript\+module\r?$/m.test(headers),'module MIME');parts.set(name[1],{start,end,body:raw.slice(start,end)});offset=end+2}return parts}
function swap(s,x,y){require(x&&s.split(x).length===2,'literal anchor');return s.replace(x,()=>y)}
function slot(s,name){const key='"/'+name+'":"';require(s.split(key).length===2,'slot '+name);const start=s.indexOf(key)+key.length,end=s.indexOf('"',start),packed=s.slice(start,end),bytes=Buffer.from(packed,'base64');require(bytes.toString('base64')===packed&&packed.startsWith('H4sIA'),'canonical gzip '+name);const raw=gunzipSync(bytes,{maxOutputLength:2*1024*1024}),text=raw.toString('utf8');require(Buffer.from(text,'utf8').equals(raw),'UTF8');return {packed,text}}
function replace(raw,parts,values){let next=raw;for(const [name,v]of [...values].sort((a,b)=>parts.get(b[0]).start-parts.get(a[0]).start)){const p=parts.get(name);next=next.slice(0,p.start)+v+next.slice(p.end)}return next}
export function composeR1244ContinuityBatch(raw,{modern:makeModern,statistics,composeLanding,landingEdges,composeRoster}={}){
 require([makeModern,statistics,composeLanding,landingEdges,composeRoster].every(x=>typeof x==='function'),'pinned callbacks');const original=parse(raw);require(original.size===71,'original module count');
 const base=composeR1244ReleaseBatch(raw,{modern:makeModern,statistics});require(base.proof.sourceOnly&&base.rollback(base.content)===raw,'base inverse');const stage=parse(base.content),out=new Map();let m=original.get(modern).body,w=original.get(worker).body;
 require(sha(m)===proof.modern.parent&&sha(w)===r1244BatchPins.modules[worker],'owner pins');
 for(const asset of proof.modern.assets){const name=asset.name,old=slot(original.get(modern).body,name);require(sha(old.text)===asset.parent,'asset parent');let candidate;
 if(name==='city2d-rebuild-session.js'||name==='city2d-rebuild-game.js'){candidate=composeLanding(name,old.text);require(slot(stage.get(modern).body,name).text===old.text,'unexpected overlapping base');}
 else {candidate=slot(stage.get(modern).body,name).text;if(name==='city2d.js'){const exact=composeLanding(name,old.text);require(exact!==old.text,'independent landing source');for(const [a,b]of landingEdges(name))candidate=swap(candidate,a,b);}}
 require(sha(candidate)===asset.candidate,'combined asset '+name);const packed=gzipSync(Buffer.from(candidate,'utf8'),{level:6});require(sha(packed)===asset.gzip,'candidate gzip '+name);m=swap(m,old.packed,packed.toString('base64'))}
 require(sha(m)===proof.modern.candidate,'combined modern owner');out.set(modern,m);
 const oldHtml=slot(w,proof.html.name);require(sha(oldHtml.text)===proof.html.parent,'HTML parent');require(composeLanding(proof.html.name,oldHtml.text)!==oldHtml.text,'independent HTML landing');let html=slot(stage.get(worker).body,proof.html.name).text;
 const edge='-current-activity-scene-v1-seal-stable-v2-ambient-bus-pace-v1-shared-door-v1"';html=swap(html,edge,edge.slice(0,-1)+'-ordinary-link-landing-map-retry-v1"');require(sha(html)===proof.html.candidate,'combined HTML');const zip=gzipSync(Buffer.from(html,'utf8'),{level:6});require(sha(zip)===proof.html.gzip,'HTML gzip');w=swap(w,oldHtml.packed,zip.toString('base64'));out.set(worker,w);
 const roster=original.get(rosterModule).body;require(sha(roster)===proof.roster.oldSHA,'roster parent');const newRoster=composeRoster(roster);require(sha(newRoster)===proof.roster.newSHA,'roster candidate');out.set(rosterModule,newRoster);const stats='world63-statistics-runtime.mjs';out.set(stats,stage.get(stats).body);
 const result=replace(raw,original,out),after=parse(result);require(after.size===71,'candidate module count');for(const [name,p]of original)require(after.get(name).body===(out.get(name)??p.body),'unrelated module changed');const pin=sha(result);const rollback=s=>{require(sha(s)===pin,'candidate changed');const restored=replace(s,parse(s),new Map([...out.keys()].map(n=>[n,original.get(n).body])));require(restored===raw,'exact multipart inverse');return restored};require(rollback(result)===raw,'rollback');return {content:result,rollback,proof:{sourceOnly:true,officialQa:false,releaseAuthorized:false,parts:71,changedModules:[...out.keys()],exactInverse:true}};
}
