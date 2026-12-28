// Build the original production-shaped packages. Resolve browser imports
// against only each generated Worker's namespace, never the source tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
const moduleURL=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
const base='https://package.invalid/world63-assets/';
for(const [mode,entry] of [['auth-readonly','auth'],['owner-rollout','owner']]){
 test('national '+mode+' serves linked wallet, workers and district street modules',async()=>{
  const source=execFileSync('python3',[build,'--world63-'+mode],{encoding:'utf8',maxBuffer:32*1024*1024});
  const server='./world63-'+entry+'-entry.mjs';
  assert.ok(source.includes("'"+server+"'"));
  const {default:worker}=await import(moduleURL(source.replace("'"+server+"'",JSON.stringify(new URL(server,import.meta.url).href))));
  const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
  async function asset(url){
   const response=await worker.fetch(new Request(url),env);
   assert.equal(response.status,200,url);
   assert.match(response.headers.get('content-type'),/^text\/javascript/);
   return response.text();
  }
  const files=JSON.parse(source.split('\n',1)[0].slice('const files = '.length,-1));
  const page=gunzipSync(Buffer.from(files['/open-world.html'],'base64')).toString();
  const loader=page.match(/src="(\/world63-assets\/city2d\.js\?v=([a-zA-Z0-9_.-]+))"/);
  assert.ok(loader,'missing national map loader');
  const version=loader[2];
  async function linked(parent,name){
   const spec='./city2d-'+name+'.js?v='+version;
   assert.ok(parent.includes("'"+spec+"'")||parent.includes('"'+spec+'"'),'missing versioned import '+spec);
   return asset(new URL(spec,base).href);
  }
  const city=await asset(new URL(loader[1],base).href);
  const society=await linked(city,'society');
  const overlay=await linked(city,'formal-local-scene-overlay');
  const panel=await linked(await linked(society,'occupation-panel'),'formal-population-panel');
  const wallet=await import(moduleURL(await linked(society,'player-wallet')));
  const work=await import(moduleURL(await linked(overlay,'workday-street')));
  const street=await linked(panel,'national-life-street');
  const motion=moduleURL(await linked(street,'national-life-motion'));
  const scene=await import(moduleURL(street.replace('./city2d-national-life-motion.js?v='+version,motion)));
  assert.equal(scene.streetMotion,(await import(motion)).streetMotion);
  for(const fn of [scene.streetMotion,scene.streetSchedule,scene.mountNationalLifeStreet,work.workdaySnapshot,
   work.addWorkdayWalker,wallet.playerWalletLabel])assert.equal(typeof fn,'function');
 });
}
