// Test-only loader of the original browser bundle. No file is emitted by
// the upstream packer. Fixtures use the project's in-memory guest service.
import {execFileSync} from 'node:child_process';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const source=file=>fileURLToPath(new URL('../../../'+file,import.meta.url));
export const decode=(files,path)=>gunzipSync(Buffer.from(files[path],'base64')).toString();
export const encode=s=>gzipSync(s).toString('base64');
export function build(owner=false){
 const mode=owner?['--world63-owner-rollout','--world63-motion-pilot-assets']:['--world63-play-fixture'];
 const code=execFileSync('python3',[source('tools/build-city2d-worker.py'),...mode],
  {encoding:'utf8',maxBuffer:16*1024*1024,cwd:source('.')});
 const files=JSON.parse(code.slice('const files = '.length,code.indexOf(';\n')));
 const entry=decode(files,'/open-world.html');
 const client=decode(files,'/city2d.js'),online=decode(files,'/city2d-online.js');
 const link=entry.match(/src="(\/world63-assets\/city2d\.js\?[^"]+)"/)?.[1];
 if(!link||!client.includes('const online=neighborhood(')||!online.includes("'/api/world/world63/society/presence'")||
    !online.includes('X-Xile-Map-Mode'))throw Error('packed presence path changed');
 const trace={owner,bytes:Buffer.byteLength(code),sha256:sha(code),assetCount:Object.keys(files).length,
  entry:link.slice(-84),city:sha(client),online:sha(online),module:code.trim().split('\n').at(-1)};
 return {files,trace,client,online};
}
