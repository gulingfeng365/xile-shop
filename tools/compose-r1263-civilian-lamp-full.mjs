// Actual R1263 modern public-source-only packaging. No network or production writes.
import{stageR1263CivilianLampGeometry,originalR1263VehicleSlot}from'./compose-r1263-civilian-lamp-geometry.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
export const expectedR1263CivilianLampFull=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "metadata": {
    "versionId": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
    "deploymentId": "ea276459-809b-482b-b8ab-b68c22863c9c",
    "mainModule": "world63-map296-entry.mjs",
    "percentage": 100,
    "bindingCount": 91,
    "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
    "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
    "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
    "scriptEtag": "aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81",
    "keepOriginalAssets": true
  },
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "candidate": {
    "roster": "aa6a299881dfca542f58b078a4df57a5a61184cfedede9bd08fc30f15356ebba",
    "frame": "ea9aff78de6f96a002cedfdedb00d55e0e4c9f87b4226d52afd15c8a86b8d318",
    "framed": 36914648,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918668,
        "sha": "2ed1f05978962b6025ae36fb1744cefd70f0c2d211f91d43c50f61bc4e5f2b99"
      }
    ]
  },
  "leaf": {
    "original": "4b4ea26b8a2093bd2cddd7c424488cdd6379b962e867dda0fbc943f1f5daa1ce",
    "candidate": "9b5952470a5ede566bd0207e3e8e0cd8bc0ec6359a5a4eae3c5f7b39c09016d1",
    "start": 1946351,
    "end": 1963219,
    "originalEncodedSHA": "2802dc89759487818de235b0b35a47f0afb78f6c2e21e311258fc4d885a4d559",
    "candidateEncodedSHA": "f54d5fe7eb55ac6fbc7e74d8086eb5bf4b9d9d3b4e38f540d3e56ef2709f06af",
    "originalBytes": 32276,
    "candidateBytes": 35318
  },
  "parents": [
    {
      "name": "/city2d-highway.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r338"
      ]
    },
    {
      "name": "/city2d-art.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-armory-ui.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        null
      ]
    },
    {
      "name": "/city2d-combat-parking.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-npc-street-mobility.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-perspective.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        null
      ]
    },
    {
      "name": "/city2d-quay.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-incident.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-cab.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-boulevard.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-road-camera.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-traffic.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r338"
      ]
    },
    {
      "name": "/city2d-depot-bays.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-physical-bus.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-xuelin-bus.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-bus-schedule.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-regional-bus.js",
      "owner": "worker.js",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-transit.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-society.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner2-r149-pr71"
      ]
    },
    {
      "name": "/city2d-rebuild-link-tram.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner3-nation296"
      ]
    },
    {
      "name": "/city2d-rebuild-metro-view.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner3-nation296"
      ]
    },
    {
      "name": "/city2d-rebuild-metro.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner3-nation296"
      ]
    },
    {
      "name": "/city2d-rebuild-yard.js",
      "owner": "world63-map296-entry.mjs",
      "tags": [
        "w63owner3-nation296"
      ]
    }
  ],
  "unchangedModules": 71,
  "exactInverse": true,
  "modernPathNoStore": true,
  "priorPathNoStore": true,
  "signedBundleAndLinksUnchanged": true
});
const main=expectedR1263CivilianLampFull.metadata.mainModule;
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
export async function prepareR1263CivilianLampEntry(entry){
 const p=expectedR1263CivilianLampFull,old=originalR1263VehicleSlot(entry,'city2d-vehicles.js');
 ck(await sha(entry)==='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d'&&old.start===p.leaf.start&&old.end===p.leaf.end&&await sha(old.encoded)===p.leaf.originalEncodedSHA,'exact immutable modern owner/slot');
 const {source}=stageR1263CivilianLampGeometry(old.raw),replacement=await pack(source);
 ck(await sha(replacement)===p.leaf.candidateEncodedSHA,'exact packed candidate');
 const candidate=entry.slice(0,old.start)+replacement+entry.slice(old.end);
 ck(candidate.slice(0,old.start)+old.encoded+candidate.slice(old.start+replacement.length)===entry&&originalR1263VehicleSlot(candidate,'city2d-vehicles.js').raw===source&&await sha(candidate)===p.candidate.changed[0].sha&&enc.encode(candidate).length===p.candidate.changed[0].bytes,'complete entry inverse and exact candidate');
 return{entry:candidate,leaf:source};
}
async function summary(mods){
 const inputs=[...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')),rows=[];
 for(const [name,raw]of inputs){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}
 const headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;
 for(let i=0;i<rows.length;i++){const b=enc.encode(inputs[i][1]);frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}
 return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos};
}
export async function prepareR1263CivilianLampFull({originalModules,observed}){
 const p=expectedR1263CivilianLampFull,meta=p.metadata;
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.keys(meta).every(k=>observed?.[k]===meta[k]),'exact current R1263 metadata and module frame');
 const b=await summary(originalModules);ck(b.roster===p.original.roster&&b.frame===p.original.frame&&b.framed===p.original.framed,'exact actual original frame');
 const worker=originalModules.get('worker.js'),runtime=originalModules.get('world63-map296-runtime.mjs');
 ck(runtime.includes('mM={"Cache-Control":"private, no-store"')&&runtime.includes('async function w(Y,C,j,v){let H="/"+C.pathname.slice(f.prefix.length)')&&runtime.includes('Object.hasOwn(a,H)')&&runtime.includes('I.pathname="/world63-assets"+H,t.fetch(new Request(I,Y),j,v)'),'modern asset routing by pathname and no-store');
 ck(worker.includes('X1={"Cache-Control":"private, no-store"')&&worker.includes('new Response(E,{headers:{...X1,"Content-Security-Policy":B,"Content-Type":x+')&&worker.includes('p.pathname.startsWith(Hc)?"/"+p.pathname.slice(Hc.length)'),'unchanged prior asset pathway/no-store');
 const c=await prepareR1263CivilianLampEntry(originalModules.get(main)),modules=new Map(originalModules);modules.set(main,c.entry);
 const s=await summary(modules),changed=s.rows.filter((x,i)=>x.sha!==b.rows[i].sha);
 ck(s.roster===p.candidate.roster&&s.frame===p.candidate.frame&&s.framed===p.candidate.framed&&JSON.stringify(changed)===JSON.stringify(p.candidate.changed)&&[...modules].filter(([n,raw])=>n!==main&&raw===originalModules.get(n)).length===71,'full exact reassembly; only modern entry differs');
 return{modules,proof:p};
}
