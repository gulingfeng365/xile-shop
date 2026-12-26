// CITY_NATIONAL=1 node tools/xl32-g07-command-build.mjs NEW_DIR
// Offline only. No host edits, authorization policy, D1 startup, remote
// resources, operator entry or migration is part of these two artifacts.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {buildShiftRuntime} from './xl32-g07-shift-runtime.mjs';
import {workplaceCommit} from './xl32-g07-field-runtime.mjs';

const component = (name,body) => ({name,bytes:Buffer.byteLength(body),gzip:gzipSync(body).length,
  sha256:createHash('sha256').update(body).digest('hex')});
export async function buildCommandCandidate() {
  const {code,sha256,sceneRevision}=await buildShiftRuntime({command:true});
  const panel=readFileSync(new URL('../development/society/world63-public-safety-shift-panel.mjs',
    import.meta.url),'utf8');
  const runtime=component('pop-safety-command-runtime.mjs',code);
  if (runtime.sha256!==sha256 || !panel.includes('/api/world/world63/pop-safety-command') ||
      !panel.includes('mountShiftPanel') || !code.includes('POP_SAFETY_COMMAND_DB') ||
      /fixture=|synthetic-coordination-city-one|synthetic-combined-duty/.test(code))
    throw Error('unexpected trial build input');
  const manifest={compiler:'esbuild@0.28.2',mode:'CITY_NATIONAL=1',sceneRevision,
    workplaceRevision:workplaceCommit,runtime,panel:component('city2d-occupation-safety-command.js',panel),
    entry:{route:'/api/world/world63/pop-safety-command',page:'/open-world?pop-safety-command=1',
      serverExports:['commandPath','commandPage','protectedCommand'],
      mount:'mountShiftPanel',options:{admitted:true,command:true},requiresAuthorizedPage:true}};
  return {code,panel,manifest};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if (!process.argv[2] || process.argv.length!==3) throw Error('new artifact directory required');
  const target=process.argv[2],{code,panel,manifest}=await buildCommandCandidate();
  mkdirSync(target);
  for (const [name,data] of [[manifest.runtime.name,code],[manifest.panel.name,panel],
    ['manifest.json',JSON.stringify(manifest,null,2)+'\n']])
    writeFileSync(join(target,name),data,{flag:'wx'});
  console.log(JSON.stringify(manifest));
}
