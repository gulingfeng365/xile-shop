"""Use the real stairs and stacks. No clock or profile injection."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.getenv('LIFE_DIR','/tmp/library'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p.set_default_timeout(25000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(os.environ['CITY_URL']+os.getenv('CITY_ROUTE','/open-world'))
    def move(key):
        p.tap('#places [data-place='+key+']')
        p.wait_for_function("key=>game.dataset.near===key && game.dataset.route==='idle'",arg=key)
        p.tap('#action')
    try:
        p.wait_for_timeout(1800)
        if not os.getenv('LEGACY'):
            p.tap('#civic')
            d=p.locator('#society')
            d.get_by_text('学业',exact=True).tap()
            d.get_by_text('登记入学',exact=True).first.tap()
            d.get_by_text('前往学校',exact=True).wait_for()
            if os.getenv('CAMPUS'):
                d.get_by_text('前往学校',exact=True).tap()
                p.wait_for_selector('#game[data-near^=road-]',timeout=100000)
                p.tap('#action')
            else:d.locator('form button').first.tap()
        if not os.getenv('CAMPUS'):move('school')
        p.wait_for_selector('#game[data-floor="1"]')
        for floor in (2,3):
            move('stairs')
            p.wait_for_selector('#game[data-floor="'+str(floor)+'"]')
        p.wait_for_timeout(1200)
        p.screenshot(path=out/'library.png')
        for i in range(4):
            move('shelf'+str(i))
            p.wait_for_selector('#placeNote[open]')
            assert '书架' in p.inner_text('#title')
            print(p.inner_text('#title'),flush=True)
            if i==0:
                p.screenshot(path=out/'book.png')
                for n in range(3):
                    p.locator('#rides button').nth(n).tap()
                    if '答对了' in p.inner_text('#body'):break
                assert '答对了' in p.inner_text('#body')
                if not os.getenv('LEGACY'):
                    p.get_by_text('记入本人的读书笔记',exact=True).tap()
                    p.wait_for_function("document.getElementById('body').textContent.includes('掌握度')")
                    print(p.inner_text('#body'),flush=True)
                    assert ('18' if os.getenv('CAMPUS') else '16') in p.inner_text('#body')
                    p.screenshot(path=out/'credit.png')
            p.keyboard.press('Escape')
        for i in (2,1,0):
            move('exit')
            p.wait_for_function("i=>+(game.dataset.floor||0)===i",arg=i)
        assert not errors,errors[:2]
    except Exception:
        print(errors[:2],p.inner_text('#status'),p.inner_text('#body'),flush=True)
        p.screenshot(path=out/'error.png')
        raise
    finally:b.close()
