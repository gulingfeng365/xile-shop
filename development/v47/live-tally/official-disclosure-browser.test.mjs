import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
// Synthetic actors only. All HTTP requests are intercepted, using the real C38 route serializer.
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

const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:360,height:740},serviceWorkers:'block'});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let reply;
 await page.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url());
  if(u.origin!==origin||r.method()!=='GET'){errors.push('unexpected request');return route.abort();}
  if(u.pathname==='/api/governance/referendums/'+id+'/progress')return route.fulfill({json:reply});
  if(/^\/(?:referendum-count\.(js|html|css)|official-civic-entry-ballot\.js)$/.test(u.pathname))
   return route.fulfill({path:fileURLToPath(new URL('../../../site'+u.pathname,import.meta.url))});
  return route.fulfill({status:404,body:''});
 });
 const panel=page.locator('#national-result'),status=page.locator('#count-status');
 const load=async x=>{reply=x;await page.goto(origin+'/referendum-count.html?id='+id);await panel.waitFor();};
 const change=async x=>{reply=x;await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));};
 const f=scenario();f.status.phase='counting';
 await load(await f.get('progress'));
 assert.match(await panel.innerText(),/目前只公布/);
 assert.equal(await page.locator('#station-list li').count(),1);
 assert.doesNotMatch(await panel.innerText(),/玩家|NPC|赞成|反对|全国结果/);
 f.status.phase='certified';f.flags.n=3;
 const delayed=await f.get('progress');
 await load(delayed);
 assert.match(await panel.innerText(),/保护秘密投票/);
 assert.doesNotMatch(await panel.innerText(),/玩家|NPC|赞成|反对|通过/);
 assert.match(await status.innerText(),/3 \/ 4/);
 f.flags.n=4;const safe=await f.get('progress');
 await change({...delayed,disclosure:'unexpected'});
 await status.filter({hasText:'暂时无法更新'}).waitFor();
 assert.match(await panel.innerText(),/保护秘密投票/);
 await change(safe);
 await panel.filter({hasText:'全国结果 · 通过'}).waitFor();
 assert.match(await panel.innerText(),/合计：赞成/);
 assert.doesNotMatch(await panel.innerText(),/玩家：|NPC：/);
 assert.equal(await page.locator('#station-list li').count(),1);
 const suppressed=scenario({reserve:[20,0]});
 await load(await suppressed.get('progress'));
 assert.match(await panel.innerText(),/已认证/);assert.doesNotMatch(await panel.innerText(),/通过|赞成|反对/);
 assert.match(await status.innerText(),/4 \/ 4/);
 const open=scenario({player:[6,6],small:[7,5]});
 open.flags.bad=true;await load(await open.get('progress'));
 assert.match(await status.innerText(),/尚未核实/);assert.match(await panel.innerText(),/已认证/);
 open.flags.bad=false;await change(await open.get('progress'));
 await panel.filter({hasText:'玩家：赞成'}).waitFor();
 assert.match(await panel.innerText(),/NPC：赞成/);
 assert.equal(await page.locator('#station-list li').count(),4);
 assert.deepEqual(errors,[]);
 console.log('PASS synthetic C38 route → browser: station-only, withheld, delayed disclosure to combined-only/full, unauthorized shape refused and no private actor fields.');
}finally{await browser.close();}

