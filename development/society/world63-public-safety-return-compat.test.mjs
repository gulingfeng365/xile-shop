// Exercise both users of the R594 presence signature and transaction batch.
// Reuse the existing suites and load only the four candidate shared sources
// in memory. Nothing is written into their source directories.
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {patchedSources} from './world63-public-safety-return-build.mjs';

if (process.env.CITY_NATIONAL==='1') {
  const sources=new Map([...(await patchedSources())].map(([path,source])=>[pathToFileURL(path).href,source]));
  const loaded=new Set();
  const patch=registerHooks({load(url,context,next) {
    if (!sources.has(url)) return next(url,context);
    loaded.add(url);
    return {format:'module',source:sources.get(url),shortCircuit:true};
  }});
  try {
    await import('../../tools/xl32-registered-parking-secure.test.mjs');
    await import('../../tools/city2d-police-dispatch.test.mjs');
    assert.equal(loaded.size,4);
  } finally {patch.deregister();}
}
