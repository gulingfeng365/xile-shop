// Source-only R1263 rebase of exact previously reviewed #2672 retail visual clock floor.
import{visitorEdits}from'./compose-r1260-retail-model-visual-clock-floor.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',visitor='city2d-retail-model-visitors.js',game='city2d-rebuild-game.js',city='city2d.js',threshold='city2d-sealed-shop-threshold.js',parentPin='dca836d17b48433a7b75298d671af3a9507d9fe0126ae802554f50c854bb809e';
const slot=(s,n)=>{const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k);ck(i>=0&&s.lastIndexOf(k)===i,'unique packed '+n);const start=i+k.length,end=s.indexOf('"',start);return{name:n,start,end,encoded:s.slice(start,end)}};
function transform(source,edits){let out=source;for(const e of edits.slice().sort((a,b)=>b.start-a.start)){ck(e.start>=0&&source.slice(e.start,e.end)===e.old,'actual source span');out=out.slice(0,e.start)+e.replacement+out.slice(e.end)}let inv=out;for(const e of edits.slice().sort((a,b)=>a.start-b.start)){ck(inv.slice(e.start,e.start+e.replacement.length)===e.replacement,'inverse span');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}ck(inv===source,'whole inverse');return out}
function cache(source,n,tag,count){const key="'./"+n+'?v=',edges=[];let at=0;while((at=source.indexOf(key,at))>=0){const start=at+key.length,end=source.indexOf("'",start),old=source.slice(start,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(old)&&!old.includes(tag),'exact cache source');const replacement=old.replace(/(&retry=1)?$/,(_,r='')=>'-'+tag+r);edges.push({start,end,old,replacement});at=end+1}ck(edges.length===count,'actual cache edge count');return edges}
async function stageR1263RetailModelClockFloorEntry(entry){
 ck(await sha(entry)==='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d','exact original R1263 modern owner');
 const names=[visitor,game,city],original={},leaves={},details=[];
 for(const n of names){const q=slot(entry,n),raw=await unpack(q.encoded);original[n]={...q,raw}}
 ck(await sha(original[visitor].raw)==='82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186'&&await sha(original[game].raw)==='83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b'&&await sha(original[city].raw)==='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72','actual three original leaves');
 const ve=visitorEdits.map(e=>({start:e.start,end:e.end,old:e.before,replacement:e.after}));ck(ve.length===5&&ve.every(e=>original[visitor].raw.indexOf(e.old)===e.start&&original[visitor].raw.lastIndexOf(e.old)===e.start),'exact previously reviewed five spans');
 leaves[visitor]=transform(original[visitor].raw,ve);ck(await sha(leaves[visitor])===parentPin,'exact #2672 reviewed visitor result');
 const ge=cache(original[game].raw,visitor,'retail-final-floor-'+parentPin.slice(0,12),1);ck(ge[0].old==='retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1','same original parent visitor import');
 leaves[game]=transform(original[game].raw,ge);const gHash=await sha(leaves[game]),ce=cache(original[city].raw,game,'r1263-retail-final-floor-'+gHash.slice(0,12),2);
 leaves[city]=transform(original[city].raw,ce);
 const edits=[];for(const n of names){const old=original[n],replacement=await pack(leaves[n]);ck(await unpack(replacement)===leaves[n],'exact gzip readback');edits.push({start:old.start,end:old.end,old:old.encoded,replacement});details.push({name:n,start:old.start,end:old.end,original:await sha(old.raw),candidate:await sha(leaves[n]),originalEncoded:await sha(old.encoded),candidateEncoded:await sha(replacement),spans:await Promise.all((n===visitor?ve:n===game?ge:ce).map(async e=>({start:e.start,end:e.end,old:await sha(e.old),replacement:await sha(e.replacement)})))})}
 const next=transform(entry,edits);const rawThreshold=await unpack(slot(entry,threshold).encoded);ck(await sha(rawThreshold)==='ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289'&&slot(next,threshold).encoded===slot(entry,threshold).encoded,'unchanged verified ground floor threshold');
 return{entry:next,leaves,details,thresholdSHA:await sha(rawThreshold),inverse:true};
}
async function summary(mods){const rows=[];for(const [name,raw]of [...mods].sort((a,b)=>a[0].localeCompare(b[0],'en'))){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}
const originalPin={"roster":"db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158","frame":"0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8","framed":36913936},metadataPin={"versionId":"4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf","deploymentId":"ea276459-809b-482b-b8ab-b68c22863c9c","mainModule":"world63-map296-entry.mjs","percentage":100,"bindingCount":91,"bindingDigest":"27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9","settingsDigest":"0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b","runtimeDigest":"bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86","scriptEtag":"aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81","keepOriginalAssets":true};
const expectedRetailR1263={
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
    "roster": "83ae573591e089cea05878982fc5943e1b0b13ea184cbc64c9298f7e968cd8a6",
    "frame": "f2f393e5045b944cdd880711896727465dc6d8993109a428f43794be93749286",
    "framed": 36914596,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918616,
        "sha": "25cfd6cd4a17d5bf930de71a8578b686174f7ab45542348fd52f52c6fc9ce2dd"
      }
    ]
  },
  "details": [
    {
      "name": "city2d-retail-model-visitors.js",
      "start": 2521627,
      "end": 2527943,
      "original": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "candidate": "dca836d17b48433a7b75298d671af3a9507d9fe0126ae802554f50c854bb809e",
      "originalEncoded": "85f0566a50a2a7b66ae8ed4fd9efda97efa43f99954fa3ad410bca21aa2b2469",
      "candidateEncoded": "7f8498a22b16c1ec15650bfc9a62143bc40c570a327c2e384833f62671c670e8",
      "spans": [
        {
          "start": 1466,
          "end": 1503,
          "old": "09017cfc730589ddbe0e9029a4d4af27c1ca5e35d77ecc8b43ada18cfdff609d",
          "replacement": "df84585097c737fbe50bdb8b3a0bba28aad15b34ffdab061a8c8e9091ce784c8"
        },
        {
          "start": 5201,
          "end": 5330,
          "old": "37bf1a4537ca0ccbc177ccc0788d7fcb2e43be04f06906a9eb27ce58310b0e84",
          "replacement": "f0c09db40f67420742896fed768cf38c9ebd6f33feabec828614dc26b4ff4d33"
        },
        {
          "start": 5331,
          "end": 5563,
          "old": "ac8e8db5244a21f06aa31bf928718b35a5c4f3da8466e4e67a05dc08e62f1c6d",
          "replacement": "50cda33917faa9b7faec17afd18c5f533b243bb4d5411084aa5b04d546242cc4"
        },
        {
          "start": 7314,
          "end": 7534,
          "old": "25504bae2ab7051d09a0255fd32812bf446b6e70a6c703346e93056d2236951b",
          "replacement": "0dc2a92fff3ff8e7e8e0aae59936adbda441ce8838a32bbaaccba91c4d3f3dfc"
        },
        {
          "start": 8591,
          "end": 9112,
          "old": "95a687a24fdbdf4cf71be0dc51dce9f9753ef8532bdba5ba8b614c77002608a9",
          "replacement": "e8f5f3e4dd87f51a6e8a427ee783c1056d5824caf01555174666a3658de2d5ad"
        }
      ]
    },
    {
      "name": "city2d-rebuild-game.js",
      "start": 1017363,
      "end": 1044175,
      "original": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "candidate": "407f45735545e48a2ff111ba44354206e1461540bd2f9299780af061fd5081fc",
      "originalEncoded": "2c2c12d2eddf606b31d56b5c6d9a6920a0138ab9933b1a722dc0f1560d9a07fb",
      "candidateEncoded": "747d9ec96fbe0c6d91fb7206d374667bba420d25e2a7fc72cc8028f15b077962",
      "spans": [
        {
          "start": 2099,
          "end": 2172,
          "old": "bf912d65b8c8a7fa52881068ab1e670d323ad64bbf2535226acd2cbacd47ee0b",
          "replacement": "9e476b5435f82c4e41ad2d38f4250add801d743671a104b058a0daab265d43fb"
        }
      ]
    },
    {
      "name": "city2d.js",
      "start": 1967550,
      "end": 2382394,
      "original": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidate": "76f9c07ed8c50a71e22c0fbbd9c758648a7d62f0191592163cada6af73bec458",
      "originalEncoded": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
      "candidateEncoded": "a67a2b54fe37e9c8cd17face58c91d7f96827d114a02f084ff09a074442749d6",
      "spans": [
        {
          "start": 30280,
          "end": 31657,
          "old": "6530807145d6754b26d77b929bc9813396c065d1c1eb2ff7afbbf90e9b00fb30",
          "replacement": "c74dc17a89d8164cc396a33c85f0161d4d7261f95852e2277ddd4a43ad1f2dcd"
        },
        {
          "start": 32713,
          "end": 34098,
          "old": "98f9be34a82d681ec2dceee02fd2c5dd591d3e2665ce20cdc52a03cdefba6261",
          "replacement": "a94cc0a068a6d7bc8b7d4b49b9dca9b02a590c9cebb7e628551cbaddc1ade00e"
        }
      ]
    }
  ],
  "thresholdSHA": "ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289",
  "exactInverse": true,
  "unchangedOtherModules": 71,
  "sourceFloorLevel": 1
};
async function prepareR1263RetailModelClockFloorFull({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.keys(metadataPin).every(k=>observed?.[k]===metadataPin[k]),'actual immutable modern metadata');
 const b=await summary(originalModules),original={roster:b.roster,frame:b.frame,framed:b.framed};ck(JSON.stringify(original)===JSON.stringify(originalPin),'actual original full frame');
 const q=await stageR1263RetailModelClockFloorEntry(originalModules.get(main)),modules=new Map(originalModules);modules.set(main,q.entry);const a=await summary(modules),candidate={roster:a.roster,frame:a.frame,framed:a.framed,changed:a.rows.filter((r,i)=>r.sha!==b.rows[i].sha)};
 ck(candidate.changed.length===1&&candidate.changed[0].name===main&&[...modules].filter(([n,raw])=>n!==main&&raw===originalModules.get(n)).length===71,'only modern owner');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,metadata:observed,original,candidate,details:q.details,thresholdSHA:q.thresholdSHA,exactInverse:q.inverse,unchangedOtherModules:71,sourceFloorLevel:1};ck(JSON.stringify(proof)===JSON.stringify(expectedRetailR1263),'exact verified full artifact');return{modules,proof};
}

export{stageR1263RetailModelClockFloorEntry,prepareR1263RetailModelClockFloorFull,expectedRetailR1263};