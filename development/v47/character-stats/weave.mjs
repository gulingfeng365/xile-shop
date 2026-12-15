import {readFileSync,writeFileSync} from 'node:fs';

// Build a candidate from the actual current Pages Worker. Refuses unknown or already patched inputs.
export function weaveCharacterStats(source,runtime) {
  if(source.includes("'/api/character-stats'")||source.includes('"/api/character-stats"')) throw new Error('ROUTE_EXISTS');
  if(!source.includes('async function currentUser(request, env)')) throw new Error('SESSION_RESOLVER_NOT_FOUND');
  const anchor='var routes = [';
  if(source.split(anchor).length!==2) throw new Error('ROUTE_ANCHOR_UNIQUE_REQUIRED');
  const js=runtime.replace(/^export /gm,'');
  return source.replace(anchor,`
const characterStatsEndpoint=(()=>{
${js}
return createCharacterStatsHandler({currentUser});
})();
${anchor}
  {routePath:"/api/character-stats",mountPath:"/api",method:"",middlewares:[],modules:[characterStatsEndpoint]},`);
}
if(import.meta.url===new URL(process.argv[1],'file:').href) {
  if(process.argv.length!==4 || process.argv[2]===process.argv[3])
    throw new Error('Usage: node weave.mjs INPUT_WORKER OUTPUT_CANDIDATE');
  const worker=readFileSync(process.argv[2],'utf8');
  const runtime=readFileSync(new URL('runtime.mjs',import.meta.url),'utf8');
  writeFileSync(process.argv[3],weaveCharacterStats(worker,runtime),{flag:'wx'});
}
