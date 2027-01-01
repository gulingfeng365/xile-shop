// Additional pure R1247 composition. Use #2383 original composer and
// original #2382/#2384 source functions. No data mutations, runtime or deploy.
// #2379 private server diagnostic is deliberately NOT included.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
export const r1247MarketViewportPackPins=freeze({
  "owner": {
    "parent": "f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655",
    "previous": "eec311ae4fa736a3f449595e79956dab1106102631fa4f9eb58f9222efc8684b",
    "candidate": "86e7dc8547dcdfcc23902d0c18bf5b758dbe504e166820eebcf2106c9b49e32e",
    "bytes": 2878124
  },
  "worker": {
    "parent": "6d8e388e286c2f1d1a5c85bd997915d9d8b7638e82cd9324f40f014277aaa8f1",
    "previous": "ff4edddd4c0bd72eae56c363b73351b2ef4cca83c09bddc7087b1cf652b53670",
    "candidate": "a398fac7b030b23d076b40f820084a0ff53985318921a63e4196d40fdf78dc36",
    "bytes": 5823874
  },
  "pins": {
    "/city2d-society.js": {
      "parent": "74ccdeee30442d44c9b37d7b3e05922055aa9fa889bfafd9bd9d952ad6c1a989",
      "candidate": "1c997a6c3baa11670cee9444ac56cf21926d3924e8950f8fc37b944302ca6126",
      "packedParent": "ba09f8a1c4a9280db02654e522b51675ef67aee346e7c03396f7269d5626998a",
      "packedCandidate": "5e20267d1d405c43f92ffbf1a54afbfabf0c87ae32c9443330138c64f5766780",
      "bytes": 385955,
      "range": [
        2523526,
        2686330
      ]
    },
    "/city2d.js": {
      "parent": "3917dc58be6da7c1f457687407cebdf53476adac02a5eec3be66ac31b3cdd18f",
      "candidate": "7dd591810804ef001758cfc97ea0f0d15b32c59ef71dee686494fd3773abf516",
      "packedParent": "9140c2462e43fe0642100dabb3dc620476ddba85c029512db4bab87b5b376bca",
      "packedCandidate": "d2c29998f445638fe7b5b68c1ebbbebcf971bd90d2a7c3c367d0b73b34710a31",
      "bytes": 954845,
      "range": [
        1931763,
        2343791
      ]
    },
    "/open-world.html": {
      "parent": "8bc1a3ea73e0d03d9481de34369aae57a039173b76fa69952cf8bff9adece6e2",
      "candidate": "7cbc2a0201e88cdf28f0b88b7eebee0e720abc5df38aaa4a383cd20f823a9e96",
      "packedParent": "e5ba91e3911cd1c80b4624d485ceac586f4a14cb53121274c733b54610f577fc",
      "packedCandidate": "b950bae2232e4b73e1822fbb04255baa7ab8bc1bdd9529b25a4533c8ecb213cf",
      "bytes": 21283,
      "range": [
        3722127,
        3733815
      ]
    }
  },
  "diag": {
    "originalEntry": "f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655",
    "candidateEntry": "5c2af7cc92080daf15ba7967adad98f69e84b2447b0223192022d3f8642f82ed",
    "originalLegacyOverlay": "1c4537586710e09d1d84b3e531f2ff0a8748efadb1b7e0f1841bf1e0a51ac5af",
    "modernOverlay": "65f84c999eccd8844593d368f2ba01e74cb6f822a8e7b2a1089481fbf4a414ce",
    "gzip": "30fa0813c36d673086c81cda25f997e82a60a7b1a7d2a9e31c17eb3f6fbddd74",
    "legacyWorkerUnchanged": true,
    "signedMapUnchanged": true,
    "modernOnly": true,
    "exactInverse": true,
    "sourceOnly": true
  },
  "diagRange": {
    "start": 671964,
    "end": 671975,
    "beforeSha256": "388030ef15cfda80991dced8fd63f87bd24dfd41deee59f92f868c6ebb957259",
    "afterSha256": "c6fdd5072c9bb62775e09aea6a10dcd64864f4f935b69c7fe270507f37961949"
  },
  "marketRange": [
    273639,
    275163,
    3046
  ],
  "marketIndependent": "dc007a9523ea00fa36c10eb0ed5f2a824e98e689bb1a2d542e3192333cc2505b"
});
const sha=x=>createHash('sha256').update(x).digest('hex'),must=(x,m)=>{if(!x)throw Error('R1247 extension: '+m)};
function once(s,a,b,n=1){must(s.split(a).length===n+1,'exact anchor count');return s.split(a).join(b)}
function slot(module,path){
 const k='"'+path+'":"',s=module.indexOf(k)+k.length,e=module.indexOf('"',s),packed=module.slice(s,e),bytes=Buffer.from(packed,'base64');
 must(module.split(k).length===2&&s>=k.length&&e>s&&bytes.toString('base64')===packed,'unique canonical slot '+path);
 const d=gunzipSync(bytes,{maxOutputLength:2*1024*1024}),raw=new TextDecoder('utf-8',{fatal:true}).decode(d);
 must(Buffer.from(raw,'utf8').equals(d),'exact UTF8 '+path);return {s,e,packed,raw}
}
// composeBase is #2383 composeR1247RegisteredCivilianPack; pass its same
// original dependencies. composeMarket is #2382; composeModernDiagnostic is
// #2384 modern-only function. It must NOT be #2379 private server function.
export function composeR1247CivilianMarketViewportPack(modules,{composeBase,baseDependencies,composeMarket,composeModernDiagnostic}={}){
 const p=r1247MarketViewportPackPins,owner=modules?.['world63-map296-entry.mjs'],worker=modules?.['worker.js'];
 must(typeof owner==='string'&&sha(owner)===p.owner.parent&&typeof worker==='string'&&sha(worker)===p.worker.parent,'actual R1247 module pins');
 const base=composeBase(modules,baseDependencies),entry=base.modules['world63-map296-entry.mjs'],main=base.modules['worker.js'];
 must(sha(entry)===p.owner.previous&&sha(main)===p.worker.previous,'exact prior composition');
 const old={};for(const [path,q] of Object.entries(p.pins)){const x=slot(path==='/open-world.html'?main:entry,path);must(sha(x.raw)===q.parent&&sha(x.packed)===q.packedParent&&x.s===q.range[0]&&x.e===q.range[1],'perfect prior slot '+path);old[path]=x}
 const originalSoc=slot(owner,'/city2d-society.js').raw,marketOnly=composeMarket(originalSoc);
 must(sha(marketOnly)===p.marketIndependent,'original independent market candidate');
 const [s,e,l]=p.marketRange,marketBefore=originalSoc.slice(s,e),marketAfter=marketOnly.slice(s,s+l);
 must(once(originalSoc,marketBefore,marketAfter)===marketOnly,'exact independent single market delta');
 const society=once(old['/city2d-society.js'].raw,marketBefore,marketAfter);
 must(once(society,marketAfter,marketBefore)===old['/city2d-society.js'].raw,'no overlap with original recruitment/stride candidate');
 const diagnostic=composeModernDiagnostic(owner,worker),edit=diagnostic.edits?.[0];
 must(diagnostic.edits.length===1&&edit.start===p.diagRange.start&&edit.end===p.diagRange.end&&sha(edit.before)===p.diagRange.beforeSha256&&sha(edit.after)===p.diagRange.afterSha256&&
   sha(diagnostic.candidate)===p.diag.candidateEntry&&sha(diagnostic.overlay)===p.diag.modernOverlay&&entry.slice(edit.start,edit.end)===edit.before,'exact independent modern prefix override');
 const prevCity=old['/city2d.js'].raw;
 let city=once(prevCity,'city2d-society.js?v=case-clock-1180-retail-74ccdeee3044-recruitment-stride-v1','city2d-society.js?v=case-clock-1180-retail-'+sha(society).slice(0,12)+'-recruitment-stride-market-v1');
 city=once(city,"-compact-activity-v1-current-activity-scene-v1-seal-stable-v2';","-compact-activity-v1-current-activity-scene-v1-seal-stable-v2-viewport-"+sha(diagnostic.overlay).slice(0,12)+"';");
 const html=once(old['/open-world.html'].raw,'-street-order-retail-v1-r1247-bus-stride-park-'+sha(prevCity).slice(0,12)+'"','-street-order-retail-v1-r1247-bus-stride-park-market-viewport-'+sha(city).slice(0,12)+'"');
 const fresh={'/city2d-society.js':society,'/city2d.js':city,'/open-world.html':html};
 let outEntry=once(entry,edit.before,edit.after),outMain=main;const changes=[];
 for(const [path,raw] of Object.entries(fresh)){const q=p.pins[path],packed=gzipSync(Buffer.from(raw),{level:6}).toString('base64'),before=old[path].packed;
  must(sha(raw)===q.candidate&&sha(packed)===q.packedCandidate&&Buffer.byteLength(raw)===q.bytes,'exact candidate asset '+path);
  if(path==='/open-world.html')outMain=once(outMain,before,packed);else outEntry=once(outEntry,before,packed);
  changes.push({path,before,after:packed});
 }
 const overlay='/city2d-formal-local-scene-overlay.js';
 must(slot(outEntry,overlay).raw===diagnostic.overlay&&slot(worker,overlay).raw===slot(outMain,overlay).raw&&sha(slot(outMain,overlay).raw)===p.diag.originalLegacyOverlay,'modern only, untouched old overlay');
 must(sha(outEntry)===p.owner.candidate&&sha(outMain)===p.worker.candidate,'exact combined candidate modules');
 const output=Object.freeze({'world63-map296-entry.mjs':outEntry,'worker.js':outMain});
 const rollback=next=>{
  let a=next['world63-map296-entry.mjs'],b=next['worker.js'];must(sha(a)===p.owner.candidate&&sha(b)===p.worker.candidate,'exact final pins for rollback');
  a=once(a,edit.after,edit.before);
  for(const q of changes){if(q.path==='/open-world.html')b=once(b,q.after,q.before);else a=once(a,q.after,q.before)}
  must(a===entry&&b===main,'exact additional delta rollback');
  const orig=base.rollback({'world63-map296-entry.mjs':a,'worker.js':b});must(orig['world63-map296-entry.mjs']===owner&&orig['worker.js']===worker,'exact entire original R1247 rollback');return orig
 };
 rollback(output);
 return {modules:output,rollback,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,modernOnlyDiagnostic:true,legacyOverlayUnchanged:true,exactInverse:true})}
}

// Compact exact patch plan over ORIGINAL R1247 UTF16 module coordinates;
// replacement strings are canonical compressed PUBLIC assets, not private
// rows or secret data. Caller controls any later upload; this is source only.
export function originalCoordinatePatchPlan(original,candidate){
 const p=r1247MarketViewportPackPins,asset='/city2d-formal-local-scene-overlay.js',tag='"patched":{';
 const owner='world63-map296-entry.mjs',worker='worker.js',out=[];
 for(const [name,pin,paths] of [[owner,p.owner,['/city2d-rebuild-game.js','/city2d-rebuild-session.js','/city2d.js','/city2d-society.js']],[worker,p.worker,['/open-world.html']]]){
  const a=original[name],b=candidate[name];must(sha(a)===pin.parent&&sha(b)===pin.candidate,'plan exact module pins');
  const edits=paths.map(path=>{const old=slot(a,path),fresh=slot(b,path);return {path,start:old.s,end:old.e,beforeSha256:sha(old.packed),replacement:fresh.packed,replacementSha256:sha(fresh.packed)}});
  if(name===owner){const {start,end,beforeSha256,afterSha256}=p.diagRange,packed=slot(b,asset).packed,replacement=tag+JSON.stringify(asset)+':'+JSON.stringify(packed)+',';
   must(sha(a.slice(start,end))===beforeSha256&&sha(replacement)===afterSha256,'exact modern prefix span');
   edits.push({path:asset,start,end,beforeSha256,replacement,replacementSha256:afterSha256})
  }
  edits.sort((x,y)=>x.start-y.start);
  let cursor=0,copy='';for(const e of edits){must(e.start>=cursor&&sha(a.slice(e.start,e.end))===e.beforeSha256&&sha(e.replacement)===e.replacementSha256,'plan disjoint original range');copy+=a.slice(cursor,e.start)+e.replacement;cursor=e.end}copy+=a.slice(cursor);
  must(copy===b,'plan exact final module equality');
  out.push({name,parentSha256:pin.parent,candidateSha256:pin.candidate,coordinateEncoding:'utf16-code-units-original-module-body',edits});
 }
 return freeze(out)
}
