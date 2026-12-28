// Independent local evidence: verify a composed development worktree against
// exact Git objects, the current integration baseline, and ownership claims.
// Deliberately read-only; no checkout, fetch, staging, build, or publish.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {auditRefs} from './xl-map-02-h-ref-audit.mjs';

const safePath=p=>typeof p==='string'&&p.length>0&&!p.includes('\\')&&!p.includes('\u0000')&&!p.includes('\ufffd')&&p.split('/').every(x=>x&&x!=='.'&&x!=='..'&&x.toLowerCase()!=='.git');
const order=(a,b)=>a<b?-1:a>b?1:0;
const env={...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0'};
function git(repo,args,allowStatus=false){
  const r=spawnSync('git',['-C',repo,'--no-pager',...args],{env,encoding:'utf8',maxBuffer:32*1024*1024});
  if(r.error)throw r.error;
  if(r.status!==0&&!allowStatus)throw Error('Git read failed: '+args[0]+': '+r.stderr.trim());
  return r;
}
function nul(raw){
  if(!raw)return [];
  const a=raw.split('\0');if(a.pop()!=='')throw Error('Invalid NUL record');
  return a;
}
function tree(repo,sha){
  const result=new Map();
  for(const record of nul(git(repo,['ls-tree','-r','-z','--full-tree',sha]).stdout)){
    const m=/^([0-7]{6}) (blob|commit) ([a-f0-9]{40}|[a-f0-9]{64})\t([\s\S]+)$/.exec(record);
    if(!m||!safePath(m[4])||result.has(m[4]))throw Error('Invalid or duplicate tree path');
    result.set(m[4],{mode:m[1],type:m[2],blob:m[3]});
  }
  return result;
}
const same=(a,b)=>a?.mode===b?.mode&&a?.type===b?.type&&a?.blob===b?.blob;
const manifestDigest=entries=>createHash('sha256').update(JSON.stringify([...entries].sort(([a],[b])=>order(a,b)).map(([p,e])=>[p,e.mode,e.blob]))).digest('hex');
// No symlink ancestor may redirect the evidence reader outside this worktree.
function pathStat(root,p){
  let at=root;const parts=p.split('/');
  for(let i=0;i<parts.length;i++){
    at=join(at,parts[i]);let stat;
    try{stat=lstatSync(at)}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return {error:'missing'};throw e}
    if(stat.isSymbolicLink())return {error:'symlink'};
    if(i<parts.length-1&&!stat.isDirectory())return {error:'non-directory-ancestor'};
    if(i===parts.length-1)return {at,stat};
  }
  throw Error('Invalid path');
}
/** config: {repo, worktree, base, formal, claims:[{owner,ref,paths}]}.
 * worktree is a dedicated, quiescent checkout at formal, with a clean index.
 * Candidate changes may be reflected in the working files, not staged.
 */
export function auditComposition({repo,worktree,base,formal,claims}={}){
  if(typeof worktree!=='string'||!worktree)throw Error('Worktree required');
  const source=auditRefs({repo,base,claims});
  if(typeof formal!=='string'||!formal||formal.includes('\0'))throw Error('Invalid formal revision');
  const formalSha=git(repo,['rev-parse','--verify','--end-of-options',formal+'^{commit}']).stdout.trim();
  if(!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(formalSha))throw Error('Invalid formal SHA');
  const relation=git(repo,['merge-base','--is-ancestor',source.baseline,formalSha],true);
  if(![0,1].includes(relation.status))throw Error('Formal ancestry unavailable');
  const root=realpathSync(worktree);
  if(realpathSync(git(root,['rev-parse','--show-toplevel']).stdout.trim())!==root)throw Error('Worktree root required');
  const actualHead=git(root,['rev-parse','HEAD']).stdout.trim();
  const index=git(root,['diff','--cached','--quiet','--no-ext-diff','HEAD','--'],true);
  if(![0,1].includes(index.status))throw Error('Index comparison unavailable');
  const baseTree=tree(repo,source.baseline),formalTree=tree(repo,formalSha),expected=new Map(formalTree);
  const overlap=[],upstreamChanges=[...new Set([...baseTree.keys(),...formalTree.keys()])].filter(p=>!same(baseTree.get(p),formalTree.get(p))).sort(order);
  const upstreamSet=new Set(upstreamChanges),candidate=new Set(),violations=[];
  for(const g of source.groups){
    const t=tree(repo,g.head);
    for(const c of g.changes){
      candidate.add(c.path);
      if(upstreamSet.has(c.path))overlap.push({owner:g.owner,path:c.path});
      if(c.status==='D')expected.delete(c.path);
      else if(t.has(c.path))expected.set(c.path,t.get(c.path));
      else violations.push({path:c.path,reason:'candidate-tree-object-unavailable'});
    }
  }
  if(!source.sourceScopePass)violations.push({reason:'source-scope-failed'});
  if(relation.status!==0)violations.push({reason:'formal-not-descendant-of-claimed-base'});
  if(actualHead!==formalSha)violations.push({reason:'worktree-head-not-formal'});
  if(index.status!==0)violations.push({reason:'staged-index-changes'});
  for(const p of overlap)violations.push({...p,reason:'current-integration-overlap'});
  const format=git(repo,['rev-parse','--show-object-format']).stdout.trim();
  if(!['sha1','sha256'].includes(format))throw Error('Unsupported object hash');
  let matched=0,matchedFormalUnchanged=0,matchedCandidate=0,byteCount=0;
  // A conflicting input isn't a valid composition; do not inspect its files.
  if(!violations.length){
    for(const [path,e] of expected){
      if(e.type!=='blob'||!['100644','100755'].includes(e.mode)){violations.push({path,reason:'special-tree-mode'});continue}
      const s=pathStat(root,path);
      if(s.error||!s.stat.isFile()){violations.push({path,reason:s.error??'not-regular-file'});continue}
      if(((s.stat.mode&0o100)!==0)!==(e.mode==='100755')){violations.push({path,reason:'mode-mismatch'});continue}
      const data=readFileSync(s.at);byteCount+=data.length;
      const blob=createHash(format).update('blob '+data.length+'\0').update(data).digest('hex');
      if(blob!==e.blob){violations.push({path,reason:'blob-mismatch'});continue}
      matched++;if(candidate.has(path))matchedCandidate++;else matchedFormalUnchanged++;
    }
    for(const path of candidate)if(!expected.has(path)){
      const s=pathStat(root,path);if(s.error!=='missing')violations.push({path,reason:'deleted-path-present'});
      else matchedCandidate++;
    }
    // Git-ignore-managed dependencies and local runtime artifacts are outside
    // this source audit, never treated as verified build or browser evidence.
    for(const path of nul(git(root,['ls-files','--others','--exclude-standard','-z']).stdout)){
      if(!safePath(path)||!expected.has(path))violations.push({path,reason:'unexpected-unignored-path'});
    }
  }
  const compositionPass=violations.length===0&&matched===expected.size&&matchedCandidate===candidate.size;
  return {schema:'xl-map-02-h-composition-audit-v1',baseline:source.baseline,formalSha,actualHead,
    ownerHeads:source.groups.map(g=>({owner:g.owner,head:g.head,changedPaths:g.changes.length})),sourceScopePass:source.sourceScopePass,
    currentIntegrationChangedPaths:upstreamChanges.length,overlap,formalPaths:formalTree.size,candidateChangedPaths:candidate.size,
    expectedPaths:expected.size,matchedPaths:matched,matchedFormalUnchanged,matchedCandidate,byteCount,
    expectedCompositionDigest:manifestDigest(expected),compositionPass,violations,
    evidence:{localSourceBytes:compositionPass?'verified':'unverified',ignoredArtifacts:'not-audited',runtimeTests:'not-verified',productionArtifact:'not-verified',productionBrowser:'not-verified',actualServerLoad:'not-measured',signedResources:'not-signature-verification'}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    if(process.argv.length!==3)throw Error('Usage: node xl-map-02-h-composition-audit.mjs <config.json>');
    const report=auditComposition(JSON.parse(readFileSync(process.argv[2],'utf8')));
    console.log(JSON.stringify(report,null,2));
    if(!report.compositionPass)process.exitCode=2;
  }catch(e){console.error(String(e.message));process.exitCode=1}
}
