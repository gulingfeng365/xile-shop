import assert from 'node:assert/strict';
import test from 'node:test';
import {newOfficialC38Routes} from './official-c38-route-composer.mjs';
import {newOfficialStationProgress} from './official-station-progress.mjs';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const origin='https://example.test',id='c38-ref-privacy';
const zero=()=>({yes:0,no:0,invalid:0,blank:0});
function scenario({player=[1,0],reserve=[62,31],small=[2,0],ordinary=[27,13],threshold=10}={}){
 const station=(id,n,[yes,no],actor)=>({id,registered:{player:0,politicalNpc:0,[actor]:n},rollRoot:hash(id),
  counts:{player:zero(),politicalNpc:zero(),[actor]:{yes,no,blank:0,invalid:0}}});
 const rows=[station('national-online',20,player,'player'),station('reserve',100,reserve,'politicalNpc'),
  station('small',30,small,'politicalNpc'),station('ordinary',50,ordinary,'politicalNpc')];
 const plan={verified:true,scope:'official-frozen-stations',electionId:id,planRoot:hash('frozen'),registry:hash('reg'),
  commitment:hash('commit'),closesAt:100,disclosureMin:threshold,stations:rows.map(({counts,...s})=>s)};
 const reports=rows.map(({id:stationId,registered,rollRoot,counts})=>({stationId,id,verified:true,reconciled:true,
  planRoot:plan.planRoot,registry:plan.registry,commitment:plan.commitment,rollRoot,reconciledRegistered:registered,
  evidenceRoot:hash(stationId+'proof'),verifiedAt:101,counts}));
 const sum=keys=>{
  const a={registered:0,...zero()};
  for(const s of rows)for(const key of keys){a.registered+=s.registered[key];for(const f of Object.keys(zero()))a[f]+=s.counts[key][f];}
  a.valid=a.yes+a.no;a.cast=a.valid+a.blank+a.invalid;a.abstain=a.registered-a.cast;return a;
 };
 const combined=sum(['player','politicalNpc']);
 const status={phase:'certified',id,available:true,source:'official',closedAt:100,asOfGameMs:102,opensAt:10,closesAt:100,
  certificationVerified:true,player:sum(['player']),politicalNpc:sum(['politicalNpc']),combined,
  outcome:combined.valid===0?'no-valid-ballots':combined.yes>combined.no?'pass':'does-not-pass'};
 const flags={n:4,bad:false};
 const stationProgress=newOfficialStationProgress({readVerifiedPlan:async()=>plan,
  readCertifiedStationReports:async()=>flags.bad?reports.map(r=>({...r,verified:false})):reports.slice(0,flags.n)});
 const handler=newOfficialC38Routes({origin,progress:{read:async()=>status},publisher:{publish:async()=>null},stationProgress,
  authenticateOwner:async()=>null,readReleaseState:async()=>({confirmed:true,scope:'official-c38-joint-release',status:'enabled',id})});
 const get=async(name,code=200)=>{
  const r=await handler(new Request(origin+'/api/governance/referendums/'+id+'/'+name));
  assert.equal(r.status,code);assert.match(r.headers.get('cache-control'),/no-store/);return r.json();
 };
 return {get,plan,status,flags};
}
const both=async (f,code)=>Promise.all(['progress','result'].map(k=>f.get(k,code)));
const protectedGroups=x=>{assert.equal(x.player,null);assert.equal(x.politicalNpc,null);};
test('both paths withhold source totals and keep the same reserve from partial counting to final',async()=>{
 const f=scenario();
 for(const phase of ['counting','counted-awaiting-certification','certified']){
  f.status.phase=phase;
  for(const x of await both(f)){
   protectedGroups(x);assert.equal(x.stations.completed,4);assert.deepEqual(x.stations.results.map(s=>s.id),['ordinary']);
   assert.equal(x.disclosure,phase==='certified'?'combined-only':'station-only');
   assert.deepEqual(x.combined,phase==='certified'?f.status.combined:null);
   assert.equal(x.outcome,phase==='certified'?'pass':null);
   assert.equal('proof' in x,false);
  }
 }
});
test('no precise totals or decision until all station data is authenticated and complete',async()=>{
 const f=scenario();
 f.flags.n=3;
 for(const x of await both(f)){assert.equal(x.disclosure,'withheld');protectedGroups(x);assert.equal(x.combined,null);assert.equal(x.outcome,null);assert.equal(x.stations.completed,3);}
 f.flags.bad=true;
 for(const x of await both(f)){assert.equal(x.stations,null);protectedGroups(x);assert.equal(x.combined,null);assert.equal(x.outcome,null);}
});
test('no thin, empty, nearly unanimous or below-policy reserve permits national subtraction',async()=>{
 for(const reserve of [[0,0],[3,4],[0,20],[1,42],[11,7]]){
  const f=scenario({reserve,threshold:20});
  for(const x of await both(f)){
   protectedGroups(x);assert.equal(x.combined,null);assert.equal(x.outcome,null);assert.equal(x.disclosure,'withheld');
   assert.equal(x.stations.results.length,1);
  }
 }
});
test('full authenticated final retains public aggregate and original station identities when every station clears the threshold',async()=>{
 const f=scenario({player:[6,6],small:[7,5]});
 for(const x of await both(f)){
  assert.equal(x.disclosure,'full');assert.deepEqual(x.player,f.status.player);assert.deepEqual(x.politicalNpc,f.status.politicalNpc);
  assert.deepEqual(x.combined,f.status.combined);assert.equal(x.stations.results.length,4);
 }
});
test('even balanced national totals cannot conceal contradictory signed sources',async()=>{
 const f=scenario({player:[6,6],small:[7,5]});
 f.status.player.yes--;f.status.player.no++;f.status.politicalNpc.yes++;f.status.politicalNpc.no--;
 for(const x of await both(f,503))assert.equal(Object.hasOwn(x,'combined'),false);
});
test('a closed status without certification cannot expose live aggregate changes',async()=>{
 const f=scenario();f.status.phase='counting';f.flags.n=2;
 for(const x of await both(f)){protectedGroups(x);assert.equal(x.combined,null);assert.deepEqual(x.stations.results,[]);}
 f.flags.n=4;
 for(const x of await both(f)){protectedGroups(x);assert.equal(x.combined,null);assert.deepEqual(x.stations.results.map(v=>v.id),['ordinary']);}
});
