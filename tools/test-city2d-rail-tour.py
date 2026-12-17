"""Travel both ways through ten terminals via the walking map. No clock overrides."""
from pathlib import Path
import base64,json,os,time
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/rail-tour'))
out.mkdir(exist_ok=True,parents=True)
cycles=int(os.getenv('RAIL_CYCLES','1'))
mobile=os.getenv('RAIL_TOUCH')=='1'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport=dict(width=390 if mobile else 1050,height=844),is_mobile=mobile,has_touch=mobile)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(35000)
    page.goto(os.environ['CITY_URL']+'/life')
    page.click('[href="/city2d"]')
    page.wait_for_selector('#game[data-near=home]')
    def hit(el):
        if mobile:el.tap()
        else:el.click()
    def choose(label):
        hit(page.locator('#transport,#trainHud').get_by_role('button',name=label,exact=True))
    def walk(k):
        hit(page.locator(f'[data-place^="{k}"]').first)
        page.wait_for_function("k=>game.dataset.route==='idle'&&game.dataset.near.startsWith(k)",arg=k)
        hit(page.locator('#action'))
    hit(page.locator('#mobility'));choose('高铁与航空');choose('接驳到喜乐西站')
    page.wait_for_selector('#transport:not([open])',state='attached')
    walk('metro-')
    links=page.evaluate("""async()=> (await import('/city2d-hubs.js')).connections.filter(r=>r.mode==='高铁')""")
    assert len(links)==10
    itinerary=links[:2]+links[3:]+list(reversed(links[3:]))+[links[2],links[2],links[1],links[0]]
    start=time.monotonic()
    station='喜乐西站'
    # Observe painted frames on the real main canvas without changing the simulation.
    page.evaluate("""()=>{
      const game=document.querySelector('#game');
      window.tripStats=[];window.scenes={};window.paints=[];
      let previous;
      function sample(t){
        const q=game.dataset;
        if(q.train && q.chainage && window.paints.at(-1)?.[1]!==q.chainage){
          window.paints.push([t,q.chainage]);
        }
        if(q.train && q.chainage && (!previous||t-previous>300)){
          previous=t;
          if(q.railView==='street' && !window.scenes[q.railGrade] &&
             tripStats.slice(-2).length===2 && tripStats.slice(-2).every(row=>row[3]===q.railGrade)){
            window.scenes[q.railGrade]=game.toDataURL().split(',')[1]
          }
          tripStats.push([Math.round(t),+q.chainage,+q.heading,q.railGrade,q.railView,+q.yaw])
        }
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    }""")
    for i,line in enumerate(itinerary*cycles):
        assert station in line['path']
        dest=next(q for q in line['path'] if q!=station)
        walk('service')
        choose(line['name']+' → '+dest)
        page.evaluate('tripStats.length=paints.length=0')
        departed=time.monotonic()
        with page.expect_response(lambda r:'"op":"board"' in (r.request.post_data or '')) as receipt:
            choose('上车出发')
        assert receipt.value.ok,receipt.value.text()[:200]
        boarding=receipt.value.json()
        journey=boarding['me']['railJourney']
        assert journey['from']==station and journey['to']==dest
        page.wait_for_selector('#game[data-train='+line['name']+']')
        hud=page.locator('#trainHud')
        details=hud.locator('#railJourneyOptions')
        assert not details.is_visible()
        bounds=page.locator('#game').bounding_box()
        hit(hud.get_by_role('button',name='选项',exact=True))
        assert details.is_visible() and page.locator('#game').bounding_box()==bounds
        if mobile:
            for _ in range(i%3):choose('跟车右转')
        else:
            for _ in range(i%16):page.keyboard.press('c')
        if not journey['spoke']:
            hud=page.locator('#trainHud')
            with page.expect_response(lambda r:'"op":"talk"' in (r.request.post_data or '')) as talk:
                hit(hud.locator('button').filter(has_text='说说话').or_(hud.locator('button').filter(has_text='打招呼')).first)
            assert talk.value.ok
        page.wait_for_timeout(2000)
        if i%2:choose('看车尾')
        if i<len(itinerary):page.screenshot(path=out/f'{i:02d}-{line["name"]}.png')
        with page.expect_response(lambda r:'"op":"arrive"' in (r.request.post_data or ''),timeout=90000) as reply:
            page.wait_for_selector('#trainHud',state='hidden',timeout=90000)
        assert reply.value.ok,reply.value.text()[:200]
        arrival=reply.value.json()
        assert arrival['now']>=journey['until'] and not arrival['me'].get('railJourney')
        assert dest in page.inner_text('#status')
        stats=page.evaluate('tripStats')
        assert len(stats)>5 and not errors,(len(stats),errors)
        angles=[f[2] for f in stats]
        positions=[f[1] for f in stats]
        assert max(angles)-min(angles)>.02
        assert abs(positions[-1]-positions[0])>.7*line['km']*24000
        paints=page.evaluate('window.paints')
        assert len(paints)>5
        duration=(paints[-1][0]-paints[0][0])/1000
        rate=(len(paints)-1)/duration
        result=dict(paints=len(paints),fps=round(rate,1),n=i+1,station=station,destination=dest,line=line['name'],km=line['km'],
                    seconds=round(time.monotonic()-departed,2),elapsed=round(time.monotonic()-start),
                    now=arrival['now'],samples=len(stats),angleRange=round(max(angles)-min(angles),3),
                    grades=sorted(set(f[3] for f in stats)),yaw=sorted(set(f[5] for f in stats)),
                    heapMB=page.evaluate('Math.round(performance.memory.usedJSHeapSize/1048576)'))
        print(json.dumps(result,ensure_ascii=False),flush=True)
        station=dest
    assert station=='喜乐西站'
    captures=page.evaluate('window.scenes')
    assert set(captures)=={'ground','approach','bridge'},captures.keys()
    for key,content in captures.items():
        (out/(key+'.png')).write_bytes(base64.b64decode(content))
    browser.close()
