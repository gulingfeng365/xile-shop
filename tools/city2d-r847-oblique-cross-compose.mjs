// Exact packed same-authority pedestrian crossing patch. No upload, data write,
// new permissions, or formal route authority. All 66 signed geometry assets
// are explicitly byte-preserved and every changed import ancestor is versioned.
const patches=[
  [
    "// an unmarked lane just because a parked/moving actor masks that crossing.\nexport function localMarkedCrossing(from,target,{roadPlace,groundPassable,edgePassable}){\n const dx=target[0]-from[0],dy=target[1]-from[1],span=Math.hypot(dx,dy);\n if(!Number.isFinite(span)||span<96||span>420||roadPlace(...from)!=null||\n  Math.min(Math.abs(dx),Math.abs(dy))>Math.max(Math.abs(dx),Math.abs(dy))*.22)return null;\n const measure=path=>{\n  let road=0,zebra=0,a=from;\n  for(const b of path){",
    "// an unmarked lane just because a parked/moving actor masks that crossing.\nexport function localMarkedCrossing(from,target,{roadPlace,groundPassable,edgePassable}){\n const dx=target[0]-from[0],dy=target[1]-from[1],span=Math.hypot(dx,dy);\n if(!Number.isFinite(span)||span<96||span>420||roadPlace(...from)!=null)return null;\n const oblique=Math.min(Math.abs(dx),Math.abs(dy))>Math.max(Math.abs(dx),Math.abs(dy))*.22;\n if(oblique&&roadPlace(...target)!=null)return null;\n const measure=path=>{\n  let road=0,zebra=0,a=from;\n  for(const b of path){"
  ],
  [
    "  return m.zebra>=Math.max(24,direct*.65)&&m.road+12<direct\n };\n const clear=(path,edge)=>path.every((p,i)=>edge(...(i?path[i-1]:from),...p));\n const horizontal=Math.abs(dx)>=Math.abs(dy),dir=Math.sign(horizontal?dx:dy);\n let proved=false;\n // A two-unit curb-side shift can clear a fixed planter/stone without",
    "  return m.zebra>=Math.max(24,direct*.65)&&m.road+12<direct\n };\n const clear=(path,edge)=>path.every((p,i)=>edge(...(i?path[i-1]:from),...p));\n // A diagonal destination on the opposite pavement previously skipped this\n // entire marked-crossing guard (and could fall through to an unmarked road).\n // Try both physical axes, but only in the bounded local crossing envelope.\n // A candidate must have dry approach and exit along the two pavements,\n // a continuous surveyed zebra, and the same swept static/dynamic checks.\n if(oblique){\n  const choices=[];\n  for(const horizontal of [Math.abs(dx)>=Math.abs(dy),Math.abs(dx)<Math.abs(dy)]){\n   const side=horizontal?1:0,axis=1-side;\n   const low=Math.min(from[side],target[side]),high=Math.max(from[side],target[side]);\n   const midpoint=(from[axis]+target[axis])/2;\n   // Sample the actual paint bands, group adjacent samples, and test the\n   // centre before edges. Never let repeated samples of one band exhaust\n   // every candidate before another open crossing is considered.\n   let band=[];\n   const flush=()=>{\n    if(!band.length)return;\n    const middle=band[Math.floor(band.length/2)];\n    for(const value of new Set([middle,band[0],band.at(-1)])){\n     const entry=[...from],exit=[...target];entry[side]=exit[side]=value;\n     choices.push({entry,exit,score:Math.abs(value-from[side])+Math.abs(value-target[side])+Math.abs(dx)+Math.abs(dy)});\n    }\n    band=[];\n   };\n   const sideOffset=96;\n   for(let value=low-sideOffset;value<=high+sideOffset;value+=4){\n    const p=horizontal?[midpoint,value]:[value,midpoint];\n    if(roadPlace(...p)==='zebra')band.push(value);else flush();\n   }flush();\n  }\n  choices.sort((a,b)=>a.score-b.score);\n  let known=false;\n  for(const {entry,exit} of choices.slice(0,24)){\n   if(roadPlace(...entry)!=null||roadPlace(...exit)!=null)continue;\n   const path=[entry,exit,target].filter((p,i,a)=>p[0]!== (i?a[i-1][0]:from[0])||p[1]!== (i?a[i-1][1]:from[1]));\n   const m=measure(path);\n   // Refuse a path that merely touches stripes while cutting traffic on\n   // another leg. Small curb classification margins only (same policy as\n   // the ordinary roadside marked-crossing branch).\n   if(m.zebra<Math.max(24,direct*.65)||m.road>Math.min(12,m.zebra*.08))continue;\n   if(!clear(path,groundPassable))continue;\n   known=true;\n   if(clear(path,edgePassable))return {path,waiting:false};\n  }\n  return known?{path:null,waiting:true}:null;\n }\n const horizontal=Math.abs(dx)>=Math.abs(dy),dir=Math.sign(horizontal?dx:dy);\n let proved=false;\n // A two-unit curb-side shift can clear a fixed planter/stone without"
  ]
];
export const signedHousing66=[
  "/city2d-alignment.js",
  "/city2d-associations.js",
  "/city2d-atlas.js",
  "/city2d-boulevard.js",
  "/city2d-catalog.js",
  "/city2d-cities.js",
  "/city2d-coachwork.js",
  "/city2d-corridors.js",
  "/city2d-depot-title.js",
  "/city2d-development.js",
  "/city2d-district-infill-geography.js",
  "/city2d-district-infill-manifest.js",
  "/city2d-district-infill-polygons.js",
  "/city2d-district-infill.js",
  "/city2d-drive-ground.js",
  "/city2d-engine.mjs",
  "/city2d-farm-sites.js",
  "/city2d-fleet.js",
  "/city2d-g102-cabin.js",
  "/city2d-geometry.js",
  "/city2d-grid.js",
  "/city2d-hubs.js",
  "/city2d-institutions.js",
  "/city2d-jobs.js",
  "/city2d-junction.js",
  "/city2d-landscape.js",
  "/city2d-law.js",
  "/city2d-market.js",
  "/city2d-nation-data.js",
  "/city2d-nation.js",
  "/city2d-national-cover.js",
  "/city2d-network.js",
  "/city2d-parcels.js",
  "/city2d-projection.js",
  "/city2d-rail-cover.js",
  "/city2d-rail-land.js",
  "/city2d-rail-resume.js",
  "/city2d-rail-time.js",
  "/city2d-reading.js",
  "/city2d-region.js",
  "/city2d-residential-units.js",
  "/city2d-roam.js",
  "/city2d-rural-district-shard-loader.js",
  "/city2d-rural-existing-manifest.js",
  "/city2d-rural-existing.js",
  "/city2d-rural-family-interior.js",
  "/city2d-rural-feeder-manifest.js",
  "/city2d-rural-feeder-mount.js",
  "/city2d-rural-feeder.js",
  "/city2d-rural-housing-manifest.js",
  "/city2d-rural-housing-mount.js",
  "/city2d-rural-housing.js",
  "/city2d-rural-interior.js",
  "/city2d-rural-parcel-mount.js",
  "/city2d-rural-shard-index.js",
  "/city2d-rural-terrain-gate.js",
  "/city2d-schools.js",
  "/city2d-service.js",
  "/city2d-streets.js",
  "/city2d-territories.js",
  "/city2d-towers.js",
  "/city2d-traffic-panic.js",
  "/city2d-traffic.js",
  "/city2d-vehicle-lights.js",
  "/city2d-vehicles.js",
  "/city2d-works.js"
];
const targets={
 '/city2d-journey-guide.js':[],
 '/city2d-routine.js':['city2d-journey-guide.js'],
 '/city2d-traffic-clock.js':['city2d-journey-guide.js'],
 '/city2d-transit.js':['city2d-traffic-clock.js'],
 '/city2d-society.js':['city2d-traffic-clock.js'],
 '/city2d.js':['city2d-journey-guide.js','city2d-routine.js','city2d-traffic-clock.js','city2d-transit.js','city2d-society.js'],
 '/open-world.html':['city2d.js']
};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const unpack=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
async function pack(s){const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=8192)b+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(b)}
export const r845ObliqueCrossPin={
  "mainSha": "07051553bca5620c78a9afbaa5b3c7805246e3ba64addf98b40c75ddb2cde9a4",
  "assetCount": 267,
  "assets": {
    "/city2d-journey-guide.js": "4be610e06815fdc4c5e04dd17d60f20f39e0d4cb8b0f96b5308a9987c5ba1c3e",
    "/city2d-routine.js": "2a60e816ac1b91ba8b5b1ee56936805d199ede72dfaefc3488d0472652cd9013",
    "/city2d.js": "ff2822947889727ce89df8ad6210e608c0ce0edc8afa31f7b9b4aec6fbbaf57c",
    "/city2d-traffic-clock.js": "e16efe6909ed6fe94b7b0318be7d64da01a75b5e297ca3c50ddf65525398bdf4",
    "/city2d-transit.js": "db3a679bbf77c23fc7b8c3820a0d6402e66edce8de1fca0f0a398829dfb6e466",
    "/city2d-society.js": "6a35f682ffab86e1b7eab83980a4745c0639b065ebeb7eaf0ffff40e7e42a185",
    "/open-world.html": "d998a6c868b19c90adacd997643b48024b71219fbd6568b64e29cb30f7a4dd19"
  }
};
export async function composeObliqueCross(main,pin=r845ObliqueCrossPin){
 if(await sha(main)!==pin.mainSha)throw Error('wrong packed baseline');
 const re=/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g,assets=[...main.matchAll(re)];
 if(assets.length!==pin.assetCount||new Set(assets.map(a=>a[1])).size!==assets.length)throw Error('asset inventory invalid');
 const paths=Object.keys(targets),byPath=new Map(assets.map(a=>[a[1],a]));
 if(paths.some(p=>signedHousing66.includes(p))||signedHousing66.length!==66||signedHousing66.some(p=>!byPath.has(p)))throw Error('signed geometry conflict');
 let candidate=main;const changed=[],proof={};
 for(const path of paths){const old=byPath.get(path);if(!old)throw Error('missing '+path);const src=await unpack(old[2]);if(await sha(src)!==pin.assets[path])throw Error('wrong asset '+path);let next=src;const inverse=[];
 if(path==='/city2d-journey-guide.js'){for(const[a,b]of patches){if(next.split(a).length!==2)throw Error('guide anchor');next=next.replace(a,b);inverse.push([a,b])}}
 for(const name of targets[path]){const re=new RegExp(name.replace(/[.]/g,'\\.')+'\\?v=[^"\\\'\\s;<>]+','g');const hits=[...next.matchAll(re)];if(hits.length!==1)throw Error(path+' cache '+name+' count '+hits.length);const a=hits[0][0],b=a+'-obliqueCross1340';next=next.replace(a,b);inverse.push([a,b])}
 let inv=next;for(const[a,b]of inverse.slice().reverse()){if(inv.split(b).length!==2)throw Error(path+' source inverse');inv=inv.replace(b,a)}if(inv!==src)throw Error('source inverse '+path);
 const gz=await pack(next);if(await unpack(gz)!==next)throw Error('gzip mismatch');const entry=old[0].replace(old[2],gz);if(candidate.split(old[0]).length!==2)throw Error('packed anchor '+path);candidate=candidate.replace(old[0],entry);changed.push([old[0],entry]);proof[path]={before:await sha(src),after:await sha(next),sourceInverse:true,cacheRefs:targets[path]};
 }
 let inv=candidate;for(const[a,b]of changed.slice().reverse()){if(inv.split(b).length!==2)throw Error('packed inverse');inv=inv.replace(b,a)}if(inv!==main)throw Error('full packed inverse mismatch');
 const newAssets=[...candidate.matchAll(re)],newMap=new Map(newAssets.map(a=>[a[1],a]));
 if(newAssets.length!==assets.length||newMap.size!==byPath.size)throw Error('inventory changed');
 const untouched=assets.filter(a=>!paths.includes(a[1]));if(untouched.some(a=>newMap.get(a[1])?.[2]!==a[2]))throw Error('untouched bytes mutated');
 const signedProof=[];for(const p of signedHousing66){const a=byPath.get(p),b=newMap.get(p);if(a[2]!==b[2])throw Error('signed compressed bytes changed '+p);const source=await unpack(a[2]);const sourceAfter=await unpack(b[2]);if(source!==sourceAfter)throw Error('signed raw source changed '+p);signedProof.push({path:p,gzipSha:await sha(a[2]),sourceSha:await sha(source)})}
 return {candidate,proof:{mainBefore:pin.mainSha,mainAfter:await sha(candidate),assets:proof,assetCount:assets.length,unchanged:untouched.length,signedHousing66:{count:signedProof.length,byteIdentical:true,digest:await sha(JSON.stringify(signedProof)),assets:signedProof},inverse:true}};
}

export const r847ObliqueCrossPin={
  "mainSha": "b60254263dcaf48263176158f38ea0d883c1f50a1e2698539d282ff2af3798f6",
  "assetCount": 267,
  "assets": {
    "/city2d.js": "c5402aac9035472877efde439f190e7b12222a350d35f03d0ea29e0500f223cc",
    "/open-world.html": "e35dbae9ba14ff78299f44f98084c7c8272766146eb8ef868809d5b3bbdadc2d",
    "/city2d-society.js": "2ec2f074ad40226fc8cce36e46e555d1c181715b14d72c77636d7f6c945361bb",
    "/city2d-journey-guide.js": "4be610e06815fdc4c5e04dd17d60f20f39e0d4cb8b0f96b5308a9987c5ba1c3e",
    "/city2d-routine.js": "2a60e816ac1b91ba8b5b1ee56936805d199ede72dfaefc3488d0472652cd9013",
    "/city2d-traffic-clock.js": "e16efe6909ed6fe94b7b0318be7d64da01a75b5e297ca3c50ddf65525398bdf4",
    "/city2d-transit.js": "db3a679bbf77c23fc7b8c3820a0d6402e66edce8de1fca0f0a398829dfb6e466"
  }
};
