// Internal Node parser process. Supply --experimental-vm-modules.
// Link every static import/export against the exact delivered files without
// evaluating any module code or allowing a network or filesystem fallback.
import {workerData} from 'node:worker_threads';
import {SourceTextModule} from 'node:vm';

const {root,text}=workerData;
const origin='https://asset-review.invalid';
const modules=new Map();
for(const [path,code] of text)if(/\.m?js$/.test(path)){
  const identifier=origin+root+path.slice(1);
  modules.set(identifier,new SourceTextModule(code,{identifier}));
}
function resolve(specifier,from) {
  const url=new URL(specifier,from.identifier);
  const target=modules.get(url.origin+url.pathname);
  if(!/^(?:\.\.?\/|\/)/.test(specifier)||!target)throw Error('unresolved Worker browser import '+specifier);
  return target;
}
for(const module of modules.values())if(module.status==='unlinked')await module.link(resolve);
if(!modules.size||[...modules.values()].some(m=>m.status!=='linked'))throw Error('unlinked browser script');
