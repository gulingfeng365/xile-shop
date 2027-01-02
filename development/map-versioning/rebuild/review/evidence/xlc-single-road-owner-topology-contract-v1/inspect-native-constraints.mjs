// Static native source preflight. Requires exact original public repository
// checkout; no game, browser, data service, owner adapter or map writes.
import {readFileSync,realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {prepareDiagnosticOneEdge} from './road-topology-contract.mjs';
const [srcArg,manifestPath,districtPath]=process.argv.slice(2);
assert(srcArg&&manifestPath&&districtPath&&process.env.CITY_NATIONAL==='1','CITY_NATIONAL=1 and exact archive source checkout / original manifest / original district required');
const src=realpathSync(srcArg), p=JSON.parse(readFileSync(new URL('./proposal.json',import.meta.url),'utf8'));
const H=b=>createHash('sha256').update(b).digest('hex'),gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const git=(...args)=>execFileSync('git',['-C',src,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),p.scope.sourceArchive,'exact source archive checkout required');
assert.equal(git('status','--porcelain','--untracked-files=normal'),'','source checkout must be unmodified and free of untracked imports');
const files={
 'development/map-versioning/rebuild/settlement-plan.mjs':p.sourcePins.settlementPlan,
 'development/map-versioning/rebuild/land.mjs':p.sourcePins.land,
 'site/city2d-rebuild-streets.js':p.sourcePins.streetId,
 'site/city2d-map-contract.js':p.sourcePins.mapContract,
 'site/city2d-rebuild-district.js':p.sourcePins.districtReader,
 'site/city2d-grid.js':p.sourcePins.grid,
 'site/city2d-rebuild-block.js':p.sourcePins.block,
 'site/city2d-nation-data.js':p.sourcePins.nation,
 'design/world/hydrology.json':p.sourcePins.hydrology,
 'design/world/transport-network.json':p.sourcePins.transport,
 'design/world/administrative-boundaries.geojson':p.sourcePins.admin
};
for(const [file,h] of Object.entries(files))assert.equal(gitBlob(readFileSync(join(src,file))),h,'original native source drift: '+file);
const manifestBytes=readFileSync(manifestPath),rawBytes=readFileSync(districtPath);
assert.equal(H(manifestBytes),p.scope.manifestDigest);
assert.equal(gitBlob(manifestBytes),p.scope.manifestGitBlob);
assert.equal(H(rawBytes),p.scope.districtSHA256);assert.equal(gitBlob(rawBytes),p.scope.rawGitBlob);assert.equal(rawBytes.length,p.scope.districtBytes);
const manifest=JSON.parse(manifestBytes),ref=manifest.districts.find(r=>r.id===p.scope.district),raw=JSON.parse(rawBytes);
assert.equal(manifest.revision,p.scope.revision);assert.equal(manifest.districts.length,296);assert.equal(ref.digest,p.scope.districtSHA256);assert.equal(ref.bytes,p.scope.districtBytes);
const read=f=>JSON.parse(readFileSync(join(src,f))),imp=f=>import(pathToFileURL(join(src,f)).href);
const [{national},{streetId},{openDistrict},{parkingSpaces},{siteConstraints},{certifySettlementLinks,topologyDigest}]=await Promise.all([
 imp('site/city2d-grid.js'),imp('site/city2d-rebuild-streets.js'),imp('site/city2d-rebuild-district.js'),imp('site/city2d-map-contract.js'),imp('development/map-versioning/rebuild/land.mjs'),imp('development/map-versioning/rebuild/settlement-plan.mjs')]);
assert.equal(national,true);
const nativeModules={streetId,openDistrict,parkingSpaces};
const {candidate,publicEvidence}=prepareDiagnosticOneEdge(raw,p,nativeModules);
const mutations=[q=>q.geometry.edge[0]++,q=>q.geometry.bridge.water='not original',q=>q.geometry.lot.bays[0].occupied=false,q=>q.geometry.lot.bays[0].rect[0]++,q=>q.scope.revision='other',q=>q.authorizesWrite=true,q=>q.geometry.roadCorridor[0]--,q=>q.geometry.counts.afterRoads++,q=>q.geometry.bridge.owner='fake',q=>q.geometry.bridge.status='approved',q=>q.geometry.bridge.extraDiagnosticField='injected'];
for(const mutate of mutations){const bad=structuredClone(p);mutate(bad);assert.throws(()=>prepareDiagnosticOneEdge(raw,bad,nativeModules));}
assert.equal(topologyDigest(candidate),topologyDigest(raw),'original block boundaries drifted');
const hydro=read('design/world/hydrology.json'),transport=read('design/world/transport-network.json'),boundary=read('design/world/administrative-boundaries.geojson').features.find(f=>f.id===p.scope.district)?.geometry;
assert(boundary,'missing original district boundary');
let native={verified:false,original:null,prospective:null,stage:'fixed-source-constraints'};
try{
 const constraints=siteConstraints(hydro,transport);native.stage='actual original settlement certification';
 native.original=certifySettlementLinks(raw,{boundary},constraints);
 native.stage='old-map negative comparator native certification only';
 native.prospective=certifySettlementLinks(candidate,{boundary},constraints);
 assert.equal(native.prospective.settlementRoads,native.original.settlementRoads+1);
 assert.equal(native.prospective.settlementBridges,native.original.settlementBridges+1);
 assert.equal(native.prospective.settlementPairs,native.original.settlementPairs);
 assert.equal(native.prospective.settlementTransfers,native.original.settlementTransfers);
 native.verified=true;native.stage='old-map native comparator only, 30m policy remains unselected and blocked';
}catch(e){native.detail=String(e?.message??e).slice(0,240);}
console.log(JSON.stringify({...publicEvidence,nativeFullConstraintsVerified:native.verified,negativeCases:mutations.length,native,actualOwnerVerified:false,releaseGateReady:false,mayActivate:false,authorizesWrite:false,sourceOnly:true}));
if(!native.verified)process.exitCode=2;
