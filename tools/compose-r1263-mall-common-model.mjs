// Actual R1263 ground-floor common corridor rebase of reviewed #2639; source only.
import{visitorEdits}from'./compose-r1260-retail-model-visual-clock-floor.mjs';
import{prepareR1263RetailModelClockFloorFull}from'./compose-r1263-retail-model-clock-floor.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',tag='mall-common-v1';
const actualPins={"threshold":"ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289","floor":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3","services":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","physics":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","visitors":"82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186","interior3d":"847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4","activity":"210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5","session":"bff302cd8f89a4ef4b836cc032238f8249aaa6045c5f631d126a93b554aaee9b","game":"83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b","city":"02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72","grid":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","block":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","mapContract":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14"},semantic=[["function checkedRoutes(spec,plan,venue){","// An already admitted mall window may walk only the original common\n// circulation, never an unknown tenant shop or staff room. This is a\n// model-only continuation of the same threshold receipt, not admission.\n// The original signed mall ground geometry is explicit; future map shapes\n// need a new review. Every segment excludes ALL native rooms with 8u margin.\nfunction commonMallRows(spec,plan,venue){\n if(spec?.type!=='multi-tenant-shopping-centre'||metre!==24||spec.frontage!==1276||spec.depth!==596||\n    !same(plan.entry,[638,572])||!same(plan.corridor,[638,298])||\n    !Array.isArray(plan.rooms)||plan.rooms.length!==8||\n    JSON.stringify(plan.rooms.map(r=>r.kind))!=='[\"stock\",\"loading\",\"reception\",\"sanitary\",\"tenant\",\"tenant\",\"tenant\",\"tenant\"]')return [];\n const entry=plan.entry,foyer=[entry[0],entry[1]-2*metre],central=plan.corridor,\n  half=[entry[0],(foyer[1]+central[1])/2];\n const paths=[[entry,foyer,half],[entry,foyer,central],\n  [entry,foyer,central,[central[0]-4*metre,central[1]]],\n  [entry,foyer,central,[central[0]+4*metre,central[1]]]];\n return paths.flatMap(points=>{\n  const pts=points.map(p=>p.slice());\n  if(!pts.slice(1).every((p,i)=>dist(pts[i],p)>0&&floorClear(spec,plan,pts[i],p)&&\n    floorClear(spec,plan,p,pts[i])&&!plan.rooms.some(r=>clip(r.rect,pts[i],p,8))))return [];\n  const lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+dist(pts[i-1],pts[i]));\n  const total=lengths.at(-1),legMs=Math.ceil(total/(2*metre)*100000);\n  if(!Number.isFinite(total)||total<=2*metre||total>96*metre||!time(legMs))return [];\n  const key=JSON.stringify([venue,'common-circulation',pts]);\n  if(key.length>2048)return [];\n  return [{key,roomId:null,targetKind:'common-circulation',pts,lengths,total,legMs}];\n });\n}\nfunction checkedRoutes(spec,plan,venue){"],[" // The actual native visit owns deeply frozen plan/spec objects."," // Only where no prior verified public-room route exists. Preserve every\n // old ordinary retail route and its deterministic identity assignment.\n if(!rows.length)rows.push(...commonMallRows(spec,plan,venue));\n // The actual native visit owns deeply frozen plan/spec objects."],["  room:publicRoom,publicTargetRoomId:r.roomId,positionAuthority:PUBLIC_ROUTE,routeProof:r.key,windowMs,elapsedMs};","  room:publicRoom,publicTargetRoomId:r.roomId,...(r.targetKind?{publicTargetKind:r.targetKind}:{}),\n  positionAuthority:PUBLIC_ROUTE,routeProof:r.key,windowMs,elapsedMs};"],["   ['phase','publicTargetRoomId','routeProof'].every(k=>p[k]===q[k]);","   ['phase','publicTargetRoomId','publicTargetKind','routeProof'].every(k=>p[k]===q[k]);"]];
const names={threshold:'city2d-sealed-shop-threshold.js',visitors:'city2d-retail-model-visitors.js',interior3d:'city2d-rebuild-interior3d.js',floor:'city2d-rebuild-floor.js',activity:'city2d-rebuild-activity.js',session:'city2d-rebuild-session.js',game:'city2d-rebuild-game.js',city:'city2d.js',services:'city2d-rebuild-services.js',physics:'city2d-rebuild-physics.js',grid:'city2d-grid.js',block:'city2d-rebuild-block.js',mapContract:'city2d-map-contract.js'};
const cacheEdges={threshold:['city2d-rebuild-floor.js'],visitors:['city2d-sealed-shop-threshold.js'],interior3d:['city2d-sealed-shop-threshold.js'],floor:['city2d-rebuild-interior3d.js'],activity:['city2d-rebuild-floor.js'],session:['city2d-rebuild-floor.js'],game:['city2d-retail-model-visitors.js','city2d-rebuild-session.js'],city:['city2d-rebuild-game.js']};
const changedKeys=Object.keys(cacheEdges);
const slot=(s,n)=>{const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k);ck(i>=0&&s.lastIndexOf(k)===i,'unique packed '+n);const start=i+k.length,end=s.indexOf('"',start);return{name:n,start,end,encoded:s.slice(start,end)}};
function apply(source,edits){let out=source;for(const e of edits.slice().sort((a,b)=>b.start-a.start)){ck(e.start>=0&&source.slice(e.start,e.end)===e.old,'exact source span');out=out.slice(0,e.start)+e.replacement+out.slice(e.end)}let inv=out;for(const e of edits.slice().sort((a,b)=>a.start-b.start)){ck(inv.slice(e.start,e.start+e.replacement.length)===e.replacement,'inverse exact span');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}ck(inv===source,'whole source inverse');return out}
function cache(source,target,count){const key="'./"+target+'?v=',edges=[];let at=0;while((at=source.indexOf(key,at))>=0){const start=at+key.length,end=source.indexOf("'",start),old=source.slice(start,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(old),'exact old cache token');edges.push({start,end,old});at=end+1}ck(edges.length===count,'exact edge cardinality');return edges}
const stamp=x=>{ck(!x.includes(tag),'no duplicate mall tag');return x.replace(/(&retry=1)?$/,(_,r='')=>'-'+tag+r)};
function tagLeaf(k,raw){const edges=[];for(const target of cacheEdges[k])for(const e of cache(raw,target,k==='city'?2:1))edges.push({...e,replacement:stamp(e.old)});return{raw:apply(raw,edges),edges}}
const semEdits=(raw,pairs)=>pairs.map(([old,replacement])=>{const start=raw.indexOf(old);ck(start>=0&&raw.lastIndexOf(old)===start,'unique existing semantic source');return{start,end:start+old.length,old,replacement}});
async function prepareR1263MallCommonEntry(entry,worker){
 ck(await sha(entry)==='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d'&&await sha(worker)==='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b','exact actual modern/prior owners');
 const old={},leaves={},details=[];for(const [k,n] of Object.entries(names)){const q=slot(k==='grid'?worker:entry,n),raw=await unpack(q.encoded);ck(await sha(raw)===actualPins[k],'actual original geometry/cache parent '+k);old[k]={...q,raw}}
 const se=semEdits(old.threshold.raw,semantic),unversioned=apply(old.threshold.raw,se),marker='export function projectSealedShopThreshold';ck(await sha(unversioned)==='32c7b404a0e2efa7eb651205525510a37a3a73d5e763fe01703e58d9da92659e'&&old.threshold.raw.slice(old.threshold.raw.indexOf(marker))===unversioned.slice(unversioned.indexOf(marker)),'exact reviewed #2639 four-semantic result; entire admission remains original');
 const edits=[];for(const k of changedKeys){const before=old[k],tagged=tagLeaf(k,k==='threshold'?unversioned:before.raw),replacement=await pack(tagged.raw);ck(await unpack(replacement)===tagged.raw,'actual gzip roundtrip');leaves[k]=tagged.raw;edits.push({start:before.start,end:before.end,old:before.encoded,replacement});details.push({key:k,name:names[k],start:before.start,end:before.end,original:await sha(before.raw),candidate:await sha(tagged.raw),originalEncoded:await sha(before.encoded),candidateEncoded:await sha(replacement),cacheSpans:tagged.edges.map(e=>({start:e.start,end:e.end,old:e.old,replacement:e.replacement}))})}
 const candidate=apply(entry,edits);return{entry:candidate,leaves,details,unversioned,exactInverse:true,admissionUnchanged:true};
}
function reverseClockCache(old,clock,mall,k,target){
 const count=k==='city'?2:1,o=cache(old,target,count),c=cache(clock,target,count),m=cache(mall,target,count);
 const edits=[];for(let i=0;i<count;i++){ck(m[i].old===stamp(o[i].old)&&o[i].old.endsWith('&retry=1')===c[i].old.endsWith('&retry=1'),'same original clock/mall cache scope');edits.push({...m[i],replacement:stamp(c[i].old)})}
 return apply(mall,edits);
}
async function combineR1263MallClockEntry(original,mall,clock,visitorEdits){
 // Each actual parent is exactly its independent packed change set.
 for(const [source,keys]of [[mall,changedKeys],[clock,['visitors','game','city']]]){const edits=keys.map(k=>({...slot(original,names[k]),old:slot(original,names[k]).encoded,replacement:slot(source,names[k]).encoded}));ck(apply(original,edits)===source,'exact reviewed packed parent');}
 const final={},shared=[];for(const k of changedKeys){const n=names[k],o=slot(original,n),m=slot(mall,n),c=slot(clock,n);if(!['visitors','game','city'].includes(k)){ck(c.encoded===o.encoded,'clock parent disjoint');final[k]=m.encoded;continue}
 const [a,b,d]=await Promise.all([o.encoded,m.encoded,c.encoded].map(unpack)),forward=tagLeaf(k,d).raw;
 let reverse;
 if(k==='visitors'){reverse=apply(b,semEdits(b,visitorEdits.map(e=>[e.before,e.after])));ck(await sha(d)==='dca836d17b48433a7b75298d671af3a9507d9fe0126ae802554f50c854bb809e','exact reviewed prior clock leaf')}
 else reverse=reverseClockCache(a,d,b,k,k==='game'?names.visitors:names.game);
 ck(reverse===forward,'both source orders exact '+k);final[k]=await pack(forward);ck(await unpack(final[k])===forward,'exact shared source gzip');shared.push({key:k,original:await sha(a),mall:await sha(b),clock:await sha(d),combined:await sha(forward),dualOrder:true});
 }
 const candidate=apply(original,changedKeys.map(k=>({...slot(original,names[k]),old:slot(original,names[k]).encoded,replacement:final[k]})));
 for(const parent of [mall,clock]){const edits=changedKeys.filter(k=>slot(parent,names[k]).encoded!==final[k]).map(k=>({...slot(parent,names[k]),old:slot(parent,names[k]).encoded,replacement:final[k]}));ck(apply(parent,edits)===candidate,'both independent packed parent orders exact')}
 return{entry:candidate,shared,packedInverse:true,bothOrdersSame:true};
}
async function summary(mods){const rows=[];for(const [name,raw]of [...mods].sort((a,b)=>a[0].localeCompare(b[0],'en'))){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}
const originalPin={"roster":"db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158","frame":"0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8","framed":36913936},metadataPin={"versionId":"4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf","deploymentId":"ea276459-809b-482b-b8ab-b68c22863c9c","mainModule":"world63-map296-entry.mjs","percentage":100,"bindingCount":91,"bindingDigest":"27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9","settingsDigest":"0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b","runtimeDigest":"bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86","scriptEtag":"aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81","keepOriginalAssets":true};
const expectedR1263MallCommon={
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
    "roster": "bd4a5f494402783cb32dcbf7b2f65bbb0c71494c260d2d8eba40c3c8546a2cf8",
    "frame": "10836c8e6d7c604479e955f9e168399dd8fd5ce9e3b467f7769c2cd613a388a3",
    "framed": 36914872,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918892,
        "sha": "cc94971f3f3d917ec950212c02dfb0861507c91df0279aeb037a4095b529f233"
      }
    ]
  },
  "details": [
    {
      "key": "threshold",
      "name": "city2d-sealed-shop-threshold.js",
      "start": 2527981,
      "end": 2534049,
      "original": "ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289",
      "candidate": "72ba83d6f67a2248f94b4a9fe4292eedad1292dbb1479d7ac57858a0db582b6a",
      "originalEncoded": "2790d942518c597fdf0049fc97a9b72c309cf9b3cf330a9ad6d906ed31188b0a",
      "candidateEncoded": "15d721422c13b6358487b8c1cc72711cd5a034ca7fcf69ee09eac4d7d037b40a",
      "cacheSpans": [
        {
          "start": 593,
          "end": 640,
          "old": "w63owner3-nation296-signed-building-vertical-v1",
          "replacement": "w63owner3-nation296-signed-building-vertical-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "visitors",
      "name": "city2d-retail-model-visitors.js",
      "start": 2521627,
      "end": 2527943,
      "original": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "candidate": "ffb9587302e525c464f8d17a156452fd7e854d67a8caf7b859190af53b0fad28",
      "originalEncoded": "85f0566a50a2a7b66ae8ed4fd9efda97efa43f99954fa3ad410bca21aa2b2469",
      "candidateEncoded": "d70fb0475a47024a90e0e87767ff8dcf7a8993f6b28875db36dbb693cdf78a8c",
      "cacheSpans": [
        {
          "start": 310,
          "end": 358,
          "old": "retail-foyer-gait-v1-signed-building-vertical-v1",
          "replacement": "retail-foyer-gait-v1-signed-building-vertical-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "interior3d",
      "name": "city2d-rebuild-interior3d.js",
      "start": 1103832,
      "end": 1117216,
      "original": "847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4",
      "candidate": "407608af1df8174ec6963adcb33c48a031bec2b06b6071a47f5da187788601f7",
      "originalEncoded": "f8bf62eb9cffbbf3d0b37108b19c15518358bda76c56addb90f9bd35940b76b7",
      "candidateEncoded": "8db3349bfea9f216b8a3adadb02c3be38f0918fc626b25dd70795ad0866b609e",
      "cacheSpans": [
        {
          "start": 889,
          "end": 937,
          "old": "retail-foyer-gait-v1-signed-building-vertical-v1",
          "replacement": "retail-foyer-gait-v1-signed-building-vertical-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "floor",
      "name": "city2d-rebuild-floor.js",
      "start": 1011266,
      "end": 1017334,
      "original": "b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3",
      "candidate": "89f1ff43b640b6b4905bb3eba26748b14d546d9a972fa7037e45c7bcbcd9a859",
      "originalEncoded": "6a3038d443a23b8660dd067b402f240888331bf64f31a5d89540169be64e737a",
      "candidateEncoded": "d461976f5fc76075fccaefb1be350831790ab2f36552b3f22456a0036dc0b4ef",
      "cacheSpans": [
        {
          "start": 10731,
          "end": 10779,
          "old": "retail-foyer-gait-v1-signed-building-vertical-v1",
          "replacement": "retail-foyer-gait-v1-signed-building-vertical-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "activity",
      "name": "city2d-rebuild-activity.js",
      "start": 744574,
      "end": 751470,
      "original": "210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5",
      "candidate": "e3f2b6ace3fa2fae65fc7ab8838c182b8a333aaaecbdf23a65375a6916b4e1b7",
      "originalEncoded": "037888db5317f28d154501378f3509d89a6fa33084f02c2a1cf5b9133ab159a6",
      "candidateEncoded": "3e686b5bd051485ba2066bfbaf10142aa6bdfa67e6a76ebb8ef8950e8dbc908b",
      "cacheSpans": [
        {
          "start": 457,
          "end": 504,
          "old": "w63owner3-nation296-signed-building-vertical-v1",
          "replacement": "w63owner3-nation296-signed-building-vertical-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "session",
      "name": "city2d-rebuild-session.js",
      "start": 1325109,
      "end": 1384701,
      "original": "bff302cd8f89a4ef4b836cc032238f8249aaa6045c5f631d126a93b554aaee9b",
      "candidate": "6688d0438ca85f7e927ffbdbae9fa98a1b94ed1a20866ff8f88d0372ba413eb9",
      "originalEncoded": "3999b59d6702b2e2cd2d01ec10cdf905acd189355e49a68164ca43323da71fc0",
      "candidateEncoded": "689889ffd12a3011afd392f430f27ecdf50be5007d67c06f80c4228f64e636b0",
      "cacheSpans": [
        {
          "start": 810,
          "end": 857,
          "old": "w63owner3-nation296-signed-building-vertical-v1",
          "replacement": "w63owner3-nation296-signed-building-vertical-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "game",
      "name": "city2d-rebuild-game.js",
      "start": 1017363,
      "end": 1044175,
      "original": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "candidate": "bf9a78484140eb2a4906ab720699f9daaa499094c9ffdb66cfdc953b086b95a8",
      "originalEncoded": "2c2c12d2eddf606b31d56b5c6d9a6920a0138ab9933b1a722dc0f1560d9a07fb",
      "candidateEncoded": "6d1049acff6207dc29e841074c62377ef1ae19b8fca0273097a4ce7c47b0aee2",
      "cacheSpans": [
        {
          "start": 2099,
          "end": 2172,
          "old": "retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1",
          "replacement": "retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1-mall-common-v1"
        },
        {
          "start": 703,
          "end": 1878,
          "old": "w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-signed-walk-apron-828a277a3bab-walk-failure-74a2b133fc7e-sliced-walk-799c4d30632d-cold-final-20253da6126d-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1",
          "replacement": "w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-signed-walk-apron-828a277a3bab-walk-failure-74a2b133fc7e-sliced-walk-799c4d30632d-cold-final-20253da6126d-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-mall-common-v1"
        }
      ]
    },
    {
      "key": "city",
      "name": "city2d.js",
      "start": 1967550,
      "end": 2382394,
      "original": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidate": "cd3381095bd54b150d970b06a1caca9d9a4973a35028ab633a5339368e7f5308",
      "originalEncoded": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
      "candidateEncoded": "5d6c9668f8d66d3352e3cf2686fbe5ece64f64367ade14beb7c69ea46bf897ba",
      "cacheSpans": [
        {
          "start": 30280,
          "end": 31657,
          "old": "retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1",
          "replacement": "retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-mall-common-v1"
        },
        {
          "start": 32713,
          "end": 34098,
          "old": "retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1&retry=1",
          "replacement": "retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-mall-common-v1&retry=1"
        }
      ]
    }
  ],
  "admissionUnchanged": true,
  "exactInverse": true,
  "unchangedOtherModules": 71,
  "sourceFloorLevel": 1
},expectedR1263MallClock={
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
  "mall": {
    "roster": "bd4a5f494402783cb32dcbf7b2f65bbb0c71494c260d2d8eba40c3c8546a2cf8",
    "frame": "10836c8e6d7c604479e955f9e168399dd8fd5ce9e3b467f7769c2cd613a388a3",
    "framed": 36914872,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918892,
        "sha": "cc94971f3f3d917ec950212c02dfb0861507c91df0279aeb037a4095b529f233"
      }
    ]
  },
  "clock": {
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
  "candidate": {
    "roster": "6c29008382b6df99447eeb1a1b582c4da4d741ecfa147d0330f7d8d53348672e",
    "frame": "3bffb00eb1cecb00c4b679c4dd418e30d99ec88225a702eb3328f03f7e3220bf",
    "framed": 36915532,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2919552,
        "sha": "f1fb10f79a31fc8bfa58263d14617b0d692da0c0290082bff4ac833c58d35675"
      }
    ]
  },
  "shared": [
    {
      "key": "visitors",
      "original": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "mall": "ffb9587302e525c464f8d17a156452fd7e854d67a8caf7b859190af53b0fad28",
      "clock": "dca836d17b48433a7b75298d671af3a9507d9fe0126ae802554f50c854bb809e",
      "combined": "1f1cea228763b2d839552424196c7d2573064f63cbbdddd44b539ea2fdef9132",
      "dualOrder": true
    },
    {
      "key": "game",
      "original": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "mall": "bf9a78484140eb2a4906ab720699f9daaa499094c9ffdb66cfdc953b086b95a8",
      "clock": "407f45735545e48a2ff111ba44354206e1461540bd2f9299780af061fd5081fc",
      "combined": "3dd2b74cc45a9a521baa082a0ea7aa2ebb1c0d1d1afb860eee874eddc9895925",
      "dualOrder": true
    },
    {
      "key": "city",
      "original": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "mall": "cd3381095bd54b150d970b06a1caca9d9a4973a35028ab633a5339368e7f5308",
      "clock": "76f9c07ed8c50a71e22c0fbbd9c758648a7d62f0191592163cada6af73bec458",
      "combined": "e0b0b80b3dfe6617aab09adaf6edce626300be09716d6f06f9889a1ec9041949",
      "dualOrder": true
    }
  ],
  "packedInverse": true,
  "bothOrdersSame": true,
  "unchangedOtherModules": 71
};
async function prepareR1263MallCommonFull({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.keys(metadataPin).every(k=>observed?.[k]===metadataPin[k]),'actual immutable owner metadata');
 const b=await summary(originalModules),original={roster:b.roster,frame:b.frame,framed:b.framed};ck(JSON.stringify(original)===JSON.stringify(originalPin),'actual original full frame');
 const q=await prepareR1263MallCommonEntry(originalModules.get(main),originalModules.get('worker.js')),modules=new Map(originalModules);modules.set(main,q.entry);
 const a=await summary(modules),candidate={roster:a.roster,frame:a.frame,framed:a.framed,changed:a.rows.filter((x,i)=>x.sha!==b.rows[i].sha)};ck(candidate.changed.length===1&&candidate.changed[0].name===main&&[...modules].filter(([n,raw])=>n!==main&&raw===originalModules.get(n)).length===71,'only modern owner');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,metadata:observed,original,candidate,details:q.details,admissionUnchanged:q.admissionUnchanged,exactInverse:q.exactInverse,unchangedOtherModules:71,sourceFloorLevel:1};ck(JSON.stringify(proof)===JSON.stringify(expectedR1263MallCommon),'exact standalone full artifact');return{modules,proof};
}
async function prepareR1263MallClockFull({originalModules,observed}){
 const mall=await prepareR1263MallCommonFull({originalModules,observed}),clock=await prepareR1263RetailModelClockFloorFull({originalModules,observed}),o=originalModules.get(main),q=await combineR1263MallClockEntry(o,mall.modules.get(main),clock.modules.get(main),visitorEdits),modules=new Map(originalModules);modules.set(main,q.entry);
 const b=await summary(originalModules),a=await summary(modules),candidate={roster:a.roster,frame:a.frame,framed:a.framed,changed:a.rows.filter((x,i)=>x.sha!==b.rows[i].sha)};ck(candidate.changed.length===1&&candidate.changed[0].name===main&&[...modules].filter(([n,raw])=>n!==main&&raw===originalModules.get(n)).length===71,'only modern owner');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,metadata:observed,original:mall.proof.original,mall:mall.proof.candidate,clock:clock.proof.candidate,candidate,shared:q.shared,packedInverse:q.packedInverse,bothOrdersSame:q.bothOrdersSame,unchangedOtherModules:71};ck(JSON.stringify(proof)===JSON.stringify(expectedR1263MallClock),'exact optional integrated full artifact');return{modules,proof};
}

export{prepareR1263MallCommonEntry,prepareR1263MallCommonFull,combineR1263MallClockEntry,prepareR1263MallClockFull,expectedR1263MallCommon,expectedR1263MallClock};
