// Synthetic host anchors and public assets only. Never read a deployed Worker.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {composeR697HouseholdMain as compose} from './compose.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const sha=x=>createHash('sha256').update(x).digest('hex');
const pack=s=>gzipSync(s).toString('base64');
const unpack=s=>gunzipSync(Buffer.from(s,'base64')).toString();
const panel=read('city2d-household-pilot.js'),society=read('../../../site/city2d-society.js');
const manifest=JSON.parse(read('manifest.json'));
const pair='/city2d-society.js',files={[pair]:pack(society),'/city2d.js':pack("import './city2d-society.js?v=prior742'"),
 '/open-world.html':pack('<script src="/world63-assets/city2d.js?v=retain-statistics">'),'/untouched.js':pack('original')};
const worker=assets=>'const testAssets='+JSON.stringify(assets)+';'+[
 'function qc(e){}',
 'async function fixture(i,r,o,p,m,D,E,h,G){',
 'if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
 'let w=!1,y=!1,_xlServiceKind;',
 '_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);',
 'const csp=`'+'${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}'+'`;',
 'if(E&&h&&_xlServiceKind) return E;}'
].join('\n');
const prior=worker(files),pins={expectedMain:sha(prior),expectedSociety:sha(society)};
const composed=await compose(prior,panel,pins);
const assets=JSON.parse(composed.body.split('const testAssets=')[1].split(';')[0]);
const installed=unpack(assets[pair]);
const hook=installed.slice(installed.indexOf('const householdRequested='),installed.indexOf(" dialog.addEventListener('close',()=>{occupationOpenKey=null});"));
export {read,sha,pack,unpack,panel,society,manifest,pair,files,worker,prior,pins,composed,assets,installed,hook};
