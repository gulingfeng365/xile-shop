"""Select everyday gear, split a paid meal and retain a library checkout."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url=os.environ['CITY_URL']
out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [1240,390,320]:
        mobile=width<500
        p=b.new_page(viewport={'width':width,'height':760},is_mobile=mobile,has_touch=mobile)
        p.set_default_timeout(18000)
        faults=[]
        p.on('pageerror',lambda e:faults.append(str(e)))
        def hit(loc):
            if mobile:loc.tap()
            else:loc.click()
        def open_kit():
            hit(p.get_by_role('button',name='装备',exact=True))
            p.wait_for_selector('#armory[open]')
            assert p.locator('#armory').evaluate('e=>e.scrollWidth<=e.clientWidth')
        def submit(op,fn):
            with p.expect_response(lambda r:f'"type":"{op}"' in (r.request.post_data or '')) as result:
                fn()
            assert result.value.ok,result.value.text()[:150]
            return result.value.json()
        p.goto(url+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#armoryOpen')
        open_kit()
        p.screenshot(path=out/f'kit-{width}.png')
        hit(p.locator('#kitNav [data-jump=kitOther]'))
        close=p.get_by_role('button',name='关闭装备面板')
        assert close.bounding_box()['y']<200
        hit(close)
        open_kit()
        hit(p.locator('#kitGrid [data-item=bouquet]'))
        assert '还没有鲜花' in p.inner_text('#kitNow')
        for i,key in enumerate(['umbrella','flute','camera','kite','lantern','rod','bubble','']):
            if i:open_kit()
            hit(p.locator(f'#kitGrid [data-item="{key}"]'))
            p.wait_for_function('k=>game.dataset.item===k',arg=key)
        v=p.evaluate("""async()=>{
          const api='/api/world/society',v=await (await fetch(api)).json();
          const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
             body:JSON.stringify({type:'shop',request:crypto.randomUUID(),firm:6,price:v.firms[6].price})});
          if(!r.ok)throw new Error(await r.text());
          return r.json()
        }""")
        p.reload();p.wait_for_selector('#armoryOpen')
        open_kit()
        hit(p.locator('#kitGrid [data-item=tableKnife]'))
        p.wait_for_selector('#game[data-item=tableKnife]')
        p.wait_for_selector('#useItem')
        m=submit('divideMeal',lambda: p.tap('#useItem') if mobile else p.keyboard.press('j'))
        assert m['me']['servings']==2 and not m['me']['bag']['6']
        assert m['account']['deposit']==v['account']['deposit']
        p.screenshot(path=out/f'plate-{width}.png')
        if width==390:
            p.tap('#everyday')
            picker=p.locator('#rides select')
            who=picker.locator('option[value^="ginkgo-"]').first.get_attribute('value')
            picker.select_option(who)
            p.get_by_role('button',name='行程与邀约').tap()
            share=p.locator('#rides button').filter(has_text='分给对方一份餐点')
            share.scroll_into_view_if_needed()
            p.screenshot(path=out/'sharing.png')
            q=submit('outing',share.tap)
            assert q['me']['servings']==1 and q['me']['energy']==m['me']['energy']
            assert q['me']['streetBonds'][who]['trust']==2
            assert q['account']['deposit']==m['account']['deposit']
            assert q['firms'][6]['stock']==m['firms'][6]['stock']
            open_kit()
        else:
            open_kit()
            q=submit('eatServing',lambda:hit(p.locator('#kitLoans button').filter(has_text='吃一份餐点')))
            assert q['me']['energy']==min(100,m['me']['energy']+17)
        hit(p.locator('#kitCatalogue summary'))
        for city in ['1','2','0']:
            p.select_option('#kitCatalogue select',city)
            assert p.locator('#kitCatalogue button').count()==12
        p.locator('#kitCatalogue select').scroll_into_view_if_needed()
        p.screenshot(path=out/f'catalogue-{width}.png')
        hit(p.locator('#kitCatalogue button').filter(has_text='植物图鉴'))
        p.wait_for_selector('#game[data-near="district-0-5"]')
        p.click('#action');p.click('[data-place="counter"]')
        p.wait_for_function("game.dataset.near==='counter' && game.dataset.route==='idle'")
        p.wait_for_timeout(1500)
        open_kit()
        hit(p.get_by_role('button',name='打开身边的物品柜'))
        m=submit('counter',lambda:hit(p.get_by_role('button',name='登记领用',exact=True)))
        original=m['me']['carried']
        stock=m['firms'][5]['onShelf']
        assert stock==v['firms'][5].get('onShelf',4)-1
        for packed,label in [(True,'收纳植物图鉴'),(False,'取出植物图鉴')]:
            open_kit()
            p.get_by_role('button',name=label).scroll_into_view_if_needed()
            if not packed:p.screenshot(path=out/f'library-{width}.png')
            m=submit('packObject',lambda:hit(p.get_by_role('button',name=label)))
            assert m['me']['carried']['packed']==packed
            assert m['me']['carried']['ticket']==original['ticket']
            assert m['firms'][5]['onShelf']==stock
            assert m['me']['servings']==1
            if packed:
                p.reload();p.wait_for_selector('#armoryOpen')
        open_kit()
        hit(p.locator('#kitNav [data-jump=kitLoans]'))
        if width==390:
            p.screenshot(path=out/'work-order.png')
            hit(p.get_by_role('button',name='前往协作 · 农场'))
            p.wait_for_selector('#game[data-near="district-0-10"]')
            p.click('#action');p.click('[data-place="counter"]')
            p.wait_for_function("game.dataset.near==='counter' && game.dataset.route==='idle'")
            p.wait_for_timeout(1500)
            open_kit()
            hit(p.get_by_role('button',name='打开身边的物品柜'))
            hit(p.get_by_role('button',name='协作 · 辨认植物'))
            clues={'扇形叶':'银杏','粉花':'荷花','中空':'竹子'}
            answer=next(v for k,v in clues.items() if k in p.inner_text('#body'))
            p.screenshot(path=out/'botany.png')
            hit(p.locator('#rides').get_by_role('button',name=next(v for v in clues.values() if v!=answer),exact=True))
            p.wait_for_function("document.getElementById('body').textContent.includes('核对一次')")
            done=submit('counter',lambda:hit(p.locator('#rides').get_by_role('button',name=answer,exact=True)))
            assert done['me']['energy']==m['me']['energy']-4
            assert done['firms'][10]['visitTick']==done['tick']
            assert done['me']['carried']['ticket']==original['ticket']
            p.wait_for_selector('#placeNote',state='hidden')
            p.screenshot(path=out/'farm.png')
        else:
            hit(p.locator('#kitCatalogue summary'))
            hit(p.locator('#kitCatalogue button').filter(has_text='烤盘'))
            p.wait_for_selector('#game[data-near="district-0-6"]')
        open_kit()
        hit(p.get_by_role('button',name='前往原单位归还植物图鉴'))
        p.wait_for_selector('#game[data-near="district-0-5"]')
        p.click('#action');p.click('[data-place="counter"]')
        p.wait_for_function("game.dataset.near==='counter' && game.dataset.route==='idle'")
        p.wait_for_timeout(1500)
        open_kit()
        hit(p.get_by_role('button',name='打开身边的物品柜'))
        m=submit('counter',lambda:hit(p.get_by_role('button',name='归还植物图鉴',exact=True)))
        assert not m['me'].get('carried') and m['firms'][5]['onShelf']==stock+1
        assert not faults,faults
        print('Passed equipment, food, stored ticket and reload at',width,flush=True)
        p.close()
    b.close()
