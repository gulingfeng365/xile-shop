// Static-only original and current bank street graph verification. Never starts the game.
// CITY_NATIONAL=1 node --experimental-vm-modules development/map-versioning/rebuild/review/canonical-original-bridge-bank-native-replay.mjs <Git checkout>
import vm from 'node:vm';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {execFileSync} from 'node:child_process';import {readFileSync as realRead} from 'node:fs';import {isDeepStrictEqual as same} from 'node:util';
import {verifyBridgeBankConnections,bridgeBankSearchBudget} from './canonical-original-bridge-bank-graph.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex'),hash=x=>sha(JSON.stringify(x)+'\n'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const checkout=process.argv[2];ck(checkout&&process.env.CITY_NATIONAL==='1','exact static national checkout required');const git=(...args)=>execFileSync('git',['-C',checkout,...args],{maxBuffer:96*1024*1024});
const meg='development/map-versioning/rebuild/review/evidence/original-city-terminal-ground-access-v1/manifest.json',base='development/map-versioning/rebuild/review/evidence/';
const pinBytes=git('show','8f3bf7d093b449d1dc238008ddc923d08c7001af:'+meg);ck(blob(pinBytes)==='13eb074ceb9b1424562a5c93cead2e3ff06d2141','exact shared original 168 source pins');const pins=JSON.parse(pinBytes).sourcePins;
const scopeIDs=['YD-SY-01-D05','YD-XL-02-D04','YD-JH-04-D01'],files=new Map(),modules=new Map(),orig=new Map(),candidates=new Map(),root='file:///__xile_immutable__/';
const priorRaw=gunzipSync(Buffer.from(git('show','aa75d0592ce65efa21e33a108f3c9a1630bcc997:'+base+'native-original-bridge-deck-local-v1/review.json.gzip.b64').toString().trim(),'base64')),currentRaw=gunzipSync(Buffer.from(git('show','b7bc58bcba21e75830d62567342da35be1162140:'+base+'current-bridge-local-deck-completion-v1/review.json.gzip.b64').toString().trim(),'base64'));
ck(sha(priorRaw)==='12e08c4fbf62999cca5a1f014004e632a398f8cb075012fe3e4aa93e3e993717'&&sha(currentRaw)==='5981db790ac25c5a4e10de6d1ecb596ea6ac4a3018549da4f9c2b0c776b18a6c','exact prior local proof inputs');
const prior=JSON.parse(priorRaw),previousCurrent=JSON.parse(currentRaw);
for(const p of pins){const b=git('cat-file','blob',p.blob);ck(blob(b)===p.blob&&sha(b)===p.rawSHA&&b.length===p.bytes,'exact source dependency '+p.path);files.set(p.path,b);}
const direct={
 'YD-SY-01-D05':['4edac48e0d0d1311de7b216c5265403af9c051a1',base+'original-seventeen-footway-pair-source-v1/YD-SY-01-D05.json.gzip.b64'],
 'YD-XL-02-D04':['4edac48e0d0d1311de7b216c5265403af9c051a1',base+'original-seventeen-footway-pair-source-v1/YD-XL-02-D04.json.gzip.b64'],
 'YD-JH-04-D01':['fdb0a353a8c37a84ccc50902ebbcbc08d4446162','development/map-versioning/rebuild/evidence/original-municipal-hospital-restoration-28-v1/districts/YD-JH-04-D01.json.gzip.b64']
};
for(const id of scopeIDs){const q=prior.districts.find(q=>q.district===id),p='development/map-versioning/rebuild/rail-map/districts/'+id+'.json',b=git('show','3f8337f05e92cbd448813c92dc3ef54f8463a970:'+p);ck(sha(b)===q.originalSHA&&blob(b)===q.originalGitBlob,'actual immutable original '+id);orig.set(id,JSON.parse(b));files.set(p,b);const [r,path]=direct[id],raw=gunzipSync(Buffer.from(git('show',r+':'+path).toString().trim(),'base64'));ck(sha(raw)===q.compactSHA&&q.draftMaskSHA===null&&q.compactSHA===q.baseSHA,'exact direct current compact '+id);candidates.set(id,JSON.parse(raw));}
const noWrite=()=>{throw Error('source-only filesystem mutation forbidden')};
function sourceKey(f){const s=f instanceof URL?f.href:String(f);return s.startsWith(root)?s.slice(root.length).split('?')[0]:s.startsWith('/__xile_immutable__/')?s.slice('/__xile_immutable__/'.length):s}
const readFileSync=(file,encoding)=>{const p=sourceKey(file),b=files.get(p);ck(b,'exact source file absent '+p);return encoding?b.toString(typeof encoding==='string'?encoding:encoding.encoding):Buffer.from(b)};
async function get(id){if(modules.has(id))return modules.get(id);if(id.startsWith('node:')||!id.startsWith('file:')){let b=await import(id),props={...b};if(id==='node:fs')props={readFileSync,writeFileSync:noWrite,appendFileSync:noWrite,mkdirSync:noWrite,renameSync:noWrite};const m=new vm.SyntheticModule(Object.keys(props),function(){for(const [k,v] of Object.entries(props))this.setExport(k,v)},{identifier:id});modules.set(id,m);return m;}
 const p=sourceKey(id),src=readFileSync(p,'utf8'),m=new vm.SourceTextModule(src,{identifier:id,initializeImportMeta(meta){meta.url=id},importModuleDynamically:async(spec,ref)=>{const n=await get(resolve(spec,ref.identifier));if(n.status==='unlinked')await n.link(link);if(n.status==='linked')await n.evaluate();return n;}});modules.set(id,m);return m;}
function resolve(s,base){return s.startsWith('.')?new URL(s,base).href:s}
const link=(s,m)=>get(resolve(s,m.identifier));async function open(p){const m=await get(root+p);if(m.status==='unlinked')await m.link(link);if(m.status==='linked')await m.evaluate();return m.namespace}

async function run(){
 ck(files.size===pins.length+scopeIDs.length&&orig.size===scopeIDs.length&&candidates.size===scopeIDs.length&&prior&&previousCurrent,'all exact source inputs');
 const grid=await open('site/city2d-grid.js'),{streetId}=await open('site/city2d-rebuild-streets.js');ck(grid.national&&grid.metre===24,'exact national frame');
 const {openDistrict}=await open('site/city2d-rebuild-district.js'),{streetGround}=await open('site/city2d-rebuild-ground.js'),{surface}=await open('development/map-versioning/rebuild/land.mjs'),{readArtifact}=await open('development/map-versioning/rebuild/artifact.mjs'),{nationalIndex}=await open('development/map-versioning/rebuild/build.mjs'),{hydrography,retainedWorld,surveyTiles}=await open('development/map-versioning/rebuild/settlement-audit.mjs');
 const pin=JSON.parse(readFileSync('development/map-versioning/rebuild/rail-map/pin.json')),artifact=readArtifact('/__xile_immutable__/development/map-versioning/rebuild/rail-map',pin);
 ck(pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','exact signed original map');
 const {base}=nationalIndex(),bounds=new Map(base.shards.map(r=>[r.districtId,r])),water=hydrography(),native=surveyTiles(retainedWorld(artifact));
 
 const out=[],districts=[];
 for(const id of scopeIDs){
  const q=prior.districts.find(d=>d.district===id),old=artifact.district(id),next=candidates.get(id),bd=bounds.get(id),ref=artifact.manifest.districts.find(r=>r.id===id);
  ck(q.draftMaskSHA===null&&ref.digest===q.originalSHA&&bd.digest===ref.adminDigest&&hash(old)===q.originalSHA&&hash(next)===q.compactSHA&&q.baseSHA===q.compactSHA&&same(old.footways,next.footways)&&same(old.metro,next.metro),'exact original & unmasked candidate source '+id);
  const admin=surface(bd.payload.boundary),ov=openDistrict(old),nv=openDistrict(next),og=streetGround(ov,native),cg=streetGround(nv,native),rows=prior.rows.filter(r=>r.district===id&&['native-corner-local-crossing-evidence','apron-local-crossing-only-not-corner-route'].includes(r.localClassification));
  districts.push({district:id,originalSHA:q.originalSHA,baseSHA:q.baseSHA,compactSHA:q.compactSHA,maskSHA:null,adminDigest:bd.digest,bridgeScope:rows.length});
  for(const r of rows){
   const bridge=old.footways.bridges[r.ordinal];ck(hash(bridge)===r.originalRecordSHA&&same(bridge,next.footways.bridges[r.ordinal]),'exact original bridge '+id+'/'+r.ordinal);
   if(!r.actualCurrentCandidateDeckSweep){const c=previousCurrent.rows.find(q=>q.district===id&&q.ordinal===r.ordinal);ck(c&&c.currentLocalTrackSHA===hash(r.tracks)&&c.exactLocalGeometryEqual&&c.actualCurrentCompactSHA===q.compactSHA,'actual prior current bridge layer '+id+'/'+r.ordinal);}
   const eligibleSides=r.tracks.filter(t=>r.localClassification==='native-corner-local-crossing-evidence'?t.cornerToCorner.localCrossingEvidence:t.wholeApron.localCrossingEvidence).map(t=>t.side);
   const x=verifyBridgeBankConnections({originalGround:og,currentGround:cg,admin,water,grid:{streetId,blockKey:grid.blockKey,streetRow:grid.streetRow},bridge,originalRecordSHA:r.originalRecordSHA,classification:r.localClassification,eligibleSides});
   out.push({district:id,ordinal:r.ordinal,edge:bridge.edge,water:bridge.water,...x});console.log('ROW '+JSON.stringify({d:id,n:r.ordinal,verified:x.verifiedBothLayers,sides:x.sides.map(s=>({side:s.side,verified:s.sameOriginalBankEndpoints,reason:s.reason,o:s.originalSummary.actualPositivePairs,c:s.currentSummary.actualPositivePairs,m:s.proof?.current.forwardM}))}));
  }
 }
 ck(out.length===13,'exact 13 selected unmasked actual bridge records');
 const result={format:'xl-bridge-bank-connected-native-source-v1',sourceOnly:true,mayActivate:false,signedMap:false,actualTravel:null,actualSurfaceAuthority:null,generalRouteClearance:null,searchBound:bridgeBankSearchBudget,originalProofSHA:'12e08c4fbf62999cca5a1f014004e632a398f8cb075012fe3e4aa93e3e993717',currentProofSHA:'5981db790ac25c5a4e10de6d1ecb596ea6ac4a3018549da4f9c2b0c776b18a6c',counts:{districts:districts.length,records:out.length,verifiedBothLayers:out.filter(r=>r.verifiedBothLayers).length,verifiedSides:out.flatMap(r=>r.sides).filter(s=>s.sameOriginalBankEndpoints).length,cornerRecords:out.filter(r=>r.classification==='native-corner-local-crossing-evidence').length,apronRecords:out.filter(r=>r.classification==='apron-local-crossing-only-not-corner-route').length},districts,rows:out};
 const raw=Buffer.from(JSON.stringify(result)+'\n'),storedGzip=Buffer.from(realRead(new URL('./evidence/original-bridge-bank-native-source-v1/review.json.gzip.b64',import.meta.url),'utf8').trim(),'base64'),stored=gunzipSync(storedGzip);ck(sha(storedGzip)==='748acbf8943798ff6fcf79f66e26b7143f0f0e97b4bcc80bd7973f49adbf56ee'&&sha(stored)==='735e6b71f679fb20c0c02cdb8cb875d0d2b3a47274ec4b1532f456059b2b8b17'&&stored.length===28977&&raw.equals(stored),'actual exact stored bridge-bank proof');console.log(JSON.stringify({counts:result.counts,rawSHA:sha(raw),rawBytes:raw.length,actualTravel:null,mayActivate:false}));
}

for(const args of [{classification:'near-water-declaration-only-not-proven-crossing',eligibleSides:[1]},{classification:'native-corner-local-crossing-evidence',eligibleSides:[]},{classification:'native-corner-local-crossing-evidence',eligibleSides:[0]}]){let rejected=false;try{verifyBridgeBankConnections(args)}catch(e){rejected=e.message==='only prior independently measured strict local crossing side'}ck(rejected,'unverified crossing side must reject');}
await run();
