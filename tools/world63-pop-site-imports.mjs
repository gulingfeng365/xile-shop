// Preserve ESM cache-key identity. esbuild probes <path>?v=... as a real
// filename first, which fails for the long site cache histories (NAME_MAX).
// Only handle local map imports. Let esbuild resolve everything else normally.
import {resolve} from 'node:path';
export const siteImports={
 name:'world63-site-version-query',
 setup(builder){
  builder.onResolve({filter:/^\.\.?\/([^?]*\/)?city2d[-a-z0-9]*\.m?js\?v=[A-Za-z0-9._-]+$/},args=>{
   const split=args.path.indexOf('?');
   return {path:resolve(args.resolveDir,args.path.slice(0,split)),suffix:args.path.slice(split)};
  });
 }
};
