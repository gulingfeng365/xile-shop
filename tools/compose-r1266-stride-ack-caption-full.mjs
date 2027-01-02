// Exact live R1266 source-only, immutable replay. No deployment or runtime.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s)),x=>x.toString(16).padStart(2,'0')).join(''),ck=(x,m)=>{if(!x)throw Error(m)};
export const expected=Object.freeze({
  "main": "world63-map296-entry.mjs",
  "oldEntry": "a655f850a200c2f0e181f08c8670d7e704688ad4e6bc9b8599a4f7fc8ac57966",
  "newEntry": "19cc73cd2b44a19043ba644477e179727ad79cd1618bf80cba3c9764526a3b0c",
  "oldCity": "a012d5a501d54447f52853620037c9e390deb25afbfad6cc14d3ed59182a7f0b",
  "newCity": "12c2a354da0020963563bc70089abcf3553fbba22f8528c07b789d7217b927e3",
  "oldPacked": "84ac634e192f4e3607a3691afeca31dc402e60fad028b9f215f96d2314f6d36a",
  "newPacked": "1f82bc11effb41378fce7ec807536448078ecf8473e6859205a90f12f2a1bffa",
  "i": 1977370,
  "j": 2400758,
  "pos": 432713,
  "unique": true,
  "oldLen": 2947708,
  "newLen": 2947708,
  "oldBytes": 2947708,
  "newBytes": 2947708,
  "oldFrame": "143441488111a2d08da3fc075f6dc56d92abe9cd7cfca3632687ed26acecad54",
  "newFrame": "2be72692ea59fd079cbf8821a17fb181cf7cf83e30bd51dd7b90dcac751afcc1",
  "roster": "38a03e183702b8c4b02d6cf850ad9f96e24adb6dd729fa31008a7a68c91051b3",
  "newRoster": "9f8472b9a2abeed93950992eed671e7c8544e8df95d400537d828a57ea768322",
  "count": 72,
  "inverse": true,
  "framed": 36945362,
  "slots": 183,
  "newSlots": 183,
  "changedSlots": [
    "/city2d.js"
  ],
  "runtime": {
    "name": "world63-map296-runtime.mjs",
    "bytes": 2212509,
    "sha": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562"
  },
  "cityLength": 936381,
  "nextLength": 936383
});
export const metadata=Object.freeze({
  "versionId": "62641d52-7d74-43ba-8a7f-04b0d5c3d2f8",
  "latest": "62641d52-7d74-43ba-8a7f-04b0d5c3d2f8",
  "deploymentId": "8b7671cb-666d-4ef0-b8e5-ff4ff2e82b7e",
  "active": [
    {
      "version_id": "62641d52-7d74-43ba-8a7f-04b0d5c3d2f8",
      "percentage": 100
    }
  ],
  "bindings": 91,
  "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
  "settingsBindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
  "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
  "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
  "scriptEtag": "6fcc23683c51c2256d16d1f4032460a2daee73f71677f7466bae6755760a247b",
  "keepOriginalAssets": true
});
const main='world63-map296-entry.mjs',from="stride.stopPending?'停止同步中':",to="stride.stopPending?'跑步结束确认中':";
const unzip=async s=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const zip=async s=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=8192)b+=String.fromCharCode(...a.slice(i,i+8192));return btoa(b)};
const slots=s=>new Map([...s.matchAll(/"(\/[^"]+\.js)":"(H4sI[^"]+)"/g)].map(z=>[z[1],z[2]]));
export async function stageR1266StrideAckCaption(entry){
 ck(await sha(entry)===expected.oldEntry,'actual entry SHA');
 const key='"/city2d.js":"',a=entry.indexOf(key);ck(a>=0&&a===entry.lastIndexOf(key),'unique city slot');
 const i=a+key.length,j=entry.indexOf('"',i),packed=entry.slice(i,j);
 ck(i===expected.i&&j===expected.j&&await sha(packed)===expected.oldPacked,'exact packed city');
 const raw=await unzip(packed);ck(await sha(raw)===expected.oldCity&&raw.length===expected.cityLength,'actual city');
 const pos=raw.indexOf(from);ck(pos===expected.pos&&pos===raw.lastIndexOf(from)&&!raw.includes(to),'unique caption');
 const candidate=raw.slice(0,pos)+to+raw.slice(pos+from.length);
 ck(await sha(candidate)===expected.newCity&&candidate.length===expected.nextLength&&candidate.slice(0,pos)+from+candidate.slice(pos+to.length)===raw,'exact city inverse');
 const replacement=await zip(candidate);ck(await sha(replacement)===expected.newPacked&&await unzip(replacement)===candidate,'gzip readback');
 const output=entry.slice(0,i)+replacement+entry.slice(j);
 ck(await sha(output)===expected.newEntry&&enc.encode(output).length===expected.newBytes&&output.slice(0,i)+packed+output.slice(i+replacement.length)===entry,'full entry inverse');
 const oldSlots=slots(entry),newSlots=slots(output);ck(oldSlots.size===expected.slots&&newSlots.size===expected.newSlots&&[...oldSlots].every(([n,p])=>n==='/city2d.js'||newSlots.get(n)===p),'all other packed slots unchanged');
 return {entry:output,city:candidate,packedSpan:{start:i,end:j,beforeSHA:expected.oldPacked,afterSHA:expected.newPacked},rawSpan:{start:pos,end:pos+from.length,before:from,after:to}};
}
async function inventory(modules){
 const rows=[],frame=[];for(const name of [...modules.keys()].sort((a,b)=>a.localeCompare(b,'en'))){const value=modules.get(name);ck(typeof value==='string','UTF8 module');const bytes=enc.encode(value);rows.push({name,bytes:bytes.length,sha:await sha(bytes)});frame.push(JSON.stringify([name,bytes.length,'application/javascript+module'])+'\n',bytes)}
 const blob=new Blob(frame);return {rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(await blob.arrayBuffer()),framed:blob.size};
}
export async function prepareR1266StrideAckCaption({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72,'72 original modules');
 for(const k of Object.keys(metadata))ck(JSON.stringify(observed?.[k])===JSON.stringify(metadata[k]),'actual metadata '+k);
 const old=await inventory(originalModules);ck(old.frame===expected.oldFrame&&old.roster===expected.roster&&old.framed===expected.framed,'exact immutable full frame');
 const stage=await stageR1266StrideAckCaption(originalModules.get(main)),modules=new Map(originalModules);modules.set(main,stage.entry);
 const next=await inventory(modules);ck(next.frame===expected.newFrame&&next.roster===expected.newRoster&&next.framed===expected.framed,'exact candidate full frame');
 ck(old.rows.every((a,i)=>a.name===main||JSON.stringify(a)===JSON.stringify(next.rows[i])),'71 modules unchanged');
 return {modules,stage,proof:{sourceOnly:true,mayDeploy:false,officialAcceptance:false,frame:next.frame,roster:next.roster,framed:next.framed,changedSlots:['/city2d.js'],unchangedSlots:182,unchangedModules:71,inverse:true}};
}
