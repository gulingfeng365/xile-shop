// Verify exact original Git blobs; optional restore to a clean, detached model
// source worktree. No network, Git mutation, database, or production operation.
import {readFileSync,writeFileSync,existsSync,lstatSync,mkdirSync,realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=dirname(fileURLToPath(import.meta.url)),manifest=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const safe=(root,path)=>{if(typeof path!=='string'||isAbsolute(path)||path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('unsafe relative archive path');const p=resolve(root,path),r=relative(root,p);if(!r||r.startsWith('..')||isAbsolute(r))throw Error('escaped archive path');return p};
const noSymlink=(root,p)=>{let x=root;for(const name of relative(root,p).split('/')){x=join(x,name);if(existsSync(x)&&lstatSync(x).isSymbolicLink())throw Error('symlink target rejected: '+x)}};
const args=process.argv.slice(2),apply=args[0]==='--restore',target=apply&&args.length===2?realpathSync(args[1]):null;
if(args.length!==0&&!target)throw Error('Usage: node verify-restore.mjs [--restore /path/to/clean-detached-pinned-host-worktree]');
if(manifest.schema!=='xile.r871-model-read-lineage.v1'||manifest.sourceOnly!==true||manifest.runtimeActivation!==false||manifest.artifacts.length!==41)throw Error('wrong manifest');
const seen=new Set(),data=manifest.artifacts.map(a=>{if(seen.has(a.originalPath)||a.archivePath!=='source/'+a.originalPath)throw Error('duplicate or mismatched manifest');seen.add(a.originalPath);const p=safe(dir,a.archivePath);noSymlink(dir,p);const bytes=readFileSync(p);if(hash(bytes)!==a.gitBlob)throw Error('archive blob mismatch: '+a.originalPath);return {a,bytes}});
if(!apply){console.log(JSON.stringify({verifiedOriginalBlobs:data.length,sourceOnly:true,writes:0}));process.exit(0)}
const git=(...a)=>execFileSync('git',['-C',target,...a],{encoding:'utf8'}).trim();
if(git('rev-parse','--show-toplevel')!==target||git('rev-parse','HEAD')!==manifest.originalHost.restoreBase||git('status','--porcelain')!=='')throw Error('target must be a clean detached worktree at exact original host base');
if(git('rev-parse','--abbrev-ref','HEAD')!=='HEAD')throw Error('restore only to detached original source worktree');
for(const a of manifest.originalHost.directDependencies){const p=safe(target,a.file);noSymlink(target,p);if(hash(readFileSync(p))!==a.sha)throw Error('host dependency changed: '+a.file)}
const plan=data.map(({a,bytes})=>{const p=safe(target,a.originalPath);noSymlink(target,p);if(existsSync(p)&&hash(readFileSync(p))!==a.gitBlob)throw Error('target already differs: '+a.originalPath);return{p,bytes,skip:existsSync(p)}});
for(const a of plan)if(!a.skip){mkdirSync(dirname(a.p),{recursive:true});writeFileSync(a.p,a.bytes,{flag:'wx'})}
console.log(JSON.stringify({restored:plan.filter(a=>!a.skip).length,alreadyExact:plan.filter(a=>a.skip).length,restoredOnlyToDetachedSource:true,productionWrites:0}));
