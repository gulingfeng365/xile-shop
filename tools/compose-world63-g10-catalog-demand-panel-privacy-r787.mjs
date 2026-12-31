// Scope-preserving R787 client privacy patch: only panel and exact GET
// adapter chunks change inside one existing runtime. No route, gate,
 // secret, auth, projection, D1, binding, asset or production operation.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const count=(s,k)=>s.split(k).length-1;
const name='pop-catalog-demand-runtime.mjs';
export const demandPanelPrivacyPins=Object.freeze({"before":"2c4ddc4c6a6d572998f63821efc750a5a5e42077875a257e42fbeef3ddeb0522","after":"1fe5cdbfc837015688ed7596e39cda54760de912a34cbf0abc1be3bb561f8c63","source":{"panelBefore":"bf89af9a1e1792c923ecf8c629c3c1c5b24c6e1f04d2d3f1f87de90eb70ecd27","panelAfter":"04dfd15cd67f72714d683ff6901ff34a7d1bfb12f3248b9842c8b00c9a811206","adapterBefore":"6ac593f52ff95a09d775c9ddfb880288d23b27737104580c6e418bae6c7d70c4","adapterAfter":"2983e84856f04743794655e7d8cc8768818f9aeeade42638cdd80c92cf492407"},"chunks":{"panelBefore":"d61491f4645081d2682a77ef08177722e0a1f6b8da39b8315cd169f637d356ee","panelAfter":"3fd668ee1994a64903620cd28cddfa3095e10afa6d96b00348d10f464cde1933","adapterBefore":"7f44c572436c0f18266a725d3891736291006ee84004da645c8552ae51917736","adapterAfter":"3bc947d7eca874644554cfe8b8fef2c9a05400266108963aacd1a74870f8fcb0"}});
const panels=['nationalDemandHTML','nationalDemandJS'];
const adapters=['exactDemandPath','exactDemandDistrictHeader','exactDemandPathMatches','fetchExactNationalCatalogDemand'];
function wrap(source,names,imports){
 const im=source.match(/^import [^\r\n]*;\n/gm)??[],ex=[...source.matchAll(/^export (?:async )?(?:function|const) ([A-Za-z0-9_$]+)\b/gm)].map(m=>m[1]);
 if(im.length!==imports||ex.length!==names.length||!names.every(n=>ex.includes(n)))throw Error('panel source interface drift');
 const body=source.replace(/^import [^\r\n]*;\n/gm,'').replace(/^export /gm,'');
 if(/^import |^export /m.test(body))throw Error('unexpected module syntax');
 return 'const {'+names.join(',')+'}=(()=>{\n'+body+'\nreturn {'+names.join(',')+'};\n})();\n';
}
export function exactDemandPrivacyChunks({oldPanel,newPanel,oldAdapter,newAdapter}={}){
 const pairs={panelBefore:oldPanel,panelAfter:newPanel,adapterBefore:oldAdapter,adapterAfter:newAdapter};
 for(const [k,s]of Object.entries(pairs))if(typeof s!=='string'||sha(s)!==demandPanelPrivacyPins.source[k])throw Error('exact panel source pin drift '+k);
 const appendix=s=>'\n// G10 exact route adapter; existing projection and authority unchanged.\n'+wrap(s,adapters,1)+'export {'+adapters.join(',')+'};\n';
 const chunks={panelBefore:wrap(oldPanel,panels,0),panelAfter:wrap(newPanel,panels,0),adapterBefore:appendix(oldAdapter),adapterAfter:appendix(newAdapter)};
 for(const [k,s]of Object.entries(chunks))if(sha(s)!==demandPanelPrivacyPins.chunks[k])throw Error('packed panel chunk drift '+k);
 return chunks;
}
export function rollbackDemandPanelPrivacy(modules,sources){
 const c=exactDemandPrivacyChunks(sources),s=modules?.[name];
 if(typeof s!=='string'||sha(s)!==demandPanelPrivacyPins.after||count(s,c.panelAfter)!==1||count(s,c.adapterAfter)!==1||!s.endsWith(c.adapterAfter))throw Error('privacy rollback source drift');
 const previous=s.replace(c.panelAfter,c.panelBefore).replace(c.adapterAfter,c.adapterBefore);
 if(sha(previous)!==demandPanelPrivacyPins.before)throw Error('privacy rollback verification failed');
 return {...modules,[name]:previous};
}
export function composeDemandPanelPrivacy(modules,sources){
 const c=exactDemandPrivacyChunks(sources),s=modules?.[name];
 if(!modules||Object.keys(modules).length!==36||typeof s!=='string'||sha(s)!==demandPanelPrivacyPins.before||count(s,c.panelBefore)!==1||count(s,c.adapterBefore)!==1||!s.endsWith(c.adapterBefore))throw Error('privacy exact runtime source drift');
 const patched=s.replace(c.panelBefore,c.panelAfter).replace(c.adapterBefore,c.adapterAfter);
 if(sha(patched)!==demandPanelPrivacyPins.after)throw Error('privacy candidate runtime drift');
 const out={...modules,[name]:patched},back=rollbackDemandPanelPrivacy(out,sources);
 if(Object.keys(modules).some(k=>back[k]!==modules[k])||Object.keys(out).filter(k=>out[k]!==modules[k]).length!==1)throw Error('privacy rollback or unrelated module mismatch');
 return {modules:out,manifest:{changed:[name],unchanged:35,before:demandPanelPrivacyPins.before,after:demandPanelPrivacyPins.after,exactReverse:true,preserveAllBindings:true,preserveExistingGate:true,readOnly:true}};
}
