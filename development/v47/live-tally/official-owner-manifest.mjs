// Deterministic dark package, modules only. No account access, deployment, keys or active binding.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {digest,bytes} from './official-custody-wire.mjs';
export async function ownerApprovalDarkManifestV2(){
 const main='official-owner-approval-worker.mjs';
 const modules=await Promise.all([main,'publication-gate.mjs','official-custody-wire.mjs','official-custody-v2.mjs','official-owner-grant.mjs'].map(async name=>{
  const source=readFileSync(new URL('./'+name,import.meta.url),'utf8');
  return {name,mime:'application/javascript+module',source,sha256:await digest(new TextEncoder().encode(source))};
 }));
 if(!modules[0].source.includes('export default createOwnerApprovalWorkerV2(null);'))throw Error('not locked');
 const service='xile-private-c38-owner-approval',scriptMetadata={main_module:main,compatibility_date:'2026-12-14',
  observability:{enabled:false},bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'}]};
 const subdomain={enabled:false,previews_enabled:false},routes=[];
 return {service,scriptMetadata,modules,subdomain,routes,futureBindingName:'XILE_OWNER_APPROVAL',
   manifestDigest:await digest(bytes([service,scriptMetadata,subdomain,routes,modules.map(m=>[m.name,m.sha256])]))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 process.stdout.write(JSON.stringify(await ownerApprovalDarkManifestV2(),null,2)+'\n');
