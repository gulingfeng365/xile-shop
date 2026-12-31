import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,chmodSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {auditGitEnv} from './xl-map-02-h-ref-audit.mjs';
import {execFileSync} from 'node:child_process';
import {auditComposition} from './xl-map-02-h-composition-audit.mjs';
function setup(t){
 const repo=mkdtempSync(join(tmpdir(),'xl-h-composition-'));
 t.after(()=>rmSync(repo,{recursive:true,force:true}));
 const git=(...a)=>execFileSync('git',['-C',repo,...a],{env:auditGitEnv(),encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const put=(p,s,root=repo)=>{const path=join(root,p);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,s)};
 const commit=()=>{git('add','--all');git('commit','-qm','isolated fixture');return git('rev-parse','HEAD')};
 git('init','-q');git('config','user.name','fixture');git('config','user.email','fixture@example.invalid');
 put('.gitignore','ignored-runtime/\n');put('a-old','original A');put('b-old','original B');put('formal.txt','prior version');put('signed/resource.json','original signed bytes');
 const base=commit();
 git('checkout','-qb','a',base);put('a-added','candidate A');rmSync(join(repo,'a-old'));const a=commit();
 git('checkout','-qb','b',base);put('b-old','candidate B');const b=commit();
 git('checkout','-qb','formal',base);put('formal.txt','new formal version');const formal=commit();
 const worktree=mkdtempSync(join(tmpdir(),'xl-h-composed-'));t.after(()=>rmSync(worktree,{recursive:true,force:true}));
 git('worktree','add','-q','--detach',worktree,formal);
 const compose=()=>{put('a-added','candidate A',worktree);rmSync(join(worktree,'a-old'),{force:true});put('b-old','candidate B',worktree)};
 compose();
 const cfg={repo,worktree,base,formal,claims:[{owner:'A',ref:a,paths:['a']},{owner:'B',ref:b,paths:['b']}]};
 return {repo,worktree,base,formal,cfg,git,put,commit};
}
test('real Git byte, mode, deletion and upstream source composition; no inferred runtime or signature',t=>{
 const {cfg,worktree,put}=setup(t);
 put('ignored-runtime/cache','ignored fixture',worktree);
 const r=auditComposition(cfg);
 assert.equal(r.compositionPass,true);
 assert.equal(r.currentIntegrationChangedPaths,1);
 assert.equal(r.candidateChangedPaths,3);assert.equal(r.matchedCandidate,3);
 assert.equal(r.formalPaths,5);assert.equal(r.matchedFormalUnchanged,3);assert.equal(r.matchedPaths,5);
 assert.equal(r.evidence.signedResources,'not-signature-verification');
 assert.equal(r.evidence.productionArtifact,'not-verified');assert.equal(r.evidence.ignoredArtifacts,'not-audited');
 assert.equal(readFileSync(join(worktree,'signed/resource.json'),'utf8'),'original signed bytes');
 assert.equal(auditComposition(cfg).expectedCompositionDigest,r.expectedCompositionDigest);
});
test('byte mismatch, signed file edit, unexpected source, mode and deleted paths fail independently',t=>{
 const {cfg,worktree,put}=setup(t);
 put('a-added','tampered A',worktree);
 put('signed/resource.json','changed',worktree);
 put('extra-source.js','unexpected',worktree);
 put('a-old','deleted but back',worktree);
 chmodSync(join(worktree,'b-old'),0o755);
 const r=auditComposition(cfg);assert.equal(r.compositionPass,false);
 for(const [path,reason] of [['a-added','blob-mismatch'],['signed/resource.json','blob-mismatch'],['extra-source.js','unexpected-unignored-path'],['a-old','deleted-path-present'],['b-old','mode-mismatch']]){
   assert(r.violations.some(v=>v.path===path&&v.reason===reason),path);
 }
});
test('symlink ancestor not read; stale formal HEAD or staged files fail',t=>{
 const {cfg,worktree,repo,put,git}=setup(t);
 rmSync(join(worktree,'signed'),{recursive:true});
 symlinkSync(join(repo,'signed'),join(worktree,'signed'));
 const r=auditComposition(cfg);assert(r.violations.some(v=>v.reason==='symlink'&&v.path==='signed/resource.json'));
 put('source-extra','untrusted',worktree);
 git('-C',worktree,'add','source-extra');
 const staged=auditComposition(cfg);assert(staged.violations.some(v=>v.reason==='staged-index-changes'));assert.equal(staged.matchedPaths,0);
 const stale=auditComposition({...cfg,formal:cfg.base});assert(stale.violations.some(v=>v.reason==='worktree-head-not-formal'));assert.equal(stale.matchedPaths,0);
});
test('same path changed on current integration is a hard blocker even with matching candidate bytes',t=>{
 const {cfg,git,put,commit}=setup(t);
 git('checkout','formal');put('a-added','candidate A');const movedFormal=commit();
 const r=auditComposition({...cfg,formal:movedFormal});
 assert.equal(r.compositionPass,false);
 assert.deepEqual(r.overlap,[{owner:'A',path:'a-added'}]);
 assert(r.violations.some(v=>v.reason==='current-integration-overlap'));
 assert.equal(r.matchedPaths,0);
});
test('staged gitlink fails even with ignored submodule diffs',t=>{
 const {cfg,git,worktree,base}=setup(t);
 git('config','diff.ignoreSubmodules','all');
 git('-C',worktree,'update-index','--add','--cacheinfo','160000,'+base+',a-module');
 const r=auditComposition(cfg);
 assert(r.violations.some(v=>v.reason==='staged-index-changes'));
 assert.equal(r.matchedPaths,0);
});
test('expected file and directory transitions work in both directions, unknown children fail',t=>{
 const {cfg,git,worktree,base,repo,put,commit}=setup(t);
 git('checkout','-qb','transition',base);
 for(const root of [repo,worktree]){
   rmSync(join(root,'a-old'),{force:true});
   put('a-old/inside','new',root);
   rmSync(join(root,'signed'),{recursive:true});
   put('signed','flat',root);
 }
 put('a-added','candidate A');
 cfg.claims[0]={owner:'A',ref:commit(),paths:['a','signed']};
 const r=auditComposition(cfg);
 assert.deepEqual(r.violations,[]);
 assert.equal(r.compositionPass,true);
 put('a-old/other','unclaimed',worktree);
 assert.equal(auditComposition(cfg).compositionPass,false);
});
test('an intent-to-add path is neither a clean index nor an ignored artifact',t=>{
 const {cfg,git,worktree,put}=setup(t);
 put('unapproved','unknown',worktree);
 git('-C',worktree,'add','-N','unapproved');
 const r=auditComposition(cfg);
 assert(r.violations.some(v=>v.reason==='staged-index-changes'));
});
test('a parent hook cannot divert the audit to its own clean index',t=>{
 const {cfg,git,worktree,repo,put}=setup(t);
 put('unapproved','unknown',worktree);
 git('-C',worktree,'add','unapproved');
 const prior=process.env.GIT_INDEX_FILE;
 try{
  process.env.GIT_INDEX_FILE=join(repo,'.git','index');
  assert(auditComposition(cfg).violations.some(v=>v.reason==='staged-index-changes'));
 }finally{
  if(prior===undefined)delete process.env.GIT_INDEX_FILE;
  else process.env.GIT_INDEX_FILE=prior;
 }
});
