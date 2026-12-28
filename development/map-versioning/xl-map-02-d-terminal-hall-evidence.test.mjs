import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {collectTerminalHallCandidateEvidence,createTerminalEvidenceReader} from './xl-map-02-d-terminal-hall-evidence.mjs';
test('actual 30 original terminal halls and independent candidate geometry across national districts',async()=>{
 const world=expand(region(simulate(0)),0,()=>{}),survey=surveyNonresidential(world,JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'))),revision='df9f7d64ef055fa51ee71226381734b749f8b79e';
 const actual=collectTerminalHallCandidateEvidence(world,survey,{revision}),reader=createTerminalEvidenceReader(actual,actual.digest);assert.equal(actual.districts.length,296);assert.equal(actual.originalTerminalRegistryRecords,30);assert.deepEqual(actual.unresolved,[]);
 const sites=actual.districts.flatMap(d=>d.terminals);assert.equal(sites.length,30);assert.equal(sites.filter(s=>s.mode==='航空').length,20);assert.equal(sites.filter(s=>s.mode==='高铁').length,10);
 for(const s of sites){assert.equal(s.hall.actualHallFloorAreaM2,null);assert.equal(s.hall.actualWaitingPlaces,null);assert.equal(s.hall.actualEquipment,null);assert.equal(s.hall.actualAccessibleLift,null);assert.equal(s.actualOperatingCapacity,null);assert.equal(s.activationEligible,false);assert.ok(s.originalFootprintM2>0);assert.ok(s.candidateGrossM2>0);}
 const targets=sites.flatMap(s=>s.hall.originalTargets);assert.ok(targets.length>=60);
 for(const mode of ['航空','高铁']){
  const s=sites.find(t=>t.mode===mode),d=actual.districts.find(x=>x.districtId===s.sourceDistrictId),q={districtId:d.districtId,revision,expectedDigest:actual.digest,expectedDistrictDigest:d.digest,originalId:s.id,includeCandidateSvg:true,includeOriginalSvg:true},r=reader.read(q);assert.ok(r);assert.equal(reader.read({...q,expectedDistrictDigest:'0'.repeat(64)}),null);assert.match(r.originalHallSvg,/不是建筑平方米/);assert.match(r.candidateFloorSvg,/CANDIDATE ONLY/);
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){const page=await browser.newPage({viewport});await page.setContent('<html><body style="margin:0;display:grid;gap:8px">'+r.originalHallSvg+r.candidateFloorSvg+'</body></html>');const visible=await page.locator('svg').evaluateAll(xs=>xs.map(x=>({width:x.getBoundingClientRect().width,height:x.getBoundingClientRect().height})));assert.equal(visible.length,2);assert.ok(visible.every(v=>v.width<=viewport.width&&v.height>100),JSON.stringify(visible));await page.close()}}finally{await browser.close()}
  }
 }
 if(process.env.XL_MAP_D_TERMINAL_HALL_EVIDENCE_PATH)writeFileSync(process.env.XL_MAP_D_TERMINAL_HALL_EVIDENCE_PATH,JSON.stringify(actual));
 console.log(JSON.stringify({terminalCount:sites.length,districts:actual.districts.length,districtsWithTerminalSource:actual.districts.filter(d=>d.terminals.length).length,entryToCounterRoutes:sites.filter(s=>s.hall.entryToCounter.reachable).length,originalHallTargets:targets.length,reachableTargets:targets.filter(t=>t.reachable).length,actualCapacity:null,digest:actual.digest}));
});
