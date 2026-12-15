import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../..',import.meta.url));
const out=resolve(process.argv[2]??'./workshop-build');
mkdirSync(out,{recursive:true});
const files={
  'worker.mjs':read(new URL('workshop-overlay.mjs',import.meta.url),'utf8'),
  'avatar-face-api.mjs':read(join(root,'site/avatar-face-api.mjs'),'utf8'),
  'avatar-face-core.mjs':read(join(root,'site/avatar-face-core.mjs'),'utf8'),
  'character-stats-runtime.mjs':read(join(root,'development/v47/character-stats/runtime.mjs'),'utf8')
};
const assets=Object.fromEntries(['/avatar','/avatar.css','/avatar-face-core.mjs','/avatar-face-widget.mjs','/character-stats-widget.mjs','/character-stats-widget.css'].map(path=>
  [path,read(join(root,'site'+(path==='/avatar'?'/avatar.html':path)),'utf8')]));
files['workshop-assets.mjs']='export const assets='+JSON.stringify(assets)+';\n';
for(const [name,body] of Object.entries(files))write(join(out,name),body);
write(join(out,'bundle.json'),JSON.stringify(files));
