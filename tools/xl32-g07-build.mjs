// Offline candidate only. No network, account, deploy or existing file writes.
// CITY_NATIONAL=1 node tools/xl32-g07-build.mjs NEW_DIR [PRIOR_MAIN MAIN_SHA256 SOCIETY_SHA256]
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync, gunzipSync} from 'node:zlib';
import {integrateSafetyHook} from './xl32-g07-host-hook.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), name = 'development/society/world63-public-safety-';
const read = suffix => readFileSync(join(root, name + suffix), 'utf8');
export const sha = s => createHash('sha256').update(s).digest('hex');
export const moduleName = 'pop-safety-pilot-runtime.mjs', panelName = 'city2d-occupation-safety-pilot.js';

// SAFETY_DISTRICT=1 opts into district admission. The shared gateway and
// HTTP contract stay unchanged. Only its pilot factory import is redirected.
export async function buildSafety({district=false}={}) {
  let bindings = 0;
  const plugins = district ? [{name:'safety-district-owner',setup(api) {
    api.onResolve({filter:/world63-public-safety-pilot\.mjs$/},args=>{
      if (args.importer !== join(root,name+'gateway.mjs')) return;
      bindings++;
      return {path:join(root,name+'coverage-owner.mjs')};
    });
  }}] : [];
  const compiler = await import(process.env.ESBUILD_PACKAGE ?? 'esbuild-service');
  if (compiler.version !== '0.28.2') throw Error('expected esbuild 0.28.2');
  const result = await compiler.build({absWorkingDir: root, entryPoints: [name + 'gateway.mjs'],
    platform: 'browser', format: 'esm', target: 'es2022', charset: 'utf8', treeShaking: true, minify: true,
    bundle: true, write: false, metafile: true, plugins, define: {'globalThis.process': '{"env":{"CITY_NATIONAL":"1"}}'}});
  if (result.outputFiles.length !== 1 || Object.values(result.metafile.outputs).some(o => o.imports.length))
    throw Error('unexpected runtime dependency');
  const code = result.outputFiles[0].text;
  let panel = read('panel.mjs');
  if (district) {
    if (bindings !== 1 || !code.includes('district-snapshot-unavailable')) throw Error('district owner unavailable');
    const anchor = '    const crew = s.response;';
    panel = once(panel,anchor,'    if (s.coverage) appendSafetyCoverage(body,add,s.coverage);\n'+anchor) +
      '\n' + read('coverage-panel.mjs');
  }
  const inputs = [...new Set(Object.keys(result.metafile.inputs).filter(k => k !== '<define:globalThis.process>')
    .map(k => k.replace(/\?v=[a-zA-Z0-9._-]+$/, '')))].sort();
  if (district) inputs.push(name+'coverage-panel.mjs',name+'panel.mjs');
  if (inputs.some(k => !/^(development\/society|site)\//.test(k) || /\.test\.|sqlite|node:/.test(k)) ||
      code.includes('isolated-test') || code.includes('fixture=on')) throw Error('test code in runtime');
  return {code, panel, manifest: {...(district && {districtAdmission:true}),compiler: 'esbuild@' + compiler.version, mode: 'CITY_NATIONAL=1',
    inputs: Object.fromEntries(inputs.map(k => [k, sha(readFileSync(join(root, k)))])),
    runtime: {name: moduleName, sha256: sha(code), bytes: Buffer.byteLength(code), gzip: gzipSync(code).length},
    panel: {name: panelName, sha256: sha(panel)}}};
}

function assets(s) {
  const entries = [...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)];
  const m = new Map(entries.map(v => [v[1], v[2]]));
  if (!m.size || m.size !== entries.length) throw Error('asset inventory mismatch');
  return m;
}
function once(s, before, after) {
  if (!before || s.split(before).length !== 2) throw Error('host anchor changed: ' + before.slice(0, 55));
  return s.replace(before, () => after);
}
function version(s, pattern) {
  const all = [...s.matchAll(pattern)];
  if (all.length !== 1) throw Error('cache version mismatch');
  const [token] = all[0];
  return once(s, token, token + '-pop-safety-v1');
}

// Pure, guarded additive patch for the release owner. Dynamic import only
// after the current Worker has validated the existing user session.
export function safetyHostPatch(prior, expectedMain, expectedSociety, panel) {
  if (sha(prior) !== expectedMain || prior.includes('_xlSafetyPage') || prior.includes('/pop-safety-pilot'))
    throw Error('exact unused prior Worker required');
  const old = assets(prior), ui = '/' + panelName;
  const unpack = k => gunzipSync(Buffer.from(old.get(k), 'base64')).toString('utf8');
  const pack = s => gzipSync(s, {level: 9}).toString('base64');
  const society = '/city2d-society.js', main = '/city2d.js', html = '/open-world.html';
  if (old.has(ui) || sha(unpack(society)) !== expectedSociety) throw Error('exact prior society required');
  const gate = read('gateway.mjs');
  const guards = gate.slice(gate.indexOf('export function safetyBinding'), gate.indexOf('export function createProtected'))
    .replace(/^export /gm, '');
  const scope = read('authority.mjs').match(/export const safetyScope = Object.freeze\((\{[^}]+\})\);/)?.[1];
  if (!scope || !guards.includes('safetyPage') || !guards.includes('POP_SAFETY_PILOT_DB')) throw Error('gate changed');
  const contract = 'const _xileSafetyContract=(()=>{const safetyScope=' +
    scope.replace('mode: popPilotMode', "mode: 'isolated-nonplayer-v1'") + ';\n' + guards +
    'return {safetyBinding,safetyPage}})();';
  let body = once(prior, 'function qc(e)', contract + 'function qc(e)');
  function append(anchor, replacement) { body = once(body, anchor, anchor + replacement); }
  append('if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
    'if(i.pathname==="/api/world/world63/pop-safety-pilot"){const B=_xileSafetyContract.safetyBinding(o);' +
    'if(!B)return cp();try{const U=await A2(r,o);if(typeof U!=="string"||U!==B.uid)return cp();' +
    'const M=await import("./' + moduleName + '");return await M.createProtectedSafetyPilot({authorize:()=>U})(r,o)' +
    '}catch{return j0("公共安全试点暂不可用。",503)}}');
  append('let w=!1,y=!1,', '_xlSafetyPage=!1,');
  append('_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);',
    '_xlSafetyPage=_xileSafetyContract.safetyPage(p,m,D);');
  append('${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}',
    '${_xlSafetyPage?" "+G+"/api/world/world63/pop-safety-pilot":""}');
  const tag = 'if(E&&h&&_xlServiceKind)';
  body = once(body, tag, 'if(E&&h&&_xlSafetyPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,' +
    '\'<body data-world63-pop-safety-pilot="1"\');' + tag);
  const replacements = [
    [society, integrateSafetyHook(unpack(society))],
    [main, version(unpack(main), /city2d-society\.js\?v=[A-Za-z0-9_.-]+/g)],
    [html, version(unpack(html), /city2d\.js\?v=[A-Za-z0-9_.-]+/g)]
  ];
  for (const [k, content] of replacements) {
    const key = JSON.stringify(k) + ':', add = k === society ? ',' + JSON.stringify(ui) + ':' + JSON.stringify(pack(panel)) : '';
    body = once(body, key + JSON.stringify(old.get(k)), key + JSON.stringify(pack(content)) + add);
  }
  const after = assets(body), changed = [...old.keys()].filter(k => old.get(k) !== after.get(k));
  if (after.size !== old.size + 1 || changed.length !== 3 || !after.has(ui) ||
      replacements.some(([k]) => !changed.includes(k))) throw Error('unexpected host delta');
  return {body, report: {prior: expectedMain, priorSociety: expectedSociety, worker: sha(body), unchanged: old.size - 3,
    changed: Object.fromEntries(replacements.map(([k, v]) => [k, sha(v)])), added: {[ui]: sha(panel)}}};
}
// Upgrade a host that already contains the approved safety pilot. Require
// independent fingerprints for the host, its society asset and the runtime.
// No route, permission, deployment binding or data changes in this path.
export function districtHostPatch(prior,expectedMain,expectedSociety,panel,priorRuntime,expectedRuntime) {
  if (sha(prior) !== expectedMain || !expectedRuntime || sha(priorRuntime) !== expectedRuntime ||
      !prior.includes('_xileSafetyContract.safetyBinding') || !prior.includes('/api/world/world63/pop-safety-pilot') ||
      !prior.includes('import("./'+moduleName+'")') || !panel.includes('appendSafetyCoverage'))
    throw Error('exact existing safety host and runtime required');
  const old=assets(prior), ui='/'+panelName, society='/city2d-society.js', main='/city2d.js', html='/open-world.html';
  const unpack = k => gunzipSync(Buffer.from(old.get(k),'base64')).toString('utf8');
  if (sha(unpack(society)) !== expectedSociety || unpack(ui) !== read('panel.mjs'))
    throw Error('existing pilot asset differs');
  const refresh = (content,pattern) => {
    const all=[...content.matchAll(pattern)];
    if (all.length!==1) throw Error('coverage host version mismatch');
    return once(content,all[0][0],all[0][0]+'-district-v1');
  };
  const replacements=[
    [society,once(unpack(society),panelName+'?v=world63-safety-v1',panelName+'?v=world63-safety-v1-district-v1')],
    [main,refresh(unpack(main),/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g)],
    [html,refresh(unpack(html),/city2d\.js\?v=[A-Za-z0-9_.-]+/g)],[ui,panel]
  ];
  let body=prior;
  for (const [k,v] of replacements) {
    const key=JSON.stringify(k)+':';
    body=once(body,key+JSON.stringify(old.get(k)),key+JSON.stringify(gzipSync(v,{level:9}).toString('base64')));
  }
  const after=assets(body), changed=[...old.keys()].filter(k=>after.get(k)!==old.get(k));
  if (after.size!==old.size || changed.length!==4 || replacements.some(([k])=>!changed.includes(k)))
    throw Error('unexpected district upgrade assets');
  return {body,report:{prior:expectedMain,priorSociety:expectedSociety,priorRuntime:expectedRuntime,
    worker:sha(body),unchanged:old.size-4,changed:Object.fromEntries(replacements.map(([k,v])=>[k,sha(v)])),added:{}}};
}

if (import.meta.main) {
  const [dir, old, mainHash, societyHash, runtimeHash] = process.argv.slice(2);
  const district = process.env.SAFETY_DISTRICT === '1';
  if (!dir || ![3, 6, ...(district ? [7] : [])].includes(process.argv.length))
    throw Error('new output directory and optional pinned host required');
  const {code, panel, manifest} = await buildSafety({district});
  const prior = old && readFileSync(old, 'utf8');
  const patch = old && (runtimeHash ? districtHostPatch(prior,mainHash,societyHash,panel,
    readFileSync(join(dirname(old),moduleName),'utf8'),runtimeHash) : safetyHostPatch(prior,mainHash,societyHash,panel));
  const files = {[moduleName]: code, [panelName]: panel};
  if (patch) { files['worker.mjs'] = patch.body; manifest.host = patch.report; }
  mkdirSync(dir);
  files['safety-manifest.json'] = JSON.stringify(manifest, null, 2) + '\n';
  for (const [k, v] of Object.entries(files)) writeFileSync(join(dir, k), v, {flag: 'wx', mode: 0o600});
  console.log(JSON.stringify({runtime: manifest.runtime, panel: manifest.panel, host: manifest.host}));
}
