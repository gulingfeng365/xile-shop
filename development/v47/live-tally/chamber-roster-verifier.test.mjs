import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createChamberVerifier} from './chamber-roster-verifier.mjs';
import {levels} from '../civic/rules.mjs';

const allTiers=['federal','state','city','district'];
const frozen=Date.UTC(2029,1,28,6); // 2029-02-28 in UTC+08.
const units=[
 {id:'联邦',tier:'federal',parentId:null},
 {id:'gold-coast',tier:'state',parentId:'联邦'},
 {id:'high-valley',tier:'state',parentId:'联邦'},
 {id:'harbor',tier:'city',parentId:'gold-coast'},
 {id:'port-yard',tier:'district',parentId:'harbor'},
 {id:'brick-row',tier:'district',parentId:'harbor'},
 {id:'upper-mill',tier:'city',parentId:'high-valley'},
 {id:'waterline',tier:'district',parentId:'upper-mill'},
];
const baseContest={id:'test-port-election',scopeId:'port-yard',tier:'district',directoryRevision:'directory-v3',
 rosterRevision:'roster-v7',ruleVersion:'approved-rules-test',periodId:'future-test-2030',seats:50,reserved:20,
 frozenWorldMs:frozen,nominationOpensWorldMs:frozen+1000,nominationClosesWorldMs:frozen+2000,
 pollsOpenWorldMs:frozen+3000,pollsCloseWorldMs:frozen+4000,termStartsWorldMs:frozen+5000,termEndsWorldMs:frozen+10000};
const baseFranchise={ruleVersion:baseContest.ruleVersion,minAgeYears:18,offsetMinutes:480,leapDay:'march-1'};
const person=(cid,source='player',extra={})=>({cid,source,principalId:'principal-'+cid,
 homeUnitId:'port-yard',registered:true,alive:true,npcTier:'political',
 bornWorldMs:Date.UTC(1999,0,1),voteTiers:[...allTiers],candidateTiers:[...allTiers],...extra});
const actor=(cid,source='player')=>({source,principalId:'principal-'+cid});
function setup({rows=[person('P1'),person('NPC:33','npc')],contest={},franchise={},directory={},clock,history={},badRoster}={}) {
 const c={...baseContest,...contest};
 const config={
   levels,contest:c,franchise:{...baseFranchise,...franchise},
   directory:{revision:c.directoryRevision,approved:true,frozenWorldMs:c.frozenWorldMs,units:structuredClone(units),...directory},
 };
 const reads={roster:[],history:[],clock:0};
 Object.assign(config,{
  readRoster:async req=>{
   reads.roster.push(req);
   const {revision,directoryRevision,frozenWorldMs,periodId}=req;
   return {revision,directoryRevision,frozenWorldMs,periodId,rows:rows.filter(r=>req.cids.includes(r.cid)),...badRoster};
  },
  readHistory:async request=>{
   reads.history.push(request);
   return {...request,revision:'history-v5',offices:[],nominations:[],affiliation:{kind:'independent',approvedSlates:[]},
    ...(typeof history==='function'?history(request):history)};
  },
  readWorldMs:async()=>{reads.clock++;return clock??c.nominationOpensWorldMs;},
 });
 return {service:createChamberVerifier(config),reads,config};
}
const candidate=(cid='P1',source='player',lane='reserved-independent',slateId=null)=>({cid,actor:actor(cid,source),lane,slateId});
test('selects only requested CIDs, binding the approved snapshot and nested geography',async()=>{
 const rows=[person('P1'),person('P2','player',{homeUnitId:'brick-row'}),person('NPC:33','npc'),person('NOT-REQUESTED')];
 const {service,reads}=setup({rows});
 assert.deepEqual(await service.selectEligible(['NPC:33','P1','P2','MISSING']),[
  {cid:'NPC:33',eligible:true,source:'npc',candidate:true},
  {cid:'P1',eligible:true,source:'player',candidate:true},
  {cid:'P2',eligible:false,code:'OUTSIDE_ELIGIBLE_CHAMBER'},
  {cid:'MISSING',eligible:false,code:'NOT_IN_FROZEN_ROSTER'},
 ]);
 assert.deepEqual(reads.roster,[{cids:['NPC:33','P1','P2','MISSING'],revision:'roster-v7',
    directoryRevision:'directory-v3',frozenWorldMs:frozen,periodId:'future-test-2030'}]);
 assert.equal(reads.history.length,0);
});
test('ancestors are resolved from reasoned registry, not region naming or integer prefixes',async()=>{
 const rows=[person('P1'),person('P2','player',{homeUnitId:'brick-row'}),person('P3','player',{homeUnitId:'waterline'}),
   person('P4','player',{homeUnitId:'gold-coast'}),person('P5','player',{voteTiers:['state'],candidateTiers:[]})];
 const cfg=[
 ['联邦','federal',500,150,['P1','P2','P3','P4']],
 ['gold-coast','state',250,100,['P1','P2','P4','P5']],
 ['harbor','city',150,50,['P1','P2']],
 ['port-yard','district',50,20,['P1']],
 ];
 for(const [scopeId,tier,seats,reserved,expected] of cfg) {
  const {service}=setup({rows,contest:{scopeId,tier,seats,reserved}});
  assert.deepEqual((await service.selectEligible(rows.map(r=>r.cid))).filter(x=>x.eligible).map(x=>x.cid),expected);
 }
});
test('does not infer voter or candidate rights from account identity, nor accept sparse NPCs',async()=>{
 const rows=[person('P0','player',{voteTiers:['district'],candidateTiers:[]}),
  person('P1','player',{alive:false}),person('P2','player',{registered:false}),
  person('P3','npc',{npcTier:'background'}),person('P4','player',{bornWorldMs:Date.UTC(2016,0,1)}),
  person('P5','npc',{bornWorldMs:Date.UTC(1955,0,1)})];
 const {service,reads}=setup({rows});
 assert.deepEqual((await service.selectEligible(rows.map(x=>x.cid))).map(x=>x.eligible),[true,false,false,false,false,true]);
 assert.deepEqual(await service.verifyNomination(candidate('P0')),{eligible:false,code:'NO_CANDIDATE_RIGHT'});
 assert.equal(reads.history.length,0);
});
test('enforces the approver-selected leap birthday policy on authoritative local date',async()=>{
 const rows=[person('LEAP','player',{bornWorldMs:Date.UTC(2008,1,29,12)})];
 const a=setup({rows,franchise:{minAgeYears:21,leapDay:'march-1'}});
 const b=setup({rows,franchise:{minAgeYears:21,leapDay:'feb-28'}});
 assert.equal((await a.service.selectEligible(['LEAP']))[0].eligible,false);
 assert.equal((await b.service.selectEligible(['LEAP']))[0].eligible,true);
});
test('checks signed authority actor type and ownership, not caller-provided user ids',async()=>{
 const {service,reads}=setup();
 assert.deepEqual(await service.verifyNomination({...candidate(),actor:actor('NPC:33','player')}),{eligible:false,code:'NO_MATCHING_NOMINATION_IDENTITY'});
 assert.deepEqual(await service.verifyNomination(candidate('NPC:33','player')),{eligible:false,code:'NO_MATCHING_NOMINATION_IDENTITY'});
 assert.equal(reads.history.length,0);
 await assert.rejects(service.verifyNomination({...candidate(),actor:null}),/trusted nomination actor/i);
});
test('admits authentic player or NPC independent nomination, writes nothing and binds revisions',async()=>{
 const {service,reads}=setup();
 const n=await service.verifyNomination(candidate('NPC:33','npc'));
 assert.deepEqual(n,{eligible:true,recorded:false,contestId:baseContest.id,scopeId:baseContest.scopeId,periodId:baseContest.periodId,
  cid:'NPC:33',lane:'reserved-independent',slateId:null,source:'npc',rosterRevision:'roster-v7',directoryRevision:'directory-v3',
  historyRevision:'history-v5',checkedWorldMs:frozen+1000,validUntilWorldMs:frozen+2000});
 assert.equal((await service.verifyNomination(candidate())).eligible,true);
 assert.deepEqual(reads.history[0],{cid:'NPC:33',worldMs:frozen+1000,periodId:baseContest.periodId,contestId:baseContest.id,
  scopeId:baseContest.scopeId,ruleVersion:baseContest.ruleVersion});
});
test('reserves independent seats only for independent affiliation and open lanes only for approved lists',async()=>{
 const party=setup({history:{affiliation:{kind:'party',approvedSlates:['party-g1-port']}}}).service;
 const ind=setup().service;
 assert.deepEqual(await party.verifyNomination(candidate()),{eligible:false,code:'AFFILIATION_NOT_ELIGIBLE'});
 assert.deepEqual(await ind.verifyNomination(candidate('P1','player','party-list','party-g1-port')),{eligible:false,code:'AFFILIATION_NOT_ELIGIBLE'});
 assert.deepEqual(await party.verifyNomination(candidate('P1','player','party-list','party-other')),{eligible:false,code:'AFFILIATION_NOT_ELIGIBLE'});
 assert.equal((await party.verifyNomination(candidate('P1','player','party-list','party-g1-port'))).eligible,true);
 await assert.rejects(ind.verifyNomination(candidate('P1','player','reserved-independent','party-other')),/lane/);
});
test('clock opening is inclusive and closing exclusive, and early/late attempts do no history or roster reads',async()=>{
 for(const clock of [frozen+999,frozen+2000,frozen+8000]){
  const {service,reads}=setup({clock});
  assert.deepEqual(await service.verifyNomination(candidate()),{eligible:false,code:'NOMINATIONS_CLOSED'});
  assert.equal(reads.roster.length,0);
 }
});
test('active office across tier blocks overlap but allows adjacent completed term',async()=>{
 const row={scopeId:'gold-coast',tier:'state',termStartsWorldMs:frozen+100,termEndsWorldMs:frozen+5001};
 const conflict=setup({history:{offices:[row]}}).service;
 const adjacent=setup({history:{offices:[{...row,termEndsWorldMs:frozen+5000}]}}).service;
 assert.deepEqual(await conflict.verifyNomination(candidate()),{eligible:false,code:'OVERLAPPING_OFFICE_TERM'});
 assert.equal((await adjacent.verifyNomination(candidate())).eligible,true);
});
test('nomination history enforces one active bid, handles identical repeats, allows withdrawal',async()=>{
 const prior={contestId:baseContest.id,lane:'reserved-independent',slateId:null,status:'qualified',
   termStartsWorldMs:frozen+5000,termEndsWorldMs:frozen+10000};
 const outcomes=[
  [prior,'ALREADY_RECORDED'],
  [{...prior,lane:'party-list',slateId:'previous-party'},'CONTEST_NOMINATION_CONFLICT'],
  [{...prior,contestId:'other-chamber',status:'pending'},'OVERLAPPING_NOMINATION'],
 ];
 for(const [n,code] of outcomes) assert.deepEqual(await setup({history:{nominations:[n]}}).service.verifyNomination(candidate()),{eligible:false,code});
 assert.equal((await setup({history:{nominations:[{...prior,status:'withdrawn'}]}}).service.verifyNomination(candidate())).eligible,true);
});
test('detects revision, period, scope and duplicate binding errors rather than guessing',async()=>{
 for(const badRoster of [{revision:'stale'},{directoryRevision:'wrong'},{periodId:'prior'},{frozenWorldMs:frozen+1},
                          {rows:[person('P1'),person('P1')]},{rows:[person('SNEAK')]}]) {
  await assert.rejects(setup({badRoster}).service.selectEligible(['P1']),/snapshot|authoritative CID/);
 }
 for(const history of [{scopeId:'not-port'},{contestId:'other'},{ruleVersion:'old'},{periodId:'old'},{worldMs:frozen+1234}]) {
  await assert.rejects(setup({history}).service.verifyNomination(candidate()),/authoritative nomination history/);
 }
 const {service}=setup();
 await assert.rejects(service.selectEligible(['P1','P1']),/duplicate/i);
 await assert.rejects(service.selectEligible(Array.from({length:513},(_,i)=>'CID-'+i)),/512/);
});
test('rejects unapproved or malformed geography and seat modifications on initialization',()=>{
 assert.throws(()=>setup({directory:{approved:false}}),/approved geography/i);
 assert.throws(()=>setup({directory:{units:[...units,{id:'dupe-root',tier:'federal',parentId:null}]}}),/federal root/);
 assert.throws(()=>setup({directory:{units:units.map((u,i)=>i===0?{...u,parentId:'high-valley'}:u)}}),/federal root/);
 assert.throws(()=>setup({directory:{units:units.map((u,i)=>i===6?{...u,parentId:'upper-mill'}:u)}}),/parent geography/);
 assert.throws(()=>setup({contest:{scopeId:'gold-coast'}}),/approved tier/);
 assert.throws(()=>setup({contest:{seats:51}}),/approved constitution/);
 assert.throws(()=>setup({contest:{termStartsWorldMs:frozen}}),/world-time/);
});
test('rejects unreconciled locality, grants and malformed NPC identity records',async()=>{
 for(const row of [person('P1','player',{homeUnitId:'unknown'}),person('P1','npc',{npcTier:'unknown'}),
                   person('P1','player',{voteTiers:['district'],candidateTiers:['state']}),
                   person('P1','player',{voteTiers:['district','district']})]) {
  await assert.rejects(setup({rows:[row]}).service.selectEligible(['P1']),/unreconciled|malformed|exceed/i);
 }
});
