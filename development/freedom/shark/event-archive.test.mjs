import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import {processWorld} from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {archiveWorldRelay,initializeIsolatedArchive,readIsolatedParticipantHistory} from './event-archive.mjs';

async function setup(t) {
 const folder=mkdtempSync(join(tmpdir(),'freedom-archive-')),opened=[];
 const open=()=>{const e=sandbox(join(folder,'archive.sqlite'));opened.push(e);e.SOCIETY_WORLD_EVENTS='isolated';
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,rate:50,revision:1});return e;};
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(folder,{recursive:true,force:true});});
 const e=open(),{id}=await guest(e.db);
 assert.equal((await initializeIsolatedArchive(e)).ok,true);
 const buy=n=>({type:'shop',firm:6,price:18,request:'event-archive-buy-'+n});
 return {e,id,buy,open};
}

test('cold and hot history survives reopen; later sequences do not repeat; old purchase does not replay payment',async t=>{
 const {e,id,buy,open}=await setup(t);
 await processWorld(e,id,buy(1));
 assert.deepEqual(await archiveWorldRelay(e,1),{ok:true,replay:false,through:1,moved:1});
 assert.equal((await readState(e.XILE_DB)).state.worldEventRelay.events.length,0);
 e.db.close();
 const b=open();
 assert.equal((await processWorld(b,id,buy(1))).replay,true);
 assert.equal((await processWorld(b,id,buy(2))).account.deposit,1964);
 assert.deepEqual((await readIsolatedParticipantHistory(b,id)).map(x=>x.sequence),[1,2]);
 assert.deepEqual((await readIsolatedParticipantHistory(b,id,{after:1,limit:1})).map(x=>x.id),['world-event-2']);
 assert.deepEqual(await readIsolatedParticipantHistory(b,'none'),[]);
 assert(!JSON.stringify(await readIsolatedParticipantHistory(b,id)).includes(id));
 assert.deepEqual(await archiveWorldRelay(b,1),{ok:true,replay:true,through:1});
});

test('aborted final snapshot rolls back archive insert and leaves the event on relay',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 const {version}=await readState(e.XILE_DB);
 e.db.exec(`CREATE TEMP TRIGGER fail_archive_final BEFORE INSERT ON society_world
   WHEN EXISTS(SELECT 1 FROM freedom_event_archive WHERE sequence=1)
   BEGIN SELECT RAISE(ABORT,'injected-archive-failure'); END`);
 await assert.rejects(archiveWorldRelay(e,1),/injected-archive-failure/);
 assert.equal(e.db.prepare('SELECT count(*) n FROM freedom_event_archive').get().n,0);
 assert.equal((await readState(e.XILE_DB)).version,version);
 assert.deepEqual((await readIsolatedParticipantHistory(e,id)).map(x=>x.sequence),[1]);
 assert.equal(e.db.prepare("SELECT count(*) n FROM society_receipts WHERE command='freedom-event-archive'").get().n,0);
});

test('two independent archive connections move one prefix once',async t=>{
 const {e,id,buy,open}=await setup(t);
 await processWorld(e,id,buy(1));
 const b=open(),r=await Promise.all([archiveWorldRelay(e,1),archiveWorldRelay(b,1)]);
 assert.deepEqual(r.map(x=>x.replay).sort(),[false,true]);
 assert.equal(e.db.prepare('SELECT count(*) n FROM freedom_event_archive').get().n,1);
});

test('production, invalid cursor and a paused clock do not archive',async t=>{
 const {e,id,buy}=await setup(t);
 await processWorld(e,id,buy(1));
 assert.equal((await initializeIsolatedArchive({...e,SOCIETY:'enabled'})).code,'isolation-required');
 assert.equal((await archiveWorldRelay({...e,SOCIETY:'enabled'},1)).code,'isolation-required');
 assert.equal((await archiveWorldRelay(e,0)).code,'invalid-cursor');
 assert.equal((await archiveWorldRelay(e,2)).code,'archive-missing-event');
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,rate:50,paused:true,revision:1});
 assert.equal((await archiveWorldRelay(e,1)).code,'world-paused');
 assert.equal(e.db.prepare('SELECT count(*) n FROM freedom_event_archive').get().n,0);
});
