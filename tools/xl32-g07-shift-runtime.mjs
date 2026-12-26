// Local integration with #534 at an exact commit. Three shared JavaScript
// inputs and the V2 schema are consumed from Git without editing any file.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {parseSchema} from './xl32-g07-store.mjs';

export const sceneRevision = 'ff8982bbb534df41c72fc61f6c876fb89f34e903';
const root = fileURLToPath(new URL('../', import.meta.url));
const prefix = 'development/society/world63-';
const git = promisify(execFile);
const shared = async suffix => (await git('git', ['show', sceneRevision + ':' + prefix + 'occupation-' + suffix],
  {cwd: root, encoding: 'utf8'})).stdout;
const here = suffix => readFileSync(join(root, prefix + suffix), 'utf8');
const virtualEntry = `
import * as v2 from './world63-occupation-pilot-scene-v2.mjs';
import {shiftScope, bootstrapShifts, approvedShiftBootstrap, shiftOwners, shiftJobs}
  from './world63-public-safety-shift-authority.mjs';
import {createShiftPilot} from './world63-public-safety-shifts.mjs';
import {createProtectedShifts} from './world63-public-safety-shift-gateway.mjs';
export {shiftPage,shiftPath} from './world63-public-safety-shift-gateway.mjs';
export {shiftScope};
export const protectedOwner = options => createProtectedShifts(options,v2);
export const open = (db,scope) => createShiftPilot(db,scope,v2);
`;
const seedEntry = `
export const boot = (db,approval) => bootstrapShifts(db,approvedShiftBootstrap,approval,v2);
import {readShiftFrame} from './world63-public-safety-shifts.mjs';
export const frame = db => readShiftFrame(db,shiftScope,v2);
export const nativeOwners = shiftOwners;
export {shiftJobs};
`;
const dispatchEntry = `
import {createSafetyDispatch} from './world63-public-safety-dispatch.mjs';
export const districtDispatch = db => createSafetyDispatch(db,shiftScope,v2);
`;
const aidEntry = `
import {createMutualAid} from './world63-public-safety-mutual-aid.mjs';
import {createProtectedAid} from './world63-public-safety-aid-gateway.mjs';
export {aidPath,aidPage} from './world63-public-safety-aid-gateway.mjs';
export const aidOwner = (db,scope) => createMutualAid(db,scope,v2);
export const protectedAid = options => createProtectedAid(options,v2);
`;
const aidSeedEntry = `
import {bootstrapAid, approvedAidBootstrap} from './world63-public-safety-aid-authority.mjs';
export const authorizeAid = (db,approval) => bootstrapAid(db,shiftScope,approval,approvedAidBootstrap);
`;
const commandEntry = `
import * as v2 from './world63-occupation-pilot-scene-v2.mjs';
import * as spaces from './world63-workplace-space.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {createSafetyCommand} from './world63-public-safety-command.mjs';
import {createProtectedCommand} from './world63-public-safety-command-gateway.mjs';
export {commandPath,commandPage} from './world63-public-safety-command-gateway.mjs';
export const protectedCommand = options => createProtectedCommand(options,v2,spaces);
`;
const commandSeed = `
export {shiftScope};
export const commandOwner = db => createSafetyCommand(db,shiftScope,v2,spaces);
import {readCommandFrame,commandConfig} from './world63-public-safety-command-frame.mjs';
export const commandFrame = async db => readCommandFrame(db,v2,spaces,await commandConfig(db));
export {overlayCommandStaff} from './world63-public-safety-command-viewport.mjs';
import {bootstrapCommand,approvedCommandBootstrap} from './world63-public-safety-command-authority.mjs';
export const bootCommand = (db,approval) => bootstrapCommand(db,approval,approvedCommandBootstrap,v2,spaces);
`;
export async function buildShiftRuntime({operator = false, districtDispatch = false, mutualAid = false,
    command = false} = {}) {
  const {build, version} = await import(process.env.ESBUILD_PACKAGE ?? 'esbuild-service');
  if (version !== '0.28.2') throw Error('esbuild 0.28.2 required');
  const files = new Map(await Promise.all(['pilot-scene.mjs','duty-d1.mjs','pilot-scene-v2.mjs'].map(async name =>
    [join(root, prefix + 'occupation-' + name), await shared(name)])));
  const plugin = {name: 'xile-pinned-multi-scene', setup(api) {
    api.onResolve({filter: /world63-occupation-(pilot-scene(-v2)?|duty-d1)\.mjs$/}, a => {
      const path = join(a.resolveDir, a.path);
      if (!files.has(path)) throw Error('wrong scene import');
      return {path, namespace: 'scene-v2'};
    });
    api.onLoad({filter: /.*/, namespace: 'scene-v2'}, ({path}) => ({
      contents: files.get(path), resolveDir: dirname(path), loader: 'js'
    }));
  }};
  const plugins = [plugin];
  if (command) plugins.push(await (await import('./xl32-g07-field-runtime.mjs')).workplaces());
  const out = await build({stdin: {contents: command ? commandEntry + (operator ? commandSeed : '') : virtualEntry + (operator ? seedEntry : '') + (districtDispatch ? dispatchEntry : '') +
      (mutualAid ? aidEntry + (operator ? aidSeedEntry : '') : ''),
      sourcefile: 'shift-owner.mjs', resolveDir: join(root, 'development/society')}, absWorkingDir: root,
    platform: 'browser', format: 'esm', target: 'es2022', charset: 'utf8', minify: true, metafile: true,
    define: {'globalThis.process': '{"env":{"CITY_NATIONAL":"1"}}'},
    bundle: true, write: false, plugins});
  if (out.outputFiles.length !== 1 || Object.values(out.metafile.outputs).some(v => v.imports.length) ||
      Object.keys(out.metafile.inputs).filter(k => k.startsWith('scene-v2:')).length !== 3)
    throw Error('unverified multiscene input');
  const code = out.outputFiles[0].text;
  if (command && (Object.keys(out.metafile.inputs).filter(k => k.startsWith('fixed-g09:')).length !== 3 ||
      !operator && (/command-approval-required|shift-store-not-empty|two-district-approval-required/.test(code) ||
        Object.values(out.metafile.outputs).flatMap(v=>v.exports).sort().join(',') !==
          'commandPage,commandPath,protectedCommand')))
    throw Error('unverified combined trial runtime');
  return {code, sha256: createHash('sha256').update(code).digest('hex'), sceneRevision};
}

// V2 must be installed in one atomic batch over the newly created empty V1
// scene. Never invoke against an existing pilot or any official binding.
export async function initializeShiftTestStore(db, {mutualAid = false, command = false, priorCommand = false} = {}) {
  if (priorCommand && !command) throw Error('a nine-role compatibility fixture requires command mode');
  const legacy = '4f95fb3dddc38690e77678548d147b5227f3f30b';
  const schema = async suffix => priorCommand ? (await git('git',
    ['show',legacy + ':' + prefix + 'public-safety-' + suffix + '.sql'],{cwd:root,encoding:'utf8'})).stdout :
      here('public-safety-' + suffix + '.sql');
  const query = "SELECT 1 AS occupied FROM sqlite_master WHERE type IN ('table','view','trigger')" +
    " AND name NOT GLOB 'sqlite_*' AND name NOT IN ('_cf_METADATA','d1_migrations')" +
    " AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')=" +
    "'CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID') LIMIT 1";
  if (await db.prepare(query).first()) throw Error('an empty disposable D1 is required');
  const marker = `CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);
    INSERT INTO pop_pilot_meta VALUES('trial-shifts-city1','synthetic.pop.safety.shifts.city1.v2','isolated-nonplayer-v1');`;
  const config = `INSERT INTO pop_pilot_scene_v2_config VALUES('trial-shifts-city1',
    'synthetic.pop.safety.shifts.city1.v2','private-pop-scene-multirole-v2','pilot:trial-shifts-city1:police',4);`;
  const base = ['pilot-identity-d1','economy-pilot','duty-d1','pilot-scene'].map(s => here('occupation-' + s + '.sql'));
  const sql = parseSchema([marker, ...base, await shared('pilot-scene-v2.sql'), config, await schema('shifts'),
    ...(mutualAid || command ? [await schema('mutual-aid')] : []),
    ...(command ? [await schema('command')] : [])].join('\n'));
  await db.batch(sql.map(s => db.prepare(s)));
}
