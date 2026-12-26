// Reuse official A2 authenticated UID and route dispatch only. This function
// does NOT deploy, read accounts or write Cloudflare bindings. Supply exact
// current sha256 from the publication coordinator. Verify all other code
// and packed assets unchanged apart from this insertion.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const [input,output,expected]=process.argv.slice(2),sha=s=>createHash('sha256').update(s).digest('hex');
const s=readFileSync(input,'utf8');if(expected!==sha(s))throw Error('active worker hash mismatch');
const route='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
if(s.split(route).length!==2||s.includes('pop-national-runtime.mjs'))throw Error('route anchor not unique or already installed');
const add='if(["/occupation-national-pilot","/occupation-national-pilot/api","/occupation-national-pilot/panel.js"].includes(i.pathname)){try{const M=await import("./pop-national-runtime.mjs");return await M.fetchNationalPopulationPilot(r,o,A2)}catch{return j0("独立全国人口试点暂不可用。",503)}}';
const out=s.replace(route,route+add);if(out.replace(add,'')!==s)throw Error('unexpected main change');
writeFileSync(output,out);console.log(JSON.stringify({prior:expected,next:sha(out),bytes:Buffer.byteLength(out),addedRoutes:3,otherCodeAndAssetsUnchanged:true}));
