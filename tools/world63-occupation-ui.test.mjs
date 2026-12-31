import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cityOccupationModel,normalizeOccupationReadout,occupationChoices,occupationReadoutSchema} from '../site/city2d-occupation-panel.js';
import {byCity,scaleOf} from '../site/city2d-employment.js';
import {industries} from '../site/city2d-jobs.js';
import {patchOccupationSociety,patchOccupationEmployment} from './world63-occupation-ui-patch.mjs';
const packet=(fields={})=>({schema:occupationReadoutSchema,city:0,scope:'official',verified:true,
 source:'fixture-authority',revision:7,asOfWorldMs:9000,rows:[{sector:4,occupation:'医生',modelJobs:20,
  rosterCount:12,employedCount:11,scheduledCount:5,onDutyCount:3,unemployedCount:0}],...fields});
const doctor=s=>s?.rows.get('[4,"医生"]');
test('verified official enrollment, employment, shift and attendance remain separate counts including actual zero',()=>{
 const data=normalizeOccupationReadout(packet(),{city:0,officialOnly:true});
 assert.equal(data.origin,'fixture-authority');assert.equal(data.asOfWorldMs,9000);
 assert.deepEqual(Object.fromEntries(Object.entries(doctor(data)).filter(([k])=>k.endsWith('Count'))),
  {rosterCount:12,employedCount:11,scheduledCount:5,onDutyCount:3,unemployedCount:0});
 assert.equal(doctor(data).modelWorkers,null);
});
test('legacy, cross-city, cross-namespace, excessive or unverified snapshots must not show real workforce',()=>{
 for(const raw of [undefined,{crew:[1,2,3]},packet({city:1}),packet({schema:'legacy'}),packet({scope:'isolated'}),packet({rows:Array(257).fill(null)})])
  assert.equal(normalizeOccupationReadout(raw,{city:0,officialOnly:true}),null);
 for(const raw of [packet({verified:false}),packet({revision:null}),packet({source:undefined}),packet({asOfWorldMs:Infinity})]){
  const r=doctor(normalizeOccupationReadout(raw,{city:0,officialOnly:true}));
  assert.equal(r.rosterCount,null);assert.equal(r.onDutyCount,null);assert.equal(r.modelJobs,20);
 }
});
test('unknown numbers and duplicate occupation rows remain unknown; isolated records are tagged',()=>{
 const data=normalizeOccupationReadout(packet({scope:'isolated',rows:[
  {sector:4,occupation:'医生',employedCount:1},{sector:4,occupation:'医生',employedCount:2},
  {sector:5,occupation:'教师',rosterCount:'14',scheduledCount:5,onDutyCount:-1},
  {sector:8,occupation:null,scheduledCount:0,onDutyCount:1.1}
 ]}),{city:0});
 assert.equal(data.scope,'isolated');assert.equal(doctor(data),undefined);
 assert.deepEqual(data.rows.get('[5,"教师"]'),{sector:5,occupation:'教师',verified:true,origin:'fixture-authority',revision:7,modelPopulation:null,modelJobs:null,modelWorkers:null,rosterCount:null,employedCount:null,scheduledCount:5,onDutyCount:null,unemployedCount:null});
 assert.equal(data.rows.get('[8,null]').scheduledCount,0);assert.equal(data.rows.get('[8,null]').onDutyCount,null);
});
test('occupation search covers current role catalogues and names candidate cleaner without fabricating its availability',()=>{
 const search=q=>occupationChoices(industries,null,q);
 for(const [q,expected] of [['医生','医生'],['教师','教师'],['司机','公交司机']])
  assert.ok(search(q).some(r=>r.occupation===expected));
 assert.deepEqual(search('保洁员'),[{sector:9,occupation:'保洁员',label:'保洁员 · 建筑地产（候选目录）',planned:true}]);
 assert.equal(occupationChoices(industries,null).filter(x=>x.occupation===null).length,12);
 assert.equal(search(' no-match ').length,0);
 const readout=normalizeOccupationReadout(packet({rows:[{sector:9,occupation:'保洁员',rosterCount:0}]}),{city:0});
 assert.equal(occupationChoices(industries,readout,'保洁员')[0].planned,undefined);
});
test('national district census counted once while model sector work remains distinct',()=>{
 assert.equal(byCity.length,63);
 const results=byCity.map(rows=>cityOccupationModel(rows,scaleOf));
 assert.equal(results.reduce((n,x)=>n+x.modelPopulation,0),25_000_000);
 const sectors=results.flatMap(r=>[...r.bySector.values()]);
 assert.equal(sectors.length,63*12);
 assert.equal(sectors.reduce((n,x)=>n+x.modelJobs,0),12_678_963);
 assert.equal(sectors.reduce((n,x)=>n+x.modelWorkers,0),11_791_445);
 const model=cityOccupationModel([{id:'a',sector:0,population:7,workers:1,slots:2},{id:'a',sector:1,population:7,workers:2,slots:3},{id:'a',sector:0,population:7,workers:1,slots:2}]);
 assert.equal(model.modelPopulation,7);assert.equal(model.bySector.get(0).modelJobs,2);
 assert.equal(cityOccupationModel([]).modelPopulation,null);
 assert.deepEqual(cityOccupationModel([{id:'a',sector:1,workers:9,slots:2}]).bySector.get(1),{modelJobs:null,modelWorkers:null});
});
const file=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('checked-in changes have narrow single-use patch anchors and keep legacy recruitment actions',()=>{
 const society=file('../site/city2d-society.js'),employment=file('../site/city2d-employment.js');
 assert.throws(()=>patchOccupationSociety(society),/anchor/);
 assert.throws(()=>patchOccupationEmployment(employment),/anchor/);
 assert.match(society,/if\(tab===1&&towns.length>3\)registryPanel\(body,city,data,async\(key,number\)/);
 assert.match(society,/sync\(\{type:'registry',key,number\}\)/);
 assert.match(society,/if\(\['apply','found'\]\.includes\(command.type\)\)tab=3/);
 assert.match(employment,/await join\(row.key,n\)/);
 assert.match(employment,/人模型就业/);assert.doesNotMatch(employment,/人在岗|名在岗/);
 assert.match(society,/loadOccupation\?\?=import\('\.\/city2d-occupation-panel\.js\?v=world63-pop-ui-v4-public-services707v1'\)/);
});
if(process.env.XILE_PUBLIC_R466_SOCIETY){
 test('exact deployed R466 transform preserves route, map header and every pinned import',()=>{
  const source=readFileSync(process.env.XILE_PUBLIC_R466_SOCIETY,'utf8'),out=patchOccupationSociety(source);
  assert.match(out,/const endpoint='\/api\/world\/world63\/society'/);
  assert.deepEqual(out.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')&&!x.includes('const occupationHeaders=')),source.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')));
  const originalImports=source.split('\n').filter(x=>x.startsWith('import '));
  assert.deepEqual(out.split('\n').filter(x=>x.startsWith('import ')),
   originalImports.map(x=>x.replace('{totals,registryPanel}','{totals,registryPanel,byCity,scaleOf}')));
  assert.match(out,/if\(!command&&result\.occupationReadout\)occupationPacket=result\.occupationReadout/);
  assert.match(out,/endpoint\+'\?feed=occupation&city='\+encodeURIComponent\(selectedCity\)/);
  assert.throws(()=>patchOccupationSociety(out),/anchor/);
 });
}
