import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox, guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readSharedClock} from './authority-read.mjs';
import {projectSharedClock} from './shared-clock.mjs';

test('strict shared clock preserves authentic revision and separates configured and effective rate', () => {
  const running = {worldMs:123,paused:false,rate:50,revision:8};
  assert.deepEqual(projectSharedClock(running),{ok:true,clock:running});
  for (const rate of [0,50]) {
    const sample = {...running,paused:true,rate};
    const result = projectSharedClock(sample);
    assert.deepEqual(result,{ok:true,clock:{...running,paused:true,rate:0}});
    assert.equal(sample.rate,rate);
    assert(Object.isFrozen(result.clock));
  }
  assert.deepEqual(projectSharedClock({...running,revision:0}),{ok:true,clock:{...running,revision:0}});
  for (const revision of [null,undefined]) {
    assert.deepEqual(projectSharedClock({...running,revision}),{ok:false,code:'clock-revision-unavailable'});
  }
  for (const patch of [{revision:-1},{revision:1.5},{revision:'8'},{rate:0},{paused:'true'},{worldMs:-1}]) {
    assert.deepEqual(projectSharedClock({...running,...patch}),{ok:false,code:'clock-invalid'});
  }
});

test('the actual worker clock adapts read-only; a paused write still cannot mutate', async (t) => {
  const env = sandbox();
  t.after(() => env.db.close());
  const {id} = await guest(env.db);
  env.WORLD_CLOCK.fetch = () => Response.json({worldMs:123,paused:false,rate:50,revision:8});
  await processWorld(env);
  const before = env.db.prepare('SELECT version,body FROM society_world').get();
  env.WORLD_CLOCK.fetch = () => Response.json({worldMs:123,paused:true,rate:50,revision:9});
  assert.deepEqual(await readSharedClock(env),{ok:true,clock:{worldMs:123,paused:true,rate:0,revision:9}});
  await assert.rejects(processWorld(env,id,{type:'apply',request:'pause-probe'}),/暂停/);
  assert.deepEqual(env.db.prepare('SELECT version,body FROM society_world').get(),before);
  env.WORLD_CLOCK.fetch = () => Response.json({worldMs:123,rate:50});
  assert.deepEqual(await readSharedClock(env),{ok:false,code:'clock-revision-unavailable'});
  env.WORLD_CLOCK.fetch = () => {throw Error('transport detail');};
  assert.deepEqual(await readSharedClock(env),{ok:false,code:'clock-unavailable',retryable:true});
});

