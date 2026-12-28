// Real A public archive for BOTH original retail development and old native
// housing map readers, one native role + original Worker/SQLite bank.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';
import {createChoicePublicDirectory,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createNativeHousingPublicMapReader,nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {unifiedPlayerFixture} from './xl-choice-01-unified-player-fixture.mjs';
import {exerciseUnifiedPlayer} from './xl-choice-01-unified-player.exercise.mjs';
const root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('provide exact A public reader and archive');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const registry=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'});
assert.equal(registry.pin().registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
test('actual shared A registry and same original native Worker role across three business readers, one debit propagates without cross-role privilege',async t=>{
 const directory=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:4},D),mapReader=createNativeHousingPublicMapReader({getRegistry:()=>registry},M),f=await unifiedPlayerFixture(t,{directory,mapReader});
 const result=await exerciseUnifiedPlayer(f);
 console.log(JSON.stringify({...result,exactSamePublicRegistry:registry.pin().registryDigest,shoppingPublicCache:directory.stats(D),housingPublicCache:mapReader.stats(M),actualPublicSourceOnly:true}));
});
