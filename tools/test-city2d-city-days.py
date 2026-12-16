"""Three continuous world days, headless Chromium, real 50x trial service.
Rotate through the 3 hubs at all hours in one session. Check visible crowds,
public interactions, time progression and activities after a real reload.
"""
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-precise-memory-info'])
    p=b.new_page(viewport={'width':1240,'height':840})
    p.set_default_timeout(22000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.environ['CITY_URL']+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    def snapshot():
        return p.evaluate("""async()=>{
            const r=await fetch('/api/world/society');
            if(!r.ok)throw new Error('world unavailable '+r.status);
            const {tick,now,me,account}=await r.json();
            const {people,visitors,railPhase}=game.dataset;
            return {tick,now,deposit:account.deposit,days:me.leisure?.skills[0]?.days||0,
                    people:+people,visitors:+visitors,phase:railPhase,heapMB:Math.round(performance.memory.usedJSHeapSize/1048576)}
        }""")
    def practice(first):
        p.click('#everyday')
        menu=p.locator('#rides')
        for title in ('场景行动','我的闲暇'):
            menu.get_by_role('button',name=title,exact=True).click()
        menu.locator('button').filter(has_text='写生 ·').click()
        with p.expect_response(lambda r:'"op":"solo"' in (r.request.post_data or '')) as answer:
            menu.get_by_role('button',name='独自练习').click()
        assert answer.value.ok,answer.value.text()[:200]
        data=answer.value.json()
        assert data['me']['leisure']['skills']['0']['days']==first
    s=p.locator('#society')
    start=time.monotonic()
    initial=snapshot()
    log=[]
    extended=os.getenv('TEN_CITY_DAY')=='1'
    days=4 if extended else 3
    for n in range(days*24+1):
        # Wait for the scheduled world hour, not a simulated date change.
        target=initial['now']+n*3600000
        while True:
            current=snapshot()
            if current['now']>=target:break
            p.wait_for_timeout(min(12000,max(100,(target-current['now'])/50)))
            assert not errors,errors
            assert time.monotonic()-start<72*n+90
        if n>72:
            city=(n-73)%10
            p.click('#trip')
            p.click(f'#lines [data-city="{city}"]')
            p.wait_for_selector('#game[data-near^=stop]')
        else:
            city=(n+n//24)%3
            p.click('#civic')
            s.locator('nav button').first.click()
            s.locator('form select').select_option(str(city))
            s.locator('.sectors button').nth(6).click()
            p.wait_for_selector(f'#game[data-near="district-{city}-6"]')
        if n%24==0:practice(n//24+1)
        p.wait_for_timeout(1100)
        row=snapshot()
        assert row['deposit']==initial['deposit'] and row['phase']!=current['phase']
        assert row['people']>=row['visitors']>0,row
        assert not errors,errors
        hour=(row['now']//3600000+8)%24
        if hour in (2,9,12,18):
            p.screenshot(path=out/f'day-{city}-{hour}.png')
        row.update(city=city,hour=hour,elapsed=round(time.monotonic()-start))
        print(json.dumps(row),flush=True);log.append(row)
    p.reload();p.wait_for_selector('#pocket')
    last=snapshot()
    assert last['days']==days+1 and last['now']-initial['now']>=days*86400000
    for city in range(3):
        samples={r['hour']:r['visitors'] for r in log[:73] if r['city']==city}
        assert len(samples)==24 and samples[9]>samples[2],samples
    if extended:assert {r['city'] for r in log[73:]}==set(range(10))
    print(days,'days, hourly core samples and diary reload passed',flush=True)
    b.close()
