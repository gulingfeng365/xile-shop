// Loopback test bundle only. The checked-in owner page already has the loading shell.
// Match tools/build-city2d-worker.py namespace and map-mode headers without adding it twice.
if(process.env.CITY_NATIONAL!=="1")throw Error("national browser fixture only");
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {gzipSync} from 'node:zlib';
import {readFileSync,readdirSync} from 'node:fs';
export function source(f){
 let content=readFileSync('site/'+f,'utf8');
 if(f==='city2d-society.js')content=content.replace("const endpoint='/api/world/society';","const endpoint='/api/world/world63/society';").replace("fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{})","fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{headers:{'X-Xile-Map-Mode':'national-63'}})");
 if(f==='city2d-online.js')content=content.replace("'/api/world/society/presence'","'/api/world/world63/society/presence'").replace("headers:{'Content-Type':'application/json'}","headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}");
 return content;
}
export default world63OwnerEntry(Object.fromEntries(readdirSync('site').filter(f=>['open-world.html','city-lab-engine.mjs','xile-owned-inventory.mjs'].includes(f)||/^city2d.*\.(css|js)$/.test(f)).map(f=>['/'+f,gzipSync(source(f)).toString('base64')])));
