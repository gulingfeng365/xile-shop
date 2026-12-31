import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,renameSync,symlinkSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {auditGitEnv} from './xl-map-02-h-ref-audit.mjs';
import {execFileSync} from 'node:child_process';
import {auditRefs} from './xl-map-02-h-ref-audit.mjs';
function fixture(t){
  const repo=mkdtempSync(join(tmpdir(),'xl-h-git-'));
  t.after(()=>rmSync(repo,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',['-C',repo,...args],{env:auditGitEnv(),encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init','-q');git('config','user.name','fixture');git('config','user.email','fixture@example.invalid');
  const put=(file,data='fixture')=>{let p=join(repo,file);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,data)};
  const commit=()=>{git('add','-A');git('commit','-qm','fixture');return git('rev-parse','HEAD')};
  put('a-old.mjs');put('b-old.mjs');const base=commit();
  const branch=name=>git('checkout','-qb',name,base);
  return {repo,git,put,commit,branch,base};
}
test('two independent branches report source scope only; no official or runtime evidence inferred',t=>{
  const {repo,base,branch,put,commit,git}=fixture(t);
  branch('a');put('a-new.mjs');commit();branch('b');put('b-new.mjs');commit();
  const status=git('status','--porcelain'),head=git('rev-parse','HEAD');
  const r=auditRefs({repo,base,claims:[{owner:'A',ref:'a',paths:['a']},{owner:'B',ref:'b',paths:['b']}]});
  assert.equal(r.sourceScopePass,true);assert.equal(r.uniqueChangedPaths,2);assert.deepEqual(r.overlaps,[]);
  assert.equal(r.evidence.officialBrowserAcceptance,'not-verified');assert.equal(r.evidence.serverLoad,'not-measured');
  assert.equal(git('status','--porcelain'),status);assert.equal(git('rev-parse','HEAD'),head);
});
test('deletion and rename both count, shared paths and duplicate ownership fail',t=>{
  const {repo,base,branch,put,commit}=fixture(t);
  branch('a');renameSync(join(repo,'b-old.mjs'),join(repo,'a-moved.mjs'));put('a-overlap.mjs');commit();
  branch('b');put('a-overlap.mjs');put('b-extra.mjs');commit();
  const r=auditRefs({repo,base,claims:[{owner:'A',ref:'a',paths:['a']},{owner:'B',ref:'b',paths:['b']}]});
  assert.equal(r.sourceScopePass,false);
  assert(r.groups[0].violations.some(v=>v.path==='b-old.mjs'&&v.reason==='outside-claim'));
  assert(r.groups[0].changes.some(v=>v.path==='b-old.mjs'&&v.status==='D'));
  assert.deepEqual(r.overlaps,[{path:'a-overlap.mjs',owners:['A','B']}]);
  assert.throws(()=>auditRefs({repo,base,claims:[{owner:'A',ref:'a',paths:['a']},{owner:'A',ref:'b',paths:['b']}]}),/duplicate/);
});
test('symlinks, misleading prefixes, divergent base, and claims overlap fail closed',t=>{
  const {repo,base,branch,put,commit}=fixture(t);
  branch('a');symlinkSync('b-old.mjs',join(repo,'a-link'));put('abc.mjs');const a=commit();
  branch('other');put('b-other.mjs');const other=commit();
  const r=auditRefs({repo,base:other,claims:[{owner:'A',ref:a,paths:['a']},{owner:'B',ref:other,paths:['a-sub']}]});
  assert.equal(r.sourceScopePass,false);assert.equal(r.groups[0].basedOnBaseline,false);
  assert(r.groups[0].violations.some(v=>v.path==='a-link'&&v.reason==='symlink-or-gitlink'));
  assert(r.groups[0].violations.some(v=>v.path==='abc.mjs'&&v.reason==='outside-claim'));
  assert.equal(r.claimConflicts.length,1);
  assert.throws(()=>auditRefs({repo,base:'--help',claims:[{owner:'A',ref:a,paths:['a']}]}),/Git read failed/);
  assert.throws(()=>auditRefs({repo,base,claims:[{owner:'A',ref:a,paths:['../a']}]}),/invalid/);
});
test('repository diff policy cannot hide changed gitlinks',t=>{
  const {repo,base,branch,git}=fixture(t);
  branch('a');git('update-index','--add','--cacheinfo','160000,'+base+',a-module');
  git('commit','-qm','gitlink');git('config','diff.ignoreSubmodules','all');
  const r=auditRefs({repo,base,claims:[{owner:'A',ref:'a',paths:['a']}]});
  assert.equal(r.sourceScopePass,false);
  assert.deepEqual(r.groups[0].violations,[{path:'a-module',reason:'symlink-or-gitlink'}]);
});
test('replacement refs do not rewrite claimed commits or hide out-of-scope paths',t=>{
  const {repo,base,branch,git,put,commit}=fixture(t);
  branch('a');put('outside');const head=commit();
  git('replace',head,base);
  const r=auditRefs({repo,base,claims:[{owner:'A',ref:head,paths:['a']}]});
  assert.deepEqual(r.groups[0].violations,[{path:'outside',reason:'outside-claim'}]);
  assert.throws(()=>auditRefs({repo,base,claims:[{owner:'A',ref:head,paths:['a/.GIT/config']}]}),/invalid/);
});
test('relative diff settings and a nested starting directory cannot narrow scope',t=>{
  const {repo,git,branch,base,put,commit}=fixture(t);
  branch('a');put('inner/owned');put('outside');const head=commit();
  git('config','diff.relative','true');
  const r=auditRefs({repo:join(repo,'inner'),base,claims:[{owner:'A',ref:head,paths:['inner']}]});
  assert.equal(r.uniqueChangedPaths,2);
  assert.deepEqual(r.groups[0].violations,[{path:'outside',reason:'outside-claim'}]);
});
test('ambiguous short names cannot silently select a tag instead of a branch',t=>{
  const {repo,git,branch,base,put,commit}=fixture(t);
  branch('a');put('outside');const head=commit();
  git('tag','a',base);git('config','core.warnAmbiguousRefs','false');
  const audit=ref=>auditRefs({repo,base,claims:[{owner:'A',ref,paths:['a']}]});
  assert.throws(()=>audit('a'),/ambiguous/i);
  assert.equal(audit('refs/heads/a').groups[0].head,head);
  assert.equal(audit(head).sourceScopePass,false);
});
test('missing changed blob is an input failure, even if both trees exist',t=>{
  const {repo,git,branch,base,put,commit}=fixture(t);
  branch('a');put('a-new','unique bytes');const head=commit();
  const blob=git('rev-parse',head+':a-new');
  rmSync(join(repo,'.git','objects',blob.slice(0,2),blob.slice(2)));
  assert.throws(()=>auditRefs({repo,base,claims:[{owner:'A',ref:head,paths:['a']}]}),/blob|Git read failed/i);
});
