import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {composeG10Privacy,reverseG10Privacy,exactR841Base,exactR841Output} from './world63-r841-g10-privacy-career-display-composer.mjs';
const assets={
 '/city2d.js':readFileSync(process.env.XILE_R841_CITY,'utf8'),
 '/city2d-society.js':readFileSync(process.env.XILE_R841_SOCIETY,'utf8'),
 '/open-world.html':readFileSync(process.env.XILE_R841_SHELL,'utf8'),
 '/city2d-pocket.js':readFileSync(process.env.XILE_R841_POCKET,'utf8'),
 '/city2d-world-calendar.js':readFileSync(process.env.XILE_R841_CLOCK,'utf8')
};
const journal=readFileSync(process.env.XILE_R841_JOURNAL,'utf8');
assert.equal(createHash('sha256').update(journal).digest('hex'),'f0d3e72f346a5a3050443b0ea58532de4978fdcb10732903d6cb935f73a2044d');
const r=composeG10Privacy(assets,{expectedBase:exactR841Base,expectedOutput:exactR841Output});
test('actual R841 combined 27 behavior and 2 cache anchors; inverse restores exact five assets',()=>{
 assert.equal(r.receipt.patches.length,29);assert.deepEqual(r.receipt.changed.sort(),['/city2d-society.js','/city2d.js','/open-world.html'].sort());
 assert.deepEqual(reverseG10Privacy(r.assets,r.receipt),assets);
 assert.equal(r.assets['/city2d-pocket.js'],assets['/city2d-pocket.js']);assert.equal(r.assets['/city2d-world-calendar.js'],assets['/city2d-world-calendar.js']);
 assert.throws(()=>composeG10Privacy({...assets,'/city2d.js':assets['/city2d.js']+'\n'},{expectedBase:exactR841Base}));
});
const dir=dirname(fileURLToPath(import.meta.url));
const specs=[
 ['formal-avatar-editor-scope','const composed=composeAvatarScope(source);',"const composed={output:readFileSync(process.env.XILE_COMBO_SOC,'utf8'),before:hostHash,after:process.env.XILE_COMBO_SOC_SHA};",'c1aa09c82c70d191f04c2c73bd26a4778d909edbf03ce700e772c6151a46f079'],
 ['formal-journal-role-scope','const composed=composeJournalScope(source);',"const composed={output:readFileSync(process.env.XILE_COMBO_SOC,'utf8'),before:hostHash,after:process.env.XILE_COMBO_SOC_SHA};",'78c854286bb5699896d0f9849c632595bad90d5e1b916adf2426eac8b22f5184'],
 ['npc-dialog-role-scope','const composed=composeNpcDialog(city,society);',"const composed={city:readFileSync(process.env.XILE_COMBO_CITY,'utf8'),society:readFileSync(process.env.XILE_COMBO_SOC,'utf8'),after:{city:process.env.XILE_COMBO_CITY_SHA,society:process.env.XILE_COMBO_SOC_SHA}};",null],
 ['career-shift-clock-display','const c=composeCareerShiftDisplay(host,clock);',"const c={output:readFileSync(process.env.XILE_COMBO_SOC,'utf8'),after:process.env.XILE_COMBO_SOC_SHA};",'84efb738e922e2005540b6036b2252eb6804002177c80a922555ff7d56724d01']
];
test('reuse 23 original meaningful native regressions against the final actual R841 combination',()=>{
 const work=mkdtempSync(join(tmpdir(),'g10-privacy-regression-'));
 try{
  const files={};for(const [key,content] of Object.entries(assets)){
   files[key]=join(work,key.slice(1)+'.mjs');writeFileSync(files[key],content)
  }
  const candidateCity=join(work,'candidate-city.mjs'),candidateSoc=join(work,'candidate-society.mjs'),reader=join(work,'journal-original.mjs');
  writeFileSync(candidateCity,r.assets['/city2d.js']);writeFileSync(candidateSoc,r.assets['/city2d-society.js']);writeFileSync(reader,journal);
  for(const candidate of [candidateCity,candidateSoc])execFileSync(process.execPath,['--check',candidate]);
  const tests=[];
  for(const [name,before,after,previous] of specs){
   const stem='compose-world63-g10-'+name,mod=stem+'.mjs',testFile=stem+'.test.mjs';
   writeFileSync(join(work,mod),readFileSync(join(dir,mod),'utf8'));
   let source=readFileSync(join(dir,testFile),'utf8');
   const replace=(a,b)=>{if(source.split(a).length!==2)throw Error('joint test exact anchor '+name+' '+a.slice(0,50));source=source.replace(a,b)};
   replace(before,after);
   if(previous)replace(previous,exactR841Output['/city2d-society.js']);
   if(name==='npc-dialog-role-scope')replace('assert.equal(hash(city),cityHash);','assert.equal(hash(city),process.env.XILE_COMBO_BASE_CITY_SHA);');
   const target=join(work,testFile);writeFileSync(target,source);tests.push(target)
  }
  const env={...process.env,XILE_NPC_CITY:files['/city2d.js'],XILE_NPC_SOCIETY:files['/city2d-society.js'],XILE_AVATAR_HOST:files['/city2d-society.js'],XILE_JOURNAL_SOC:files['/city2d-society.js'],XILE_JOURNAL_MODULE:reader,XILE_CAREER_HOST:files['/city2d-society.js'],XILE_CAREER_CLOCK:files['/city2d-world-calendar.js'],XILE_COMBO_SOC:candidateSoc,XILE_COMBO_CITY:candidateCity,XILE_COMBO_SOC_SHA:exactR841Output['/city2d-society.js'],XILE_COMBO_CITY_SHA:exactR841Output['/city2d.js'],XILE_COMBO_BASE_CITY_SHA:exactR841Base['/city2d.js']};
  delete env.NODE_TEST_CONTEXT;
  const result=execFileSync(process.execPath,['--test',...tests],{env,encoding:'utf8'});
  assert.match(result,/tests 23/);assert.match(result,/pass 23/);assert.match(result,/fail 0/);console.log(result);
 }finally{rmSync(work,{recursive:true,force:true})}
});
