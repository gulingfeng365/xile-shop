// Apply the approved municipal owner-only pilot to a separately verified exact main.
// Pure local composition; never uploads or creates/modifies physical bindings.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export const digest=x=>createHash('sha256').update(x).digest('hex');
export const anchor='if(i.pathname===v8)return t(r,o);';
export const adminRoutes=['/api/world/world63/pop-multi-service/admin','/api/world/world63/pop-multi-service/admin/ui'];
export const adminInsert='if('+JSON.stringify(adminRoutes)+'.includes(i.pathname)){const m=await import("./pop-multi-service-runtime.mjs");return m.fetchMultiService(r,o,A2)}';
export function composeAdminExact(main,expected){
 if(typeof expected!=='string'||!(/^[a-f0-9]{64}$/).test(expected)||digest(main)!==expected)throw Error('exact active main mismatch');
 if(main.includes('pop-multi-service-runtime.mjs')||adminRoutes.some(r=>main.includes(r))||main.split(anchor).length!==2) throw Error('admin owner already present or host anchor changed');
 const offset=main.indexOf(anchor);
 const candidate=main.slice(0,offset)+adminInsert+main.slice(offset);
 if(candidate.slice(0,offset)+candidate.slice(offset+adminInsert.length)!==main)throw Error('rollback mismatch');
 return {candidate,source:expected,output:digest(candidate),bytes:Buffer.byteLength(candidate),paths:adminRoutes,delta:[offset,0,adminInsert]};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,expected,output,manifest]=process.argv.slice(2);
 if(!input||!output||!manifest)throw Error('usage: input.mjs sha256 output.mjs manifest.json');
 const {candidate,...e}=composeAdminExact(readFileSync(input,'utf8'),expected);
 writeFileSync(output,candidate,{flag:'wx'});writeFileSync(manifest,JSON.stringify(e,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(e));
}
