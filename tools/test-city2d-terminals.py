"""Reach hubs on foot from the public walking map, take a train and fly."""
from pathlib import Path
import os
import base64
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in ([True] if os.getenv('MOBILE_ONLY') else [False,True]):
        width=390 if mobile else 1280
        page=browser.new_page(viewport={'width':width,'height':844},is_mobile=mobile,has_touch=mobile)
        errors=[]
        page.on('pageerror',lambda e:(errors.append(str(e)),print('Error',e,flush=True)))
        page.set_default_timeout(23000)
        page.goto(os.environ['CITY_URL']+'/life')
        page.click('[href="/city2d"]');page.wait_for_selector('#armoryOpen')
        dialog=page.locator('#transport')
        def hit(loc):
            if mobile:loc.tap()
            else:loc.click()
        def choose(name):
            hit(page.locator('#transport,#trainHud').get_by_role('button',name=name,exact=True))
        def photo(label):
            page.wait_for_timeout(350)
            page.screenshot(path=out/f'{label}-{width}.png')
        def walk(prefix):
            hit(page.locator(f'[data-place^="{prefix}"]').first)
            page.wait_for_function("k=>game.dataset.route==='idle'&&game.dataset.near.startsWith(k)",arg=prefix)
            hit(page.locator('#action'))
        def verify_controls(mode):
            page.wait_for_selector(f'#game[data-passenger="{mode}"]')
            # Check actual hit testing. A visible but obstructed button is unusable.
            blocked=page.evaluate("""()=>{
                const blocked=[];
                for(const id of ['pocket','armoryOpen','everyday','stick','quick','streetPhone']){
                    const b=document.getElementById(id),r=b.getBoundingClientRect();
                    if(!r.width||!r.height){blocked.push(id);continue}
                    const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                    if(!b.contains(top))blocked.push([id,top?.id]);
                }
                return blocked
            }""")
            assert not blocked,(mode,blocked)
        def ride(mode,departure,destination,gate):
            hit(page.locator('#mobility'));choose('高铁与航空')
            assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth')
            photo('hubs')
            choose('接驳到'+departure)
            page.wait_for_selector('#transport:not([open])',state='attached',timeout=100000)
            photo(mode+'-outside')
            walk('metro-')
            page.wait_for_function("game.dataset.location.startsWith('metro-')")
            page.wait_for_selector(f'button[data-place=service]:has-text("{gate}")')
            photo(mode+'-hall')
            walk('service')
            assert departure in dialog.inner_text()
            hit(dialog.locator('button').filter(has_text='→ '+destination))
            assert mode in dialog.locator('section').first.inner_text()
            choose('上车出发')
            if mode=='高铁':
                hud=page.locator('#trainHud')
                page.wait_for_selector('#game[data-train]')
                hud=page.locator('#trainHud')
                details=hud.locator('#railJourneyOptions')
                assert not details.is_visible()
                bounds=page.locator('#game').bounding_box()
                hit(hud.get_by_role('button',name='选项',exact=True))
                assert details.is_visible() and page.locator('#game').bounding_box()==bounds
                # Capture during the ride without blocking any time-sensitive actions.
                page.evaluate('''()=>{
                    const game=document.querySelector('#game');
                    window.railFrame=null;
                    function capture(){
                        if(!game.dataset.train)return;
                        if(game.dataset.railGrade==='ground'&&game.dataset.railView==='street'){
                            window.railFrame=game.toDataURL().split(',')[1];return
                        }
                        requestAnimationFrame(capture)
                    }
                    requestAnimationFrame(capture)
                }''')
                verify_controls(mode)
                assert not dialog.is_visible()
                assert '跳到下一站' not in page.inner_text('body')
                choose('跟车右转')
                canvas=page.locator('#game')
                assert canvas.get_attribute('data-follow')=='1'
                if not mobile:
                    page.keyboard.press('q')
                    assert canvas.get_attribute('data-follow')=='0'
                before=canvas.get_attribute('data-x')
                page.wait_for_function("x=>document.querySelector('#trainHud progress').value>750&&game.dataset.x!==x",arg=before)
                assert canvas.get_attribute('data-x')!=before
                photo('高铁-跟车')
                with page.expect_response(lambda r:'"op":"talk"' in (r.request.post_data or '')) as response:
                    hit(hud.locator('button').filter(has_text='说说话').or_(hud.locator('button').filter(has_text='打招呼')).first)
                assert response.value.ok,response.value.text()[:150]
                assert response.value.json()['me']['railContacts']
                photo('高铁-邻座')
                choose('看车尾')
                photo('高铁-车尾')
                choose('看车头')
                hit(page.locator('#pocket'))
                bag=page.locator('#inventory')
                assert '烟草 5 份' in bag.inner_text() and '火柴 5 根' in bag.inner_text()
                with page.expect_response(lambda r:'"op":"smoke"' in (r.request.post_data or '')) as receipt:
                    hit(bag.get_by_role('button',name='车内吸烟 · 违法，乘务员会制止'))
                assert receipt.value.ok,receipt.value.text()[:200]
                me=receipt.value.json()['me']
                assert me['tobacco']==4 and me['matches']==4 and me['railWarnings']==1,me['history'][:2]
                bag.get_by_text('信誉 −4',exact=False).first.wait_for(timeout=6800)
                photo('高铁-随身物品')
                hit(bag.get_by_label('关闭背包'))
                hit(hud.locator('[data-rail-camera-toggle]'))
                page.wait_for_selector('#game[data-cabin=高铁]')
                photo('高铁-车厢')
                hit(hud.locator('[data-rail-camera-toggle]'))
            else:
                verify_controls(mode)
                hit(page.locator('#everyday'))
                page.wait_for_selector('#placeNote[open]')
                page.keyboard.press('Escape')
                hit(page.locator('#armoryOpen'))
                page.wait_for_selector('#armory[open]')
                assert '烟草 4 份' in page.inner_text('#kitTools')
                page.keyboard.press('Escape')
            photo(mode+'-ride')
            page.wait_for_selector('#trainHud',state='hidden',timeout=90000)
            page.wait_for_selector('#transport:not([open])',state='attached')
            if mode=='高铁':
                shot=page.evaluate('window.railFrame')
                assert shot,'no open ground frame'
                (out/f'高铁-明线-{width}.png').write_bytes(base64.b64decode(shot))
            assert destination in page.inner_text('#status'),page.inner_text('#status')
            photo(mode+'-arrival')
            walk('exit')
            page.wait_for_selector('#game[data-location=street]')
            assert not errors,errors
            print(width,departure,destination,'OK',flush=True)
        hit(page.locator('#civic'))
        page.wait_for_selector('#society output:has-text("试玩银行")')
        hit(page.locator('#society nav button').nth(3))
        hit(page.get_by_role('button',name='购买烟草',exact=False))
        page.wait_for_selector('#society p:has-text("缺少点火工具")')
        hit(page.get_by_role('button',name='购买火柴',exact=False))
        page.wait_for_selector('#society button:has-text("吸烟 · 余 5")')
        page.evaluate("document.querySelector('#society').close()")
        ride('高铁','喜乐西站','松泽湖站','检票口')
        if os.getenv('RAIL_ONLY'):
            page.close()
            continue
        ride('航空','松泽林溪机场','云埠海湾机场','登机口')
        hit(page.locator('#mobility'))
        dialog.get_by_label('查找车站').fill('灯船船埠')
        picker=dialog.get_by_label('目的站')
        assert picker.locator('option').count()>=9
        picker.select_option('灯船船埠东站')
        choose('上车出发')
        page.wait_for_selector('#transport:not([open])',state='attached',timeout=180000)
        assert '灯船船埠东站' in page.inner_text('#status')
        assert not errors,errors
        page.close()
    browser.close()
