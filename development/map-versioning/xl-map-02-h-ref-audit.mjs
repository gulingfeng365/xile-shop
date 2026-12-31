// XL-MAP-02 H: read-only, local Git reference scope audit.
// Not a test runner, deploy checker or performance measurement system.
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const pathValid=p=>typeof p==='string'&&p.length>0&&!p.startsWith('/')&&!p.includes('\\')&&!p.includes('\u0000')&&!p.includes('\ufffd')&&p.split('/').every(q=>q&&q!=='.'&&q!=='..'&&q.toLowerCase()!=='.git');
export const within=(path,claim)=>path===claim||['/','-','.'].some(s=>path.startsWith(claim+s));
// A parent hook may point Git at a different checkout, index or object store.
// Always inspect the named checkout and the original objects behind its OIDs.
export function auditGitEnv(){
  const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^GIT_/i.test(key)));
  return {...env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',
    GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1'};
}
export function run(repo,args,errorAllowed=false,input){
  const res=spawnSync('git',['-C',repo,'--no-pager',...args],{encoding:'utf8',timeout:60000,maxBuffer:32*1024*1024,input,stdio:[input===undefined?'ignore':'pipe','pipe','pipe'],env:auditGitEnv()});
  if(res.error)throw res.error;
  if(res.status!==0&&!errorAllowed)throw new Error('Git read failed: '+args[0]+': '+res.stderr.trim());
  return res;
}
export function resolve(repo,ref){
  if(typeof ref!=='string'||!ref||ref.includes('\0'))throw new Error('invalid ref');
  const result=run(repo,['-c','core.warnAmbiguousRefs=true','rev-parse','--verify','--end-of-options',ref+'^{commit}']);
  // Git may exit 0 and prefer a tag when a branch has the same name.
  if(result.stderr.trim())throw new Error('Ambiguous or unverified Git revision: '+result.stderr.trim());
  const sha=result.stdout.trim();
  if(!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha))throw new Error('invalid resolved SHA');
  return sha;
}
function changes(repo,base,head){
  // --no-renames deliberately records old and new sides of moves as deletion
  // and addition, so a rename cannot hide a cross-owner path.
  const raw=run(repo,['diff','--raw','-z','--no-relative','--ignore-submodules=none','--no-renames','--no-ext-diff','--no-textconv','--no-abbrev',base,head,'--']).stdout;
  if(!raw)return [];
  const parts=raw.split('\0');
  if(parts.pop()!==''||parts.length%2)throw new Error('unexpected Git raw diff');
  const out=[],blobs=new Set();
  for(let i=0;i<parts.length;i+=2){
    const match=/^:([0-7]{6}) ([0-7]{6}) ([0-9a-f]+) ([0-9a-f]+) ([AMDTUXB])$/.exec(parts[i]),path=parts[i+1];
    if(!match||!pathValid(path))throw new Error('unrecognized Git diff path or mode');
    const [,oldMode,newMode,before,after,status]=match;
    for(const [mode,id] of [[oldMode,before],[newMode,after]]){
      if(mode!=='000000'&&mode!=='160000')blobs.add(id);
    }
    out.push({path,status,oldMode,newMode,specialMode:[oldMode,newMode].some(m=>m==='120000'||m==='160000')});
  }
  // A raw diff can succeed with just the trees in a partial checkout.
  const ids=[...blobs];
  for(let start=0;start<ids.length;start+=4096){
    const chunk=ids.slice(start,start+4096);
    const types=run(repo,['cat-file','--batch-check=%(objecttype)'],false,chunk.join('\n')+'\n').stdout;
    if(types!=='blob\n'.repeat(chunk.length))throw new Error('Missing or invalid changed blob');
  }
  return out.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
/** claims: [{owner,ref,paths:[literal path or bounded ownership stem]}] */
export function auditRefs({repo,base,claims}){
  if(typeof repo!=='string'||!repo||!Array.isArray(claims)||!claims.length)throw new Error('repository and claims required');
  const baseline=resolve(repo,base),owners=new Set(),files=new Map(),groups=[],claimConflicts=[];
  for(const claim of claims){
    if(typeof claim?.owner!=='string'||!claim.owner||owners.has(claim.owner)||!Array.isArray(claim.paths)||!claim.paths.length||!claim.paths.every(pathValid))throw new Error('invalid or duplicate ownership claim');
    owners.add(claim.owner);
    for(const other of groups)for(const a of claim.paths)for(const b of other.paths)if(within(a,b)||within(b,a))claimConflicts.push({owners:[other.owner,claim.owner],paths:[b,a]});
    const head=resolve(repo,claim.ref),relation=run(repo,['merge-base','--is-ancestor',baseline,head],true);
    if(relation.status!==0&&relation.status!==1)throw new Error('Git ancestry unavailable: '+relation.stderr.trim());
    const basedOnBaseline=relation.status===0;
    const delta=changes(repo,baseline,head),violations=[];
    for(const change of delta){
      if(!files.has(change.path))files.set(change.path,[]);
      files.get(change.path).push(claim.owner);
      if(!claim.paths.some(p=>within(change.path,p)))violations.push({path:change.path,reason:'outside-claim'});
      if(change.specialMode)violations.push({path:change.path,reason:'symlink-or-gitlink'});
    }
    groups.push({owner:claim.owner,head,basedOnBaseline,paths:[...claim.paths],changes:delta,violations});
  }
  const overlaps=[...files].filter(([,o])=>o.length>1).map(([path,owners])=>({path,owners}));
  const sourceScopePass=groups.every(g=>g.basedOnBaseline&&!g.violations.length)&&!overlaps.length&&!claimConflicts.length;
  return {baseline,groups,overlaps,claimConflicts,uniqueChangedPaths:files.size,sourceScopePass,
    evidence:{sourceScope:sourceScopePass?'passed':'failed',combinedRuntimeTests:'not-verified',productionServingArtifact:'not-verified',officialBrowserAcceptance:'not-verified',devicePerformance:'not-measured',serverLoad:'not-measured'}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    if(process.argv.length!==3)throw new Error('Usage: node xl-map-02-h-ref-audit.mjs <config.json>');
    const report=auditRefs(JSON.parse(readFileSync(process.argv[2],'utf8')));
    console.log(JSON.stringify(report,null,2));
    if(!report.sourceScopePass)process.exitCode=2;
  }catch(e){console.error(String(e.message));process.exitCode=1}
}
