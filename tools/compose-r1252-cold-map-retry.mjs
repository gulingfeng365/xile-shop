// R1252 exact modern source-only cold signed-map resource retry.
// No game runtime, API request, position replay, new route or deployment.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
export const pins=Object.freeze({"entry":"d9bbd94fb1f4a7536f461c389f4a5100e849697fa3c8e38f704a3e7974fa147f","session":{"n":"city2d-rebuild-session.js","original":"74a2b133fc7eccc086d2442cce4c8856ccd711507e70e0038d51cc23185459b2","candidate":"624dfbfb5f367adb60c173d48a9c32f219d111a8e41a2296c4082ff0d5b0db6d","spans":[{"start":34405,"end":34495,"before":"97663f96ddf71d000aa42c23c2b4206fe698bb385582439dd7c3c4ae07d63977","after":"e23fda32acecd43ccfdc283f012b2e77724284aefc8055ad64b89b17dac4335b"},{"start":34692,"end":34751,"before":"b62b64fb2be9615adfbebdccfa76531ebd8a6773a8018e347cbbb2ff72753a29","after":"e829876ed216d98afadd885fa15f0dfe8b20a54a7df79385b890d4f9f04a461f"},{"start":35394,"end":35581,"before":"fbf32508938ab075696d26b316e2e434dbb711ed0ba913ef050a9ca5266bb06b","after":"aa04d0e898a5b69c99a1f1a58063bc914d407a193f1853afe0745c93c2f7b181"},{"start":35769,"end":35853,"before":"6eefe7326e0a94295be40832489053a46ae0a8dba8496b4a247b5aa7c8d21fa6","after":"78c9765cc45d03b398c588182725b2bb60ce5b214d911d6a69afd7e1747028b8"}],"bytesBefore":151212,"bytesAfter":152067,"exactInverse":true},"game":{"n":"city2d-rebuild-game.js","original":"03b6ea2c6be8db13b8358aced76c4d318347eebdd7806d8dc7e879708dc0fb22","candidate":"9c3f87a68ee323838d580a692de778d10e5d7b61c6fad041f855346410ae39ac","spans":[{"start":1640,"end":1665,"before":"d0dd11f0f0d93f3f2201162a88b8b7a0a570c8e73631d2ee22572ae81b0fb249","after":"2cfc7a49730ead3cfae85608772b3c1ea604d5ffade1b6a34283468f22dd9352"}],"bytesBefore":59588,"bytesAfter":59610,"exactInverse":true},"city":{"original":"f67efb0f34cda39ad35a823e128631ee405e1ca169fdd604a6d2f7a17ea05b60","candidate":"b73f59c2014de252c9613bd4f9b3e8a9760ffbde23bc1cb2fe6bf097f0c3ea95","old":"error?.code==='map-module-unavailable'?'地图程序未能载入，尚未开始读取行程。请检查网络或刷新页面。':","neu":"error?.code==='map-module-unavailable'?'地图程序暂时无法加载，尚未开始读取行程。原存档已保留。':\n   error?.code==='map-startup-file-unavailable'?'同版地图资源自动重试后仍未取得。原存档已保留，未重发操作。':","tagOld":"walk-failure-03b6ea2c6be8","tagNew":"walk-failure-03b6ea2c6be8-cold-map-9c3f87a68ee3","tagOffsets":[31264,33522],"messageOffset":34669,"exactInverse":true,"bytesBefore":960979,"bytesAfter":961156}});
const sessionEdits=[["    const mapRead=delays===initialMapDelays;\n    for(const [i,pause] of delays.entries()){","    const mapRead=delays===initialMapDelays;\n    // A valid immutable map URL may briefly return 404 while the original\n    // signed release is being resolved. Spend at most two of the existing\n    // startup retries on this condition; never apply it to scene reads.\n    let missingReads=0;\n    for(const [i,pause] of delays.entries()){"],["        const transient=mapRead?temporaryMapFailure(error):","        const transient=mapRead?(temporaryMapFailure(error)||error?.mapStartupMissing===true&&missingReads++<2):"],["  async function read(path){\n    const download=async signal=>{\n      const options={mode:'same-origin',credentials:'same-origin',redirect:'error'};\n      if(signal)options.signal=signal;","  async function read(path){\n    const exactStartupMapPath=path==='manifest.json'||path==='directory.json'||\n      typeof path==='string'&&/^districts\\/YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+\\.json$/.test(path);\n    const download=async signal=>{\n      const options={mode:'same-origin',credentials:'same-origin',redirect:'error'};\n      // Same approved revision and resource only; bypass a stale cached\n      // negative response, but never request a different pin or alternate map.\n      const signedStartup=reviewed&&starting&&exactStartupMapPath;\n      if(signedStartup)options.cache='no-store';\n      if(signal)options.signal=signal;"],["      if(!res.ok)throw Object.assign(Error('missing map file'),{status:res.status});","      if(!res.ok)throw Object.assign(Error('missing map file'),{status:res.status,\n        ...(signedStartup&&res.status===404?{mapStartupMissing:true,code:'map-startup-file-unavailable'}:{})});"]];
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique marker required');return s.replace(a,b)};
function edit(source,edits,expected){
 if(sha(source)!==expected.original)throw Error('exact R1252 decoded asset required');
 let next=source;
 for(const [i,[a,b]] of edits.entries()){
  const span=expected.spans[i];
  if(source.indexOf(a)!==span.start||span.end!==span.start+a.length||sha(a)!==span.before||sha(b)!==span.after)throw Error('exact source offset/pin');
  next=once(next,a,b);
 }
 let back=next;
 for(const [a,b] of [...edits].reverse())back=once(back,b,a);
 if(back!==source||sha(next)!==expected.candidate)throw Error('candidate inverse/digest');
 return next;
}
export function composeR1252ColdMapAsset(name,source){
 if(name==='city2d-rebuild-session.js')return edit(source,sessionEdits,pins.session);
 if(name==='city2d-rebuild-game.js')return edit(source,[['walk-failure-74a2b133fc7e','walk-failure-74a2b133fc7e-cold-map-'+pins.session.candidate.slice(0,12)]],pins.game);
 if(name==='city2d.js'){
  const p=pins.city;if(sha(source)!==p.original||source.split(p.tagOld).length!==3||
    source.indexOf(p.tagOld)!==p.tagOffsets[0]||source.lastIndexOf(p.tagOld)!==p.tagOffsets[1]||
    source.indexOf(p.old)!==p.messageOffset)throw Error('exact entry asset required');
  const next=once(source.replaceAll(p.tagOld,p.tagNew),p.old,p.neu);
  if(once(next,p.neu,p.old).replaceAll(p.tagNew,p.tagOld)!==source||sha(next)!==p.candidate)throw Error('entry inverse/digest');
  return next;
 }
 throw Error('unapproved asset');
}
export function composeR1252ColdMapEntry(source){
 if(typeof source!=='string'||sha(source)!==pins.entry)throw Error('exact modern R1252 parent required');
 const assets=['city2d-rebuild-session.js','city2d-rebuild-game.js','city2d.js'],changes=[];
 for(const name of assets){
  const marker='"/'+name+'":"',start=source.indexOf(marker)+marker.length;
  if(source.split(marker).length!==2)throw Error('unique packed asset required');
  const end=source.indexOf('"',start),raw=source.slice(start,end);
  const decoded=gunzipSync(Buffer.from(raw,'base64')).toString('utf8');
  const candidate=composeR1252ColdMapAsset(name,decoded);
  const replacement=gzipSync(Buffer.from(candidate),{level:9}).toString('base64');
  if(gunzipSync(Buffer.from(replacement,'base64')).toString('utf8')!==candidate)throw Error('packed asset digest');
  changes.push({name,start,end,raw,replacement,originalAssetSha256:sha(decoded),candidateAssetSha256:sha(candidate),source:candidate});
 }
 let candidate=source;
 for(const c of [...changes].sort((a,b)=>b.start-a.start))candidate=candidate.slice(0,c.start)+c.replacement+candidate.slice(c.end);
 let shift=0;const undo=[];
 for(const c of [...changes].sort((a,b)=>a.start-b.start)){const start=c.start+shift;undo.push({start,end:start+c.replacement.length,raw:c.raw});shift+=c.replacement.length-c.raw.length}
 let inverse=candidate;
 for(const c of undo.reverse())inverse=inverse.slice(0,c.start)+c.raw+inverse.slice(c.end);
 if(inverse!==source)throw Error('exact full entry inverse');
 return {candidate,proof:{originalEntrySha256:sha(source),candidateEntrySha256:sha(candidate),exactInverse:true,
  changedAssets:changes.map(({name,start,end,raw,replacement,originalAssetSha256,candidateAssetSha256})=>({name,start,end,beforeSha256:sha(raw),replacementSha256:sha(replacement),originalAssetSha256,candidateAssetSha256})),publicSignedBundleUnchanged:true},assets:Object.fromEntries(changes.map(c=>[c.name,c.source]))};
}
