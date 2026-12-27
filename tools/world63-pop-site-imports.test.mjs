import assert from 'node:assert/strict';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {build} from 'esbuild';
import {siteImports} from './world63-pop-site-imports.mjs';

test('long city asset versions stay separate ESM identities and share identical imports',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'city2d-versions-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const version='w63owner2-r149-pr71'+'-life-1234567890ab'.repeat(18);
 await writeFile(join(dir,'city2d-atlas.js'),'export const home={ward: 296};');
 await writeFile(join(dir,'city2d-roam.js'),
  'export {home} from "./city2d-atlas.js?v='+version+'";');
 const result=await build({
  stdin:{resolveDir:dir,contents:[
   'import {home as direct} from "./city2d-atlas.js?v='+version+'";',
   'import {home as nested} from "./city2d-roam.js?v='+version+'";',
   'import {home as previous} from "./city2d-atlas.js?v=old";',
   'import {home as plain} from "./city2d-atlas.js";',
   'export default [direct===nested,direct!==previous,direct!==plain,previous!==plain];'
  ].join('\n')},
  bundle:true,format:'esm',write:false,plugins:[siteImports]
 });
 const url='data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64');
 assert.deepEqual((await import(url)).default,[true,true,true,true]);
});
test('ignore bare packages, remote URLs and unrelated queries',()=>{
 let re;
 siteImports.setup({onResolve:({filter})=>{re=filter}});
 for(const specifier of ['city2d.js?v=r1','https://example.invalid/city2d.js?v=r1',
   './third-party.js?v=r1','./city2d.js?module','./city2d.js?v=r1&raw','./city2d.js?v='])
  assert.equal(re.test(specifier),false,specifier);
 assert.equal(re.test('../../site/city2d-atlas.js?v=w63owner2-r149-pr71'),true);
});
