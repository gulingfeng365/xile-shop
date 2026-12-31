import {readFileSync,readdirSync,lstatSync,realpathSync} from 'node:fs';
import {join,relative,sep,resolve} from 'node:path';
import {inspectWorld63Artifact,diffWorld63Artifacts,reviewWorld63ArtifactPreservation,isArtifactModuleName} from './world63-artifact-preservation.mjs';
// Explicit local artifact directories only. Never deploy, upload or recurse
// into a repository containing unrecognized files. No symlinks or credentials.
function modules(directory){
 const root=resolve(directory),stat=lstatSync(root);
 if(!stat.isDirectory()||stat.isSymbolicLink()||realpathSync(root)!==root)throw Error('provide an actual artifact directory, not a symbolic link');
 const files=[];let total=0;
 function walk(dir){
  for(const e of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,e.name),name=relative(root,path).split(sep).join('/');
   if(e.isSymbolicLink()||name.split('/').some(s=>s.startsWith('.')))throw Error('unexpected artifact entry');
   if(e.isDirectory()){walk(path);continue}
   if(!e.isFile()||!isArtifactModuleName(name))throw Error('artifact directory contains an unrecognized file; provide only Worker modules');
   const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>64*1024*1024)throw Error('invalid artifact file');
   total+=st.size;if(total>256*1024*1024||files.length>=4096)throw Error('artifact directory limit exceeded');
   files.push({name,path})
  }
 }
 walk(root);
 if(!files.some(x=>x.name==='worker.js'))throw Error('artifact directory must contain worker.js');
 return files.map(x=>[x.name,readFileSync(x.path)])
}
const usage='Usage: node tools/world63-artifact-preservation-cli.mjs manifest ARTIFACT_DIR | diff PARENT_DIR CANDIDATE_DIR | check PARENT_DIR CANDIDATE_DIR REVIEWED_DIFF.json';
try{
 const [op,...args]=process.argv.slice(2);
 if(op==='manifest'&&args.length===1)console.log(JSON.stringify(await inspectWorld63Artifact(modules(args[0])),null,2));
 else if((op==='diff'&&args.length===2)||(op==='check'&&args.length===3)){
  const parent=await inspectWorld63Artifact(modules(args[0])),candidate=await inspectWorld63Artifact(modules(args[1]));
  if(op==='diff')console.log(JSON.stringify(await diffWorld63Artifacts(parent,candidate),null,2));
  else{
   if(lstatSync(args[2]).isSymbolicLink()||lstatSync(args[2]).size>4*1024*1024)throw Error('invalid reviewed delta file');
   const expected=JSON.parse(readFileSync(args[2],'utf8')),result=await reviewWorld63ArtifactPreservation(parent,candidate,expected);
   console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;
  }
 }else{console.error(usage);process.exitCode=2}
}catch(e){console.error('Artifact preservation blocked: '+e.message);process.exitCode=1}
