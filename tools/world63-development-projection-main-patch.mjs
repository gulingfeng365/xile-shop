// Exact compiled official GET presentation fix. Native mutation path remains authoritative.
// Apply to an explicitly verified active Worker SHA; there is no network or data write.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const anchor='d=k7(l,t,f?.length?f:[0]),u=l.people[t];';
export const projectDevelopment=(records,clock,knownSite)=>{
 if(!records||typeof records!=='object'||clock?.paused!==false||!Number.isSafeInteger(clock.worldMs))return records;
 let result=records;
 for(const [id,entry] of Object.entries(records)){
  if(!knownSite(id)||!entry||!Number.isSafeInteger(entry.until)||entry.until>clock.worldMs)continue;
  if(entry.phase!=='building'&&entry.phase!=='clearing')continue;
  if(entry.phase==='building'&&(!Number.isInteger(entry.kind)||entry.kind<0||entry.kind>3))continue;
  if(result===records)result={...records};
  const {until,...rest}=entry;
  result[id]={...rest,phase:entry.phase==='building'?'open':'vacant'};
 }
 return result;
};
export function patchDevelopmentProjection(input,expectedMain){
 if(sha(input)!==expectedMain)throw Error('active hash mismatch');
 const guard='if(c!==A.world.version||l?.now!==A.world.processedMs||!R2(l))return d4();';
 if(input.split(anchor).length!==2||input.split(guard).length!==2||!input.includes('function fr(e,t)')||!input.includes('var F2=new Map(cr.map(e=>[e.id,e]));'))throw Error('official GET anchor mismatch');
 const helper='('+projectDevelopment.toString()+')';
 const added='d.development='+helper+'(l.development,A.clock,id=>F2.has(id));';
 const result=input.replace(anchor,anchor+added);
 if(result.replace(anchor+added,anchor)!==input)throw Error('unexpected mutation');
 return {result, report:{priorMain:sha(input),main:sha(result),assetsChanged:0,mutationActionsChanged:0}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [source,dest,expected]=process.argv.slice(2);
 const {result,report}=patchDevelopmentProjection(readFileSync(source,'utf8'),expected);
 writeFileSync(dest,result);console.log(JSON.stringify(report,null,2));
}
