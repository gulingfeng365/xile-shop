import {labOutput} from './national-lab-target.mjs';
import {developmentOutput} from './national-output.mjs';
// Build from the repository root. ESBuild bundles game modules once. HTML
// contains only aggregate scenarios and compressed static street geometry.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
// The coordinate module selects its address space at first import.
process.env.CITY_NATIONAL='1';
const {default:data}=await import('./national-snapshot.mjs');
const {constructionPack}=await import('./national-construction-pack.mjs');
const {streetPack}=await import('./national-street-pack.mjs');
const {servicePack}=await import('./national-service-pack.mjs');
const [out='national-life-dev-25m.html',source='development/society/national-life/index',prebuilt]=process.argv.slice(2);
// The only site target is the owner-gated Lab. Ordinary paths still go
// through developmentOutput, including targets passed through symlinks.
const admin=out==='--lab';
if(admin&&(prebuilt||process.argv.length!==3))throw Error('实验室只使用仓库中的索引与源码');
const target=admin?labOutput():developmentOutput(out);
const geo=streetPack(data,source);
const construction=constructionPack(data,geo,source);
const serviceStock=servicePack(data,source);
const packed=gzipSync(JSON.stringify({...data,geo,construction,serviceStock}),{level:9}).toString('base64');
const js=prebuilt?readFileSync(prebuilt,'utf8'):execFileSync('esbuild',
 ['development/society/national-life/dev/national-life.js','--bundle','--minify','--target=es2022'],{encoding:'utf8',maxBuffer:8000000});
const html=readFileSync('development/society/national-life/dev/national-life.html','utf8');
const tag='<script type="module" src="./national-life.js"></script>';
assert.ok(html.includes(tag));
const body=js.replace(/<\/script/gi,'<\\/script').replace(/\r\n?/g,'\n');
const hash=createHash('sha256').update(body).digest('base64');
writeFileSync(target,html.replace('BUNDLE_HASH',hash).replace(tag,()=>'<script id="scenario" type="application/octet-stream">'+packed+'</script>\n'+
 '<script>'+body+'</script>'));
console.log(geo.summary,construction.summary,target);
