// Rebuild a local test graph from the R594 checkout, never an online bundle.
// The original asset builder validates every import. Its allowlist predates
// these seven modules which the R594 city and roam sources actually use.
import {execFile} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {gunzipSync,gzipSync} from 'node:zlib';
import {installWorkplaceClient,installRescueLocator,installCommunityReturn} from '../../tools/xl32-g09-host.mjs';
import {installStation} from '../../tools/xl32-g11-station-phone.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const needed=['rural-interior','rural-existing','rural-existing-manifest','rural-housing',
  'rural-housing-mount','rural-housing-manifest','formal-encounter'].map(id=>'city2d-'+id+'.js');
export async function returnSourceAssets() {
  const temp=mkdtempSync(join(tmpdir(),'g07-source-'));
  try {
    const name='tools/build-city2d-worker.py',path=join(temp,name),start='for name in (';
    const source=readFileSync(join(root,name),'utf8');
    if (source.split(start).length!==2 || needed.some(f=>source.includes("'"+f+"'")))
      throw Error('asset manifest changed: verify the R594 dependency list');
    mkdirSync(join(temp,'tools'));
    symlinkSync(join(root,'site'),join(temp,'site'),'dir');
    writeFileSync(path,source.replace(start,start+needed.map(JSON.stringify).join(',')+','),{flag:'wx'});
    const {stdout}=await promisify(execFile)('python3',[path,'--world63-owner-rollout'],{cwd:temp,maxBuffer:16<<20});
    const assets=JSON.parse(/^const files = (\{.*\});$/m.exec(stdout)?.[1]);
    const unpack=k=>gunzipSync(Buffer.from(assets[k],'base64')).toString('utf8');
    const service=/import \{post\} from '(\.\/city2d-service\.js[^']*)'/.exec(unpack('/city2d-roam.js'))?.[1];
    if (!service || needed.some(n=>!assets['/'+n])) throw Error('incomplete R594 source graph');
    // The checked-in client gets its existing G09 floor guide and G11
    // inquiry interactions through build hooks outside the shared source.
    let city=installWorkplaceClient(unpack('/city2d.js'),service);
    city=installStation(installCommunityReturn(installRescueLocator(city,service)));
    assets['/city2d.js']=gzipSync(city,{level:9}).toString('base64');
    return assets;
  } finally {rmSync(temp,{recursive:true,force:true});}
}
