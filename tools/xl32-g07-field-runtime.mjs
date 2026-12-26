// Offline candidate. No host patch, remote binding, initialization entry or
// authorization fallback. Optionally compile an exact G09 overlay from Git.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url)), dir = join(root, 'development/society');
const sha = value => createHash('sha256').update(value).digest('hex');
const descriptor = (name, value) => ({name, bytes: Buffer.byteLength(value), gzip: gzipSync(value).length,
  sha256: sha(value)});
export const workplaceCommit = '2bcd3ca97f3d1f6cf233350350185d0769a5028a';
export async function workplaces() {
  const files = new Map(await Promise.all(['space','layout','door'].map(async suffix => {
    const file = 'world63-workplace-' + suffix + '.mjs';
    const ref = workplaceCommit + ':development/society/' + file;
    const {stdout} = await promisify(execFile)('git', ['show', ref], {cwd: root, encoding: 'utf8'});
    return [join(dir, file), stdout];
  })));
  return {name: 'pinned-field-workplaces', setup(api) {
    api.onResolve({filter: /world63-workplace-(space|layout|door)\.mjs$/}, info => {
      const path = join(info.resolveDir, info.path);
      if (!files.has(path)) throw Error('unknown space input');
      return {path, namespace: 'fixed-g09'};
    });
    api.onLoad({filter: /.*/, namespace: 'fixed-g09'}, ({path}) =>
      ({contents: files.get(path), loader: 'js', resolveDir: dir}));
  }};
}
export async function buildFieldRuntime({g09 = false} = {}) {
  const {build, version} = await import(process.env.ESBUILD_PACKAGE ?? 'esbuild-service');
  if (version !== '0.28.2') throw Error('esbuild 0.28.2 required');
  const text = `
    export {fieldPath,fieldPage,fieldBinding} from './world63-public-safety-field-gateway.mjs';
    import {createProtectedField} from './world63-public-safety-field-gateway.mjs';
    ${g09 ? "import * as spaces from './world63-workplace-space.mjs';" : ''}
    export const protectedOwner = ({authorize} = {}) => createProtectedField({authorize${g09 ? ',spaces' : ''}});
  `;
  const result = await build({stdin: {contents: text, resolveDir: dir, sourcefile: 'field-owner.mjs'},
    absWorkingDir: root, format: 'esm', platform: 'browser', bundle: true, write: false,
    metafile: true, target: 'es2022', charset: 'utf8', minify: true, treeShaking: true,
    define: {'globalThis.process': '{"env":{"CITY_NATIONAL":"1"}}'}, plugins: g09 ? [await workplaces()] : []});
  const code = result.outputFiles[0].text;
  const files = Object.keys(result.metafile.inputs);
  // The shared identity reader also declares inert SQL templates. Verify
  // the exact public exports and reject executable registration handlers.
  const exported = Object.values(result.metafile.outputs).flatMap(o => o.exports).sort().join(',');
  if (exported !== 'fieldBinding,fieldPage,fieldPath,protectedOwner' ||
      result.outputFiles.length !== 1 || Object.values(result.metafile.outputs).some(o => o.imports.length) ||
      files.filter(k => k.startsWith('fixed-g09:')).length !== (g09 ? 3 : 0) ||
      files.some(k => /\.test\.|sqlite|node:/.test(k)) ||
      /field-approval-required|field-store-not-empty|isolated-field-|proof-conflict-or-marker-unavailable|proof-unavailable-or-stale/.test(code))
    throw Error('unexpected field build input or operator code');
  const panel = readFileSync(join(dir, 'world63-public-safety-field-panel.mjs'), 'utf8');
  return {code, panel, manifest: {compiler: 'esbuild@' + version, mode: 'CITY_NATIONAL=1',
    g09: g09 ? workplaceCommit : null, runtime: descriptor('pop-safety-field-runtime.mjs', code),
    panel: descriptor('city2d-occupation-safety-field.js', panel)}};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2];
  if (!target || process.argv.length !== 3) throw Error('expected a new artifact directory');
  const {code, panel, manifest} = await buildFieldRuntime({g09: process.env.XILE_G07_WORKPLACES === '1'});
  mkdirSync(target);
  for (const [name, body] of [[manifest.runtime.name, code], [manifest.panel.name, panel],
    ['manifest.json', JSON.stringify(manifest, null, 2) + '\n']])
    writeFileSync(join(target, name), body, {flag: 'wx'});
  console.log(JSON.stringify(manifest));
}
