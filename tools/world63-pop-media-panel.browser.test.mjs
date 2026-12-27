import test from 'node:test';import assert from 'node:assert/strict';import {setupSectorBrowser} from './world63-pop-service-browser-fixture.mjs';import {cabinetVisit} from '../site/city2d-jobs.js';
test('three independent Chromium sessions: two real commutes, reporter hears and files, editor publishes, reader sees confirmed bulletin only',async t=>{
 const {act,arrival,pg,ctx,db,formal,metres,br}=await setupSectorBrowser(t,'media');
 for(let i=0;i<2;i++){const v=await arrival(i,'开始通勤');assert.ok(v.scene.walkedMetres>50);assert.equal(v.scene.crossedDoors,2);metres.push(v.scene.walkedMetres);assert.ok((await act(i,'签到')).scene.confirmedOnDuty);if(process.env.EARLY_MEDIA_DESK==='1')await arrival(i,'前往工作柜台 · 新闻柜台');}
 if(process.env.EARLY_MEDIA_DESK!=='1')for(let i=0;i<2;i++)await arrival(i,'前往工作柜台 · 新闻柜台');
 await pg[2].reload();await pg[2].getByText('暂无已审发的新闻。',{exact:true}).waitFor();assert.equal(await pg[2].getByRole('button',{name:'复核',exact:true}).count(),0);assert.equal(await pg[1].getByRole('button',{name:'采集素材',exact:true}).count(),0);
 const heard=await act(0,'采集素材');assert.ok(heard.prompt);const shift=Date.UTC(2026,11,26,0),source=cabinetVisit({firm:23,ticket:Math.floor(shift/86400000)%10000+1},Math.floor(shift/14400000)),choice=source.options[source.index];assert.ok(heard.options.includes(choice));
 assert.equal((await act(0,'提交稿件 · '+choice)).status,'filed');await pg[2].reload();await pg[2].getByText('暂无已审发的新闻。',{exact:true}).waitFor();
 assert.equal((await act(1,'复核')).status,'published');await act(1,'复核',409);await pg[2].reload();await pg[2].locator('pre').filter({hasText:'试点民情简报'}).waitFor();assert.ok((await pg[2].locator('pre').innerText()).includes(choice));
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_media_tape').first()).n,1);assert.equal((await db.prepare('SELECT count(*) n FROM pop_media_sheet').first()).n,1);assert.equal((await formal.prepare('SELECT value FROM canary').first()).value,73);for(const c of ctx)await c.close();t.diagnostic(JSON.stringify({browser:br.version(),metres,readers:1,replayed:false,official:false}));
});
