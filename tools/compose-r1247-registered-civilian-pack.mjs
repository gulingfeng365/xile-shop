// Exact R1247 source-only composition: #2378 recruitment/stride, #2377 truthful
// bus landmarks and #2373 confirmed registered-parking read recovery.
// No data, permissions, game execution, upload or deployment.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
export const r1247PackPins=freeze({
  "version": "e543896f-5f4d-46c9-9725-52207fc1250b",
  "owner": {
    "parent": "f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655",
    "candidate": "eec311ae4fa736a3f449595e79956dab1106102631fa4f9eb58f9222efc8684b",
    "bytes": 2866977
  },
  "worker": {
    "parent": "6d8e388e286c2f1d1a5c85bd997915d9d8b7638e82cd9324f40f014277aaa8f1",
    "candidate": "ff4edddd4c0bd72eae56c363b73351b2ef4cca83c09bddc7087b1cf652b53670",
    "bytes": 5823866
  },
  "assets": {
    "/city2d.js": {
      "parent": "ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4",
      "candidate": "3917dc58be6da7c1f457687407cebdf53476adac02a5eec3be66ac31b3cdd18f",
      "packedParent": "f25b35c124466ce1dec2f6f99142ddde74c115e8bb9134a615f90aa3e71b0e28",
      "packedCandidate": "9140c2462e43fe0642100dabb3dc620476ddba85c029512db4bab87b5b376bca",
      "bytes": 954816,
      "range": [
        1930983,
        2338711
      ]
    },
    "/city2d-society.js": {
      "parent": "88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581",
      "candidate": "74ccdeee30442d44c9b37d7b3e05922055aa9fa889bfafd9bd9d952ad6c1a989",
      "packedParent": "15f8bee4dd7c87436b2dc67763319ab6b690d3e5d86fc90e6b4154a142a52ee7",
      "packedCandidate": "ba09f8a1c4a9280db02654e522b51675ef67aee346e7c03396f7269d5626998a",
      "bytes": 384213,
      "range": [
        2518446,
        2679874
      ]
    },
    "/city2d-rebuild-session.js": {
      "parent": "f60586aac77d11054d4b0c5f4ba3155f037297dcc412953df913427db1691eda",
      "candidate": "fd8329a33c140240ff37d2a11821a21fdce86fa6e3cc0f4796a078711374331c",
      "packedParent": "b463d087f0c7ac56caec38f2fc910cf4c162abe67d4658a2686b2a08b422e6a5",
      "packedCandidate": "9cf7dbf7fabf69f940214010072579337ffe4eb3a75ff3db81d25e405895e3a7",
      "bytes": 149584,
      "range": [
        1299402,
        1351866
      ]
    },
    "/city2d-rebuild-game.js": {
      "parent": "7d875f6d0fa7b73690a2eae3e055aade49cefc55dc1e7f1edbcb4a0eeea1cf5b",
      "candidate": "7e92fb8316f42f98481f05f3c85a5b4fc1c0ce2f19ebaec9e8aca04eb6b00ffc",
      "packedParent": "6a3849851b3afb4ae1d038fbce16798d19e41554afdd5a90b13fe7447de89ba1",
      "packedCandidate": "ee2acb7bcc25d7b71fc9114e1801a615aa81bf7791e6d2981974a7f2561d6496",
      "bytes": 59370,
      "range": [
        1003860,
        1029600
      ]
    },
    "/open-world.html": {
      "parent": "fc8a6999cf4678dfe5526925d3d189d4ae927c67f5d39f118dc1e04424e9d1f5",
      "candidate": "8bc1a3ea73e0d03d9481de34369aae57a039173b76fa69952cf8bff9adece6e2",
      "packedParent": "f34f626ff7b4e4ed3a34dbfc6746934f2f9111095ea0ec4ded200e6a9f217c53",
      "packedCandidate": "e5ba91e3911cd1c80b4624d485ceac586f4a14cb53121274c733b54610f577fc",
      "bytes": 21267,
      "range": [
        3722127,
        3733783
      ]
    }
  },
  "cityRanges": [
    [
      [
        23865,
        23920,
        77
      ],
      [
        421324,
        421462,
        172
      ]
    ],
    [
      [
        47061,
        47154,
        588
      ],
      [
        80148,
        80235,
        124
      ],
      [
        80512,
        80606,
        154
      ],
      [
        81979,
        82040,
        46
      ],
      [
        83000,
        83069,
        668
      ],
      [
        157641,
        157702,
        46
      ],
      [
        158424,
        158485,
        46
      ],
      [
        160442,
        161182,
        1533
      ]
    ],
    [
      [
        51690,
        51767,
        79
      ],
      [
        180075,
        180200,
        181
      ],
      [
        533188,
        533221,
        6316
      ],
      [
        547054,
        549901,
        2819
      ],
      [
        558986,
        559086,
        124
      ],
      [
        559369,
        559482,
        125
      ],
      [
        567176,
        567247,
        783
      ],
      [
        567368,
        567420,
        73
      ],
      [
        567886,
        568104,
        466
      ],
      [
        568630,
        568684,
        109
      ],
      [
        570794,
        570946,
        751
      ],
      [
        571307,
        571395,
        125
      ]
    ]
  ],
  "park": {
    "city": "e443b2d03d1cc038100da72135731dc4782c9302bc29ce75a8459b7c10441d71",
    "session": "fd8329a33c140240ff37d2a11821a21fdce86fa6e3cc0f4796a078711374331c"
  },
  "busHtml": "9062dc8e57d41806da8601134aed44d7cf8977f64f416021f0f0b13d19313df1",
  "strideHtml": "e3b303e914bad79adf52cfb3ee39a9aeb213018639e2b9343a6a0931a2758ad2"
});
const sha=x=>createHash('sha256').update(x).digest('hex');
const must=(x,m)=>{if(!x)throw Error('R1247 exact pack: '+m)};
function literal(s,a,b,n=1){must(s.split(a).length===n+1,'literal count');return s.split(a).join(b)}
function slot(module,path){
 const k='"'+path+'":"',s=module.indexOf(k)+k.length,e=module.indexOf('"',s),packed=module.slice(s,e),bytes=Buffer.from(packed,'base64');
 must(module.split(k).length===2&&s>=k.length&&e>s&&bytes.toString('base64')===packed,'unique canonical slot '+path);
 const d=gunzipSync(bytes,{maxOutputLength:2*1024*1024}),raw=new TextDecoder('utf-8',{fatal:true}).decode(d);
 must(Buffer.from(raw,'utf8').equals(d),'exact UTF8 '+path);return {s,e,packed,raw}
}
function independentRanges(original,after,ranges){
 let delta=0,previous=0;const out=[];
 for(const [s,e,len] of ranges){
  must(Number.isSafeInteger(s)&&Number.isSafeInteger(e)&&Number.isSafeInteger(len)&&s>=previous&&e>s&&e<=original.length&&len>=0,'range');
  const start=s+delta,end=start+len;must(end<=after.length,'candidate range');out.push({s,e,before:original.slice(s,e),after:after.slice(start,end)});delta+=len-(e-s);previous=e;
 }
 must(original.length+delta===after.length&&applyRanges(original,out)===after,'independent source reconstruction');return out
}
function applyRanges(src,ranges){
 let tail=0,out='';for(const {s,e,before,after} of [...ranges].sort((a,b)=>a.s-b.s)){
  must(s>=tail&&src.slice(s,e)===before,'disjoint original range');out+=src.slice(tail,s)+after;tail=e
 }return out+src.slice(tail)
}
function reverseRanges(original,candidate,ranges){
 let delta=0;const reverse=[...ranges].sort((a,b)=>a.s-b.s).map(r=>{const s=r.s+delta,e=s+r.after.length;delta+=r.after.length-(r.e-r.s);return {s,e,before:r.after,after:r.before}});
 must(applyRanges(candidate,reverse)===original,'exact shared source inverse')
}
const cacheGameSuffix="-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1';";
const cityGameSuffix='-street-order-6a11b972e8f1';
const htmlSuffix='-street-order-retail-v1"';
// Dependencies are the explicit ORIGINAL source composers. Each independently
// verifies and reconstructs exact R1245 source; original R1247 owner unchanged.
// composeCombinedOwner: #2378; composeRecruitmentPack: #2375;
// composeStrideAsset: corrected #2376; composeBusAsset: #2377;
// composePark: final reviewed #2373.
export function composeR1247RegisteredCivilianPack(modules,{composeCombinedOwner,composeRecruitmentPack,composeStrideAsset,composeBusAsset,composePark}={}){
 const p=r1247PackPins,owner=modules?.['world63-map296-entry.mjs'],worker=modules?.['worker.js'];
 must(typeof owner==='string'&&sha(owner)===p.owner.parent&&typeof worker==='string'&&sha(worker)===p.worker.parent,'two exact R1247 owner pins');
 const old={};
 for(const [path,spec] of Object.entries(p.assets)){const x=slot(path==='/open-world.html'?worker:owner,path);must(sha(x.raw)===spec.parent&&sha(x.packed)===spec.packedParent&&x.s===spec.range[0]&&x.e===spec.range[1],'original exact slot '+path);old[path]=x}
 const city=old['/city2d.js'].raw,session=old['/city2d-rebuild-session.js'].raw,game=old['/city2d-rebuild-game.js'].raw,html=old['/open-world.html'].raw;
 const combined=composeCombinedOwner(owner,{composeRecruitmentPack,composeStrideAsset});
 const combinedCity=slot(combined.candidate,'/city2d.js').raw,society=slot(combined.candidate,'/city2d-society.js').raw;
 const busCity=composeBusAsset('city2d.js',city),park=composePark({city,session});
 must(sha(park.city)===p.park.city&&sha(park.session)===p.park.session&&park.exactInverse===true,'final independently reviewed parking candidate');
 must(sha(composeBusAsset('open-world.html',html))===p.busHtml&&sha(composeStrideAsset('/open-world.html',html))===p.strideHtml,'independent shared HTML edge pins');
 const ranges=[combinedCity,busCity,park.city].flatMap((s,i)=>independentRanges(city,s,p.cityRanges[i]));
 const coreCity=applyRanges(city,ranges);reverseRanges(city,coreCity,ranges);
 const nextGame=literal(game,cacheGameSuffix,cacheGameSuffix.slice(0,-2)+'-park-confirmed-read-'+sha(park.session).slice(0,12)+"';");
 const nextCity=literal(coreCity,cityGameSuffix,cityGameSuffix+'-park-confirmed-read-'+sha(nextGame).slice(0,12),2);
 const nextHtml=literal(html,htmlSuffix,'-street-order-retail-v1-r1247-bus-stride-park-'+sha(nextCity).slice(0,12)+'"');
 must(!nextGame.includes(cacheGameSuffix)&&nextCity.split(cityGameSuffix+'-park-confirmed-read-').length===3,'nested cache edges');
 const fresh={'/city2d.js':nextCity,'/city2d-society.js':society,'/city2d-rebuild-session.js':park.session,'/city2d-rebuild-game.js':nextGame,'/open-world.html':nextHtml};
 let outOwner=owner,outWorker=worker;const edits=[];
 for(const [path,raw] of Object.entries(fresh)){const spec=p.assets[path],packed=gzipSync(Buffer.from(raw,'utf8'),{level:6}).toString('base64'),before=old[path];must(sha(raw)===spec.candidate&&sha(packed)===spec.packedCandidate&&Buffer.byteLength(raw)===spec.bytes,'candidate exact slot '+path);
  if(path==='/open-world.html')outWorker=literal(outWorker,before.packed,packed);else outOwner=literal(outOwner,before.packed,packed);
  edits.push({path,before:before.packed,after:packed});
 }
 must(sha(outOwner)===p.owner.candidate&&sha(outWorker)===p.worker.candidate,'whole candidate module pins');
 const rollback=output=>{
  let a=output['world63-map296-entry.mjs'],b=output['worker.js'];
  must(sha(a)===p.owner.candidate&&sha(b)===p.worker.candidate,'rollback exact module pins');
  for(const x of edits){if(x.path==='/open-world.html')b=literal(b,x.after,x.before);else a=literal(a,x.after,x.before)}
  must(a===owner&&b===worker,'whole source exact inverse');return {'world63-map296-entry.mjs':a,'worker.js':b}
 };
 const output=Object.freeze({'world63-map296-entry.mjs':outOwner,'worker.js':outWorker});
 rollback(output);
 return {modules:output,rollback,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,changedModules:2,changedSlots:5,exactInverse:true})}
}
